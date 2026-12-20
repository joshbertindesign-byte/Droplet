import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import { makeChest, TIER_NAMES } from './loot';
import type { Feature } from './registry';

/**
 * The bank: a counter in each town. Every counter opens the same bank, so what you
 * leave in one town is there in all of them.
 *
 * F at a counter while carrying a chest banks it (up to BANK_SIZE chests).
 * F otherwise opens the bank screen: take a chest out (it's put on the ground in
 * front of you, ready to open with ↓+F), or move keys between your ring and the bank.
 */
export const BANK_SIZE = 5;

export interface BankData {
  chests: number[]; // tiers
}
export const bankOf = (p: Entity): BankData => (p.data.bank ??= { chests: [] });
export const nearBank = (w: World, p: Entity) => w.ents.find((b) => b.kind === 'bank' && Math.abs(p.x - b.x) < 70 && Math.abs(p.y - b.y) < 60);

const say = (w: World, p: Entity, text: string, color = COLORS.grey, size = 15) => w.emit({ t: 'float', x: p.x, y: p.y - 100, text, color, size });

function bankUse(w: World, p: Entity): boolean {
  if (!nearBank(w, p)) return false;
  const carried = w.get(p.data.chest);
  if (carried && carried.kind !== 'chest') {
    say(w, p, `${carried.data.label ?? 'that'} can't be banked`);
    return true;
  }
  if (carried?.kind === 'chest') {
    const bank = bankOf(p);
    if (bank.chests.length >= BANK_SIZE) {
      say(w, p, `bank full (${BANK_SIZE})`, 0xff9a8a, 16);
      return true;
    }
    bank.chests.push(carried.data.tier);
    carried.gone = true;
    p.data.chest = 0;
    say(w, p, `${TIER_NAMES[carried.data.tier]} chest banked (${bank.chests.length}/${BANK_SIZE})`, COLORS.gold, 18);
    return true;
  }
  w.emit({ t: 'menu', menu: 'bank', player: p.id });
  return true;
}

function bankPrompt(w: World, p: Entity): string {
  if (!nearBank(w, p)) return '';
  const carried = w.get(p.data.chest);
  if (carried?.kind === 'chest') return `F bank the chest (${bankOf(p).chests.length}/${BANK_SIZE})`;
  return carried ? '' : 'F open the bank';
}

/** Bank screen commands: "bank:take:<i>", "bank:keyIn:<ring index>", "bank:keyOut:<tier>". */
function bankCommand(w: World, p: Entity, args: string[]) {
  if (!nearBank(w, p) || p.data.dead > 0) return;
  const [what, arg] = args;
  const n = Number(arg);
  const bank = bankOf(p);
  const keys: number[] = p.data.keys;
  const banked: number[] = p.data.bankKeys;
  if (what === 'take') {
    if (p.data.chest || !(n >= 0 && n < bank.chests.length)) return;
    const tier = bank.chests.splice(n, 1)[0];
    const c = makeChest(w, p.x + p.face * 44, p.y - 10, tier, p.id);
    c.vx = 0;
    c.vy = -120;
  } else if (what === 'keyIn') {
    if (!(n >= 0 && n < keys.length)) return;
    banked[keys.splice(n, 1)[0]]++;
  } else if (what === 'keyOut') {
    if (!(banked[n] > 0) || keys.length >= 3) return;
    banked[n]--;
    keys.push(n);
  }
}

export const bankFeature: Feature = {
  name: 'bank',
  spawners: {
    bank: (w, s) => w.add('bank', s.x, s.y, { hw: 34, h: 60, flags: { noPush: true }, data: { label: (s.label as string) ?? 'BANK' } }),
  },
  behaviors: { bank: { update() {} } },
  use: { priority: 60, act: (w, p) => bankUse(w, p), prompt: bankPrompt },
  commands: { bank: bankCommand },
};
