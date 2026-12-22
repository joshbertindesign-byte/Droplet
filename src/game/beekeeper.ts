import { HAT_RECOVERY_RATE, wornHatSteps } from './gear';
import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { impactImpulse, moveEntity, REBOUND } from '../sim/physics';
import { TS, type Surface } from '../sim/tiles';
import type { Behavior, World } from '../sim/world';
import { blast, COLORS, fling, nestDamage, pct } from './combat';
import { BEE_NEST_DAMAGE_SCALE, finalSting, honeyNets, hurtBee, liveMonster, splitSwarm, sting, stingsInFlight } from './beeSkills';
import { hasSkill, type PlayerClass } from './player';

/**
 * The beekeeper: plants a hive that claims a ring of ground, and works three bees inside it.
 *
 *   A (no hive)          place the hive where you stand
 *   A at the hive        take a bee out (you carry it overhead)
 *   A next to a bee      pick it up
 *   A while carrying     standing: set it down to patrol the platform the way you face
 *                        in the air: let go, it flies wall to wall
 *                        moving: throw it (lifts crates, banks off monsters, then patrols)
 *                        ↑: toss it up to fly at that height
 *                        ↓: set it down to stay still
 *                        ↓ + ←/→: swoop it diagonally down through your platform
 *   S at the hive        pick the hive up
 *   S elsewhere          call every bee home, or move the hive inside its original ring with Mobile Hive
 *   ↓ + S                call every bee home with Mobile Hive
 *
 * Bees only work inside the ring. Leave the ring for 3 s and the hive packs up.
 * Out on the field a bee stings and blocks monsters that touch it, and anyone can
 * stand on it.
 */
// Mead's hive extends 31.88 px either side of its origin.
const HIVE_HALF_WIDTH = 32;
export const HIVE_RX = 380;
export const HIVE_RY = 300;
export const HIVE_LEAVE = 3;
export const BEES = 3;
/** A patrolling bee's speed. */
export const PATROL = 110;
// Lift slows the descent, so even a shallow landing should skip.
const BEE_REBOUND = { ...REBOUND, minSpeed: 90 };
/**
 * The swoop (↓ + ←/→ while carrying a bee). It used to dive at about 735 px/s and
 * run along a platform at 560, far too fast to follow; now it's quicker than a
 * patrolling bee but readable. dive: speed along the 45° dive; run: speed along
 * the platform it lands on; time: how long the swoop lasts.
 */
export const SWOOP = { dive: 380, run: 250, time: 0.85 };

interface Slot {
  hp: number;
  down: number;
}

const slots = (p: Entity): Slot[] => (p.data.slots ??= Array.from({ length: BEES }, () => ({ hp: 100, down: 0 })));
export const hiveOf = (w: World, p: Entity) => w.get(p.data.hive);
export const beesOf = (w: World, p: Entity) => w.ents.filter((e) => e.kind === 'bee' && e.data.owner === p.id && !e.gone);
const surf = (w: World, id: number | null): Surface | null => (id ? w.map.surfaces[id - 1] ?? null : null);

export const ringScale = (p: Entity) => hasSkill(p, 'vigilant') ? 1.35 : 1;
export const ringX = (h: Entity) => h.data.anchorX ?? h.x;
export const ringY = (h: Entity) => h.data.anchorY ?? h.y;
export function inRing(hive: Entity | undefined, x: number, y: number) {
  if (!hive || hive.gone) return false;
  const dx = (x - ringX(hive)) / (HIVE_RX * (hive.data.range ?? 1));
  const dy = (y - ringY(hive)) / (HIVE_RY * (hive.data.range ?? 1));
  return dx * dx + dy * dy <= 1;
}

const puff = (w: World, x: number, y: number) => w.emit({ t: 'splat', x, y, color: 0xfff1a0, n: 8 });
const say = (w: World, p: Entity, text: string, color = COLORS.grey, size = 14) => w.emit({ t: 'float', x: p.x, y: p.y - 92, text, color, size });

