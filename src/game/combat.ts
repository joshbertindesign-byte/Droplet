import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { SPIKE } from '../sim/tiles';
import { credit, hurtPlayer, power } from './player';

export const COLORS = {
  white: 0xffffff,
  gold: 0xffd84a,
  orange: 0xffb86b,
  cyan: 0x8fe9ff,
  grey: 0xc9d1e8,
  red: 0xff6b6b,
  slime: 0x9cc26b,
  bigSlime: 0xddd884,
  wood: 0xb07a43,
  stone: 0xa9afc0,
  water: 0x7cc9f7,
};

/** A share of something's max health, at least 1. Bosses take a much smaller share. */
export const pct = (e: Entity, f: number) => Math.max(1, Math.round(e.maxHp * f * (e.flags.boss ? (e.data.state === 'down' ? 0.3 : 0.12) : 1)));

/**
 * Damage something. `by` is the player responsible, if any (otherwise whoever last
 * sent it flying). Players who hit a monster share the credit when it dies.
 */
export function strike(w: World, e: Entity, dmg: number, color = COLORS.white, size = 20, by = 0) {
  if (!e.flags.hittable || e.hp <= 0) return;
  const who = w.get(by || e.thrower);
  if (who && who.kind === 'player') {
    const list: number[] = (e.data.hitBy ??= []);
    if (!list.includes(who.id)) list.push(who.id);
    if (e.flags.boss) {
      const hits: Record<number, number> = (e.data.hits ??= {});
      hits[who.id] = (hits[who.id] ?? 0) + 1;
    }
  }
  dmg = Math.max(1, Math.round(dmg));
  e.hp -= dmg;
  e.flash = 0.12;
  if (!e.data.quiet) w.emit({ t: 'float', x: e.x, y: e.y - 72 * e.size, text: '' + dmg, color, size });
}

export function fling(e: Entity, vx: number, vy: number, stun: number, flying: number) {
  if (e.flags.boss) {
    // Bosses don't fly; every knock fills their stagger bar.
    if (e.data.state !== 'down') e.data.stag = (e.data.stag ?? 0) + 14;
    e.flash = 0.12;
    return;
  }
  if (e.flags.noPush) return;
  e.vx = vx;
  e.vy = vy;
  e.onGround = false;
  e.stun = Math.max(e.stun, stun);
  e.flying = flying;
  e.data.state = 'walk';
}

/** Hands a flying object's "who threw this" on, so chains of hits keep crediting the thrower. */
function passCredit(from: Entity, to: Entity) {
  if (from.thrower) {
    to.thrower = from.thrower;
    to.throwerT = Math.max(to.throwerT, from.throwerT, 1);
  }
}

/** The box used when things bump into each other. */
const box = (e: Entity) => ({ hw: e.hitHw ?? e.hw, h: e.hitH ?? e.h });

/** Is this something a flying object can smack into? Players are never hit by thrown things. */
const bumpable = (o: Entity) => o.kind !== 'player' && !o.heldBy && o.spawn <= 0 && !o.gone && !o.flags.noPush && (o.flags.hittable || o.flags.standable);

/**
 * A radial shockwave: damages hittable things, and pushes everything that isn't a
 * player or being carried, crates included.
 */
export function blast(w: World, x: number, y: number, R: number, share: number, force: number, opts: { skip?: number; by?: number; noHeat?: boolean } = {}) {
  const by = opts.by ? w.get(opts.by) : undefined;
  const k = by ? power(by) : 1;
  let n = 0;
  w.emit({ t: 'ring', x, y: y - 10, r: R, color: R > 200 ? COLORS.gold : 0xffaa5a });
  w.emit({ t: 'shake', s: R > 200 ? 0.35 : 0.18 });
  w.emit({ t: 'hitstop', s: 0.06 });
  w.emit({ t: 'splat', x, y: y - 2, color: COLORS.stone, n: 12 });
  for (const m of w.near(x - R, y - R, x + R, y + R)) {
    if (m.id === opts.skip || m.kind === 'player' || m.heldBy || m.spawn > 0 || m.gone || m.flags.noPush) continue;
    if (Math.hypot(m.x - x, m.y - y) > R) continue;
    const dir = sign(m.x - x) || (by ? by.face : 1);
    if (m.flags.hittable && m.hp > 0) {
      strike(w, m, pct(m, share * k), COLORS.orange, 20, by?.id);
      n++;
    }
    fling(m, dir * force * (m.flags.heavy ? 0.75 : 1), -280, 0.8, 0.9);
    if (by) {
      m.thrower = by.id;
      m.throwerT = 2;
    }
    m.hitCd = 0.05;
  }
  if (by && !opts.noHeat) credit(by, 6 + 8 * n);
}

/** A big zombie bursting: hurts monsters around it and players standing too close. */
export function explode(w: World, x: number, y: number, skip: number) {
  const R = 100;
  w.emit({ t: 'ring', x, y, r: R, color: 0xffe678 });
  w.emit({ t: 'splat', x, y, color: 0xffd27a, n: 20 });
  w.emit({ t: 'shake', s: 0.22 });
  w.emit({ t: 'hitstop', s: 0.05 });
  for (const o of w.near(x - R, y - R, x + R, y + R + 50)) {
    if (o.id === skip || o.heldBy || o.spawn > 0 || o.gone || o.flags.noPush) continue;
    if (Math.hypot(o.x - x, o.y - 25 - y) > (o.kind === 'player' ? R * 0.8 : R)) continue;
    const dir = sign(o.x - x) || 1;
    if (o.kind === 'player') {
      hurtPlayer(w, o, 12, dir, 380, 400, 0.35);
      continue;
    }
    if (o.flags.hittable) strike(w, o, pct(o, 0.35), 0xffe680, 22);
    fling(o, dir * 420 * (o.flags.heavy ? 0.75 : 1), -380, 0.7, 0.8);
  }
}

