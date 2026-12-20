import { ADVENTURE_SLOTS } from '../content/gear';
import type { Entity } from '../sim/entity';
import { canAfford, recipesFor } from '../game/crafting';
import { classSlots, equipOf, slotKey, weaponName } from '../game/gear';
import { LEVELS, levelGate, levelOf } from '../game/levels';
import type { Item } from '../game/loot';
import { CLASSES } from '../game/registry';
import type { MenuRow } from './listmenu';
import { MENUS } from './menus';

/** The inventory (I) and the workbench's crafting menu. */

const ING = ['common', 'uncommon', 'rare'];
const costText = (cost: number[]) => cost.map((n, j) => (n ? `${n} ${ING[j]}` : '')).filter(Boolean).join(' · ');
const gateWarn = (p: Entity, need: number) => {
  const g = levelGate(p, need);
  return g.met ? undefined : `Lv ${need}${g.allowed ? ' (not enforced)' : ''}`;
};
const itemDetail = (it: Item) => `${it.effect ?? ''}${it.level > 1 ? ` · needs Lv ${it.level}` : ''}`;

MENUS.gear = {
  title: 'Gear',
  art: 'gear',
  note: 'Adventure gear works for every class; class gear only for its class.',
  rows: (p) => {
    const eq = equipOf(p);
    const cls = p.data.cls as string;
    const who = CLASSES[cls]?.name ?? cls;
    const lvl = levelOf(p);
    const rows: MenuRow[] = [
      { heading: true, label: `Adventurer level ${lvl} · ${p.data.xp ?? 0}/${LEVELS.xpToNext(lvl)} XP` },
      { heading: true, label: 'Adventure gear' },
    ];
    for (const [slot, S] of Object.entries(ADVENTURE_SLOTS)) {
      const it = eq[slot];
      rows.push(it ? { label: `${slot}: ${it.name}`, detail: itemDetail(it), action: 'take off', cmd: `gear:off:${slot}` } : { label: `${slot}: empty`, detail: `for ${S.noun}`, dim: true, action: '' });
    }
    rows.push({ heading: true, label: `${who} gear: hat, and the ${weaponName(cls)}'s attachments` });
    for (const slot of classSlots(cls)) {
      const key = `${cls}:${slot}`;
      const it = eq[key];
      rows.push(it ? { label: `${slot}: ${it.name}`, detail: itemDetail(it), action: 'take off', cmd: `gear:off:${key}` } : { label: `${slot}: empty`, dim: true, action: '' });
    }
    const bag = p.data.bag as Item[];
    rows.push({ heading: true, label: `Bag (${bag.length})` });
    if (!bag.length) rows.push({ label: 'nothing yet: open chests, or craft at a workbench in town', dim: true, action: '' });
    bag.forEach((it, i) => {
      const worn = eq[slotKey(it)] === it;
      const own = it.cls === 'any' || it.cls === cls;
      const forWho = it.cls === 'any' ? '' : ` (${CLASSES[it.cls]?.name ?? it.cls})`;
      rows.push({
        label: `${it.name}${forWho}`,
        detail: itemDetail(it),
        warn: gateWarn(p, it.level),
        dim: !own,
        action: worn ? 'wearing' : 'wear',
        cmd: worn ? undefined : `gear:wear:${i}`,
      });
    });
    const ing = p.data.ing as number[];
    rows.push({ heading: true, label: `Ingredients: ${ing[0]} common · ${ing[1]} uncommon · ${ing[2]} rare` });
    return rows;
  },
};

MENUS.craft = {
  title: 'Workbench',
  art: 'craft',
  note: 'Class gear is made for the class you are playing now.',
  rows: (p) => {
    const cls = p.data.cls as string;
    const who = CLASSES[cls]?.name ?? cls;
    const ing = p.data.ing as number[];
    const rows: MenuRow[] = [{ heading: true, label: `You have ${ing[0]} common · ${ing[1]} uncommon · ${ing[2]} rare` }];
    const all = recipesFor(p);
    for (const [title, list] of [
      ['Adventure gear (any class)', all.filter((r) => r.cls === 'any')],
      [`${who} gear`, all.filter((r) => r.cls !== 'any')],
    ] as const) {
      rows.push({ heading: true, label: title });
      for (const r of list) {
        const ok = canAfford(p, r.cost);
        const gate = levelGate(p, r.level);
        rows.push({
          label: r.name,
          detail: costText(r.cost),
          warn: gateWarn(p, r.level),
          dim: !ok,
          action: !gate.allowed ? 'level too low' : ok ? 'craft' : 'need more',
          cmd: ok && gate.allowed ? `craft:${r.tier}:${r.slot}${r.cls === 'any' ? ':any' : ''}` : undefined,
        });
      }
    }
    return rows;
  },
};