function downBee(w: World, b: Entity, owner: Entity) {
  const d = b.data;
  finalSting(w, b, owner);
  dropCargo(w, b);
  const s = slots(owner)[d.slot];
  s.hp = 0;
  s.down = 8;
  if (owner.data.carry === b.id) owner.data.carry = 0;
  b.gone = true;
  w.emit({ t: 'splat', x: b.x, y: b.y - 22, color: COLORS.gold, n: 16 });
  w.emit({ t: 'float', x: b.x, y: b.y - 60, text: 'bee down', color: COLORS.red, size: 16 });
}

/** Bee goes back into its slot in the hive (keeping its health). */
function stow(b: Entity, owner: Entity | undefined) {
  if (owner) {
    const s = slots(owner)[b.data.slot];
    s.hp = Math.max(0, b.data.hp);
    if (owner.data.carry === b.id) owner.data.carry = 0;
  }
  b.gone = true;
}

export function packHive(w: World, p: Entity, msg?: string) {
  const hive = hiveOf(w, p);
  for (const b of beesOf(w, p)) {
    if (!b.heldBy) puff(w, b.x, b.y - 22);
    if (b.data.hp <= 0) downBee(w, b, p);
    else { dropCargo(w, b); stow(b, p); }
  }
  p.data.carry = 0;
  if (hive && !hive.gone) {
    hive.gone = true;
    puff(w, hive.x, hive.y - 26);
  }
  p.data.hive = 0;
  if (msg) say(w, p, msg, COLORS.gold, 16);
}

function recallBees(w: World, p: Entity) {
  let n = 0;
  for (const b of beesOf(w, p)) {
    if (b.heldBy || b.data.mode === 'home') continue;
    dropCargo(w, b);
    b.data.mode = 'home';
    b.data.returnHits = hasSkill(p, 'bumble') ? [] : null;
    n++;
  }
  // Counted, so the drawing can play the recall gesture (it never affects play).
  p.data.recalled = (p.data.recalled ?? 0) + 1;
  say(w, p, n ? 'bees, home!' : 'no bees out', COLORS.gold, 15);
}

/** Standing on real ground (not on a bee or another object)? */
const onFloor = (p: Entity) => p.onGround && !!p.ground && !p.ground.ent;

export type KeeperAct = 'hive' | 'take' | 'grab' | 'swoop' | 'still' | 'toss' | 'throw' | 'set' | 'fly' | 'none';

/** What A would do right now. Used by the press itself and by the on-screen hint. */
export function keeperTarget(w: World, p: Entity):
  | { act: 'hive'; hiveX: number; label: string }
  | { act: Exclude<KeeperAct, 'hive'>; bee?: number; label: string } {
  const d = p.data;
  const ax = d.inAx ?? 0;
  if (d.carry) {
    const moving = Math.abs(p.vx) > 60;
    if (d.inDown && Math.abs(ax) > 0.05) return { act: 'swoop', label: 'swoop: dives, stings, then patrols' };
    if (d.inDown) return { act: 'still', label: onFloor(p) ? 'set down: stays still' : 'let go: hovers still' };
    if (d.inUp) return { act: 'toss', label: 'toss up: flies at that height' };
    if (moving) return { act: 'throw', label: 'throw: lift crates or sting monsters' };
    return onFloor(p) ? { act: 'set', label: 'set down: patrols this platform' } : { act: 'fly', label: 'let go: flies this way' };
  }
  const hive = hiveOf(w, p);
  if (!hive) {
    if (!onFloor(p)) return { act: 'none', label: 'land to place the hive' };
    const { x, w } = p.ground!;
    if (w < 2 * HIVE_HALF_WIDTH) return { act: 'none', label: 'platform too narrow for the hive' };
    const hiveX = clamp(p.x, x + HIVE_HALF_WIDTH, x + w - HIVE_HALF_WIDTH);
    return { act: 'hive', hiveX, label: 'place hive' };
  }
  let best: Entity | null = null;
  let bd = 80;
  for (const b of beesOf(w, p)) {
    if (b.heldBy || b.data.hp <= 0 || ['home', 'thrown', 'falling', 'swoop', 'lift', 'guard'].includes(b.data.mode)) continue;
    const dist = Math.hypot(b.x - p.x, b.y - 22 - (p.y - 28));
    if (dist < bd) {
      bd = dist;
      best = b;
    }
  }
  const hd = Math.abs(p.x - hive.x);
  const atHive = hd < 70 && Math.abs(p.y - hive.y) < 60;
  const out = new Set(beesOf(w, p).map((b) => b.data.slot));
  const ready = slots(p).findIndex((s, i) => !out.has(i) && s.down <= 0);
  if (atHive && ready >= 0 && (!best || hd < bd)) return { act: 'take', label: 'take a bee' };
  if (best) return { act: 'grab', bee: best.id, label: 'pick up' };
  if (atHive) return { act: 'none', label: 'no bees ready' };
  return { act: 'none', label: '' };
}

