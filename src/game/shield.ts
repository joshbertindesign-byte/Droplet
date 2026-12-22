import type { Entity } from '../sim/entity';
import { inFlight, REBOUND } from '../sim/physics';
import { sign } from '../sim/math';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import type { Feature } from './registry';
import { townAt } from './towns';
import { makeZombie } from './zombie';

/**
 * The shieldbearer carries a shield, and the shield is its own field object.
 *
 * When you come near, the bearer stops, faces you and plants the shield in front of
 * itself (the short pause is the warning). A planted shield is a wall: it blocks
 * everything from the side, bounces thrown things and cannonballs back, and you can
 * stand on it. Blows can't reach past it. Go around behind and the bearer picks it
 * up and turns, which takes a moment.
 *
 * A full-charge cannonball or a thrown big monster knocks a planted shield flat; the
 * bearer walks back to pick it up. A luchador can rip the shield away while it's
 * carried, or from a planted shield with 50+ heat, and throw it like anything else.
 *
 * Shield modes (data.mode): carried · planted · flat · held (by a luchador) · thrown.
 */
const SHIELD = { hw: 12, h: 66 };
const FLAT = { hw: 34, h: 12 };
export const RIP_HEAT = 50;
export const RIP_COST = 30;

export function makeShieldbearer(w: World, x: number, y: number): Entity {
  const m = makeZombie(w, x, y, false);
  const size = 1.1;
  Object.assign(m, { size, hw: 14 * size, h: 40 * size, hitHw: 22 * size, hitH: 58 * size });
  m.maxHp = m.hp = Math.round(m.maxHp * 1.3);
  const s = w.add('shield', x + m.face * 22, y, { ...SHIELD, flags: { noPush: true }, data: { mode: 'carried', owner: m.id, face: m.face, t: 0, turn: false } });
  Object.assign(m.data, { ai: 'shield', label: 'Shieldbearer', labelColor: 0xaac8f0, shield: s.id, spd: m.data.spd * 0.75 });
  return m;
}

const players = (w: World) => w.players().filter((p) => p.data.dead <= 0);

/** Is a planted shield standing between these two x positions, at about this height? */
export function coverBetween(w: World, x1: number, x2: number, y: number): boolean {
  return w.ents.some((s) => s.flags.cover && Math.abs(s.y - y) < 70 && (s.x - x1) * (s.x - x2) < 0);
}

function setState(s: Entity, state: string) {
  s.data.mode = state;
  s.data.t = 0;
  const flat = state === 'flat';
  Object.assign(s, flat ? FLAT : SHIELD);
  s.flags.standable = state === 'planted' || flat;
  s.flags.cover = state === 'planted';
  // Carried or planted, nothing shoves it; held, thrown or lying flat it's an ordinary object.
  s.flags.noPush = state === 'carried' || state === 'planted';
  s.flags.grabbable = state === 'carried' || state === 'planted' || flat;
  // Ripping a planted shield away takes heat.
  s.data.needHeat = state === 'planted' ? RIP_HEAT : 0;
  s.data.heatCost = state === 'planted' ? RIP_COST : 0;
}

export function knockFlat(w: World, s: Entity) {
  if (s.data.mode !== 'planted') return;
  setState(s, 'flat');
  w.emit({ t: 'shake', s: 0.1 });
  w.emit({ t: 'float', x: s.x, y: s.y - 90, text: 'shield knocked down!', color: COLORS.gold, size: 18 });
  w.emit({ t: 'splat', x: s.x, y: s.y - 30, color: 0x9aa3c2, n: 8 });
}

/** A luchador grabbed the shield. */
export function shieldTaken(s: Entity) {
  setState(s, 'held');
  s.data.owner = 0;
}

export function shieldAI(w: World, m: Entity, dt: number): boolean {
  const s = w.get(m.data.shield);
  if (!s || s.gone || s.data.owner !== m.id) return false;
  const d = s.data;
  const p = players(w).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
  const dx = p ? p.x - m.x : 0;
  const near = !!p && !townAt(w, p.x, p.y - 10) && Math.abs(dx) < 520 && Math.abs(p.y - m.y) < 200;
  m.data.warn = false;
  if (d.mode === 'flat') {
    // Walk back and pick it up.
    if (Math.abs(s.y - m.y) > 30) return false;
    const to = s.x - m.x;
    if (Math.abs(to) < 26) {
      m.vx = 0;
      d.t += dt;
      if (d.t > 1.2) setState(s, 'carried');
    } else {
      m.vx = sign(to) * m.data.spd * 1.2;
      m.face = (sign(to) || m.face) as 1 | -1;
    }
    return true;
  }
  if (d.mode === 'carried') {
    if (!near) {
      d.t = 0;
      return false;
    }
    m.vx = 0;
    m.face = (sign(dx) || m.face) as 1 | -1;
    d.t += dt;
    m.data.warn = true;
    if (d.t > (d.turn ? 0.9 : 0.35)) {
      const nx = m.x + m.face * 30;
      const g = m.ground;
      if (!g || nx < g.x + 12 || nx > g.x + g.w - 12) {
        d.t = 0;
        return true;
      }
      setState(s, 'planted');
      d.face = m.face;
      d.turn = false;
      s.x = s.px = nx;
      s.y = s.py = m.y;
    }
    return true;
  }
  if (d.mode === 'planted') {
    // Stay tucked in behind it; pick it up and turn if you get round the back.
    const want = s.x - d.face * 32;
    m.vx = Math.abs(want - m.x) > 6 ? sign(want - m.x) * m.data.spd : 0;
    m.face = d.face;
    if (!near) {
      d.t += dt;
      if (d.t > 3) setState(s, 'carried');
    } else if (p && sign(dx) !== d.face && Math.abs(p.x - s.x) > 24) {
      setState(s, 'carried');
      d.turn = true;
    } else d.t = 0;
    return true;
  }
  return false;
}

