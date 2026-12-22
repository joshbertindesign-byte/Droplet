import { Group, Mesh, type PerspectiveCamera } from 'three';
import type { Entity } from '../sim/entity';
import { Rng } from '../sim/math';
import { TS, type Surface, type TileMap } from '../sim/tiles';
import { CAMERA } from './camera';
import { depthOnLayer } from './layers';
import { FrondDew, type Bead } from './frondDew';
import { frondModels } from './fronds';
import { leafPaint } from './leafPlatforms';

const smooth = (t: number) => t*t*(3-2*t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Project the tip of a patch into the bottom margin, independently of the
 * floor's world Y. The floor controls which patches can rise, not their height. */
export class Foreground {
  readonly group = new Group();
  private models = frondModels.map(make => make());
  private patches: { mesh: Mesh; x: number; kind: number; size: number; depth: number; dew: FrondDew }[] = [];
  private run?: Surface;
  private version = -1;
  private lift = 0;
  private slope = NaN;
  private tips: number[] = [];

  private place(map: TileMap, run: Surface) {
    this.group.clear();
    this.patches.length = 0;
    this.run = run;
    this.version = map.version;
    const rng = new Rng(run.x * 7919 + run.y * 43 + 17);
    const count = Math.max(1, Math.round(run.w/350));
    let kind = Math.floor(rng.next()*this.models.length);
    for (let i=0; i<count; i++) {
      const x = run.x + run.w * (i + rng.range(.32,.68)) / count;
      const tile = map.tile(Math.floor(x/TS), Math.floor(run.y/TS));
      if (tile !== 1 && tile !== 3) continue; // no gates, spikes or cave walls
      const stone = tile === 3;
      if (stone && i%2) continue;
      kind = stone ? 0 : (kind + (rng.chance(.6) ? 1 : 2)) % this.models.length;
      const mesh = new Mesh(this.models[kind], leafPaint);
      mesh.scale.x = rng.chance(.5) ? 1 : -1;
      this.patches.push({mesh, x, kind, size: rng.range(.78,1)*(stone ? .72 : 1), depth: rng.range(.82,1.18), dew: new FrondDew(kind, Math.round(x))});
      this.group.add(mesh);
    }
  }

  drawDew(dt: number, bead: Bead) {
    if (!this.group.visible) return;
    for (const { mesh, dew } of this.patches) {
      if (mesh.visible) dew.draw(mesh, dt, bead);
    }
  }

  update(map: TileMap, player: Entity | undefined, camera: PerspectiveCamera,
    bottom: number, width: number, height: number, dt: number) {
    if (!player) { this.lift = 0; this.group.visible = false; return; }
    const floor = player.onGround && !player.data.dead ? player.ground : null;
    const next = floor?.floor && !floor.ent && floor.w >= 360 ? floor : undefined;
    // Retract the old row before reusing the bottom edge at a new elevation.
    if (next && !this.lift && (this.run !== next || this.version !== map.version)) this.place(map, next);
    const rising = next && this.run === next && this.version === map.version;
    this.lift = clamp(this.lift + Math.min(dt,.1) * (rising ? 1/.52 : -1/.20));
    this.group.visible = this.lift > 0;
    if (!this.group.visible || !this.run) return;

    const D = camera.position.z;
    // The lens uses an off-axis frustum. On the bottom ray, moving +z
    // raises y by slope*z. Cache each model's highest point above that ray.
    const slope = (camera.position.y + bottom) / D;
    if (!Number.isFinite(this.slope) || Math.abs(slope-this.slope) > .0001) {
      this.slope = slope;
      this.tips = this.models.map(g => {
        const p = g.attributes.position;
        let tip = -Infinity;
        for (let i=0; i<p.count; i++) tip = Math.max(tip, p.getY(i)-slope*p.getZ(i));
        return tip;
      });
    }
    const clearance = Math.max(0, bottom - Math.max(this.run.y, player.y) - 60);
    const layerZ = depthOnLayer('foreground', CAMERA.spread);
    for (const patch of this.patches) {
      const { mesh, x, size, kind } = patch;
      // Stay ahead of the deck without approaching the near clip at wide FOV.
      const z = Math.min(600, D*.40, Math.max(CAMERA.front+40, layerZ*patch.depth));
      const k = 1-z/D;
      const edge = Math.abs(x-camera.position.x) / (width*k*.5);
      mesh.visible = edge < 1.55 && clearance > 0;
      if (!mesh.visible) continue;
      const scale = 1.85*Math.min(height/540, width/710, 1.2)*size*k;
      // Low in the middle, taller at the sides. The final 20 px of travel
      // are below the crop, keeping tips hidden until the lift is underway.
      const heightLimit = height * (.105 + .10*smooth(clamp((edge-.12)/.69)));
      const rise = Math.min(clearance, heightLimit*size, 64*scale/k);
      const exposed = (rise+20)*smooth(this.lift)-20;
      mesh.position.set(x, -bottom+slope*z - this.tips[kind]*scale + exposed*k, z);
      mesh.scale.set(Math.sign(mesh.scale.x)*scale,scale,scale);
    }
  }
}