function newBee(w: World, p: Entity, slot: number): Entity {
  return w.add('bee', p.x, p.y - 58, {
    mass: 0.5,
    hw: 33,
    h: 44,
    topHalf: 34,
    heldBy: p.id,
    flags: { standable: true, noPush: true, plug: true },
    data: { owner: p.id, slot, hp: slots(p)[slot].hp, lastHurt: w.time, jellySpent: false, mode: 'held', platId: null, t: 0, flash: 0, tdir: p.face, toss: false, timer: 0, fallY: 0, skipId: null, dir: p.face },
  });
}

/** Where a bee set down right now would go. */
export function setSpot(p: Entity) {
  if (onFloor(p)) {
    const pl = p.ground!;
    return { x: clamp(p.x + p.face * 56, pl.x + 34, pl.x + pl.w - 34), y: pl.y, plat: pl };
  }
  return { x: p.x + p.face * 30, y: p.y + 50, plat: null };
}

function keeperPress(w: World, p: Entity) {
  const d = p.data;
  const t = keeperTarget(w, p);
  if (t.act === 'hive') {
    const pl = p.ground!;
    const hive = w.add('hive', t.hiveX, pl.y, { hw: HIVE_HALF_WIDTH, h: 60, data: { owner: p.id, away: 0, anchorX: t.hiveX, anchorY: pl.y, range: ringScale(p) } });
    d.hive = hive.id;
    puff(w, hive.x, hive.y - 26);
    say(w, p, 'hive placed', COLORS.gold, 16);
    return;
  }
  if (t.act === 'take') {
    const out = new Set(beesOf(w, p).map((b) => b.data.slot));
    const i = slots(p).findIndex((s, k) => !out.has(k) && s.down <= 0);
    d.carry = newBee(w, p, i).id;
    return;
  }
  if (t.act === 'grab') {
    const b = w.get(t.bee!)!;
    b.heldBy = p.id;
    b.vx = b.vy = 0;
    b.data.mode = 'held';
    d.carry = b.id;
    return;
  }
  const b = w.get(d.carry);
  if (!b) {
    if (t.label) say(w, p, t.label);
    return;
  }
  d.carry = 0;
  b.heldBy = 0;
  Object.assign(b.data, { t: 0, platId: null, skipId: null, toss: false });
  const bd = b.data;
  bd.swarmReady = t.act === 'swoop' || t.act === 'throw' || t.act === 'toss';
  if (t.act === 'swoop') {
    const dir = (sign(d.inAx) || p.face) as 1 | -1;
    p.face = dir;
    b.x = p.x + dir * 24;
    b.y = p.y - 30;
    b.vx = (dir * SWOOP.dive) / Math.SQRT2;
    b.vy = SWOOP.dive / Math.SQRT2;
    Object.assign(bd, { mode: 'swoop', timer: SWOOP.time, tdir: dir, skipId: onFloor(p) && !p.ground!.floor ? p.ground!.id : null });
    return;
  }
  if (t.act === 'toss') {
    b.x = p.x;
    b.y = p.y - 40;
    b.vx = 0;
    b.vy = -620;
    Object.assign(bd, { mode: 'thrown', timer: 0.6, tdir: p.face, toss: true });
    return;
  }
  if (t.act === 'throw') {
    const dir = sign(p.vx) || p.face;
    b.x = p.x + dir * 30;
    b.y = p.y - 20;
    b.vx = dir * 620;
    b.vy = -140;
    Object.assign(bd, { mode: 'thrown', timer: 0.95, tdir: dir });
    return;
  }
  // set / still / fly
  const s = setSpot(p);
  b.x = s.x;
  b.y = s.y;
  b.vx = t.act === 'still' ? 0 : p.face * PATROL;
  b.vy = 0;
  Object.assign(bd, { mode: s.plat ? 'plat' : 'air', platId: s.plat?.id ?? null, tdir: p.face });
  settle(w, b);
}

