import type { Entity } from '../sim/entity';
import { TILE_TYPES, TS } from '../sim/tiles';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import { ON_TRAVEL, type Feature } from './registry';

/**
 * Rooms, doors, gates and world flags.
 *
 * A world is made of areas laid side by side in one map (the overworld, the cave,
 * any dungeon added later). Each area is a room: the camera stays inside the room
 * you're in, and each room has its own look.
 *
 * Doors join rooms: F at a door takes you to the door it leads to. A door can need
 * a world flag before it opens ("sealed" until then).
 *
 * Gates are patches of gate tiles ('+' in a grid) that vanish when their world
 * flag is set. Flags are set by quests (or anything else), and they're world-wide:
 * a gate opened by one player is open for everyone.
 *
 * Level data:
 *   { kind: 'door', id, to, needs?, sealed?, look? }   F here goes to door `to`
 *   { kind: 'gate', flag, x, y, w, h }                 gate tiles in this box open on `flag`
 */
export interface Room {
  id: string;
  name: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  style: string;
}

export const rooms = (w: World): Room[] => (w.state.rooms ??= []);
export const roomAt = (w: World, x: number, y: number): Room | undefined => rooms(w).find((r) => x >= r.x0 && x < r.x1 && y >= r.y0 - 400 && y < r.y1);

// ---------------------------------------------------------------- flags

export const flags = (w: World): Record<string, boolean> => (w.state.flags ??= {});
export const hasFlag = (w: World, f: string | undefined) => !f || !!flags(w)[f];
export function setFlag(w: World, f: string) {
  flags(w)[f] = true;
}

// ---------------------------------------------------------------- doors

const DOOR_REACH = { x: 46, y: 50 };
export const nearDoor = (w: World, p: Entity) => w.ents.find((d) => d.kind === 'door' && Math.abs(p.x - d.x) < DOOR_REACH.x && Math.abs(p.y - d.y) < DOOR_REACH.y);
const doorById = (w: World, id: string) => w.ents.find((d) => d.kind === 'door' && d.data.id === id);

/** Take a player through a door to wherever it leads (if it's open). */
export function useDoor(w: World, p: Entity, door: Entity): boolean {
  if (!hasFlag(w, door.data.needs)) {
    w.emit({ t: 'float', x: p.x, y: p.y - 90, text: door.data.sealed ?? 'Sealed.', color: COLORS.grey, size: 14 });
    return true;
  }
  const to = doorById(w, door.data.to);
  if (!to) return false;
  for (const f of ON_TRAVEL) f(w, p);
  p.x = p.px = to.x;
  p.y = p.py = to.y;
  p.vx = p.vy = 0;
  p.onGround = false;
  p.ground = null;
  w.emit({ t: 'travel', player: p.id });
  return true;
}

export function doorPrompt(w: World, p: Entity): string {
  const d = nearDoor(w, p);
  if (!d) return '';
  return hasFlag(w, d.data.needs) ? `F ${d.data.label ?? 'go through'}` : 'F look at the door';
}

// ---------------------------------------------------------------- gates

interface Gate {
  flag: string;
  cells: [number, number][];
  open: boolean;
}
export const gates = (w: World): Gate[] => (w.state.gates ??= []);
const GATE = TILE_TYPES['+'].id;

function gateSystem(w: World) {
  for (const g of gates(w)) {
    if (g.open || !hasFlag(w, g.flag)) continue;
    g.open = true;
    w.map.setTiles(g.cells, 0);
    const [c, r] = g.cells[0];
    w.emit({ t: 'splat', x: (c + 1.5) * TS, y: (r + 1) * TS, color: 0x7a5230, n: 18 });
    w.emit({ t: 'shake', s: 0.15 });
  }
}

export const roomsFeature: Feature = {
  name: 'rooms',
  spawners: {
    door: (w, s) =>
      w.add('door', s.x, s.y, {
        hw: 30,
        h: 80,
        flags: { noPhysics: true },
        data: { id: s.id, to: s.to, needs: s.needs, sealed: s.sealed, label: s.label, look: s.look ?? 'cave' },
      }),
    gate: (w, s) => {
      const box = { x0: s.x, y0: s.y, x1: s.x + Number(s.w), y1: s.y + Number(s.h) };
      const cells: [number, number][] = [];
      for (let r = Math.floor(box.y0 / TS); r < Math.ceil(box.y1 / TS); r++)
        for (let c = Math.floor(box.x0 / TS); c < Math.ceil(box.x1 / TS); c++) if (w.map.tile(c, r) === GATE) cells.push([c, r]);
      gates(w).push({ flag: String(s.flag), cells, open: false });
    },
  },
  behaviors: { door: { update() {} } },
  systems: [() => gateSystem],
  use: {
    priority: 90,
    act: (w, p) => {
      const d = nearDoor(w, p);
      return !!d && useDoor(w, p, d);
    },
    prompt: doorPrompt,
  },
};
