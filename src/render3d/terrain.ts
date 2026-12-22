import {
  Color,
  CustomBlending,
  NoBlending,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type Object3D,
  type Texture,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { ground } from '../basin/ground.js';
import { TS, type TileMap } from '../sim/tiles';

/**
 * Terrain as baked cards.
 *
 * The camera is orthographic, side-on and never turns, the lights never move, and
 * the terrain (tiles and ledges) only changes when a gate or sealed door changes
 * tiles. So from the camera the terrain is a flat picture. It's split into
 * blocks; each block is rendered once into an image (with the game's lights,
 * antialiased, at exactly the screen's pixel density) and shown as one flat card.
 * That's one draw call per block instead of one or two per tile.
 *
 * Nothing else sits at the terrain's depth: scenery behind it (-340 and further)
 * and everything in front (props, monsters, players) draw normally around the
 * cards. While a block's image isn't ready, its tiles draw live as before, so
 * nothing ever pops in.
 */
export const TERRAIN = {
  /** Largest block image, in pixels per side (keeps memory down on big screens). */
  maxTexels: 1024,
  /** Block size limits, in tiles. */
  minTiles: 4,
  maxTiles: 10,
  /** Blocks to bake per frame: more when they're already on screen (drawn live until then), fewer ahead of you. */
  perFrameInView: 3,
  perFrameAhead: 1,
  /** Also bake blocks this far beyond the view (fraction of the view), so they're ready before you get there. */
  ahead: 0.5,
  /** Depth of the cards: in front of scenery (-340 and further), behind props and creatures (-145 and nearer). */
  z: -245,
};

interface Block {
  key: string;
  ix: number;
  iy: number;
  /** World rectangle. */
  x: number;
  y: number;
  w: number;
  h: number;
  rt: WebGLRenderTarget;
  card: Mesh;
  /** Baked and current. */
  ready: boolean;
  /** Nothing in it (open sky): no card at all. */
  empty: boolean;
  /** On screen this frame. */
  inView: boolean;
  seen: number;
}

export class TerrainCards {
  /** Pixels of the render per world pixel the blocks were made for. */
  private density = 0;
  /** Texels per block side, and world size per block side. */
  private texels = 0;
  private size = 0;
  private blocks = new Map<string, Block>();
  /** What the cards include (see ground()); after changing it, call redraw(). */
  opts: { bark?: Texture; ledges?: boolean; solids?: (name: string) => boolean } = {};
  private stale = false;
  /** Bake every card again (what they include changed). */
  redraw() {
    this.stale = true;
  }
  private mapVersion = -1;
  private frame = 0;
  // The bake: its own scene (same lights), a camera per block, a shared antialiased target.
  private bakeScene = new Scene();
  private bakeCam = new OrthographicCamera(0, 1, 0, -1, 1, 3000);
  private msaa?: WebGLRenderTarget;
  private copyScene = new Scene();
  private copyCam = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  /** Copies the antialiased bake into a block's image, as is. */
  private copyQuad = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ blending: NoBlending, depthTest: false, depthWrite: false, toneMapped: false }));
  private prevClear = new Color();
  private pool = new Map<string, { count: number; objects: Object3D[] }>();
  private cardGeo = new PlaneGeometry(1, 1);
  /** Bakes done since the last call (for the readout). */
  baked = 0;

  constructor(
    private gl: WebGLRenderer,
    private scene: Scene,
    lights: (s: Scene) => void,
  ) {
    lights(this.bakeScene);
    this.bakeCam.position.z = 1500;
    this.copyScene.add(this.copyQuad);
  }

  /** Snap a camera position to whole render pixels, so cards line up texel for pixel. */
  snap(v: number, density: number) {
    return Math.round(v * density) / density;
  }

  /**
   * Once per frame, before drawing. density: render pixels per world pixel.
   * Returns the world rectangles whose terrain isn't baked yet (draw those live).
   */
  update(map: TileMap, x: number, y: number, w: number, h: number, density: number) {
    this.frame++;
    if (this.stale) {
      this.stale = false;
      for (const b of this.blocks.values()) b.ready = false;
    }
    this.baked = 0;
    // A different pixel density (resize, quality step) means new blocks.
    if (Math.abs(density - this.density) > 1e-4) this.reset(density);
    // A gate or door changed tiles: those blocks are out of date.
    if (map.version !== this.mapVersion) {
      const since = this.mapVersion;
      this.mapVersion = map.version;
      if (since >= 0)
        for (const ch of map.changes)
          if (ch.v > since)
            for (const b of this.blocks.values())
              if (b.x < (ch.c1 + 2) * TS && b.x + b.w > (ch.c0 - 1) * TS) b.ready = false;
    }
    const S = this.size;
    const ax = w * TERRAIN.ahead;
    const ay = h * TERRAIN.ahead * 0.5;
    const range = (x0: number, x1: number, y0: number, y1: number) => ({
      i0: Math.floor(x0 / S),
      i1: Math.floor(x1 / S),
      j0: Math.max(0, Math.floor(y0 / S)),
      j1: Math.floor(y1 / S),
    });
    const view = range(x, x + w, y, y + h);
    const near = range(x - ax, x + w + ax, y - ay, y + h + ay);
    const missing: { x: number; y: number; w: number; h: number }[] = [];
    let inViewBudget = TERRAIN.perFrameInView;
    let aheadBudget = TERRAIN.perFrameAhead;
    const want: Block[] = [];
    for (let j = near.j0; j <= near.j1; j++)
      for (let i = near.i0; i <= near.i1; i++) {
        if (j * S > map.rows * TS || i * S > map.cols * TS || (i + 1) * S < 0) continue;
        const b = this.block(i, j);
        b.seen = this.frame;
        const inView = i >= view.i0 && i <= view.i1 && j >= view.j0 && j <= view.j1;
        b.card.visible = b.ready && !b.empty;
        b.inView = inView;
        if (!b.ready) {
          if (inView) missing.push({ x: b.x, y: b.y, w: b.w, h: b.h });
          want.push(b);
        }
      }
    // Bake what's on screen first, then what's coming.
    want.sort((a, b) => this.dist(a, x + w / 2, y + h / 2) - this.dist(b, x + w / 2, y + h / 2));
    for (const b of want) {
      if (b.inView ? inViewBudget-- <= 0 : aheadBudget-- <= 0) continue;
      this.bake(map, b);
      b.card.visible = !b.empty;
      const k = missing.findIndex((m) => m.x === b.x && m.y === b.y);
      if (k >= 0) missing.splice(k, 1);
    }
    // Forget blocks well out of range.
    for (const [key, b] of this.blocks)
      if (this.frame - b.seen > 120) {
        this.drop(b);
        this.blocks.delete(key);
      } else if (b.seen !== this.frame) b.card.visible = false;
    return missing;
  }

  /** Hide every card (baking switched off). */
  hide() {
    for (const b of this.blocks.values()) b.card.visible = false;
  }

  private dist(b: Block, cx: number, cy: number) {
    return Math.hypot(b.x + b.w / 2 - cx, b.y + b.h / 2 - cy);
  }

  private reset(density: number) {
    for (const b of this.blocks.values()) this.drop(b);
    this.blocks.clear();
    this.density = density;
    const tiles = Math.max(TERRAIN.minTiles, Math.min(TERRAIN.maxTiles, Math.floor(TERRAIN.maxTexels / density / TS)));
    // Blocks are a whole number of texels, so every card lines up with the pixel grid.
    this.texels = Math.round(tiles * TS * density);
    this.size = this.texels / density;
    this.msaa?.dispose();
    this.msaa = new WebGLRenderTarget(this.texels, this.texels, { samples: 4, colorSpace: SRGBColorSpace });
    const copy = this.copyQuad.material as MeshBasicMaterial;
    copy.map = this.msaa.texture;
    copy.needsUpdate = true;
  }

  private block(i: number, j: number): Block {
    const key = i + ',' + j;
    let b = this.blocks.get(key);
    if (b) return b;
    const S = this.size;
    const rt = new WebGLRenderTarget(this.texels, this.texels, { colorSpace: SRGBColorSpace, depthBuffer: false });
    const mat = new MeshBasicMaterial({
      map: rt.texture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      // The image is premultiplied (rendered over transparent): blend it as such.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    const card = new Mesh(this.cardGeo, mat);
    card.scale.set(S, S, 1);
    card.position.set(i * S + S / 2, -(j * S + S / 2), TERRAIN.z);
    card.visible = false;
    card.renderOrder = -10;
    this.scene.add(card);
    b = { key, ix: i, iy: j, x: i * S, y: j * S, w: S, h: S, rt, card, ready: false, empty: false, inView: false, seen: this.frame };
    this.blocks.set(key, b);
    return b;
  }

  private drop(b: Block) {
    b.rt.dispose();
    (b.card.material as MeshBasicMaterial).dispose();
    b.card.removeFromParent();
  }

  /** Same pooling as the live terrain, in the bake scene. */
  private place = (key: string, make: () => Object3D, x: number, y: number, z: number) => {
    let row = this.pool.get(key);
    if (!row) {
      row = { count: 0, objects: [] };
      this.pool.set(key, row);
    }
    let m = row.objects[row.count++];
    if (!m) {
      m = row.objects.length ? row.objects[0].clone() : make();
      row.objects.push(m);
      this.bakeScene.add(m);
    }
    m.visible = true;
    m.position.set(x, -y, z);
    return m;
  };

  private bake(map: TileMap, b: Block) {
    const gl = this.gl;
    for (const row of this.pool.values()) {
      row.count = 0;
      for (const o of row.objects) o.visible = false;
    }
    // Everything that can reach into this block: ground() already takes a tile
    // all round; grass, sprigs and flowers hang up to another tile above their
    // cell, and ledges are taken whole wherever they overlap.
    ground(map, this.place, b.x, b.y - TS, b.w, b.h + TS, this.opts);
    let placed = 0;
    for (const row of this.pool.values()) placed += row.count;
    b.ready = true;
    b.empty = placed === 0;
    if (b.empty) return;
    Object.assign(this.bakeCam, { left: b.x, right: b.x + b.w, top: -b.y, bottom: -b.y - b.h });
    this.bakeCam.updateProjectionMatrix();
    const prevColor = gl.getClearColor(this.prevClear);
    const prevAlpha = gl.getClearAlpha();
    const prevTarget = gl.getRenderTarget();
    gl.setClearColor(0x000000, 0);
    // Render antialiased, then resolve into the block's own (smaller) image.
    gl.setRenderTarget(this.msaa!);
    gl.clear();
    gl.render(this.bakeScene, this.bakeCam);
    gl.setRenderTarget(b.rt);
    gl.clear();
    gl.render(this.copyScene, this.copyCam);
    gl.setRenderTarget(prevTarget);
    gl.setClearColor(prevColor, prevAlpha);
    this.baked++;
  }
}
