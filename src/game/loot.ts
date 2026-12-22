import type { Entity } from '../sim/entity';
import type { Input } from '../sim/input';
import { clamp } from '../sim/math';
import type { Behavior, World } from '../sim/world';
import { COLORS } from './combat';
import { USE_ACTIONS } from './registry';
import { equipOf, rollGear, slotKey, wear } from './gear';

/**
 * Chests, keys and barrels.
 *
 * Carrying works the same for anything with data.carriable (summoning tokens,
 * quest relics): data.label names it in prompts, data.hint is said on pick-up,
 * data.lostTime is how long it waits after a knock-out (default 5 minutes).
 *
 * Chests are personal field objects. F picks your chest up (no class actions and
 * slower while you carry it) and F sets it down. ↓+F opens it with a key of its
 * tier or better (the lowest one that fits is used), and the loot spills out as
 * pickups. Monsters that touch a chest damage it; a damaged chest drops a tier
 * (a wooden one is smashed). Knocked out while carrying one, you drop it and have
 * 5 minutes to get it back.
 *
 * Keys come from barrels that appear around the map, one set per player. Any hit
 * breaks a barrel (a chop, a ball, a bee, a thrown monster, a dash) and its key
 * waits 15 s. Your key ring holds 3; more go to the bank.
 */
export const TIER_NAMES = ['wooden', 'silver', 'gold'];

/** Which chest tier a fight is worth, by monster toughness (1 = easiest). Tunable. */
export function chestTier(toughness: number, r: number, bonus = 0): 0 | 1 | 2 {
  const s = toughness - 1;
  const gold = clamp(0.02 + 0.04 * s + bonus, 0, 0.5);
  const silver = clamp(0.15 + 0.07 * s + bonus, 0, 0.7);
  return r < gold ? 2 : r < gold + silver ? 1 : 0;
}

/** Chance a defeated monster drops a chest for each player who hit it (big ones more often). */
export const DROP_CHANCE = { normal: 0.10, big: 0.20 };
/** Loose chests a player can have lying around; past this the oldest one goes. */
const MAX_LOOSE = 8;

/** A defeated monster sometimes drops a chest for each player who hit it. */
export function dropChestOnKill(w: World, e: Entity) {
  if (e.kind === 'player' || e.flags.boss || !e.flags.hittable || e.maxHp <= 1) return;
  const ids: number[] = e.data.hitBy ?? [];
  for (const id of ids) {
    const p = w.get(id);
    if (!p || p.kind !== 'player') continue;
    if (!w.rng.chance(e.flags.heavy ? DROP_CHANCE.big : DROP_CHANCE.normal)) continue;
    const loose = w.ents.filter((c) => c.kind === 'chest' && c.data.owner === p.id && !c.heldBy && !c.data.lost && !c.gone);
    if (loose.length >= MAX_LOOSE) loose[0].gone = true;
    makeChest(w, e.x, e.y - 30, chestTier(e.data.toughness ?? 1, w.rng.next()), p.id);
  }
}
export const TIER_COLORS = [0xb07a43, 0xc9d1e8, 0xffd84a];
export const KEY_RING = 3;
export const KEY_LIFE = 15;
export const CHEST_HP = 40;
export const LOST_TIME = 300;
const INITIAL_BARRELS = 4;
const MAX_BARRELS = 8;
const BARREL_REFILL_SECONDS = 30;

const say = (w: World, p: Entity, text: string, color = COLORS.grey, size = 14) => w.emit({ t: 'float', x: p.x, y: p.y - 96, text, color, size });

export function makeChest(w: World, x: number, y: number, tier: number, owner: number): Entity {
  w.emit({ t: 'float', x, y: y - 50, text: `${TIER_NAMES[tier]} chest!`, color: TIER_COLORS[tier], size: tier ? 24 : 18 });
  return w.add('chest', x, y, {
    vx: w.rng.range(-90, 90),
    vy: -380,
    hw: 22,
    h: 30,
    mass: 2,
    bounce: 0.2,
    flags: { heavy: true, plug: true, standable: true },
    data: { tier, owner, hp: CHEST_HP, flash: 0, lost: 0 },
  });
}

/** Monsters (or a hit while carried) damage a chest; at zero it drops a tier. */
export function chestHit(w: World, c: Entity, dmg: number) {
  if (c.kind !== 'chest') return; // only chests can be damaged
  const d = c.data;
  d.hp -= dmg;
  d.flash = 0.12;
  if (d.hp > 0) return;
  if (d.tier > 0) {
    d.tier--;
    d.hp = CHEST_HP;
    w.emit({ t: 'float', x: c.x, y: c.y - 60, text: `cracked: now ${TIER_NAMES[d.tier]}`, color: 0xff9a8a, size: 16 });
    w.emit({ t: 'splat', x: c.x, y: c.y - 20, color: 0x8f5a2b, n: 8 });
    return;
  }
  const owner = w.get(d.owner);
  if (owner?.data.chest === c.id) owner.data.chest = 0;
  c.gone = true;
  w.emit({ t: 'float', x: c.x, y: c.y - 60, text: 'chest smashed', color: COLORS.red, size: 18 });
  w.emit({ t: 'splat', x: c.x, y: c.y - 20, color: 0x8f5a2b, n: 16 });
}

