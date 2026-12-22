import { ADVENTURE_SLOTS, GEAR_TIERS, HAT_LEVELS } from '../content/gear';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import { classSlots, makeGear } from './gear';
import { levelGate } from './levels';
import type { Feature } from './registry';

/**
 * Crafting, at a workbench in town: ingredients into gear. Two kinds:
 *   adventure gear  any class: a cape, earring or boots, each with one capped boost
 *   class gear      your current class: its hat (five levels, on their own
 *                   ladder), or an attachment for one of the fixed slots on its weapon
 * Each tier costs more ingredients and needs a higher adventurer level. Costs and tiers are in content/gear.ts.
 *
 * Level data: { kind: 'bench' }. Command: craft:<tier>:<slot>[:any]
 */
export interface Recipe {
  tier: number;
  slot: string;
  /** 'any' for adventure gear, else the class it's for. */
  cls: string;
  name: string;
  cost: number[];
  effect?: string;
  level: number;
}

/** Everything a player could craft right now (class gear for their current class). */
export function recipesFor(p: Entity): Recipe[] {
  const out: Recipe[] = [];
  GEAR_TIERS.forEach((T, tier) => {
    for (const slot of Object.keys(ADVENTURE_SLOTS)) out.push({ tier, slot, cls: 'any', name: makeGear(tier, slot, 'any').name, cost: T.cost, level: T.level });
    for (const slot of classSlots(p.data.cls)) if (slot !== 'hat') out.push({ tier, slot, cls: p.data.cls, name: makeGear(tier, slot, p.data.cls).name, cost: T.cost, level: T.level });
  });
  // Hats: their own ladder, from level 2 (everyone starts with level 1). `tier` counts up the ladder.
  HAT_LEVELS.forEach((H, tier) => {
    if (tier === 0) return;
    const hat = makeGear(tier, 'hat', p.data.cls);
    out.push({ tier, slot: 'hat', cls: p.data.cls, name: hat.name, effect: hat.effect, cost: H.cost, level: H.level });
  });
  return out;
}

export const canAfford = (p: Entity, cost: number[]) => cost.every((n, j) => (p.data.ing as number[])[j] >= n);
export const nearBench = (w: World, p: Entity) => w.ents.find((b) => b.kind === 'bench' && Math.abs(p.x - b.x) < 70 && Math.abs(p.y - b.y) < 60);

const say = (w: World, p: Entity, text: string, color = COLORS.grey) => w.emit({ t: 'float', x: p.x, y: p.y - 100, text, color, size: 15 });

export function craft(w: World, p: Entity, tier: number, slot: string, cls: string): boolean {
  if (!nearBench(w, p)) return false;
  const r = recipesFor(p).find((q) => q.tier === tier && q.slot === slot && q.cls === cls);
  if (!r) return false;
  if (!levelGate(p, r.level).allowed) {
    say(w, p, `needs adventurer level ${r.level}`);
    return false;
  }
  if (!canAfford(p, r.cost)) {
    say(w, p, 'not enough ingredients');
    return false;
  }
  r.cost.forEach((n, j) => ((p.data.ing as number[])[j] -= n));
  const item = makeGear(tier, slot, cls);
  (p.data.bag as unknown[]).push(item);
  say(w, p, `crafted ${item.name}`, COLORS.gold);
  w.emit({ t: 'splat', x: p.x, y: p.y - 40, color: COLORS.gold, n: 10 });
  return true;
}

export const craftingFeature: Feature = {
  name: 'crafting',
  spawners: { bench: (w, s) => w.add('bench', s.x, s.y, { hw: 40, h: 40, flags: { noPush: true }, data: {} }) },
  behaviors: { bench: { update() {} } },
  use: {
    priority: 60,
    act: (w, p) => {
      if (!nearBench(w, p) || w.get(p.data.chest)) return false;
      w.emit({ t: 'menu', menu: 'craft', player: p.id });
      return true;
    },
    prompt: (w, p) => (nearBench(w, p) && !w.get(p.data.chest) ? 'F craft at the workbench' : ''),
  },
  commands: {
    craft: (w, p, [tier, slot, any]) => {
      craft(w, p, Number(tier), slot, any === 'any' ? 'any' : p.data.cls);
    },
  },
};