export const shieldBehavior = {
  update(w: World, s: Entity, dt: number) {
    const d = s.data;
    const owner = w.get(d.owner);
    const ownerGone = !owner || owner.gone || owner.hp <= 0;
    if (s.heldBy) {
      if (d.mode !== 'held') {
        shieldTaken(s);
        w.emit({ t: 'float', x: s.x, y: s.y - 100, text: 'shield stolen!', color: COLORS.gold, size: 20 });
        w.emit({ t: 'shake', s: 0.08 });
      }
      return;
    }
    if (d.mode === 'held') {
      // Let go: thrown if it's flying, dropped otherwise.
      setState(s, s.flying > 0 ? 'thrown' : 'flat');
    }
    if (d.mode === 'carried') {
      if (ownerGone) setState(s, 'flat');
      else {
        s.x = owner.x + owner.face * 22;
        s.y = owner.y;
        s.face = owner.face;
        s.vx = s.vy = 0;
        return;
      }
    }
    if (d.mode === 'planted') {
      if (ownerGone && (d.t += dt) > 20) setState(s, 'flat');
      s.vx = s.vy = 0;
      return;
    }
    d.t += dt;
    w.move(s);
    if (d.mode === 'thrown' && s.onGround && s.flying <= 0) setState(s, 'flat');
    if (d.mode === 'flat') {
      if (s.onGround) s.vx *= Math.pow(0.02, dt);
      if (ownerGone && d.t > 20) {
        s.gone = true;
        w.emit({ t: 'splat', x: s.x, y: s.y - 10, color: 0x9aa3c2, n: 8 });
      }
    }
  },
};

/** Pushes something out of a planted shield sideways. Returns the side it ends up on (0 if it wasn't touching). */
function push(s: Entity, e: Entity, r: number): number {
  const top = s.y - s.h;
  if (e.y <= top + 4 || e.y - e.h >= s.y) return 0;
  const lim = s.hw + r;
  if (Math.abs(e.x - s.x) >= lim) return 0;
  const side = sign(e.px - s.x) || sign(e.x - s.x) || 1;
  e.x = s.x + side * lim;
  return side;
}

/** Planted shields are walls: everything is pushed back out, and fast things bounce. */
function shieldSystem(w: World) {
  for (const s of w.ents) {
    if (s.kind !== 'shield' || s.data.mode !== 'planted' || s.asleep) continue;
    for (const e of w.near(s.x - 200, s.y - 260, s.x + 200, s.y + 120)) {
      if (e === s || e.gone || e.heldBy || e.id === s.data.owner || e.kind === 'burrow' || e.kind === 'shield') continue;
      if (e.kind === 'player') {
        if (e.data.dead > 0) continue;
        const sd = push(s, e, e.hw);
        if (sd && sign(e.vx) === -sd) e.vx = 0;
        continue;
      }
      if (e.kind === 'ball') {
        const sd = push(s, e, e.data.r ?? e.hw);
        if (!sd) continue;
        const sp = Math.hypot(e.vx, e.vy);
        if ((e.data.r ?? 0) > 34 && sp > 420) {
          knockFlat(w, s);
          e.vx *= 0.6;
          break;
        }
        if (sign(e.vx) === -sd) e.vx = -e.vx * 0.6;
        continue;
      }
      if (e.kind === 'bee') {
        const sd = push(s, e, 34);
        if (sd && sign(e.vx) === -sd) e.vx = -e.vx;
        continue;
      }
      const prop = e.kind === 'chest' || e.kind === 'crate';
      if (!prop && (!e.flags.hittable || (e.hp <= 0 && e.corpse <= 0) || e.flags.boss)) continue;
      if (e.kind === 'bat' && !inFlight(e) && e.data.state !== 'swoop') continue;
      const sd = push(s, e, prop ? e.hw : e.hw + 2);
      if (!sd) continue;
      const closing = -sd * e.vx;
      if ((inFlight(e) || e.stun > 0) && closing > REBOUND.minSpeed) {
        if (e.flags.heavy && closing > 380) knockFlat(w, s);
        e.vx = sd * closing * REBOUND.hard;
        w.emit({ t: 'splat', x: s.x + sd * 12, y: e.y - 30, color: 0xc9d1e8, n: 4 });
      } else if (closing > 0) {
        e.vx = prop ? -e.vx * 0.3 : 0;
        e.data.dir = sd;
      }
      if (s.data.mode !== 'planted') break;
    }
  }
}

export const shieldFeature: Feature = {
  name: 'shieldbearer',
  monsters: { shield: (w, x, y) => makeShieldbearer(w, x, y) },
  ai: { shield: shieldAI },
  behaviors: { shield: shieldBehavior },
  systems: [() => shieldSystem],
  spawners: {
    shieldbearer: (w, s) => {
      const m = makeShieldbearer(w, s.x, s.y);
      m.spawn = 0;
      return m;
    },
  },
};
