import { backOf, isShelf, type SolidRect } from './depth';
import { type TileMap } from '../sim/tiles';

/** First actual top below the source, including one-way platforms for falling water. */
export function below(map: TileMap, x: number, y: number, groundOnly = false) {
  let best;
  for (const surface of map.surfaces) {
    if (groundOnly && !surface.floor) continue;
    if (x < surface.x || x >= surface.x + surface.w || surface.y < y) continue;
    if (!best || surface.y < best.y) best = surface;
  }
  return best;
}

/** Constrain the entire painted quad to a continuous strip of the same terrain. */
export function poolBounds(map: TileMap, decks: SolidRect[], x: number, y: number, z: number, w: number, d: number) {
  const s = below(map, x, y, true);
  if (!s || s.y > y + 480) return;
  const deck = decks.find(rect => !rect.spike && rect.top === s.y && x >= rect.x0 && x < rect.x1);
  if (!deck) return;
  const a = Math.max(deck.x0 + 5, x - w / 2);
  const b = Math.min(deck.x1 - 5, x + w / 2);
  const back = isShelf(deck) ? 80 : backOf(deck.kind);
  const near = Math.min(-5, z + d / 2), far = Math.max(-back + 5, z - d / 2);
  if (b - a < 30 || near - far < 20) return;
  return { x: (a + b) / 2, y: s.y, z: (near + far) / 2, w: b - a, d: near - far };
}