/** A bee let go outside the ring heads home. */
function settle(w: World, b: Entity) {
  const owner = w.get(b.data.owner);
  if (!owner || !inRing(hiveOf(w, owner), b.x, b.y - 22)) {
    b.data.mode = 'home';
    b.data.platId = null;
    w.emit({ t: 'float', x: b.x, y: b.y - 60, text: 'out of range: back to the hive', color: COLORS.grey, size: 13 });
  }
}

function intercept(w: World, p: Entity, damage: number, monsterAttack: boolean) {
  if (!monsterAttack || !hasSkill(p, 'queen')) return false;
  const distance = (b: Entity) => Math.hypot(b.x - p.x, b.y - p.y);
  const b = beesOf(w, p).filter(b => !b.heldBy && b.data.hp > 0 &&
    (b.data.mode === 'plat' || b.data.mode === 'air') && distance(b) <= 140)
    .sort((a, b) => distance(a) - distance(b))[0];
  if (!b) return false;
  b.data.guard = { x: b.x, y: b.y, vx: b.vx, mode: b.data.mode, toX: p.x, toY: p.y - 10, t: 0 };
  b.data.mode = 'guard';
  b.flags.standable = b.flags.plug = false;
  hurtBee(w, b, damage);
  if (b.data.hp <= 0) { b.x = p.x; b.y = p.y; }
  say(w, p, 'Protected!', COLORS.gold);
  return true;
}

function guardFlight(b: Entity, dt: number) {
  const g = b.data.guard;
  g.t += dt;
  const k = Math.sin(Math.min(1, g.t / 0.32) * Math.PI);
  b.x = g.x + (g.toX - g.x) * k;
  b.y = g.y + (g.toY - g.y) * k - 14 * k;
  if (g.t >= 0.32) {
    b.x = g.x; b.y = g.y; b.vx = g.vx;
    b.data.mode = g.mode;
    b.flags.standable = b.flags.plug = true;
    delete b.data.guard;
  }
}

function syncFourthBee(w: World, p: Entity) {
  const s = slots(p);
  if (hasSkill(p, 'growinghive') && s.length === BEES) {
    s.push(p.data.reserveBee ?? { hp: 100, down: 0 });
    delete p.data.reserveBee;
  } else if (!hasSkill(p, 'growinghive') && s.length > BEES) {
    const extra = beesOf(w, p).find(b => b.data.slot === BEES);
    if (extra) {
      if (extra.data.hp <= 0) downBee(w, extra, p);
      else { dropCargo(w, extra); stow(extra, p); }
    }
    p.data.reserveBee = s.pop();
  }
}

