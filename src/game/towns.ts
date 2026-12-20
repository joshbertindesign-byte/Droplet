import type { ZoneDef } from '../content/types';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import type { Feature } from './registry';

/**
 * Towns and zone names.
 *
 * Towns are safe: monsters turn back at the edge, burrows and barrels don't appear
 * inside, and you respawn at the last town you stood in. Walking into a new zone
 * shows its name.
 */

export const zones = (w: World): ZoneDef[] => (w.state.zones ??= []);
export const zoneAt = (w: World, x: number, y: number) => zones(w).find((z) => x >= z.x0 && x < z.x1 && y >= z.y0 && y <= z.y1);
export const townAt = (w: World, x: number, y: number) => {
  const z = zoneAt(w, x, y);
  return z?.town ? z : undefined;
};

/** Should a monster at x stepping toward dir turn back? (It's in a town, or about to enter one.) */
export function monsterBlocked(w: World, m: Entity, dir: number): boolean {
  if (!dir) return false;
  return !!townAt(w, m.x + dir * 40, m.y - 10);
}

/** If a monster ended up inside a town, which way is out. */
export function wayOutOfTown(w: World, m: Entity): number {
  const t = townAt(w, m.x, m.y - 10);
  if (!t) return 0;
  return m.x - t.x0 < t.x1 - m.x ? -1 : 1;
}

function townSystem(w: World) {
  for (const p of w.ents) {
    if (p.kind !== 'player' || p.data.dead > 0) continue;
    const z = zoneAt(w, p.x, p.y - 10);
    if ((z?.id ?? '') !== (p.data.zoneId ?? '')) {
      p.data.zoneId = z?.id ?? '';
      if (z) w.emit({ t: 'float', x: p.x, y: p.y - 110, text: z.name, color: z.town ? 0x5fd08a : 0xffb86b, size: 26 });
    }
    // Respawn point: the last town floor you stood on.
    if (z?.town && p.onGround && p.ground?.floor) {
      p.data.spawnX = p.x;
      p.data.spawnY = p.y;
    }
  }
}

export const townsFeature: Feature = {
  name: 'towns',
  systems: [() => townSystem],
};
