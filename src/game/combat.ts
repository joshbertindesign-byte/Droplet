import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { GRAVITY, hardContact, impactImpulse, inFlight, REBOUND } from '../sim/physics';
import { SPIKE } from '../sim/tiles';
import { starBurst } from './showstopper';
import { credit, hurtPlayer, power } from './player';

export const COLORS = {
  white: 0xffffff,
  gold: 0xffd84a,
  orange: 0xffb86b,
  fire: 0xff5722,
  cyan: 0x8fe9ff,
  grey: 0xc9d1e8,
  red: 0xff6b6b,
  slime: 0x9cc26b,
  bigSlime: 0xddd884,
  wood: 0xb07a43,
  stone: 0xa9afc0,
  water: 0x7cc9f7,
};

/** Percentage attacks use a fixed baseline against nests so increasing
 * durability doesn't also increase slam, sting and burn damage. */
export function pct(e: Entity, f: number) {
  const base = e.data.destructible ? 60 : e.maxHp;
  const scale = e.flags.boss ? (e.data.state === 'down' ? 0.3 : 0.12) : 1;
  return Math.max(1, Math.round(base * f * scale));
}

/**
 * Damage something. `by` is the player responsible, if any (otherwise whoever last
 * sent it flying). Players who hit a monster share the credit when it dies.
 */