export const beekeeper: PlayerClass = {
  name: 'Beekeeper',
  // Hive and bee attachments (slots are placeholders).
  weapon: { name: 'hive', slots: ['roof', 'door', 'combs', 'stand', 'smoker'] },
  act(w, p, inp) {
    const d = p.data;
    d.inAx = inp.ax;
    d.inUp = inp.up;
    d.inDown = inp.down;
    if (d.buf.action > 0) {
      d.buf.action = 0;
      keeperPress(w, p);
    }
    if (d.buf.sig > 0) {
      d.buf.sig = 0;
      const hive = hiveOf(w, p);
      if (hive && inp.down && hasSkill(p, 'mobilehive')) recallBees(w, p);
      else if (hive && Math.abs(p.x - hive.x) < 90 && Math.abs(p.y - hive.y) < 80) packHive(w, p, 'hive picked up');
      else if (hive && hasSkill(p, 'mobilehive') && inRing(hive, p.x, p.y - 20)) {
        puff(w, hive.x, hive.y);
        hive.x = hive.px = p.x;
        hive.y = hive.py = p.y;
        puff(w, hive.x, hive.y);
      } else if (hive) recallBees(w, p);
      else say(w, p, 'A places the hive');
    }
  },
  beforeMove(w, p, inp, dt) {
    const d = p.data;
    d.inAx = inp.ax;
    d.inUp = inp.up;
    d.inDown = inp.down;
    syncFourthBee(w, p);
    if (d.carry && hasSkill(p, 'beelift')) p.vy = Math.min(p.vy, 105);
    const out = new Set(beesOf(w, p).map((b) => b.data.slot));
    slots(p).forEach((s, i) => {
      if (out.has(i)) return;
      if (s.down > 0) {
        s.down -= dt * (1 + wornHatSteps(p) * HAT_RECOVERY_RATE);
        if (s.down <= 0) s.hp = 50;
      } else s.hp = Math.min(100, s.hp + 12 * dt);
    });
  },
  afterMove(w, p) {
    const b = w.get(p.data.carry);
    if (b && b.heldBy === p.id) {
      b.x = p.x;
      b.y = p.y - 58;
      b.vx = b.vy = 0;
    } else p.data.carry = 0;
  },
  runFactor: (p) => (p.data.carry ? 180 / 216 : 1),
  canJump: () => true,
  canDash: () => true,
  busy: () => false,
  power: () => 1,
  absorbHit: intercept,
  onHurt() {},
};

// ---------------------------------------------------------------- hive

export const hiveBehavior: Behavior = {
  update(w, h, dt) {
    const p = w.get(h.data.owner);
    if (!p || p.data.hive !== h.id || p.data.cls !== 'bee' || p.data.dead > 0) {
      if (p && p.data.hive === h.id) packHive(w, p);
      else h.gone = true;
      return;
    }
    h.data.range = ringScale(p);
    h.data.nets = hasSkill(p, 'honeynet') ? honeyNets(w, beesOf(w, p)) : undefined;
    if (!inRing(h, p.x, p.y - 20)) {
      h.data.away += dt;
      if (h.data.away >= HIVE_LEAVE) packHive(w, p, 'hive packed up: bees recalled');
    } else h.data.away = Math.max(0, h.data.away - dt * 2);
  },
};

// ---------------------------------------------------------------- bees

/** Stings damage living targets and also knock loose props into play. */
function stingTargets(w: World, b: Entity) {
  return w.near(b.x - b.hw - 100, b.y - b.h - 100, b.x + b.hw + 100, b.y + 100).filter((m) => {
    if (m.kind === 'player' || m.spawn > 0 || m.heldBy || m.gone || m.asleep) return false;
    const prop = m.flags.grabbable && m.flags.standable && !m.flags.noPush;
    return !!prop || (!!m.flags.hittable && m.hp > 0);
  });
}

const LIFT = { height: 3.5 * TS, grab: 0.12, climb: 0.55, hover: 0.12 };

/** Catch the crate where it is, then fly directly above it. Leave room for
 * both bodies under solid ceilings. One-way platforms catch the drop. */
