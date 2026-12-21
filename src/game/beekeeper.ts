import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { TS, type Surface } from '../sim/tiles';
import type { Behavior, World } from '../sim/world';
import { COLORS, fling, pct, strike } from './combat';
import type { PlayerClass } from './player';

/**
 * The beekeeper: plants a hive that claims a ring of ground, and works three bees inside it.
 *
 *   A (no hive)          place the hive where you stand
 *   A at the hive        take a bee out (you carry it overhead)
 *   A next to a bee      pick it up
 *   A while carrying     standing: set it down to patrol the platform the way you face
 *                        in the air: let go, it flies wall to wall
 *                        moving: throw it (stings what it passes, lands, patrols)
 *                        ↑: toss it up to fly at that height
 *                        ↓: set it down to stay still
 *                        ↓ + ←/→: swoop it diagonally down through your platform
 *   S at the hive        pick the hive up
 *   S elsewhere          call every bee home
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

export function inRing(hive: Entity | undefined, x: number, y: number) {
  if (!hive || hive.gone) return false;
  const dx = (x - hive.x) / HIVE_RX;
  const dy = (y - hive.y) / HIVE_RY;
  return dx * dx + dy * dy <= 1;
}

const puff = (w: World, x: number, y: number) => w.emit({ t: 'splat', x, y, color: 0xfff1a0, n: 8 });
const say = (w: World, p: Entity, text: string, color = COLORS.grey, size = 14) => w.emit({ t: 'float', x: p.x, y: p.y - 92, text, color, size });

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
    stow(b, p);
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
    Object.assign(b.data, { mode: 'home', hit: [] });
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
    if (moving) return { act: 'throw', label: 'throw: stings, lands, patrols' };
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
    if (b.heldBy || ['home', 'thrown', 'falling', 'swoop'].includes(b.data.mode)) continue;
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
    hw: 33,
    h: 44,
    topHalf: 34,
    heldBy: p.id,
    flags: { standable: true, noPush: true, plug: true },
    data: { owner: p.id, slot, hp: slots(p)[slot].hp, mode: 'held', platId: null, t: 0, hit: [] as number[], flash: 0, tdir: p.face, toss: false, timer: 0, fallY: 0, skipId: null, dir: p.face },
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
    const hive = w.add('hive', t.hiveX, pl.y, { hw: HIVE_HALF_WIDTH, h: 60, data: { owner: p.id, away: 0 } });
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
  Object.assign(b.data, { t: 0, hit: [], platId: null, skipId: null, toss: false });
  const bd = b.data;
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
    Object.assign(bd, { mode: 'thrown', timer: 0.55, tdir: dir });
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
      if (hive && Math.abs(p.x - hive.x) < 90 && Math.abs(p.y - hive.y) < 80) packHive(w, p, 'hive picked up');
      else if (hive) recallBees(w, p);
      else say(w, p, 'A places the hive');
    }
  },
  beforeMove(w, p, inp, dt) {
    const d = p.data;
    d.inAx = inp.ax;
    d.inUp = inp.up;
    d.inDown = inp.down;
    const out = new Set(beesOf(w, p).map((b) => b.data.slot));
    slots(p).forEach((s, i) => {
      if (out.has(i)) return;
      if (s.down > 0) {
        s.down -= dt;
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
  onHurt() {},
  reset(w, p) {
    packHive(w, p);
    slots(p);
  },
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
    if (!inRing(h, p.x, p.y - 20)) {
      h.data.away += dt;
      if (h.data.away >= HIVE_LEAVE) packHive(w, p, 'hive packed up: bees recalled');
    } else h.data.away = Math.max(0, h.data.away - dt * 2);
  },
};

// ---------------------------------------------------------------- bees

/** Monsters this bee is touching. */
function touching(w: World, b: Entity, reach: number, below: number) {
  return w.near(b.x - reach - 80, b.y - 60, b.x + reach + 80, b.y + below + 120).filter((m) => m.kind !== 'player' && m.flags.hittable && m.hp > 0 && m.spawn <= 0 && !m.heldBy && !m.gone && Math.abs(m.x - b.x) < reach + 18 * m.size && m.y > b.y - 50 && m.y - 44 * m.size < b.y + below);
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
      b.gone = true;
      return;
    }
    if (d.hp <= 0) {
      const s = slots(owner)[d.slot];
      s.hp = 0;
      s.down = 8;
      if (owner.data.carry === b.id) owner.data.carry = 0;
      b.gone = true;
      w.emit({ t: 'splat', x: b.x, y: b.y - 22, color: COLORS.gold, n: 16 });
      w.emit({ t: 'float', x: b.x, y: b.y - 60, text: 'bee down', color: COLORS.red, size: 16 });
      return;
    }
    if (b.heldBy) return;
    if (b.vx) d.dir = sign(b.vx);

    switch (d.mode) {
      case 'home': {
        const ax = hive.x - b.x;
        const ay = hive.y - 10 - b.y;
        const L = Math.hypot(ax, ay);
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
        if (!d.platId) {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const s = landOn(w, b, py, 6, d.skipId) ?? embedLand(w, b);
          if (s) {
            toPlat(b, s);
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
        for (const m of touching(w, b, 42, 10)) {
          if (d.hit.includes(m.id)) continue;
          d.hit.push(m.id);
          strike(w, m, pct(m, 0.26), COLORS.gold, 22, d.owner);
          fling(m, dir * 480 * (m.flags.heavy ? 0.75 : 1), -340, 1, 1.2);
          m.thrower = d.owner;
          m.throwerT = 1.2;
          d.hp -= m.flags.heavy ? 10 : 5;
          d.flash = 0.15;
          w.emit({ t: 'hitstop', s: 0.04 });
        }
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
        const py = b.y;
        b.vy += (d.toss ? 1500 : 500) * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        let stop = false;
        if (b.vx && w.map.solid(Math.floor((b.x + (sign(b.vx) || 1) * 34) / TS), Math.floor((b.y - 22) / TS))) {
          b.x -= b.vx * dt;
          stop = true;
        }
        if (b.vy < 0 && w.map.solid(Math.floor(b.x / TS), Math.floor((b.y - 44) / TS))) {
          b.vy = 0;
          stop = true;
        }
        if (b.vy > 0) {
          const s = landOn(w, b, py, 10);
          if (s) {
            toPlat(b, s);
            stop = true;
          }
        }
        if (!stop) {
          const s = embedLand(w, b);
          if (s) {
            toPlat(b, s);
            stop = true;
          }
        }
        if (d.toss && b.vy >= 0) stop = true;
        for (const m of touching(w, b, 40, 6)) {
          if (d.hit.includes(m.id)) continue;
          d.hit.push(m.id);
          strike(w, m, pct(m, 0.2), COLORS.gold, 20, d.owner);
          fling(m, (sign(b.vx || m.x - b.x) || 1) * 520 * (m.flags.heavy ? 0.75 : 1), -260, 0.9, 1.1);
          m.thrower = d.owner;
          m.throwerT = 1.2;
          d.hp -= m.flags.heavy ? 12 : 6;
          d.flash = 0.15;
          b.vx *= 0.7;
        }
        if (stop || d.timer <= 0) {
          b.vy = 0;
          if (d.mode === 'plat' || d.toss) {
            b.vx = d.tdir * PATROL;
            if (d.toss) {
              d.mode = 'air';
              d.platId = null;
            }
            settle(w, b);
          } else {
            d.mode = 'falling';
            d.fallY = b.y;
            b.vx = 0;
          }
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
      const lo = Math.max(pl.x + 34, hive.x - HIVE_RX + 20);
      const hi = Math.min(pl.x + pl.w - 34, hive.x + HIVE_RX - 20);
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
    for (const m of touching(w, b, 36, 0)) {
      if ((m.data.beeUntil ?? 0) > w.time) continue;
      const dir = sign(m.x - b.x) || sign(b.vx) || 1;
      strike(w, m, pct(m, 0.12), COLORS.gold, 18, d.owner);
      fling(m, dir * (b.vx ? 460 : 340) * (m.flags.heavy ? 0.75 : 1), -240, 0.6, 0.9);
      m.thrower = d.owner;
      m.throwerT = 1;
      m.data.beeUntil = w.time + 0.5;
      d.hp -= m.flags.heavy ? 20 : 12;
      d.flash = 0.15;
      w.emit({ t: 'hitstop', s: 0.02 });
    }
  },
};
