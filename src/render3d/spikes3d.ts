import { Group, type Mesh, type Material, type Object3D } from 'three';
import { SPIKE, TILE_BY_ID, TS, type TileMap } from '../sim/tiles';
import { spikeOut, spikeWarning } from '../game/spikes';
import { bind } from '../kits/briar/drive.js';
import { MODELS, request } from './models';

/** The two spike models (the Briar kit): thorns on earth, steel on stone. */
export const SPIKE_MODELS = ['Briar.Briar', 'Briar.Frost'];

/**
 * Wall spikes (the Briar kit): a pair of thorns on every exposed side of a
 * spike tile, sliding out on the tile's own timer (game/spikes.ts) with the
 * warning glow before. Thorns on earth, steel on stone, as the 2D spikes chose.
 * They sit on the activity plane in both views. In perspective, where the
 * ground runs on in front of the activity plane, a second pair sits at the
 * ground's front edge, so the spikes read from either side however much
 * ground is in front of them. Drawing only: what hurts is the simulation's
 * wall contact, unchanged.
 */
export class WallSpikes {
  readonly group = new Group();
  private items: { c: number; r: number; obj: Object3D; update: (e: number, warning: boolean, t: number) => void }[] = [];
  private version = -1;
  private front = 0;

  /** True once the models are in and placed (the 2D spikes then stand down). */
  get active() {
    return this.items.length > 0 || (this.version >= 0 && this.ready());
  }

  private ready = () => SPIKE_MODELS.every((n) => MODELS[n]);

  /**
   * Once a frame: (re)build for the room if needed, then animate the ones near
   * the view. front: how far the ground runs in front of the activity plane (0 in the flat view).
   */
  update(map: TileMap, x0: number, y0: number, x1: number, y1: number, t: number, front = 0) {
    if (!this.ready()) {
      // Fetch the models once spikes are within a couple of screens.
      const w = x1 - x0;
      const h = y1 - y0;
      if (this.near(map, x0 - 2 * w, y0 - 2 * h, x1 + 2 * w, y1 + 2 * h)) SPIKE_MODELS.forEach((n) => request(n));
      return;
    }
    if (map.version !== this.version || front !== this.front) this.build(map, front);
    for (const s of this.items) {
      const x = s.c * TS;
      const y = s.r * TS;
      const near = x > x0 - 80 && x < x1 + 80 && y > y0 - 80 && y < y1 + 80;
      s.obj.visible = near;
      if (near) s.update(spikeOut(s.c, s.r, t), spikeWarning(s.c, s.r, t), t);
    }
  }

  private spikeTiles?: { x: number; y: number }[];
  private near(map: TileMap, x0: number, y0: number, x1: number, y1: number) {
    if (!this.spikeTiles) {
      this.spikeTiles = [];
      for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) if (map.tile(c, r) === SPIKE) this.spikeTiles.push({ x: c * TS, y: r * TS });
    }
    return this.spikeTiles.some((s) => s.x > x0 && s.x < x1 && s.y > y0 && s.y < y1);
  }

  private build(map: TileMap, front: number) {
    this.clear();
    this.version = map.version;
    this.front = front;
    // On the activity plane, and at the ground's front edge when there's ground in front.
    const rows = front > 30 ? [0, front - 14] : [0];
    for (let r = 0; r < map.rows; r++)
      for (let c = 0; c < map.cols; c++) {
        if (map.tile(c, r) !== SPIKE) continue;
        let rr = r + 1;
        while (map.tile(c, rr) === SPIKE) rr++;
        const thorn = (TILE_BY_ID[map.tile(c, rr)]?.name ?? 'dirt') !== 'stone';
        for (const side of [-1, 1]) {
          if (map.solid(c + side, r)) continue;
          for (const z of rows) {
            const obj = MODELS[thorn ? 'Briar.Briar' : 'Briar.Frost'].scene.clone(true);
            obj.position.set((c + (side > 0 ? 1 : 0)) * TS, -(r + 0.5) * TS, z);
            obj.rotation.y = side < 0 ? Math.PI : 0;
            this.group.add(obj);
            this.items.push({ c, r, obj, update: bind(obj, !thorn) });
          }
        }
      }
  }

  private clear() {
    for (const s of this.items) {
      s.obj.removeFromParent();
      // bind() gave each copy its own blade and signal materials.
      s.obj.traverse((o) => {
        const m = o as Mesh;
        if (m.isMesh && (m.name === 'Blades' || m.name === 'Signal')) (m.material as Material).dispose();
      });
    }
    this.items = [];
  }
}