function liftCrate(w: World, b: Entity, crate: Entity) {
  const top = crate.y - crate.h;
  // A light brush can catch a handle even below the damage threshold.
  if (Math.abs(crate.x - b.x) > b.hw + crate.hw || b.y < top || b.y - b.h > crate.y) return false;
  const limit = Math.max(top - LIFT.height, (crate.data.home?.zone.y0 ?? -Infinity) + 10);
  let end = limit;
  const left = Math.floor((crate.x - b.hw) / TS);
  const right = Math.floor((crate.x + b.hw) / TS);
  for (let row = Math.floor((top - 1) / TS); row >= Math.floor((limit - b.h) / TS); row--) {
    for (let col = left; col <= right; col++) {
      if (w.map.solid(col, row)) end = Math.max(end, (row + 1) * TS + b.h);
    }
  }
  if (end >= top) return false;
  crate.heldBy = b.id;
  crate.onGround = false;
  crate.ground = null;
  crate.vx = crate.vy = crate.flying = 0;
  b.vx = b.vy = 0;
  b.onGround = false;
  b.ground = null;
  b.data.mode = 'lift';
  b.data.cargo = { id: crate.id, x: b.x, y: b.y, top, end, elapsed: 0 };
  puff(w, crate.x, top);
  return true;
}

function dropCargo(w: World, b: Entity) {
  const cargo = b.data.cargo;
  if (!cargo) return;
  delete b.data.cargo;
  const crate = w.get(cargo.id);
  if (!crate || crate.gone || crate.heldBy !== b.id) return;
  crate.heldBy = 0;
  fling(crate, 0, 0, 0, 1.2);
  crate.thrower = b.data.owner;
  crate.throwerT = 2;
  crate.data.beeUntil = w.time + 0.3;
}

function carryCrate(w: World, b: Entity, dt: number) {
  const cargo = b.data.cargo;
  const crate = w.get(cargo.id);
  if (crate && !crate.gone && crate.heldBy === b.id) {
    cargo.elapsed += dt;
    const grab = Math.min(1, cargo.elapsed / LIFT.grab);
    const t = clamp((cargo.elapsed - LIFT.grab) / LIFT.climb, 0, 1);
    const rise = (cargo.top - cargo.end) * t * t * (3 - 2 * t);
    const y = cargo.y + (cargo.top - cargo.y) * grab - rise;
    b.vy = (y - b.y) / dt;
    b.x = cargo.x + (crate.x - cargo.x) * grab;
    b.y = y;
    crate.y = cargo.top + crate.h - rise;
    if (cargo.elapsed < LIFT.grab + LIFT.climb + LIFT.hover) return;
    puff(w, b.x, b.y);
  }
  dropCargo(w, b);
  b.data.mode = 'air';
  b.vx = b.data.tdir * PATROL;
  b.vy = 0;
  settle(w, b);
}

/** A flying bee pays for the sting, but both velocities come from the
 * same contact impulse as other throws. A bank can hit the same target again. */
function ricochet(w: World, b: Entity) {
  const d = b.data;
  const swoop = d.mode === 'swoop';
  for (const m of stingTargets(w, b)) {
    if (m.kind === 'crate' && liftCrate(w, b, m)) return true;
    const result = impactImpulse(b, m);
    if (!result) continue;
    const owner = w.get(d.owner)!;
    if (liveMonster(m)) splitSwarm(w, b, owner, m);
    sting(w, m, m.kind === 'burrow' ? nestDamage(b, result.closing) : pct(m, swoop ? 0.26 : 0.2), owner);
    fling(m, result.vx, result.vy, swoop ? 1 : 0.9, swoop ? 1.2 : 1.1);
    m.thrower = d.owner;
    m.throwerT = 1.2;
    hurtBee(w, b, (swoop ? 5 : 6) * (m.flags.heavy ? 2 : 1));
    d.toss = false;
    d.mode = 'thrown';
    d.platId = null;
    if (b.vx) d.tdir = sign(b.vx);
    w.emit({ t: 'hitstop', s: 0.04 });
    return true;
  }
  return false;
}

/** Landing on a surface between two positions. */
function landOn(w: World, b: Entity, prevY: number, inset: number, skipId: number | null = null): Surface | null {
  for (const s of w.map.surfaces) if (s.id !== skipId && b.x > s.x + inset && b.x < s.x + s.w - inset && prevY <= s.y && b.y >= s.y) return s;
  return null;
}