/** Your nearest chest (or any summoning token) within reach, not being carried. */
export function nearChest(w: World, p: Entity): Entity | undefined {
  let best: Entity | undefined;
  let bd = 75;
  for (const c of w.ents) {
    if (c.gone || c.heldBy || !((c.kind === 'chest' && c.data.owner === p.id) || c.data.carriable)) continue;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    if (dist < bd) {
      bd = dist;
      best = c;
    }
  }
  return best;
}

/** The lowest key on your ring that opens a chest of this tier. */
const fittingKey = (p: Entity, tier: number) => {
  const keys: number[] = p.data.keys;
  let best = -1;
  keys.forEach((k, i) => {
    if (k >= tier && (best < 0 || k < keys[best])) best = i;
  });
  return best;
};

/** What F would do here, for the on-screen prompt. */
export function usePrompt(w: World, p: Entity): string {
  if (p.data.dead > 0) return '';
  for (const u of USE_ACTIONS) {
    const s = u.prompt(w, p);
    if (s) return s;
  }
  const carried = w.get(p.data.chest);
  if (carried) return carried.kind === 'chest' ? 'F set the chest down' : `F set ${carried.data.label ?? 'it'} down`;
  const c = nearChest(w, p);
  if (!c) return '';
  if (c.kind !== 'chest') return `F pick up ${c.data.label ?? 'it'}`;
  const k = fittingKey(p, c.data.tier);
  const open = k >= 0 ? `↓+F open with ${TIER_NAMES[p.data.keys[k]]} key` : `needs a ${TIER_NAMES[c.data.tier]} key to open`;
  return `F pick up · ${open}`;
}

/** F: pick up / set down / (with ↓) open. Later also doors, altars and people. */
export function useAction(w: World, p: Entity, inp: Input) {
  const d = p.data;
  // Banks, altars and anything else that registered an F action come first.
  for (const u of USE_ACTIONS) if (u.act(w, p, inp.down)) return;
  const carried = w.get(d.chest);
  if (carried) {
    d.chest = 0;
    carried.heldBy = 0;
    carried.x = clamp(p.x + p.face * 24, 24, w.map.width - 24);
    carried.y = p.y - 4;
    carried.vx = p.face * 80;
    carried.vy = -120;
    carried.onGround = false;
    return;
  }
  const c = nearChest(w, p);
  if (!c) return;
  if (inp.down && c.kind === 'chest') return openChest(w, p, c);
  if (d.grab || d.carry) return say(w, p, 'hands full');
  d.charging = false;
  d.ch = 0;
  d.chest = c.id;
  c.heldBy = p.id;
  c.data.lost = 0;
  say(w, p, c.kind === 'chest' ? 'carrying: no skills' : (c.data.hint ?? 'carrying: no skills'), c.data.color ?? COLORS.gold, 15);
}

// ---------------------------------------------------------------- opening

export type ItemType = 'attachment' | 'hat' | 'equipment';
/** A piece of gear (see game/gear.ts and content/gear.ts). */
export interface Item {
  /** equipment = adventure gear (any class); hat and attachment = class gear. */
  type: ItemType;
  /** The class it belongs to, or 'any' for adventure gear. */
  cls: string;
  name: string;
  /** Where it goes: back / ear for adventure gear; hat or a weapon slot for class gear. */
  slot: string;
  /** Adventurer level needed to wear it. */
  level: number;
  tier?: number;
  /** A class hat's level on the hat ladder (1 to 5). */
  rank?: number;
  /** What it looks like when worn (a hat: '<class><level>'; the renderer has a model per look). */
  look?: string;
  /** Mild boosts while worn, e.g. { jump: 25 }; each kind is capped. */
  boosts?: Record<string, number>;
  /** What it does, in words. */
  effect?: string;
}

