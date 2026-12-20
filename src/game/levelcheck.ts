import type { Surface, TileMap } from '../sim/tiles';

/**
 * Checks a level's walkable surfaces can all be reached and left again on foot,
 * even while carrying a chest. A step up of at most MAX_RISE is allowed (a full
 * jump rises 125 px, 110 px carrying), across a gap of at most MAX_GAP_UP; dropping
 * down can cross a wider gap. Used by the tests, so an edit that strands a spot fails.
 */
export const MAX_RISE = 80;
const MAX_GAP_UP = 120;
const MAX_GAP_DOWN = 160;

const gap = (a: Surface, b: Surface) => Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);

export function canStep(a: Surface, b: Surface): boolean {
  const g = gap(a, b);
  if (b.y >= a.y) return g <= MAX_GAP_DOWN;
  return a.y - b.y <= MAX_RISE && g <= MAX_GAP_UP;
}

/** Surfaces that can't be reached from `start`, or from which you can't get back. */
export function strandedSurfaces(map: TileMap, start: Surface): { unreachable: Surface[]; trapped: Surface[] } {
  const all = map.surfaces;
  const walk = (from: Surface, forward: boolean) => {
    const seen = new Set<Surface>([from]);
    const queue = [from];
    while (queue.length) {
      const s = queue.pop()!;
      for (const o of all) if (!seen.has(o) && (forward ? canStep(s, o) : canStep(o, s))) {
        seen.add(o);
        queue.push(o);
      }
    }
    return seen;
  };
  const there = walk(start, true);
  const back = walk(start, false);
  return { unreachable: all.filter((s) => !there.has(s)), trapped: all.filter((s) => there.has(s) && !back.has(s)) };
}
