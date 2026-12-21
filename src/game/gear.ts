import { ADVENTURE_SLOTS, BOOST_NAMES, GEAR_TIERS, HAT_IN_CHEST, HAT_LEVELS, HATS } from '../content/gear';
import type { Entity } from '../sim/entity';
import type { Rng } from '../sim/math';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import { levelGate } from './levels';
import type { Item } from './loot';
import { CLASSES, type Feature } from './registry';

/**
 * Gear: what a player wears, and the boosts it gives.
 *
 * Adventure gear (any class) goes in the back, ear and feet slots and gives mild
 * boosts. Every boost has a cap, so gear is about choosing which boosts you want,
 * never about growing them forever. Class gear belongs to one class: a hat, and
 * attachments in the fixed slots of that class's weapon (each class lists its
 * weapon's slots). Class gear is kept per class, so switching class switches it.
 *
 * Wearing goes through the adventurer-level gate (game/levels.ts).
 *
 * Commands: gear:wear:<bag index> · gear:off:<slot key>
 */
export const BOOST_CAPS: Record<string, number> = { jump: 40, speed: 30, dash: 30, range: 40 };

/** Where an item goes: adventure slots by name, class slots as "class:slot". */
export const slotKey = (it: Item) => (it.cls === 'any' ? it.slot : `${it.cls}:${it.slot}`);
export const equipOf = (p: Entity): Record<string, Item> => (p.data.equip ??= {});

/** A class's gear slots: its hat, then its weapon's attachment slots. */
export const classSlots = (cls: string): string[] => ['hat', ...(CLASSES[cls]?.weapon?.slots ?? [])];
export const weaponName = (cls: string) => CLASSES[cls]?.weapon?.name ?? 'weapon';

/**
 * A class hat of a level (1 to the top of the ladder: content/gear.ts). `look`
 * names what it looks like on the droplet (the renderer's hat models). Hats are
 * a look for now; what they do isn't designed yet.
 */
export function makeHat(cls: string, rank: number): Item {
  const n = Math.max(1, Math.min(HAT_LEVELS.length, Math.round(rank)));
  const who = CLASSES[cls]?.name ?? cls;
  const name = HATS[cls]?.[n - 1];
  // Chests colour their drops by gear tier: levels 1-2 plain, 3-4 fine, 5 grand.
  const tier = Math.min(GEAR_TIERS.length - 1, Math.floor(n / 2));
  if (!name) return { type: 'hat', cls, slot: 'hat', tier, rank: n, level: HAT_LEVELS[n - 1].level, name: `Level ${n} ${who} hat`, effect: `${who} hat, level ${n} of ${HAT_LEVELS.length}` };
  return { type: 'hat', cls, slot: 'hat', tier, rank: n, look: `${cls}${n}`, level: HAT_LEVELS[n - 1].level, name, effect: `${who} hat, level ${n} of ${HAT_LEVELS.length}` };
}

/** The hat a player has on for a class (their current one by default), if any. */
export const hatOf = (p: Entity, cls: string = p.data.cls): Item | undefined => (p.data.equip as Record<string, Item> | undefined)?.[`${cls}:hat`];

/** A new player's hats: level 1 for every class, in the bag and on. */
export function starterHats(p: Entity) {
  for (const cls of Object.keys(HATS)) {
    const hat = makeHat(cls, 1);
    ((p.data.bag ??= []) as Item[]).push(hat);
    equipOf(p)[slotKey(hat)] = hat;
  }
}

/** Makes a piece of gear of a tier for a slot ('any' class = adventure gear). For the hat slot, `tier` counts up the hat ladder (0 = level 1). */
export function makeGear(tier: number, slot: string, cls: string): Item {
  const T = GEAR_TIERS[Math.max(0, Math.min(GEAR_TIERS.length - 1, tier))];
  if (cls === 'any') {
    const S = ADVENTURE_SLOTS[slot];
    const amount = S.amount[tier] ?? S.amount[S.amount.length - 1];
    return { type: 'equipment', cls, slot, tier, level: T.level, name: `${T.name} ${S.noun}`, boosts: { [S.boost]: amount }, effect: `+${amount} ${BOOST_NAMES[S.boost] ?? S.boost}` };
  }
  if (slot === 'hat') return makeHat(cls, tier + 1);
  return { type: 'attachment', cls, slot, tier, level: T.level, name: `${T.name} ${slot}`, effect: `changes how the ${weaponName(cls)} acts: to be designed` };
}

/** A random piece of gear for a chest: mostly for your own class or adventure gear. */
export function rollGear(rng: Rng, cls: string, tier: number): Item {
  const others = Object.keys(CLASSES).filter((c) => c !== cls);
  if (rng.chance(0.4)) return makeGear(tier, rng.pick(Object.keys(ADVENTURE_SLOTS)), 'any');
  const owner = rng.chance(0.75) || !others.length ? cls : rng.pick(others);
  const slot = rng.pick(classSlots(owner));
  // Hats have their own levels: better chests hold higher ones.
  if (slot === 'hat') return makeHat(owner, rng.pick(HAT_IN_CHEST[Math.max(0, Math.min(HAT_IN_CHEST.length - 1, tier))]));
  return makeGear(tier, slot, owner);
}

/** Put on an item (replacing what's in its slot). Returns why not, if it can't. */
export function wear(p: Entity, item: Item): string | null {
  const gate = levelGate(p, item.level ?? 1);
  if (!gate.allowed) return `needs adventurer level ${item.level}`;
  equipOf(p)[slotKey(item)] = item;
  return null;
}

/** A player's total boost of one kind, from their adventure gear and their current class's gear, up to its cap. */
export function boost(p: Entity, stat: string): number {
  let n = 0;
  const cls = p.data.cls;
  for (const [key, it] of Object.entries(equipOf(p))) {
    if (key.includes(':') && !key.startsWith(cls + ':')) continue; // another class's gear
    n += it.boosts?.[stat] ?? 0;
  }
  return Math.min(n, BOOST_CAPS[stat] ?? 0);
}

const say = (w: World, p: Entity, text: string, color = COLORS.grey) => w.emit({ t: 'float', x: p.x, y: p.y - 100, text, color, size: 15 });

export const gearFeature: Feature = {
  name: 'gear',
  commands: {
    gear: (w, p, [verb, arg]) => {
      const bag = p.data.bag as Item[];
      if (verb === 'wear') {
        const it = bag[Number(arg)];
        if (!it) return;
        const why = wear(p, it);
        if (why) return say(w, p, why);
        say(w, p, `wearing ${it.name}`, COLORS.gold);
      } else if (verb === 'off') {
        const eq = equipOf(p);
        if (eq[arg]) {
          say(w, p, `took off ${eq[arg].name}`);
          delete eq[arg];
        }
      }
    },
  },
};
