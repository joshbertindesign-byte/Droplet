import type { QuestDef } from '../game/quests';
import type { ObjectSpec } from '../game/registry';
import type { LedgeSpec } from '../sim/tiles';

/**
 * A playable area, as data. The engine builds a world from this; nothing about a
 * particular map lives in code.
 */
export interface Area {
  id: string;
  name: string;
  /** Tile grid: '#' dirt, '%' stone, '^' spikes, '=' ledge, '.' air, other characters are markers. */
  grid: string;
  /** Extra one-way ledges in pixels: planks and floating islands. */
  ledges?: LedgeSpec[];
  /** Towns and monster regions. */
  zones?: ZoneDef[];
  /** Things to place: scenery, banks, altars, adventurers... ({ kind, x, y, ...settings }). */
  objects?: ObjectSpec[];
  /** Where a new player appears (otherwise the 'P' marker). */
  start?: { x: number; y: number };
  /** How it looks: 'outdoor' (sky and hills, the default) or 'cave'. */
  style?: string;
}

/**
 * A whole world: areas laid side by side in one map, each its own room (the camera
 * stays inside the room you're in). Doors in the areas' objects join them up.
 * Coordinates inside an area are its own; the engine shifts them into place.
 */
export interface WorldDef {
  id: string;
  areas: { area: Area; col: number; row: number }[];
  /** Where a new player appears: an area id and a spot in it (otherwise the first area's start). */
  start?: { area: string; x: number; y: number };
  /** The world's quests (see game/quests.ts). */
  quests?: QuestDef[];
}

/** Each elevation offers several possible nest locations in area pixels. */
export type NestBands = [number, number][][];

export interface ZoneDef {
  nests?: NestBands;
  id: string;
  name: string;
  /** Towns are safe: monsters stay out, and you respawn at the last one you stood in. */
  town?: boolean;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  /** Regions: monster types, weakest first. Unknown types fall back to zombies until they're ported. */
  types?: string[];
  /** Regions: burrows per cycle for one player. */
  base?: number;
  /** Regions: how tough its monsters are (1 = easiest). Independent of player level. */
  toughness?: number;
  /** A named place with no burrows (a boss's lair, a quiet corner). */
  calm?: boolean;
}
