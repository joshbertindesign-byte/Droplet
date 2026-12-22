import type { Area, WorldDef } from '../content/types';
import { WORLD } from '../content/world';
import { stitchGrids, TS, type LedgeSpec } from '../sim/tiles';
import { TileMap } from '../sim/tiles';
import { World } from '../sim/world';
import { ALL_FEATURES } from './features';
import { canStandOn } from './pirate';
import { makePlayer } from './player';
import { addRegion } from './regions';
import { installFeatures, MARKERS, spawn, type ObjectSpec } from './registry';
import { questDefs } from './quests';
import { rooms } from './rooms';
import { zones } from './towns';

export { ALL_FEATURES };

export interface Game {
  world: World;
  playerId: number;
}

const isWorld = (d: Area | WorldDef): d is WorldDef => 'areas' in d;

/**
 * Builds a world from data (areas with their maps, zones and objects), with every
 * registered feature plugged in. A single area works too.
 */
export function createGame(seed = 1, def: Area | WorldDef = WORLD, cls = 'lucha'): Game {
  const wd: WorldDef = isWorld(def) ? def : { id: def.id, areas: [{ area: def, col: 0, row: 0 }] };
  const placed = wd.areas.map((p) => ({ ...p, ox: p.col * TS, oy: p.row * TS }));
  const shift = <T extends { x: number; y: number }>(o: T, ox: number, oy: number): T => ({ ...o, x: o.x + ox, y: o.y + oy });

  const ledges: LedgeSpec[] = placed.flatMap((p) => (p.area.ledges ?? []).map((l) => shift(l, p.ox, p.oy)));
  const grid = placed.length === 1 && !placed[0].col && !placed[0].row ? placed[0].area.grid : stitchGrids(placed.map((p) => ({ grid: p.area.grid, col: p.col, row: p.row })));
  const world = new World(new TileMap(grid, ledges), seed);
  installFeatures(world);
  world.standRule = canStandOn;
  questDefs(world).push(...(wd.quests ?? []));

  // Each area is a room.
  for (const p of placed) {
    const lines = p.area.grid.replace(/^\n/, '').replace(/\s+$/, '').split('\n');
    const cols = Math.max(...lines.map((l) => l.trimEnd().length));
    rooms(world).push({ id: p.area.id, name: p.area.name, x0: p.ox, y0: p.oy, x1: p.ox + cols * TS, y1: p.oy + lines.length * TS, style: p.area.style ?? 'outdoor' });
  }

  // Zones: towns are remembered; regions get burrows.
  for (const p of placed)
    for (const z0 of p.area.zones ?? []) {
      const nests = z0.nests?.map(band => band.map(([x, y]): [number, number] => [x + p.ox, y + p.oy]));
      const z = { ...z0, nests, x0: z0.x0 + p.ox, x1: z0.x1 + p.ox, y0: z0.y0 + p.oy, y1: z0.y1 + p.oy };
      zones(world).push(z);
      if (z.town || z.calm) continue;
      const roosts = world.map.ledges
        .filter((l) => l.style === 'island' && l.x >= z.x0 - 40 && l.x < z.x1 && l.y > z.y0 - 40 && l.y < z.y1)
        .map((l) => ({ x: l.x + l.w / 2, y: l.y + 36 }));
      // Keep ceiling perches in caves with too few islands for a full wave.
      if (roosts.length < (nests?.length ?? 1) * 2) {
        for (let x = z.x0 + 120; x < z.x1 - 120; x += 260) {
          const y = z.y0 + 80;
          if (!world.map.solid(Math.floor(x / TS), Math.floor((y - 24) / TS))) roosts.push({ x, y });
        }
      }
      addRegion(world, { nests, id: z.id, name: z.name, x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, types: z.types ?? ['zombie'], base: z.base ?? 2, toughness: z.toughness ?? 1, roosts });
    }

  // Things placed by the grid's marker characters, then by each area's object list.
  let start: { x: number; y: number } | undefined;
  const sa = placed.find((p) => p.area.id === wd.start?.area);
  if (sa && wd.start) start = { x: wd.start.x + sa.ox, y: wd.start.y + sa.oy };
  if (!start && placed[0].area.start) start = shift(placed[0].area.start, placed[0].ox, placed[0].oy);
  for (const m of world.map.markers) {
    if (m.ch === 'P') start ??= { x: m.x, y: m.y };
    else if (MARKERS[m.ch]) spawn(world, { kind: MARKERS[m.ch], x: m.x, y: m.y });
  }
  for (const p of placed) for (const o of p.area.objects ?? []) spawn(world, shiftObject(o, p.ox, p.oy));

  const pl = makePlayer(world, start?.x ?? 80, start?.y ?? 0, cls);
  pl.onGround = true;
  return { world, playerId: pl.id };
}

/** Moves an object (and any arena it carries) into world coordinates. */
function shiftObject(o: ObjectSpec, ox: number, oy: number): ObjectSpec {
  const out: ObjectSpec = { ...o, x: o.x + ox, y: o.y + oy };
  const a = o.arena as { x0: number; x1: number } | undefined;
  if (a) out.arena = { x0: a.x0 + ox, x1: a.x1 + ox };
  return out;
}
