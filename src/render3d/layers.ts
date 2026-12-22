/**
 * Layers: every object in the world stands on one named layer, and the layer
 * decides how far behind the activity plane it is drawn and what it may do.
 *
 * | layer   | depth behind the path      | can be used | shows text       | what's on it                                      |
 * |---------|----------------------------|-------------|------------------|---------------------------------------------------|
 * | foreground | 430 in front           | no          | no               | rising trail foliage and its dew                  |
 * | play    | 0 (the activity plane)     | yes         | yes              | droplets, monsters, field objects, chests, ledges, monster nests (burrows) |
 * | path    | 40                         | yes         | yes, on it       | doors, bank, altar, workbench, hive               |
 * | props   | 80                         | no          | yes, on it       | signs, signposts, lamps, flags, fountain, fire    |
 * | scenery | 190                        | no          | no               | houses, trees, tents, tower, rocks, cave spires   |
 * | back    | the back rows (360–650)    | no          | no               | the room's dressing (depth.ts)                    |
 * | far     | the far row (1150–1550)    | no          | no               | the room's dressing, in the haze                  |
 *
 * Depths are in px at Scenery depth 1 (the Camera panel's setting scales them).
 * In the flat view they only order the drawing (`flatZ`).
 *
 * Rules:
 * - Anything a player uses (stands at, opens, plugs, crafts at) is on `play`
 *   or `path`: close enough that what you see is where you act.
 * - Text and labels belong to their object: on `path` and `props` they're
 *   drawn where the object really is, shrunk with its distance, so a sign's
 *   words sit on its board at any lens and angle. On `scenery`, `back` and
 *   `far` an object shows no text at all (a sign out there is just a sign).
 * - Houses are scenery only. Their roofs never carry actors.
 * - Monster nests (burrows) are on the action line: monsters come out where
 *   they fight, and you plug a burrow where you stand.
 * - Overlay drawings that mark the play plane itself (the hive's ring, and a
 *   burrow's seal ring and threads if a map moves one back) stay on the play
 *   plane; only their object moves back (`OVERLAY_STAYS`).
 *
 * Every kind of thing has a default layer (by kind, and by type for
 * scenery); a placed object can name its own (`layer` in the map data), and the
 * rules above follow from whichever it's on.
 */
export type LayerName = 'foreground' | 'play' | 'path' | 'props' | 'scenery' | 'back' | 'far';

export interface Layer {
  /** Px behind the activity plane in perspective (at Scenery depth 1). */
  depth: number;
  /** Its drawing order in the flat view (z). */
  flatZ: number;
  /** Things on it can be used by players. */
  use: boolean;
  /** Things on it may show text and labels. */
  text: boolean;
}

export const LAYERS: Record<LayerName, Layer> = {
  foreground: { depth: -430, flatZ: 180, use: false, text: false },
  play: { depth: 0, flatZ: 40, use: true, text: true },
  path: { depth: 40, flatZ: -145, use: true, text: true },
  props: { depth: 80, flatZ: -340, use: false, text: true },
  scenery: { depth: 190, flatZ: -480, use: false, text: false },
  // The middle of the dressing's rows (DEPTH.nearRow and DEPTH.farRow in depth.ts; a test keeps them in step).
  back: { depth: 505, flatZ: -600, use: false, text: false },
  far: { depth: 1350, flatZ: -700, use: false, text: false },
};
export const LAYER_NAMES = Object.keys(LAYERS) as LayerName[];

/** Layers by kind of thing (anything not listed is on the play plane). */
export const KIND_LAYER: Record<string, LayerName> = {
  door: 'path',
  bank: 'path',
  altar: 'path',
  bench: 'path',
  hive: 'path',
};
/** Scenery (kind 'decor') by its type (anything not listed is scenery). */
export const DECOR_LAYER: Record<string, LayerName> = {
  frond: 'foreground',
  sign: 'props',
  post: 'props',
  lamp: 'props',
  flag: 'props',
  fountain: 'props',
  fire: 'props',
  cavedoor: 'path',
  pedestal: 'path',
  house: 'scenery',
  tree: 'scenery',
  tent: 'scenery',
  tower: 'scenery',
  rock: 'scenery',
  stal: 'scenery',
  cryst: 'scenery',
};
/** Kinds whose 2D overlay marks the play plane too (rings, threads): it stays put. */
export const OVERLAY_STAYS = new Set(['hive', 'burrow']);

/** The layer an object is on: its own (map data `layer`), else its kind's or type's. */
export function layerOf(e: { kind: string; data: Record<string, any> }): LayerName {
  const own = e.data?.layer;
  if (own && own in LAYERS) return own as LayerName;
  if (e.kind === 'decor') return DECOR_LAYER[e.data.t] ?? 'scenery';
  return KIND_LAYER[e.kind] ?? 'play';
}

/** Where an object on this layer is in perspective (z, negative is behind), at a Scenery depth. */
export const depthOnLayer = (layer: LayerName, spread: number) => -LAYERS[layer].depth * spread;
