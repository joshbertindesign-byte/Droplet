import type { Entity } from '../sim/entity';
import type { System, World } from '../sim/world';
import type { ZoneDef } from '../content/types';
import { COLORS, releaseHeld } from './combat';
import { zoneAt, zones } from './towns';

/**
 * A wooden crate. It has no behaviour of its own: the shared physics moves it,
 * and its flags let any class grab it, throw it, stand on it or knock it about.
 * This is the template for every future field object.
 */
export function makeCrate(w: World, x: number, y: number): Entity {
  return w.add('crate', x, y, {
    hw: 20,
    h: 40,
    mass: 2,
    groundFriction: 2400, // A 400 px/s shove slides just under one tile.
    bounce: 0.2,
    flags: { grabbable: true, standable: true, heavy: true, plug: true },
  });
}

interface CrateHome {
  zone: ZoneDef;
  x: number;
  y: number;
}

/** Bind authored crates after the map's room offsets have been applied.
 * Unzoned practice maps still use unrestricted crates. */
export function placeCrate(w: World, x: number, y: number) {
  const zone = zoneAt(w, x, y - 20);
  if (zone?.town || (!zone && zones(w).length)) return;
  const crate = makeCrate(w, x, y);
  if (zone) crate.data.home = { zone, x, y };
  return crate;
}

export function arenaCrates(): System {
  const pending: { home: CrateHome; at: number }[] = [];
  return w => {
    for (const c of w.ents) {
      if (c.kind !== 'crate' || c.gone || !c.data.home) continue;
      const home: CrateHome = c.data.home;
      // Follow the carrier's feet so lifting a crate overhead on a high
      // platform doesn't count as leaving the arena.
      const holder = w.get(c.heldBy);
      const x = holder ? holder.x : c.x;
      const y = holder ? holder.y - 10 : c.y - c.h / 2;
      if (zoneAt(w, x, y) === home.zone) continue;
      if (holder) releaseHeld(holder, c.id);
      c.gone = true;
      w.emit({ t: 'splat', x: c.x, y: c.y - c.h / 2, color: COLORS.wood, n: 12 });
      pending.push({ home, at: w.time + 3 });
    }
    // Keep the timer running even when everyone has left the room.
    while (pending.length && pending[0].at <= w.time + 1e-8) {
      const { home } = pending.shift()!;
      makeCrate(w, home.x, home.y).data.home = home;
    }
  };
}
