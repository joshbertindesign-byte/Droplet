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
  /** Extra one-way ledges in pixels: planks, floating islands, and roofs you can stand on. */
  ledges?: LedgeSpec[];
  /** Towns and monster regions. */
  zones?: ZoneDef[];
  /** Things to place: scenery, banks, altars, adventurers... ({ kind, x, y, ...settings }). */
  objects?: ObjectSpec[];
  /** Where a new player appears (otherwise the 'P' marker). */
  start?: { x: number; y: number };
}

export interface ZoneDef {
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
}