export function strike(w: World, e: Entity, dmg: number, color = COLORS.white, size = 20, by = 0, ongoing = false) {
  if (!e.flags.hittable || e.hp <= 0) return;
  const who = w.get(by || e.thrower);
  if (who && who.kind === 'player') {
    const list: number[] = (e.data.hitBy ??= []);
    if (!list.includes(who.id)) list.push(who.id);
    if (e.flags.boss && !ongoing) {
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
  delete e.data.starThrow;
  if (e.data.ringOut) delete e.data.ringOut;
  if (e.data.tossedBy) e.data.tossedBy = 0; // A new launch ends the original juggle.
  e.vx = vx;
  e.vy = vy;
  e.onGround = false;
  e.stun = Math.max(e.stun, stun);
  e.flying = flying;
  e.data.state = 'walk';
}

/** Fixed HP damage keeps rare nests tougher. A heavy or fast direct hit
 * does more work than a glancing one. */
export function nestDamage(body: Entity, closing: number) {
  return Math.round(clamp(body.mass * closing / 25, 8, 48));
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

/** Players use their own damage and knockback response. */
const bumpable = (o: Entity) => o.kind !== 'player' && !o.heldBy && o.spawn <= 0 && !o.gone && (o.flags.hittable || (o.flags.standable && !o.flags.noPush));

export const EN_FUEGO = { heat: 75, ticks: 6, interval: 0.5, share: 0.025 };

function tickBurn(w: World, e: Entity) {
  const burn = e.data.burn;
  if (e.age + 1e-8 < burn.next) return;
  // Keep credit with the slammer without counting each tick as a new boss hit.
  strike(w, e, pct(e, EN_FUEGO.share), COLORS.fire, 14, burn.by, true);
  burn.next += EN_FUEGO.interval;
  if (--burn.left === 0 || e.hp <= 0) delete e.data.burn;
}

/**
 * A radial shockwave: damages hittable things, and pushes everything that isn't a
 * player or being carried, crates included.
 */
export function blast(w: World, x: number, y: number, R: number, share: number, force: number, opts: { skip?: number; skipSecond?: number; by?: number; noHeat?: boolean; fire?: boolean; rockDamageScale?: number; nestDamageScale?: number } = {}) {
  const by = opts.by ? w.get(opts.by) : undefined;
  const k = (by ? power(by) : 1) * (opts.rockDamageScale ?? 1);
  let n = 0;
  w.emit({ t: 'ring', x, y: y - 10, r: R, color: opts.fire ? COLORS.fire : R > 200 ? COLORS.gold : 0xffaa5a });
  w.emit({ t: 'shake', s: R > 200 ? 0.35 : 0.18 });
  w.emit({ t: 'hitstop', s: 0.06 });
  w.emit({ t: 'splat', x, y: y - 2, color: COLORS.stone, n: 12 });
  for (const m of w.near(x - R, y - R, x + R, y + R)) {
    if (m.kind === 'player' || m.heldBy || m.spawn > 0 || m.gone || (m.flags.noPush && m.kind !== 'burrow')) continue;
    if (Math.hypot(m.x - x, m.y - y) > R) continue;
    // Directly slammed enemies also ignite, but never take the shockwave twice.
    if (opts.fire && by && m.flags.hittable && m.hp > 0) {
      m.data.burn = { by: by.id, left: EN_FUEGO.ticks, next: m.age + EN_FUEGO.interval };
    }
    if (m.id === opts.skip || m.id === opts.skipSecond) continue;
    const dir = sign(m.x - x) || (by ? by.face : 1);
    if (m.flags.hittable && m.hp > 0) {
      const scale = m.data.destructible ? opts.nestDamageScale ?? 1 : 1;
      strike(w, m, pct(m, share * k) * scale, COLORS.orange, 20, by?.id);
      n++;
    }
    if (m.flags.noPush) continue;
    fling(m, dir * force * (m.flags.heavy ? 0.75 : 1), -280, 0.8, 0.9);
    if (by) {
      m.thrower = by.id;
      m.throwerT = 2;
    }
    m.hitCd = 0.05;
  }
  if (by && !opts.noHeat && (!opts.rockDamageScale || n > 0)) credit(by, 6 + 8 * n);
}

/** A big zombie bursting: hurts monsters around it and players standing too close. */
export function explode(w: World, x: number, y: number, skip: number) {
  const R = 100;
  w.emit({ t: 'ring', x, y, r: R, color: 0xffe678 });
  w.emit({ t: 'splat', x, y, color: 0xffd27a, n: 20 });
  w.emit({ t: 'shake', s: 0.22 });
  w.emit({ t: 'hitstop', s: 0.05 });
  for (const o of w.near(x - R, y - R, x + R, y + R + 50)) {
    if (o.id === skip || o.heldBy || o.spawn > 0 || o.gone || (o.flags.noPush && o.kind !== 'burrow')) continue;
    if (Math.hypot(o.x - x, o.y - 25 - y) > (o.kind === 'player' ? R * 0.8 : R)) continue;
    const dir = sign(o.x - x) || 1;
    if (o.kind === 'player') {
      hurtPlayer(w, o, 18, dir, 380, 400, 0.35, true);
      continue;
    }
    if (o.flags.hittable) strike(w, o, pct(o, 0.35), 0xffe680, 22);
    fling(o, dir * 420 * (o.flags.heavy ? 0.75 : 1), -380, 0.7, 0.8);
  }
}

// Quick throws retain their six-tile rebound. Holding gives a wider choice.
export const RING_OUT_DISTANCE = 240;
export const ropeDistance = (seconds: number) => 400 - 320 * clamp(seconds / 1.35, 0, 1);

// A quarter oscillation loads the cords, then a faster return releases the
// enemy. Drive the next physics step by velocity so walls stay solid.
const LOAD_TIME = 0.14;
const SNAP_TIME = 0.09;
function tension(w: World, e: Entity, dt: number) {
  const out = e.data.ringOut;
  const rope = out.rope;
  const elapsed = w.time - rope.start;
  const next = elapsed + dt;
  if (next < LOAD_TIME + SNAP_TIME && !e.wallHit) {
    const load = next / LOAD_TIME;
    const displacement = load < 1
      ? rope.initial + (rope.stretch - rope.initial) * Math.sin(load * Math.PI / 2)
      : rope.stretch * Math.cos((next - LOAD_TIME) / SNAP_TIME * Math.PI / 2);
    e.vx = (rope.x + rope.side * displacement - e.x) / dt;
    e.vy = -GRAVITY * dt;
    return;
  }

  // Aim once at release. The enemy follows a free arc after that.
  const p = w.get(out.by);
  const dx = (p?.x ?? out.originX) - e.x;
  const dy = (p?.y ?? out.originY) - e.y - 24;
  const speed = 600 + rope.stretch * 3;
  const flight = clamp(Math.abs(dx) / speed, 0.16, 0.85);
  e.vx = (sign(dx) || -rope.side) * speed;
  e.vy = clamp(dy / flight - GRAVITY * flight / 2, -640, -150);
  e.onGround = false;
  e.ground = null;
  out.returning = true;
  e.data.ropeSnap = { x: rope.x, y: rope.y, side: rope.side, start: w.time };
  w.emit({ t: 'ring', x: rope.x, y: e.y - e.h / 2, r: 42, color: COLORS.gold });
}

// Only a direct throw can start Ring Out. Use the thrower's view, never a
// spectator's camera. Bounce via velocity so terrain still blocks the return.
function ringOut(w: World, e: Entity, dt: number) {
  const out = e.data.ringOut;
  if (e.hp <= 0 || e.heldBy || e.flying <= 0 || e.thrower !== out.by) {
    delete e.data.ringOut;
    return;
  }
  if (out.rope && !out.returning) return tension(w, e, dt);
  const view = w.input(out.by).view ?? out.view;
  // Aimed throws lock their ropes in world space. Taps also respect a closer screen edge.
  const left = Math.max(out.aimed ? -Infinity : view?.left ?? -Infinity, out.originX - out.distance);
  const right = Math.min(out.aimed ? Infinity : view?.right ?? Infinity, out.originX + out.distance);
  const top = view?.top ?? -Infinity;
  const bottom = view?.bottom ?? Infinity;
  const { hw, h } = box(e);
  if (!out.returning) {
    const margin = out.aimed || (e.vx > 0 ? right !== view?.right : left !== view?.left) ? 0 : hw;
    const dx = e.x - margin >= right && e.vx > 0 ? -1 : e.x + margin <= left && e.vx < 0 ? 1 : 0;
    const dy = e.y - h > bottom && e.vy > 0 ? -1 : e.y < top && e.vy < 0 ? 1 : 0;
    if (!dx && !dy) return;
    if (dx) {
      const x = dx < 0 ? right : left;
      out.rope = {
        x, side: -dx, y: clamp(out.originY, e.y, e.y + 72), start: w.time,
        initial: Math.abs(e.x - x),
        stretch: clamp(Math.abs(e.vx) * 0.083, 36, 66),
      };
      e.flying = Math.max(e.flying, 1.2);
      e.stun = Math.max(e.stun, 1.2);
      e.throwerT = Math.max(e.throwerT, 1.2);
      return tension(w, e, dt);
    }
    if (dy) e.vy = dy < 0 ? -720 : Math.max(180, Math.abs(e.vy));
    e.onGround = false;
    e.stun = Math.max(e.stun, 0.6);
    e.flying = Math.max(e.flying, 0.6);
    out.returning = true;
    return;
  }
  // Apply damage when the enemy's centre crosses back inside the ring.
  const y = e.y - h / 2;
  if (e.x < left || e.x > right || y < top || y > bottom) return;
  delete e.data.ringOut;
  strike(w, e, pct(e, 0.2), COLORS.gold, 22, out.by);
  w.emit({ t: 'splat', x: e.x, y, color: COLORS.gold, n: 8 });
  w.emit({ t: 'hitstop', s: 0.04 });
}

function throwImpact(w: World, e: Entity) {
  starBurst(w, e, e.data.starThrow);
  delete e.data.starThrow;
}

/**
 * The physical rules every object shares, run once per tick after everything moved:
 * flying things hurt what they hit, walls and hard landings hurt flying things, and
 * dead things either fly on as limp bodies or burst.
 */
export function collisions(w: World, dt: number) {
  for (const e of w.ents) {
    if (e.gone || e.spawn > 0 || e.asleep) continue;
    if (e.data.ropeSnap && w.time - e.data.ropeSnap.start > 0.25) delete e.data.ropeSnap;
    if (e.data.ringOut) ringOut(w, e, dt);
    if (e.data.starThrow && (e.impact > 0 || e.wallHit > 0 || e.data.ringOut?.rope)) throwImpact(w, e);
    if (e.flying <= 0 && e.data.starThrow) delete e.data.starThrow;
    if (e.data.burn && e.hp > 0) tickBurn(w, e);
    const venom = e.data.venom;
    if (venom && e.hp > 0) {
      if (venom.next <= venom.until + 1e-8 && e.age + 1e-8 >= venom.next) {
        strike(w, e, pct(e, 0.025), 0x9cdb68, 14, venom.by, true);
        venom.next++;
      }
      if (e.age + 1e-8 >= venom.until) delete e.data.venom;
    }
    if (e.kind === 'slamRock') {
      const holder = w.get(e.heldBy);
      // Let an already committed pile drive reach the ground.
      if (!holder?.data.dive && (e.age >= e.data.lifetime || (!holder && (e.onGround || e.impact > 0 || e.wallHit > 0)))) {
        crumble(w, e);
        continue;
      }
    }
    if (e.heldBy || (e.data.ringOut?.rope && !e.data.ringOut.returning)) continue;
    const thrower = w.get(e.thrower);
    const k = (thrower ? power(thrower) : 1) * (e.kind === 'slamRock' ? e.data.damage : 1);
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
    if (e.flying > 0 && e.impact > 640) {
      if (alive) strike(w, e, pct(e, 0.15 * k), COLORS.grey, 18);
      if (thrower) credit(thrower, 7);
      w.emit({ t: 'splat', x: e.x, y: e.y, color: COLORS.stone, n: 5 });
    }
    // After an impulse the pair is separating, so only a fresh approach
    // (for example a bank off a nearby wall) can score another hit.
    const speed = Math.hypot(e.vx, e.vy);
    if (inFlight(e) && e.hitCd <= 0) {
      if (e.kind === 'zombie' || e.kind === 'bat') {
        for (const p of w.players()) {
          if (p.data.inv > 0 || p.data.dead > 0) continue;
          const hit = hardContact(e, p);
          // A release overlaps the thrower briefly. Only an incoming monster
          // can hurt them, including a throw banked back off a wall.
          if (!hit || e.vx * hit.nx + e.vy * hit.ny <= REBOUND.minSpeed) continue;
          hurtPlayer(w, p, 14, sign(hit.nx) || sign(e.vx) || 1, 380, 320, 0.35, true);
        }
      }
      const eb = box(e);
      for (const o of w.near(e.x - eb.hw - 100, e.y - eb.h - 100, e.x + eb.hw + 100, e.y + 100)) {
        if (o === e || o.asleep || !bumpable(o)) continue;
        const result = impactImpulse(e, o);
        if (!result) continue;
        if (e.data.starThrow) throwImpact(w, e);
        if (o.data.starThrow) throwImpact(w, o);
        if (alive) strike(w, e, pct(e, 0.2 * k), COLORS.cyan, 20, thrower?.id);
        if (o.flags.hittable) strike(w, o, o.kind === 'burrow' ? nestDamage(e, result.closing) : pct(o, 0.2 * k), COLORS.cyan, 20, thrower?.id);
        if (thrower) credit(thrower, 14);
        passCredit(e, o);
        fling(o, result.vx, result.vy, 0.6, 0.6);
        w.emit({ t: 'splat', x: (e.x + o.x) / 2, y: e.y - 28, color: splatColor(o), n: 6 });
        w.emit({ t: 'hitstop', s: 0.04 });
        if (e.kind === 'slamRock') crumble(w, e);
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
    if (e.gone || e.asleep || e.kind === 'burrow' || e.kind === 'player' || !e.flags.hittable || e.hp > 0 || e.corpse > 0) continue;
    const holder = w.get(e.heldBy);
    if (holder) releaseHeld(holder, e.id);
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

export function crumble(w: World, rock: Entity) {
  const holder = w.get(rock.heldBy);
  if (holder) releaseHeld(holder, rock.id);
  rock.heldBy = 0;
  rock.gone = true;
  w.emit({ t: 'splat', x: rock.x, y: rock.y - 18, color: COLORS.stone, n: 10 });
}

/** Release one hand, promoting the other without resetting its escape timer. */
export function releaseHeld(holder: Entity, id: number = holder.data.grab) {
  const d = holder.data;
  if (!id || (id !== d.grab && id !== d.grab2)) return 0;
  if (id === d.grab) {
    d.grab = d.grab2 || 0;
    d.holdT = d.holdT2 || 0;
  }
  d.grab2 = d.holdT2 = d.secondTarget = 0;
  d.ropeAim = null;
  return id;
}