function openChest(w: World, p: Entity, c: Entity) {
  const t = c.data.tier;
  const k = fittingKey(p, t);
  if (k < 0) return say(w, p, `needs a ${TIER_NAMES[t]} key or better`);
  const used = (p.data.keys as number[]).splice(k, 1)[0];
  c.gone = true;
  w.emit({ t: 'opened', id: c.id });
  w.emit({ t: 'splat', x: c.x, y: c.y - 20, color: TIER_COLORS[t], n: 18 });
  w.emit({ t: 'float', x: c.x, y: c.y - 70, text: `opened with a ${TIER_NAMES[used]} key`, color: TIER_COLORS[t], size: 16 });
  const ri = (a: number, b: number) => a + Math.floor(w.rng.next() * (b - a + 1));
  const ing = [ri([3, 5, 8][t], [5, 8, 12][t]), t === 0 ? (w.rng.chance(0.3) ? 1 : 0) : ri([1, 2][t - 1], [3, 4][t - 1]), t === 0 ? 0 : t === 1 ? (w.rng.chance(0.25) ? 1 : 0) : ri(1, 2)];
  const spill = (kind: 'pickup' | 'item', data: Record<string, any>) =>
    w.add(kind, c.x, c.y - 24, { vx: w.rng.range(-200, 200), vy: w.rng.range(-480, -240), hw: 6, h: 12, bounce: 0.4, data: { owner: p.id, t: 0, ...data } });
  ing.forEach((n, j) => {
    for (let i = 0; i < n; i++) spill('pickup', { k: j });
  });
  if (w.rng.chance([0.06, 0.18, 0.4][t])) spill('item', { item: rollGear(w.rng, p.data.cls, t) });
}

export const itemBehavior: Behavior = {
  update(w, q, dt) {
    const landing = !q.onGround;
    w.move(q);
    if (landing && q.onGround && q.impact > 120) {
      q.vy = -q.impact * 0.35;
      q.vx *= 0.7;
      q.onGround = false;
    } else if (q.onGround) q.vx *= Math.pow(0.02, dt);
    q.data.t += dt;
    const p = w.get(q.data.owner);
    if (p && p.data.dead <= 0 && q.data.t > 0.35 && Math.abs(p.x - q.x) < 30 && Math.abs(p.y - 20 - (q.y - 6)) < 44) {
      q.gone = true;
      (p.data.bag ??= []).push(q.data.item);
      // Worn straight away if its slot is empty (and the level gate lets it).
      if (!equipOf(p)[slotKey(q.data.item)]) wear(p, q.data.item);
      w.emit({ t: 'float', x: p.x, y: p.y - 120, text: `${q.data.item.name}!`, color: COLORS.gold, size: 22 });
    }
  },
};

// ---------------------------------------------------------------- chests on the field

export const chestBehavior: Behavior = {
  update(w, c, dt) {
    const d = c.data;
    d.flash = Math.max(0, d.flash - dt);
    if (c.heldBy) return; // the carrier positions it
    w.move(c);
    if (c.onGround) c.vx *= Math.pow(0.02, dt);
    if (d.lost > 0) {
      d.lost -= dt;
      if (d.lost <= 0) {
        c.gone = true;
        w.emit({ t: 'float', x: c.x, y: c.y - 50, text: `${c.kind === 'chest' ? 'chest' : c.data.label ?? 'it'} lost`, color: COLORS.red, size: 16 });
        return;
      }
    }
    // Monsters attack chests they bump into.
    if (c.kind !== 'chest') return;
    for (const m of w.near(c.x - 100, c.y - 80, c.x + 100, c.y + 80)) {
      if (m.kind !== 'zombie' || m.hp <= 0 || m.heldBy || m.stun > 0 || m.spawn > 0 || m.flying > 0 || (m.data.chestUntil ?? 0) > w.time) continue;
      if (Math.abs(m.x - c.x) < 26 * m.size + 12 && Math.abs(m.y - c.y) < 44) {
        m.data.chestUntil = w.time + 0.9;
        chestHit(w, c, m.flags.heavy ? 9 : 5);
        if (c.gone) return;
      }
    }
  },
};

/** Called each tick for a player carrying a chest, after they move. */
export function carryChest(w: World, p: Entity) {
  const c = w.get(p.data.chest);
  if (!c || c.gone) {
    p.data.chest = 0;
    return;
  }
  c.x = p.x;
  c.y = p.y - 62;
  c.vx = c.vy = 0;
}

/** The carrier was hurt: the chest takes some of it, and a knock-out drops it. */
export function carrierHurt(w: World, p: Entity, dmg: number) {
  const c = w.get(p.data.chest);
  if (!c) return;
  chestHit(w, c, Math.round(dmg * 0.8));
  if (c.gone || p.hp > 0) return;
  p.data.chest = 0;
  c.heldBy = 0;
  c.data.lost = c.data.lostTime ?? LOST_TIME;
  c.x = p.x;
  c.y = p.y - 10;
  c.vx = 0;
  c.vy = -200;
  const secs = c.data.lost;
  const name = c.kind === 'chest' ? 'chest' : c.data.label ?? 'it';
  w.emit({ t: 'float', x: p.x, y: p.y - 120, text: `${name} dropped: ${secs >= 60 ? `${Math.round(secs / 60)} min` : `${secs} s`} to get it back`, color: 0xff9a8a, size: 16 });
}

