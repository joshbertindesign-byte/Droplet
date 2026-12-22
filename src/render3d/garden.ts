import { graphics } from '../render/quality';
import { cover } from '../kits/sedge/cover.js';
import { backland, solidRects } from './depth';
import { KITS } from './kits';
import { Group, type InstancedMesh, type Material, Object3D, Vector3 } from 'three';
import { rainGarden } from '../../assets/Underleaf/water.js';
import { routes } from '../../assets/Underleaf/routes.js';
import { zones } from '../../assets/Underleaf/zones.js';
import type { TileMap } from '../sim/tiles';
import type { Entity } from '../sim/entity';
import { CAMERA, VIEW } from './camera';
import { layerOf, LAYERS, depthOnLayer, type LayerName } from './layers';
import { borders, borderDepth, seatBorder, planting, PlantView, placeBorder, type Plant } from './underleaf';
import { below, poolBounds } from './runoff';
import paths from './drips.json';

const creases: Record<string, number[][][]> = {
  ...paths, trailingVine: [[[0,0,4],[5,-77,14],[-9,-163,21]]],
};
type RoomBox = { x0: number; x1: number; y0: number; y1: number; style?: string };

/** Only the active room owns water buffers. Gate edits rebuild the landing points. */
export class Garden {
  readonly root = new Group();
  private homes: Plant[] = [];
  private fringe?: InstancedMesh;
  private rows: PlantView[] = [];
  private water = new Map<string, { layer: LayerName; bed?: Plant['bed']; batch: ReturnType<typeof rainGarden> }>();
  readonly version: number;
  constructor(map: TileMap, room: RoomBox, entities: Entity[]) {
    this.version = map.version;
    const { x0, y0, x1 } = room;
    const cave = room.style === 'cave';
    const floor = (x: number, y: number) => (below(map, x0 + x, y0 + y, true)?.y ?? y0 + y) - y0;
    const decks = solidRects(room, map);
    const land = cave ? [] : backland(room, map);
    const garden = (layer: LayerName, bed?: Plant['bed']) => {
      const key = bed ? `${layer}/${bed.near}/${bed.far}` : layer;
      let batch = this.water.get(key)?.batch;
      if (!batch) {
        batch = rainGarden(Infinity);
        this.water.set(key, { layer, bed, batch });
        this.root.add(batch.root);
      }
      return batch;
    };
    const track = (layer: LayerName, points: Vector3[], size: number, index: number, bed?: Plant['bed']) => {
      const tip = points[points.length - 1];
      if (tip.x < x0 || tip.x >= x1) return;
      const hit = below(map, tip.x, -tip.y);
      if (!hit || hit.y >= room.y1) return;
      const phase = Math.abs(Math.sin(tip.x * .011 + index * 2.4));
      garden(layer, bed).track(points, -hit.y, size, phase, 3.1 + phase + index * .42);
    };
    const source = (p: Plant) => {
      if (!creases[p.key]) return;
      const pivot = new Object3D();
      pivot.position.set(p.x, -p.y, 0);
      pivot.rotation.set(0, p.yaw, p.tilt ?? 0, 'YXZ');
      pivot.scale.setScalar(p.scale);
      pivot.updateMatrix();
      creases[p.key].forEach((route, i) => {
        const pts = route.map(a => new Vector3().fromArray(a).applyMatrix4(pivot.matrix));
        track(p.layer, pts, route.length > 3 ? 7 : 5, i, p.bed);
      });
    };
    for (const p of borders(cave, floor)) {
      p.x += x0;
      p.y += y0;
      if (p.anchor) {
        p.anchor.x += x0;
        p.anchor.y += y0;
      }
      if (!cave && !seatBorder(p, decks, land)) continue;
      const view = new PlantView(p);
      this.rows.push(view);
      this.root.add(view.obj);
      if (p.layer === 'scenery' || ['cascade','trailingVine'].includes(p.key)) source(p);
    }
    for (const e of entities) {
      if (e.kind !== 'decor' || e.x < x0 || e.x >= x1) continue;
      const p = planting(e);
      if (p && e.data.t === 'house') this.homes.push(p);
      if (p) source(p);
      else if (e.data.t === 'stal') source({ key: 'stal', x: e.x, y: e.y, scale: e.data.s ?? 1, yaw: 0, layer: layerOf(e) });
    }
    for (const l of map.ledges) {
      if (l.style !== 'island' || l.x < x0 || l.x >= x1) continue;
      for (const f of [.23,.71]) {
        const x = l.x + l.w * f;
        track('play', [new Vector3(x-6,-l.y-10,29), new Vector3(x,-l.y-23,24), new Vector3(x+4,-l.y-35,12)], 5.5, 0);
      }
    }
    // routes.js uses offsets from each reference camera. Resolve once into map space.
    zones.forEach(([cx, cy], i) => {
      if (cave !== (i >= 8)) return;
      const pool = (dx: number, y: number, z: number, w: number, d: number, k: number) => {
        const p = poolBounds(map, decks, x0 + Number(cx) + dx, y, z, w, d);
        if (p) garden('play').pool(p.x, -p.y, p.z, p.w, p.d, k);
      };
      routes({ pool }, i, () => y0 + Number(cy) - 220);
    });
    garden('play');
    if (!cave) garden('foreground');
    for (const { batch } of this.water.values()) batch.finish();
  }
  draw(time: number) {
    if (this.homes.length && !this.fringe && KITS.sedge) {
      const clumps = [];
      for (const p of this.homes) for (const side of [-1, 1]) for (let n = 0; n < 18; n++) {
        const a = n * 2.4;
        clumps.push({ x: p.x + side * (p.scale * 109 + Math.cos(a) * 32), y: -p.y,
          z: 78 + Math.sin(a) * 26, size: 26 + 12 * Math.sin(a * 3), type: n % 4, yaw: Math.cos(a) * .4 });
      }
      this.fringe = cover(KITS.sedge, clumps);
      this.root.add(this.fringe);
    }
    if (this.fringe) this.fringe.position.z = VIEW.D ? depthOnLayer('scenery', CAMERA.spread) : LAYERS.scenery.flatZ;
    const dressed = !VIEW.D || CAMERA.dressing;
    // Thin only repeated grass clumps. Keep landmarks, flowers and dripping vines.
    let grass = 0;
    for (const v of this.rows) {
      const thin = graphics.low && v.plant.key === 'sedge' && grass++ % 2 === 1;
      v.obj.visible = dressed && !thin;
      if (v.obj.visible) placeBorder(v);
    }
    for (const { layer, bed, batch } of this.water.values()) {
      batch.root.visible = layer === 'play' || layer === 'scenery' || dressed;
      batch.root.position.z = borderDepth(layer, bed);
      if (batch.root.visible) batch.update(time);
    }
  }
  // Moving foliage supplies world coordinates after the batch reset in draw().
  foregroundBead = (x: number, y: number, z: number, radius: number, stretch: number) => {
    const batch = this.water.get('foreground')?.batch;
    if (batch?.root.visible) batch.bead(x, y, z - batch.root.position.z, radius, stretch);
  };
  // Append to the same instanced water batch after the ambient drops are updated.
  spray = (x: number, y: number, radius: number, stretch: number) => {
    this.water.get('play')?.batch.bead(x, y, 22, radius, stretch);
  };
  dispose() {
    this.root.removeFromParent();
    if (this.fringe) {
      this.fringe.geometry.dispose();
      (this.fringe.material as Material).dispose();
      this.fringe.dispose();
    }
    for (const { batch } of this.water.values()) batch.dispose();
  }
}
