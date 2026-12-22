import { adventureArt } from './adventure';
import type { MenuRow } from './listmenu';
import { HATS } from '../content/gear';
import type { Entity } from '../sim/entity';
import { canAfford, recipesFor } from '../game/crafting';
import { equipOf, slotKey } from '../game/gear';
import { LEVELS, levelGate, levelOf } from '../game/levels';
import type { Item } from '../game/loot';
import { CLASSES } from '../game/registry';

import { MENUS } from './menus';

/** The inventory (I) and the workbench's crafting menu. */

const ING = ['common', 'uncommon', 'rare'];
const costText = (cost: number[]) =>
  cost
    .map((n, j) => (n ? `${n} ${ING[j]}` : ''))
    .filter(Boolean)
    .join(' · ');
const gateWarn = (p: Entity, need: number) => {
  const g = levelGate(p, need);
  return g.met ? undefined : `Needs Lv ${need}`;
};
const itemDetail = (it: Item) => `${it.effect ?? ''}${it.level > 1 ? ` · needs Lv ${it.level}` : ''}`;

const hats: Record<string, string> = { bee: 'beekeeper', pirate: 'pirate', lucha: 'luchador' };

MENUS.gear = {
  title: 'Inventory',
  grid: true,
  status: (p) => `Lv ${levelOf(p)}   ·   ${p.data.xp ?? 0} / ${LEVELS.xpToNext(levelOf(p))} XP`,
  rows: (p) => {
    const eq = equipOf(p);
    const rows: MenuRow[] = [];
    const keys: number[] = p.data.keys ?? [];
    ['Wooden', 'Silver', 'Gold'].forEach((name, tier) => {
      const count = keys.filter((k) => k === tier).length;
      if (count)
        rows.push({ label: name + ' key', count, model: 'key' + tier, detail: 'On your keyring · Open a chest or store this key at the bank.' });
    });
    (p.data.ing as number[]).forEach((count, tier) => {
      if (count)
        rows.push({
          label: ['Common', 'Uncommon', 'Rare'][tier],
          count,
          model: 'pickup' + tier,
          detail: 'Crafting ingredient · Use at a workbench in town.',
        });
    });
    (p.data.bag as Item[]).forEach((it, i) => {
      const slot = slotKey(it);
      const worn = eq[slot] === it;
      const own = it.cls === 'any' || it.cls === p.data.cls;
      const usable = own && levelGate(p, it.level).allowed;
      rows.push({
        label: it.name,
        model: it.type === 'equipment' ? (adventureArt(it) ?? 'equipment') : it.type === 'hat' ? (it.look ?? hats[it.cls] ?? 'hat') : it.type,
        worn,
        detail: [it.cls === 'any' ? 'Adventure gear' : CLASSES[it.cls]?.name, itemDetail(it)].filter(Boolean).join(' · '),
        warn: worn ? undefined : gateWarn(p, it.level),
        dim: !usable,
        action: worn ? 'Take off' : usable ? 'Wear' : 'Locked',
        cmd: worn ? 'gear:off:' + slot : usable ? 'gear:wear:' + i : undefined,
      });
    });
    return rows;
  },
};

MENUS.craft = {
  title: 'Workbench',
  art: 'craft',

  grid: true,
  rows: (p) =>
    recipesFor(p).map((r) => {
      const ok = canAfford(p, r.cost);
      const gate = levelGate(p, r.level);
      const who = r.cls === 'any' ? 'Any class' : (CLASSES[r.cls]?.name ?? r.cls);
      return {
        label: r.name,
        slot: r.slot,
        tier: r.tier,
        // Hat recipes count up the hat ladder: tier 1 is the level 2 hat.
        model: r.cls === 'any' ? (adventureArt(r) ?? 'equipment') : r.slot === 'hat' ? (HATS[r.cls] ? `${r.cls}${r.tier + 1}` : (hats[r.cls] ?? 'hat')) : 'attachment',
        detail: [r.effect ?? who, costText(r.cost)].join(' · '),
        warn: gateWarn(p, r.level),
        dim: !ok || !gate.allowed,
        action: !gate.allowed ? 'Level too low' : ok ? 'Craft' : 'Need more',
        cmd: ok && gate.allowed ? `craft:${r.tier}:${r.slot}${r.cls === 'any' ? ':any' : ''}` : undefined,
      };
    }),
};
