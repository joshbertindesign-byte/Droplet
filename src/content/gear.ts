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

/**
 * Class hats: five levels per class, on their own ladder (not the three gear
 * tiers). Each level needs a higher adventurer level to wear. Everyone starts
 * with level 1 of every class; the rest come from chests and the workbench.
 * A hat is a look for now: what hats do isn't designed yet.
 *
 * To add a class's hats: a row in HATS (and their models: render3d/equipment.ts).
 * To add a sixth level: a row in HAT_LEVELS and a name in each class's row.
 */
export const HAT_LEVELS = [
  { level: 1, cost: [0, 0, 0] },
  { level: 5, cost: [20, 4, 0] },
  { level: 10, cost: [45, 12, 2] },
  { level: 15, cost: [75, 22, 6] },
  { level: 20, cost: [110, 34, 12] },
];

/** Each class's hats, level 1 first. */
export const HATS: Record<string, string[]> = {
  pirate: ['Deckhand kerchief', 'Lookout cap', 'Tide tricorn', 'Scarlet admiral', 'Crown of the fleet'],
  bee: ['Field straw', 'Daisy keeper', 'Clover bucket', 'Apiarist veil', 'Sunflower'],
  lucha: ['Canvas stripe', 'Green lightning', 'Red flame', 'Night jaguar', 'Sunbird'],
};

/** Which hat levels a chest can hold, by chest tier (wooden, silver, gold); one is picked at random. */
export const HAT_IN_CHEST = [
  [2, 2, 2, 3],
  [2, 3, 3, 4],
  [3, 4, 4, 5],
];

/** Boost names as players read them. */
export const BOOST_NAMES: Record<string, string> = { jump: 'jump height', speed: 'run speed', dash: 'dash length' };
