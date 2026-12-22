import { Group, type Mesh } from 'three';
import { arenaBorders } from '../game/regions';
import { TS } from '../sim/tiles';
import type { World } from '../sim/world';

export const PENNON = 'Pennon.pennon';

/** A solid cliff can cover the shaft. Inset only the art, never the region bounds. */
export function flagPlacements(w: World) {
  return arenaBorders(w).map(border => {
    const { x, y, dir } = border;
    const wall = w.map.solid(Math.floor((x - dir) / TS), Math.floor((y - 1) / TS));
    return { ...border, x: wall ? x + dir * 18 : x };
  });
}

/** Share one mesh and atlas across the arena edges. Each copy has its own wind phase. */
export class ArenaFlags {
  readonly group = new Group();
  private readonly flags: Mesh[] = [];

  constructor(w: World, source: Mesh) {
    for (const { x, y, dir } of flagPlacements(w)) {
      const flag = source.clone();
      flag.position.set(x, -y, -12);
      flag.scale.x = dir;
      this.group.add(flag);
      this.flags.push(flag);
    }
  }

  update(time: number) {
    for (const flag of this.flags) {
      const { x, y } = flag.position;
      const phase = time * 3.2 + x * .019 + y * .01;
      const wind = .64 + .25 * Math.sin(time * 1.6 + x * .007);
      const weights = flag.morphTargetInfluences!;
      weights[0] = wind * Math.cos(phase);
      weights[1] = wind * Math.sin(phase);
    }
  }
}
