import type { Entity } from '../sim/entity';
import type { Item } from './loot';

/**
 * Generic equipment boosts (a placeholder until the equipment screen exists).
 *
 * Equipment gives mild boosts to any class: jump, speed, range... Every boost has
 * a cap, so gear is about choosing which boosts you want, never about growing them
 * forever. For now, equipment with boosts is worn as soon as you pick it up.
 */
export const BOOST_CAPS: Record<string, number> = { jump: 40, speed: 30, range: 40 };

const worn = (p: Entity): Item[] => (p.data.worn ??= []);

export function wear(p: Entity, item: Item) {
  if (!worn(p).includes(item)) worn(p).push(item);
}

/** A player's total boost of one kind, from everything they wear, up to its cap. */
export function boost(p: Entity, stat: string): number {
  let n = 0;
  for (const it of worn(p)) n += it.boosts?.[stat] ?? 0;
  return Math.min(n, BOOST_CAPS[stat] ?? 0);
}
