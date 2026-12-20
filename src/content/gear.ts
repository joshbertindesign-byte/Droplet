/**
 * Gear tables: what crafting makes and what chests hold. Edit freely; the engine
 * (game/gear.ts, game/crafting.ts) reads these.
 *
 * Two kinds of gear, both gated by adventurer level:
 *   adventure gear  any class; mild boosts, each capped (back, ear and feet slots)
 *   class gear      one class; a hat and the attachments that go on the class's
 *                   weapon (its slots are listed by each class)
 */

/** Gear tiers: name, adventurer level needed, and the ingredients to craft one (common, uncommon, rare). */
export const GEAR_TIERS = [
  { name: 'Plain', level: 1, cost: [12, 0, 0] },
  { name: 'Fine', level: 5, cost: [30, 6, 0] },
  { name: 'Grand', level: 10, cost: [60, 15, 4] },
];

/** Adventure gear slots: what goes there and which boost it gives, by tier. */
export const ADVENTURE_SLOTS: Record<string, { noun: string; boost: string; amount: number[] }> = {
  back: { noun: 'cape', boost: 'jump', amount: [8, 15, 22] },
  ear: { noun: 'earring', boost: 'dash', amount: [6, 12, 18] },
  feet: { noun: 'boots', boost: 'speed', amount: [8, 14, 20] },
};

/** Boost names as players read them. */
export const BOOST_NAMES: Record<string, string> = { jump: 'jump height', speed: 'run speed', dash: 'dash length' };