/** If the bee ended up inside ground, put it on top. */
function embedLand(w: World, b: Entity): Surface | null {
  const tx = Math.floor(b.x / TS);
  let ty = Math.floor((b.y - 1) / TS);
  if (!w.map.solid(tx, ty)) return null;
  while (ty > 0 && w.map.solid(tx, ty - 1)) ty--;
  return w.map.groundSurface(tx, ty);
}

function toPlat(b: Entity, s: Surface) {
  b.y = s.y;
  b.data.mode = 'plat';
  b.data.platId = s.id;
}

export const beeBehavior: Behavior = {
  update(w, b, dt) {
    const d = b.data;
    d.flash = Math.max(0, d.flash - dt);
    d.t += dt;
    const owner = w.get(d.owner);
    const hive = owner ? hiveOf(w, owner) : undefined;
    if (!owner || !hive || hive.gone) {
      dropCargo(w, b);
      b.gone = true;
      return;
    }
    if (d.hp <= 0) {
      downBee(w, b, owner);
      return;
    }
    d.jellyReady = hasSkill(owner, 'jelly') && !d.jellySpent;
    if (d.jellyReady && d.hp < 100 && w.time - d.lastHurt >= 4) {
      d.hp = Math.min(100, d.hp + 30);
      d.jellySpent = true;
      d.jellyReady = false;
      say(w, b, 'Royal Jelly', COLORS.gold);
    }
    if (b.heldBy) return;
    if (b.vx) d.dir = sign(b.vx);

    switch (d.mode) {
      case 'guard': return guardFlight(b, dt);
      case 'lift': return carryCrate(w, b, dt);
      case 'home': {
        const ax = hive.x - b.x;
        const ay = hive.y - 10 - b.y;
        const L = Math.hypot(ax, ay);
        if (d.returnHits && hasSkill(owner, 'bumble')) stingsInFlight(w, b, owner, d.returnHits, 0.12);
        if (L < 300 * dt + 4) return stow(b, owner);
        b.vx = (ax / L) * 300;
        b.x += b.vx * dt;
        b.y += (ay / L) * 300 * dt;
        return;
      }
      case 'swoop': {
        d.timer -= dt;
        const py = b.y;
        const dir = d.tdir;
        let end = d.timer <= 0;
        let landed = false;
        if (!d.platId) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const s = landOn(w, b, py, 6, d.skipId) ?? embedLand(w, b);
          if (s) {
            b.y = s.y;
            d.platId = s.id;
            landed = true;
            b.vy = 0;
            b.vx = dir * SWOOP.run;
            w.emit({ t: 'shake', s: 0.08 });
            puff(w, b.x, b.y);
          }
        } else {
          const pl = surf(w, d.platId)!;
          b.x += b.vx * dt;
          if (b.x < pl.x + 34 || b.x > pl.x + pl.w - 34) {
            b.x = clamp(b.x, pl.x + 34, pl.x + pl.w - 34);
            end = true;
          }
        }
        if (w.map.solid(Math.floor((b.x + dir * 34) / TS), Math.floor((b.y - 22) / TS))) {
          b.x -= b.vx * dt;
          end = true;
        }
        const hit = ricochet(w, b);
        if (landed && hasSkill(owner, 'divebomb')) {
          blast(w, b.x, b.y, 95, 0.12, 320, { by: owner.id, noHeat: true, nestDamageScale: BEE_NEST_DAMAGE_SCALE });
        }
        if (hit) return;
        if (end) {
          b.vy = 0;
          d.skipId = null;
          if (d.platId) {
            d.mode = 'plat';
            b.vx = dir * PATROL;
            settle(w, b);
          } else {
            d.mode = 'falling';
            d.fallY = b.y;
            b.vx = 0;
          }
        }
        return;
      }
      case 'thrown': {
        d.timer -= dt;
        // Use terrain physics without making bees generic combat projectiles.
        // Props are sting targets, so their tops shouldn't catch the bee.
        moveEntity(b, w.map, [], dt, d.toss ? 1500 : 500, BEE_REBOUND);
        if (b.vx && !inRing(hive, b.x + sign(b.vx) * b.hw, b.y - 22) &&
            (b.x - ringX(hive)) * b.vx > 0) b.vx *= -BEE_REBOUND.hard;
        if (b.vx) d.tdir = sign(b.vx);
        ricochet(w, b);
        if (d.mode === 'lift') return;
        if (b.onGround || (d.toss && b.vy >= 0) || d.timer <= 0) {
          if (b.ground) toPlat(b, b.ground);
          else d.mode = 'air';
          b.onGround = false;
          b.ground = null;
          b.vy = 0;
          b.vx = d.tdir * PATROL;
          settle(w, b);
        }
        return;
      }
      case 'falling': {
        const py = b.y;
        b.vy = Math.min(900, b.vy + 1400 * dt);
        b.y += b.vy * dt;
        const s = landOn(w, b, py, 6) ?? embedLand(w, b);
        if (s) toPlat(b, s);
        if (d.mode === 'plat' || b.y - d.fallY > 420) {
          b.vy = 0;
          b.vx = d.tdir * PATROL;
          if (d.mode === 'plat') {
            const pl = surf(w, d.platId)!;
            b.x = clamp(b.x, pl.x + 34, pl.x + pl.w - 34);
          } else d.mode = 'air';
          settle(w, b);
        }
        return;
      }
    }

    // Patrol: walk a platform, or fly back and forth, inside the ring.
    b.x += b.vx * dt;
    if (d.mode === 'plat') {
      const pl = surf(w, d.platId)!;
      const lo = Math.max(pl.x + 34, ringX(hive) - HIVE_RX * (hive.data.range ?? 1) + 20);
      const hi = Math.min(pl.x + pl.w - 34, ringX(hive) + HIVE_RX * (hive.data.range ?? 1) - 20);
      if (b.x < lo) {
        b.x = lo;
        b.vx = Math.abs(b.vx);
      }
      if (b.x > hi) {
        b.x = hi;
        b.vx = -Math.abs(b.vx);
      }
    } else {
      const turn = () => {
        b.vx = -b.vx;
        b.x += b.vx * dt * 2;
      };
      if (b.vx && !inRing(hive, b.x + sign(b.vx) * 36, b.y - 22)) turn();
      else if (b.vx && w.map.solid(Math.floor((b.x + sign(b.vx) * 35) / TS), Math.floor((b.y - 22) / TS))) turn();
      else
        for (const s of w.map.ledges)
          if (b.x + 34 > s.x && b.x - 34 < s.x + s.w && b.y > s.y + 2 && b.y - 44 < s.y + 20) {
            turn();
            break;
          }
      // Something standing on a flying bee slowly weighs it down.
      if (w.near(b.x - 80, b.y - 140, b.x + 80, b.y + 20).some((e) => e.onGround && e.ground?.ent === b.id)) {
        const py = b.y;
        b.y += 26 * dt;
        const s = landOn(w, b, py, 0);
        if (s) toPlat(b, s);
      }
    }

    // Sting and block monsters that touch it.
    for (const m of stingTargets(w, b)) {
      if (Math.abs(m.x - b.x) >= b.hw + (m.hitHw ?? m.hw) ||
          m.y <= b.y - 50 || m.y - (m.hitH ?? m.h) >= b.y) continue;
      if ((m.data.beeUntil ?? 0) > w.time) continue;
      const dir = sign(m.x - b.x) || sign(b.vx) || 1;
      sting(w, m, pct(m, 0.12), owner);
      fling(m, dir * (b.vx ? 460 : 340) * (m.flags.heavy ? 0.75 : 1), -240, 0.6, 0.9);
      m.thrower = d.owner;
      m.throwerT = 1;
      m.data.beeUntil = w.time + 0.5;
      hurtBee(w, b, m.flags.heavy ? 20 : 12);
      if (d.hp <= 0) break;
      w.emit({ t: 'hitstop', s: 0.02 });
    }
  },
};