// ---------------------------------------------------------------- barrels and keys

const rollKeyTier = (w: World) => {
  const r = w.rng.next();
  return r < 0.1 ? 2 : r < 0.4 ? 1 : 0;
};

export function makeBarrel(w: World, x: number, y: number, owner: number, tier = rollKeyTier(w)): Entity {
  return w.add('barrel', x, y, { hw: 18, h: 40, hp: 1, maxHp: 1, flags: { hittable: true, noPush: true }, data: { owner, tier, quiet: true } });
}

/** A broken barrel leaves its key. (Registered in game/index.ts.) */
export function barrelBroken(w: World, b: Entity) {
  w.emit({ t: 'splat', x: b.x, y: b.y - 20, color: 0xa0723c, n: 14 });
  w.emit({ t: 'shake', s: 0.05 });
  const t = b.data.tier;
  w.add('key', b.x, b.y - 34, { hw: 10, h: 20, data: { owner: b.data.owner, tier: t, t: KEY_LIFE } });
  w.emit({ t: 'float', x: b.x, y: b.y - 70, text: `${TIER_NAMES[t]} key! grab it in ${KEY_LIFE} s`, color: TIER_COLORS[t], size: t ? 20 : 16 });
}

export const barrelBehavior: Behavior = {
  update(w, b) {
    // A dash or a dive through it breaks it too.
    const p = w.get(b.data.owner);
    if (p && p.data.dead <= 0 && (p.data.dash > 0 || p.data.dive) && Math.abs(p.x - b.x) < 38 && Math.abs(p.y - 28 - (b.y - 20)) < 46) b.hp = 0;
  },
};

/** Put a key on a player's ring, or in their bank if the ring is full. */
export function giveKey(w: World, p: Entity, tier: number) {
  const keys: number[] = p.data.keys;
  if (keys.length < KEY_RING) {
    keys.push(tier);
    say(w, p, `${TIER_NAMES[tier]} key`, COLORS.gold, 20);
  } else {
    (p.data.bankKeys as number[])[tier]++;
    say(w, p, `key ring full: ${TIER_NAMES[tier]} key sent to the bank`, COLORS.gold, 15);
  }
}

export const keyBehavior: Behavior = {
  update(w, k, dt) {
    k.data.t -= dt;
    const p = w.get(k.data.owner);
    if (p && p.data.dead <= 0 && Math.abs(p.x - k.x) < 34 && Math.abs(p.y - 28 - (k.y - 10)) < 52) {
      k.gone = true;
      giveKey(w, p, k.data.tier);
      return;
    }
    if (k.data.t <= 0) {
      k.gone = true;
      w.emit({ t: 'splat', x: k.x, y: k.y, color: 0xfff1a0, n: 8 });
      w.emit({ t: 'float', x: k.x, y: k.y - 30, text: 'key vanished', color: COLORS.grey, size: 14 });
    }
  },
};

/** Keeps each player's barrels stocked, away from where they're standing. */
export function barrelSystem() {
  const timers = new Map<number, number>();
  return (w: World, dt: number) => {
    for (const p of w.ents) {
      if (p.kind !== 'player') continue;
      const mine = w.ents.filter((e) => e.kind === 'barrel' && e.data.owner === p.id).length;
      if (mine >= MAX_BARRELS) continue;
      const t = (timers.get(p.id) ?? 0) - dt;
      if (t > 0) {
        timers.set(p.id, t);
        continue;
      }
      // Once initial stocking ends, breaking several barrels cannot restart it.
      if (timers.has(p.id) || mine + 1 >= INITIAL_BARRELS) timers.set(p.id, BARREL_REFILL_SECONDS);
      // Barrels only appear out in regions (never in towns).
      const regs = (w.state.regions ?? []) as { def: { x0: number; x1: number; y0: number; y1: number } }[];
      const inRegion = (x: number, y: number) => !regs.length || regs.some((r) => x >= r.def.x0 && x < r.def.x1 && y >= r.def.y0 && y <= r.def.y1);
      const floors = w.map.surfaces.filter((s) => s.w >= 80 && inRegion(s.x + s.w / 2, s.y));
      for (let tries = 0; tries < 20; tries++) {
        const s = w.rng.pick(floors);
        const x = w.rng.range(s.x + 24, s.x + s.w - 24);
        if (!inRegion(x, s.y)) continue;
        if (Math.abs(x - p.x) < 300 && Math.abs(s.y - p.y) < 200) continue;
        if (w.ents.some((e) => (e.kind === 'barrel' || e.kind === 'burrow') && Math.abs(e.x - x) < 80 && e.y === s.y)) continue;
        makeBarrel(w, x, s.y, p.id);
        break;
      }
    }
  };
}