/**
 * The physical rules every object shares, run once per tick after everything moved:
 * flying things hurt what they hit, walls and hard landings hurt flying things, and
 * dead things either fly on as limp bodies or burst.
 */
export function collisions(w: World, dt: number) {
  for (const e of w.ents) {
    if (e.gone || e.heldBy || e.spawn > 0 || e.asleep) continue;
    const thrower = w.get(e.thrower);
    const k = thrower ? power(thrower) : 1;
    const alive = e.flags.hittable && e.hp > 0;

    // Smacked into a wall (thorns hurt a lot more).
    if (e.flying > 0 && e.wallHit > 300) {
      const spiked = e.wallTile === SPIKE;
      if (alive) strike(w, e, pct(e, (spiked ? 0.35 : 0.15) * k), spiked ? 0xff8a5c : COLORS.grey, spiked ? 24 : 18);
      if (thrower) credit(thrower, 7);
      w.emit({ t: 'splat', x: e.x, y: e.y - 28, color: splatColor(e), n: 5 });
      w.emit({ t: 'hitstop', s: 0.04 });
    }
    // Hard landing.
    if (e.flying > 0 && e.onGround && e.impact > 640) {
      if (alive) strike(w, e, pct(e, 0.15 * k), COLORS.grey, 18);
      if (thrower) credit(thrower, 7);
      e.flying = 0;
      w.emit({ t: 'splat', x: e.x, y: e.y, color: COLORS.stone, n: 5 });
    }
    // Hit another object in flight. Each pair can only bump once in a short while,
    // but the thing that got hit can go straight on to hit the next one (chains).
    const speed = Math.hypot(e.vx, e.vy);
    // (Cannonballs have their own hit rules in pirate.ts.)
    if ((e.flying > 0 || e.corpse > 0) && e.hitCd <= 0 && speed > 200 && e.kind !== 'ball') {
      const bumped: Record<number, number> = (e.data.bumped ??= {});
      const eb = box(e);
      for (const o of w.near(e.x - eb.hw - 100, e.y - eb.h - 100, e.x + eb.hw + 100, e.y + 100)) {
        if (o === e || o.asleep || !bumpable(o) || (bumped[o.id] ?? 0) > w.time) continue;
        const ob = box(o);
        if (Math.abs(o.x - e.x) > eb.hw + ob.hw || Math.abs(o.y - ob.h / 2 - (e.y - eb.h / 2)) > (eb.h + ob.h) / 2) continue;
        if (alive) strike(w, e, pct(e, 0.2 * k), COLORS.cyan, 20, thrower?.id);
        if (o.flags.hittable) strike(w, o, pct(o, 0.2 * k), COLORS.cyan, 20, thrower?.id);
        if (thrower) credit(thrower, 14);
        passCredit(e, o);
        const push = clamp(e.mass / o.mass, 0.3, 1.5);
        fling(o, e.vx * 0.7 * push, Math.min(e.vy * 0.7, -220), 0.6, 0.6);
        bumped[o.id] = w.time + 0.3;
        (o.data.bumped ??= {})[e.id] = w.time + 0.3;
        e.vx *= e.corpse > 0 ? 0.65 : 0.4;
        w.emit({ t: 'splat', x: (e.x + o.x) / 2, y: e.y - 28, color: splatColor(o), n: 6 });
        w.emit({ t: 'hitstop', s: 0.04 });
        if (e.corpse > 0 && e.flags.heavy) e.corpse = 0.001; // big bodies burst on contact
        break;
      }
    }
    // Limp bodies fade once they settle.
    if (e.corpse > 0) {
      e.corpse -= dt;
      if (e.corpse <= 0 || (e.onGround && speed < 80)) burst(w, e);
    }
  }

  // Deaths.
  for (const e of w.ents) {
    if (e.gone || e.asleep || e.kind === 'player' || !e.flags.hittable || e.hp > 0 || e.corpse > 0) continue;
    const holder = w.get(e.heldBy);
    if (holder) releaseHeld(holder);
    e.heldBy = 0;
    if (e.kind === 'zombie' && e.flying > 0 && (!e.onGround || Math.hypot(e.vx, e.vy) > 200)) {
      // Keep flying as a limp body that still hits things.
      e.corpse = 1.2;
      e.hitCd = Math.min(e.hitCd, 0.1);
    } else burst(w, e);
  }
}

function splatColor(e: Entity) {
  if (e.kind === 'crate') return COLORS.wood;
  if (e.kind === 'ball') return COLORS.stone;
  return e.flags.heavy ? COLORS.bigSlime : COLORS.slime;
}

// What happens when a kind of thing is destroyed (e.g. a barrel drops its key) is in registry.ts.
import { ON_DESTROY, ON_KILL } from './registry';
export { ON_DESTROY };

function burst(w: World, e: Entity) {
  if (e.gone) return;
  e.gone = true;
  if (e.hp <= 0 && e.kind !== 'player') w.emit({ t: 'defeat', id: e.id });
  if (e.maxHp > 0 && e.kind !== 'player') for (const k of ON_KILL) k(w, e);
  const special = ON_DESTROY[e.kind];
  if (special) return special(w, e);
  w.emit({ t: 'splat', x: e.x, y: e.y - 28, color: splatColor(e), n: 14 });
  if (e.onGround) w.emit({ t: 'puddle', x: e.x, y: e.y });
  if (e.kind === 'zombie' && e.flags.heavy) explode(w, e.x, e.y - 30, e.id);
}

/** Let go of whatever this entity is carrying. */
export function releaseHeld(holder: Entity) {
  const id = holder.data.grab as number;
  holder.data.grab = 0;
  return id;
}
