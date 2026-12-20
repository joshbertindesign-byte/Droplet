import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { COLORS, fling } from './combat';
import { hurtPlayer } from './player';
import type { Feature } from './registry';
import { townAt } from './towns';
import { makeZombie } from './zombie';

/**
 * The brute: a big zombie that grabs a smaller monster, lifts it overhead for about
 * a second, then throws it at you. The lift is the warning; hit the brute during it
 * and it drops what it's holding. A monster it throws hurts you if it lands on you.
 */
const LIFT = 1;
const REACH = 280;

export function makeBrute(w: World, x: number, y: number): Entity {
  const m = makeZombie(w, x, y, false);
  const size = 1.5;
  Object.assign(m, { size, hw: 14 * size, h: 40 * size, hitHw: 22 * size, hitH: 58 * size, mass: 1.8 });
  m.maxHp = m.hp = Math.round(m.maxHp * 1.5);
  Object.assign(m.data, { ai: 'brute', label: 'Brute', labelColor: 0xffb08a, held: 0, bt: 0, bcd: 1, spd: m.data.spd * 0.7 });
  return m;
}

const players = (w: World) => w.ents.filter((p) => p.kind === 'player' && p.data.dead <= 0);

/** Can the brute pick this one up? Small, ordinary, on its feet, on the same floor. */
const liftable = (m: Entity, o: Entity) =>
  o !== m && o.kind === 'zombie' && !o.flags.heavy && !o.data.ai && o.hp > 0 && !o.heldBy && o.corpse <= 0 && o.spawn <= 0 && o.stun <= 0 && !!m.ground && o.ground?.id === m.ground.id;

function drop(m: Entity, held: Entity | undefined, stun: number) {
  if (held) {
    held.heldBy = 0;
    held.stun = Math.max(held.stun, stun);
    held.vy = -120;
  }
  m.data.held = 0;
  m.data.warn = false;
}

export function bruteAI(w: World, m: Entity, dt: number): boolean {
  const d = m.data;
  const p = players(w).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
  const held = w.get(d.held);
  if (held) {
    m.vx = 0;
    if (p) m.face = (sign(p.x - m.x) || m.face) as 1 | -1;
    d.bt -= dt;
    // Hit during the lift: it drops what it's holding.
    if (m.flash > 0 && d.bt < LIFT - 0.2) {
      drop(m, held, 0.6);
      d.bcd = 2.5;
      w.emit({ t: 'float', x: m.x, y: m.y - 140, text: 'dropped it!', color: COLORS.gold, size: 16 });
      return true;
    }
    if (d.bt <= 0) {
      const dist = p ? Math.abs(p.x - m.x) : 300;
      drop(m, held, 0);
      held.x = m.x + m.face * 34;
      fling(held, m.face * clamp(dist * 1.5, 320, 760), -380, 1, 1.4);
      held.data.bthrown = 1.6;
      d.bcd = 3.2;
    }
    return true;
  }
  if (d.bcd > 0) {
    d.bcd -= dt;
    return false;
  }
  if (!p || townAt(w, p.x, p.y - 10) || Math.abs(p.x - m.x) > 650 || Math.abs(p.y - m.y) > 260) return false;
  let best: Entity | undefined;
  let bd = REACH;
  for (const o of w.ents)
    if (liftable(m, o) && Math.abs(o.x - m.x) < bd) {
      bd = Math.abs(o.x - m.x);
      best = o;
    }
  if (!best) return false;
  if (bd < 46) {
    d.held = best.id;
    best.heldBy = m.id;
    best.data.state = 'walk';
    d.bt = LIFT;
    d.warn = true;
    return true;
  }
  const dir = sign(best.x - m.x) || 1;
  m.vx = dir * d.spd * 1.5;
  m.face = dir as 1 | -1;
  return true;
}

/** Keeps the lifted monster overhead, lets go when the brute is knocked about, and makes thrown monsters hurt. */
function bruteSystem(w: World, dt: number) {
  for (const m of w.ents) {
    if (m.data.ai === 'brute' && m.data.held) {
      const h = w.get(m.data.held);
      if (!h || h.gone || h.hp <= 0 || m.gone || m.hp <= 0 || m.stun > 0 || m.flying > 0 || m.heldBy) {
        drop(m, h, 0.5);
        m.data.bcd = 2;
      } else {
        h.x = m.x + Math.sin(m.age * 30) * 2;
        h.y = m.y - 74 * m.size;
        h.vx = h.vy = 0;
        h.stun = 1;
        h.onGround = false;
      }
    }
    if (m.data.bthrown > 0) {
      m.data.bthrown -= dt;
      for (const p of players(w))
        if (p.data.inv <= 0 && Math.abs(m.x - p.x) < 26 * m.size + 8 && Math.abs(m.y - p.y) < 46) {
          m.data.bthrown = 0;
          hurtPlayer(w, p, 14, sign(p.x - m.x) || 1, 380, 320, 0.35);
        }
      if (m.onGround && Math.abs(m.vx) < 60) m.data.bthrown = 0;
    }
  }
}

export const bruteFeature: Feature = {
  name: 'brute',
  monsters: { brute: (w, x, y) => makeBrute(w, x, y) },
  ai: { brute: bruteAI },
  systems: [() => bruteSystem],
  spawners: {
    brute: (w, s) => {
      const m = makeBrute(w, s.x, s.y);
      m.spawn = 0;
      return m;
    },
  },
};
