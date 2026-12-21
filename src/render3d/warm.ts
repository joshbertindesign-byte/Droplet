import { type Camera, DoubleSide, type Material, type Mesh, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';

/**
 * Shaders are compiled off the frame.
 *
 * The first time a new kind of material is drawn, the graphics driver has to
 * compile its shader, and three.js waits for it: on a real graphics card that
 * is a stall of anything from a tenth of a second to over a second, right when
 * something new comes into view (walking toward a new kind of model, the first
 * monster to fade, a tinted adventurer). So nothing is ever drawn with a
 * shader that isn't ready:
 *
 * - Every frame, before drawing, the scene is checked for meshes whose
 *   material is new or has changed (Material.version).
 * - Those are handed to the driver to compile in the background
 *   (WebGLRenderer.compile; KHR_parallel_shader_compile). A mesh whose shader
 *   is already there (the usual case: most materials share a few shaders)
 *   draws this same frame.
 * - A mesh whose shader is still compiling is kept out of the draw (on a layer
 *   the cameras don't see) and comes in the moment it's ready, typically a
 *   few frames later.
 *
 * This is a rule of the renderer, not of any model: new kits, monsters and
 * effects get it without doing anything. Browsers without the extension
 * compile as before (three.js reports every program ready).
 */
const HIDDEN = 31;
type Drawn = Mesh & { material: Material | Material[] };

export class Warmup {
  /** What each mesh was last compiled with (its materials' ids and versions). */
  private seen = new WeakMap<Object3D, string>();
  /** Meshes waiting for their shader, with the layers to give back. */
  private waiting: { mesh: Drawn; mask: number }[] = [];
  private batch: Drawn[] = [];
  /** A stand-in "scene" holding just this frame's new meshes, for WebGLRenderer.compile. */
  private fake = {
    traverse: (fn: (o: Object3D) => void) => {
      for (const m of this.batch) fn(m);
    },
    traverseVisible: () => {},
  } as unknown as Object3D;

  /** How many meshes are waiting for a shader (the loading screen stays up until none are). */
  get pending() {
    return this.waiting.length;
  }

  /**
   * A see-through, double-sided material is drawn in two passes, and three.js
   * bumps its version for each, every frame: its version says nothing, so it's
   * known by what it is.
   */
  private static one(m: Material) {
    const twoPass = m.transparent && m.side === DoubleSide && !m.forceSinglePass;
    return m.id + ':' + (twoPass ? 't' : m.version) + ',';
  }
  private static key(m: Material | Material[]) {
    if (!Array.isArray(m)) return Warmup.one(m);
    let k = '';
    for (const x of m) k += Warmup.one(x);
    return k;
  }

  /**
   * Call once a frame, before drawing `scene`. `target` is what the scene is
   * about to be drawn into (null = the canvas): a shader depends on it.
   */
  update(gl: WebGLRenderer, scene: Scene, camera: Camera, target: WebGLRenderTarget | null) {
    const ready = (mesh: Drawn) => {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const program = (gl.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram;
        if (program && !program.isReady()) return false;
      }
      return true;
    };
    // Shaders that finished since last frame: their meshes come in.
    if (this.waiting.length)
      this.waiting = this.waiting.filter((w) => {
        if (!ready(w.mesh)) return true;
        w.mesh.layers.mask = w.mask;
        return false;
      });

    // New or changed materials.
    const batch = this.batch;
    batch.length = 0;
    scene.traverse((o) => {
      const mesh = o as Drawn;
      if (!mesh.material) return;
      const key = Warmup.key(mesh.material);
      if (this.seen.get(mesh) === key) return;
      this.seen.set(mesh, key);
      batch.push(mesh);
    });
    if (!batch.length) return;
    const before = gl.getRenderTarget();
    gl.setRenderTarget(target);
    gl.compile(this.fake, camera, scene);
    gl.setRenderTarget(before);
    for (const mesh of batch) {
      if (ready(mesh) || this.waiting.some((w) => w.mesh === mesh)) continue;
      this.waiting.push({ mesh, mask: mesh.layers.mask });
      mesh.layers.set(HIDDEN);
    }
    batch.length = 0;
  }
}
