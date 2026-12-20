import type { Area } from '../content/types';
import { OVERWORLD } from '../content/overworld';
import { TileMap } from '../sim/tiles';
import { World } from '../sim/world';
import { ALL_FEATURES } from './features';
import { canStandOn } from './pirate';
import { makePlayer } from './player';
import { addRegion } from './regions';
import { installFeatures, MARKERS, spawn } from './registry';
import { zones } from './towns';

export { ALL_FEATURES };

export interface Game {
  world: World;
  playerId: number;
}

/**
 * Builds a world from an area (map, zones and objects, all data), with every
 * registered feature plugged in.
 */
export function createGame(seed = 1, area: Area = OVERWORLD): Game {
  const world = new World(new TileMap(area.grid, area.ledges), seed);
  installFeatures(world);
  world.standRule = canStandOn;

  // Zones: towns are remembered; regions get burrows.
  for (const z of area.zones ?? []) {
    zones(world).push(z);
    if (z.town) continue;
    const roosts = world.map.ledges
      .filter((l) => l.style === 'island' && l.x >= z.x0 - 40 && l.x < z.x1 && l.y > z.y0 - 40 && l.y < z.y1)
      .map((l) => ({ x: l.x + l.w / 2, y: l.y + 36 }));
    if (!roosts.length) for (let x = z.x0 + 120; x < z.x1 - 120; x += 260) roosts.push({ x, y: z.y0 + 40 });
    addRegion(world, { id: z.id, name: z.name, x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, types: z.types ?? ['zombie'], base: z.base ?? 2, toughness: z.toughness ?? 1, roosts });
  }

  // Things placed by the grid's marker characters, then by the area's object list.
  let start = area.start;
  for (const m of world.map.markers) {
    if (m.ch === 'P') start ??= { x: m.x, y: m.y };
    else if (MARKERS[m.ch]) spawn(world, { kind: MARKERS[m.ch], x: m.x, y: m.y });
  }
  for (const o of area.objects ?? []) spawn(world, o);

  const p = makePlayer(world, start?.x ?? 80, start?.y ?? 0);
  p.onGround = true;
  return { world, playerId: p.id };
}
