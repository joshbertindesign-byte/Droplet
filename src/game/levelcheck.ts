import type { Surface, TileMap } from '../sim/tiles';

/**
 * Checks a level's walkable surfaces: every one can be reached with a normal jump
 * (a step up of at most REACH_RISE; a full jump rises 125 px), and from every one
 * you can get back carrying a chest (steps up of at most MAX_RISE; a carrying jump
 * rises 110 px). Gaps up to MAX_GAP_UP can be jumped going up, and wider ones
 * dropping down. Used by the tests, so an edit that strands a spot fails.
 */
export const MAX_RISE = 80;
export const REACH_RISE = 120;
const MAX_GAP_UP = 120;
const MAX_GAP_DOWN = 160;

const gap = (a: Surface, b: Surface) => Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);

export function canStep(a: Surface, b: Surface, rise = MAX_RISE): boolean {
  const g = gap(a, b);
  if (b.y >= a.y) return g <= MAX_GAP_DOWN;
  return a.y - b.y <= rise && g <= MAX_GAP_UP;
}

/** The walkable surface right under a spot (a door, a start point). */
export const surfaceUnder = (map: TileMap, x: number, y: number) =>
  map.surfaces.filter((s) => s.w > 0 && x >= s.x && x <= s.x + s.w && s.y >= y - 4).sort((a, b) => a.y - b.y)[0];

/**
 * Surfaces that can't be reached from `start` (jumping freely), or from which you
 * can't get back to it carrying a chest. `links` are doors: pairs of spots you can
 * go between both ways.
 */
export function strandedSurfaces(
  map: TileMap,
  start: Surface,
  reachRise = REACH_RISE,
  backRise = MAX_RISE,
  links: [{ x: number; y: number }, { x: number; y: number }][] = [],
): { unreachable: Surface[]; trapped: Surface[] } {
  const all = map.surfaces.filter((s) => s.w > 0 && s.y > 0); // nothing stands on the map's top edge
  const linked = new Map<Surface, Surface[]>();
  for (const [a, b] of links) {
    const sa = surfaceUnder(map, a.x, a.y);
    const sb = surfaceUnder(map, b.x, b.y);
    if (!sa || !sb) continue;
    linked.set(sa, [...(linked.get(sa) ?? []), sb]);
    linked.set(sb, [...(linked.get(sb) ?? []), sa]);
  }
  const walk = (from: Surface, forward: boolean) => {
    const rise = forward ? reachRise : backRise;
    const seen = new Set<Surface>([from]);
    const queue = [from];
    while (queue.length) {
      const s = queue.pop()!;
      for (const o of linked.get(s) ?? [])
        if (!seen.has(o)) {
          seen.add(o);
          queue.push(o);
        }
      for (const o of all) if (!seen.has(o) && (forward ? canStep(s, o, rise) : canStep(o, s, rise))) {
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
