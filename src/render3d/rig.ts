import { AnimationAction, AnimationMixer, Color, LoopOnce, LoopRepeat, Material, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CLIPS, MODELS, type ClipInfo } from './models';

/**
 * One animated copy of a rigged model. Clips come from the GLB; whether they
 * loop comes from motions.json. Only one clip plays at a time, crossfading
 * from the last (no stacking at full weight, per the handoff).
 *
 * Gameplay owns all movement: clips play in place, and a clip's length never
 * delays anything in the simulation.
 */
export class Rig {
  readonly root: Object3D;
  readonly name: string;
  private mixer: AnimationMixer;
  private actions: Record<string, AnimationAction> = {};
  private info: Record<string, ClipInfo>;
  /** Lit materials (they can flash and tint); unlit ones (billboard wisps, capes) can't. */
  private materials: MeshStandardMaterial[] = [];
  /** Every material, with its own transparency, for fading. */
  private all: { m: Material; transparent: boolean; opacity: number }[] = [];
  current = '';
  /** Seconds since the current clip started. */
  elapsed = 0;

  constructor(name: string) {
    const src = MODELS[name];
    if (!src) throw new Error(`no model "${name}"`);
    this.name = name;
    this.root = clone(src.scene);
    // Each copy gets its own materials, so it can flash and tint on its own.
    this.adopt(this.root);
    this.mixer = new AnimationMixer(this.root);
    this.info = CLIPS[name] ?? {};
    for (const clip of src.clips) {
      const a = this.mixer.clipAction(clip);
      const loop = this.info[clip.name]?.loop ?? true;
      a.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
      a.clampWhenFinished = !loop;
      this.actions[clip.name] = a;
    }
  }

  /**
   * Take on something added to the model (worn equipment): its own materials,
   * flashing, tinting and fading with the rest.
   */
  adopt(obj: Object3D) {
    obj.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const own = (mat: Material) => {
        const c = mat.clone() as MeshStandardMaterial;
        if (c.emissive) {
          this.materials.push(c);
          if (this.tint) this.hueOf(c, this.tint);
        }
        this.all.push({ m: c, transparent: c.transparent, opacity: c.opacity });
        return c;
      };
      m.material = Array.isArray(m.material) ? m.material.map(own) : own(m.material);
    });
  }

  /** Set a shape key (morph target) by name on every mesh that has it. */
  morph(key: string, value: number) {
    this.root.traverse((o) => {
      const m = o as Mesh;
      const i = m.morphTargetDictionary?.[key];
      if (i !== undefined && m.morphTargetInfluences) m.morphTargetInfluences[i] = value;
    });
  }

  has(clip: string) {
    return !!this.actions[clip];
  }
  duration(clip: string) {
    return this.info[clip]?.duration ?? this.actions[clip]?.getClip().duration ?? 0;
  }

  /** Play a clip (crossfading from the current one). `restart` replays it even if it's already playing. */
  play(clip: string, opts: { fade?: number; speed?: number; restart?: boolean } = {}) {
    const next = this.actions[clip];
    if (!next) return;
    next.timeScale = opts.speed ?? 1;
    if (clip === this.current && !opts.restart) return;
    const prev = this.actions[this.current];
    next.reset();
    next.paused = false;
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) next.crossFadeFrom(prev, opts.fade ?? 0.12, false);
    this.current = clip;
    this.elapsed = 0;
  }

  /** Show one moment of a clip (e.g. Charge, sampled by how charged the cannon is). */
  hold(clip: string, t: number) {
    const a = this.actions[clip];
    if (!a) return;
    if (this.current !== clip) this.play(clip, { fade: 0.08 });
    a.paused = true;
    a.time = Math.max(0, Math.min(t, a.getClip().duration - 1e-3));
  }

  /** Has a play-once clip reached its end? */
  finished() {
    const a = this.actions[this.current];
    return !a || (a.loop === LoopOnce && this.elapsed >= this.duration(this.current) / Math.max(0.01, Math.abs(a.timeScale)));
  }

  update(dt: number) {
    this.elapsed += dt;
    this.mixer.update(dt);
  }

  /** White flash when hit; red pulse for warnings. */
  glow(color: number) {
    for (const m of this.materials) if (m.emissive.getHex() !== color) m.emissive = new Color(color);
  }

  /** Rotate the hue of every material (other adventurers come in different colours). h: turns, -0.5..0.5. */
  hue(h: number) {
    if (!h) return;
    this.tint = h;
    for (const m of this.materials) this.hueOf(m, h);
  }
  private tint = 0;
  private hueOf(m: MeshStandardMaterial, h: number) {
    m.customProgramCacheKey = () => `hue${h}`;
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 axis = normalize(vec3(1.0));
         float a = ${(h * 6.283).toFixed(4)};
         outgoingLight = outgoingLight * cos(a) + cross(axis, outgoingLight) * sin(a) + axis * dot(axis, outgoingLight) * (1.0 - cos(a));
         #include <opaque_fragment>`,
      );
    };
    m.needsUpdate = true;
  }

  /** Fade the whole model (corpses fading out, shadows). */
  opacity(a: number) {
    for (const { m, transparent, opacity } of this.all) {
      const want = transparent || a < 0.999;
      if (m.transparent !== want) {
        m.transparent = want;
        m.needsUpdate = true;
      }
      m.opacity = opacity * a;
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
  }
}
