import { SPIKE, TS } from '../sim/tiles';
import type { World } from '../sim/world';
import { hurtPlayer } from './player';
import type { Feature } from './registry';

/**
 * Spike walls ('^' tiles). Each tile's thorns come out for about 3 s in every 6,
 * on its own timer, with a flash of warning first. Touching an extended side hurts;
 * a monster slammed into a spike wall takes much more damage than into a plain wall
 * (that's in combat.ts).
 */
export const SPIKE_CYCLE = 6;

/** 0 (in) .. 1 (fully out) for the spike tile at (c, r) at time t. */
export function spikeOut(c: number, r: number, t: number): number {
  const k = (t + ((c * 7 + r * 3) % 6)) % SPIKE_CYCLE;
  return k < 0.35 ? k / 0.35 : k < 3 ? 1 : k < 3.35 ? 1 - (k - 3) / 0.35 : 0;
}
/** True in the moment before the thorns come out. */
export const spikeWarning = (c: number, r: number, t: number) => (t + ((c * 7 + r * 3) % 6)) % SPIKE_CYCLE > 5.2;

function spikeSystem(w: World) {
  for (const p of w.ents) {
    if (p.kind !== 'player' || p.data.dead > 0 || p.data.inv > 0) continue;
    const r0 = Math.floor((p.y - p.h) / TS);
    const r1 = Math.floor((p.y - 1) / TS);
    for (const side of [-1, 1]) {
      const c = Math.floor((p.x + side * (p.hw + 2)) / TS);
      for (let r = r0; r <= r1; r++)
        if (w.map.tile(c, r) === SPIKE && !w.map.solid(c - side, r) && spikeOut(c, r, w.time) > 0.7) {
          hurtPlayer(w, p, 10, -side, 380, 380, 0.3);
          return;
        }
    }
  }
}

export const spikesFeature: Feature = {
  name: 'spikes',
  systems: [() => spikeSystem],
};
