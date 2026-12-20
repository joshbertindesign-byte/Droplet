import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { blast, COLORS, fling, pct, releaseHeld, strike } from './combat';
import { dropHeld, grabTarget, type PlayerClass } from './player';

/**
 * The luchador: grab anything grabbable and throw it into other things.
 * Every collision you cause builds heat; heat is power, and it fades when you stall.
 *
 *   A           grab (or chop if nothing's in reach); while holding, throw
 *   ↑ + A       toss it straight up
 *   ↓ + A       slam it down (in the air: dive, harder from higher)
 *   S           signature slam, costs 50 heat
 *
 * Blows can't reach past cover (a planted shield). Some things need heat to rip
 * free (data.needHeat, and data.heatCost is spent). A downed boss can be
 * boss-slammed once per knock-down: grab at it with nothing else in reach.
 */
const REACH = 74;
const pw = (p: Entity) => 0.5 + p.data.heat / 100;

function held(w: World, p: Entity): Entity | undefined {
  const m = w.get(p.data.grab);
  if (!m || m.gone || m.heldBy !== p.id) {
    p.data.grab = 0;
    return undefined;
  }
  return m;
}

/** Cover (a planted shield) standing between the luchador and x. */
const covered = (w: World, p: Entity, x: number) => w.ents.some((s) => s.flags.cover && Math.abs(s.y - p.y) < 70 && (s.x - p.x) * (s.x - x) < 0);

/** A downed boss in reach, not yet boss-slammed this time. */
const downedBoss = (w: World, p: Entity) =>
  w.ents.find((b) => b.flags.boss && b.data.state === 'down' && !b.data.slammed && b.hp > 0 && Math.abs(b.x - p.x) < 80 + b.hw && p.y > b.y - 200 && p.y < b.y + 60);

function chop(w: World, p: Entity) {
  p.data.swing = 0;
  w.emit({ t: 'swoosh', id: p.id });
  let hit = false;
  for (const m of w.ents) {
    if (m === p || m.kind === 'player' || m.heldBy || m.spawn > 0 || m.gone || covered(w, p, m.x)) continue;
    const dx = (m.x - p.x) * p.face;
    const dy = m.y - m.h / 2 - (p.y - 28);
    if (dx < -12 || dx > 84 || Math.abs(dy) > 58) continue;
    if (m.flags.boss && m.hp > 0) {
      strike(w, m, 8 * pw(p), COLORS.white, 18, p.id);
      if (m.data.state !== 'down') m.data.stag = (m.data.stag ?? 0) + 5;
      hit = true;
    } else if (m.flags.hittable && m.hp > 0) {
      strike(w, m, 8 * pw(p), COLORS.white, 18, p.id);
      m.stun = Math.max(m.stun, 0.8);
      m.vx = p.face * 130;
      m.vy = -120;
      m.onGround = false;
      m.data.state = 'walk';
      hit = true;
    } else if (m.flags.grabbable) {
      m.vx = p.face * 90;
      hit = true;
    }
  }
  if (hit) w.emit({ t: 'hitstop', s: 0.03 });
}

/** Put the held thing down hard in front of you. */
function slamHeld(w: World, p: Entity, m: Entity, share: number) {
  releaseHeld(p);
  m.heldBy = 0;
  m.x = clamp(p.x + p.face * 30, 24, w.map.width - 24);
  m.y = p.y;
  m.vx = m.vy = 0;
  m.onGround = true;
  m.ground = p.ground;
  m.stun = 1.3;
  m.flying = 0;
  m.data.state = 'walk';
  strike(w, m, pct(m, share * pw(p)), COLORS.gold, 26, p.id);
  w.emit({ t: 'splat', x: m.x, y: m.y - 20, color: m.kind === 'crate' ? COLORS.wood : m.flags.heavy ? COLORS.bigSlime : COLORS.slime, n: 8 });
}

export const luchador: PlayerClass = {
  name: 'Luchador',
  // Belt attachments change how thrown monsters behave (slots are placeholders).
  weapon: { name: 'belt', slots: ['buckle', 'strap', 'studs', 'tassels', 'patch'] },

  act(w, p, inp) {
    const d = p.data;
    if (d.buf.sig > 0) {
      d.buf.sig = 0;
      if (d.heat >= 50) {
        d.heat -= 50;
        d.dive = 'sig';
        d.diveY = p.y;
        if (p.onGround) {
          p.vy = -560;
          p.onGround = false;
        }
        w.emit({ t: 'float', x: p.x, y: p.y - 96, text: 'signature slam', color: COLORS.gold, size: 20 });
      } else w.emit({ t: 'float', x: p.x, y: p.y - 80, text: 'needs 50 heat', color: COLORS.grey, size: 14 });
    }
    if (!(d.buf.action > 0 && d.cd <= 0 && d.dash <= 0 && !d.dive)) return;

    const m = held(w, p);
    if (m) {
      if (d.grabT > 0) return; // still getting a grip
      d.buf.action = 0;
      d.cd = 0.25;
      if (inp.down) {
        if (p.onGround) {
          slamHeld(w, p, m, 0.3);
          blast(w, p.x + p.face * 30, p.y, 95, 0.12, 380, { skip: m.id, by: p.id });
        } else {
          d.dive = 'slam';
          d.diveY = p.y;
        }
        return;
      }
      releaseHeld(p);
      m.heldBy = 0;
      const sp = 560 * (0.8 + 0.4 * pw(p)) * (m.flags.heavy ? 0.75 : 1);
      if (inp.up) fling(m, p.face * 120, -900, 1.2, 1.5);
      else {
        // Hurled forward from chest height, so it hits enemies standing right in front.
        fling(m, p.face * sp, -190, 1, 1.2);
        m.y = p.y - 24;
      }
      m.x = clamp(p.x + p.face * 30, 24, w.map.width - 24);
      m.thrower = p.id;
      m.throwerT = 2.5;
      m.hitCd = 0;
      w.emit({ t: 'hitstop', s: 0.05 });
      return;
    }

    d.buf.action = 0;
    d.cd = 0.22;
    let t = grabTarget(w, p, REACH);
    if (t && covered(w, p, t.x)) t = null;
    const boss = t ? undefined : downedBoss(w, p);
    if (t && t.data.needHeat && d.heat < t.data.needHeat) {
      // Some things need heat to rip free (a planted shield).
      w.emit({ t: 'float', x: t.x, y: t.y - 90, text: `needs ${t.data.needHeat} heat`, color: COLORS.grey, size: 14 });
      chop(w, p);
    } else if (boss) {
      boss.data.slammed = true;
      strike(w, boss, boss.maxHp * (0.05 + (0.06 * d.heat) / 100), COLORS.gold, 30, p.id);
      boss.data.hop = 0.5;
      d.heat = Math.min(100, d.heat + 20);
      d.heatT = 1.6;
      w.emit({ t: 'float', x: boss.x, y: boss.y - 230, text: 'boss slam', color: COLORS.gold, size: 26 });
      w.emit({ t: 'shake', s: 0.45 });
      w.emit({ t: 'hitstop', s: 0.1 });
    } else if (t && t.flags.heavy && t.flags.hittable && t.stun <= 0 && d.heat < 40) {
      // Big living things fight back: knock them silly or build heat first.
      w.emit({ t: 'float', x: t.x, y: t.y - 100, text: 'too heavy: chop it first', color: COLORS.grey, size: 14 });
      p.face = (sign(t.x - p.x) || p.face) as 1 | -1;
      chop(w, p);
    } else if (t) {
      if (t.data.heatCost) d.heat = Math.max(0, d.heat - t.data.heatCost);
      t.heldBy = p.id;
      t.data.state = 'walk';
      t.flying = 0;
      d.grab = t.id;
      d.grabT = 0.26 - (0.1 * d.heat) / 100;
      d.holdT = 0;
      d.inv = Math.max(d.inv, 0.45);
    } else chop(w, p);
  },

  beforeMove(w, p, _inp, dt) {
    const d = p.data;
    const m = held(w, p);
    if (m) {
      if (m.flags.hittable && m.hp <= 0) dropHeld(w, p, 0);
      else {
        if (d.grabT > 0) {
          d.grabT -= dt;
          p.vx = 0;
        }
        d.holdT += dt;
        if (m.flags.hittable) m.stun = 1;
        if (m.flags.hittable && d.holdT > 4 && !d.dive) {
          w.emit({ t: 'float', x: p.x, y: p.y - 110, text: 'wriggled free', color: COLORS.grey, size: 14 });
          dropHeld(w, p, 0.4);
        }
      }
    }
    if (d.dive) {
      d.inv = Math.max(d.inv, 0.12);
      p.vx *= Math.pow(0.05, dt);
      if (p.vy >= 0 || d.dive === 'slam') p.vy = Math.max(p.vy, 900);
    }
  },

  afterMove(w, p) {
    const d = p.data;
    const m = held(w, p);
    if (d.dive && p.onGround) {
      const k = clamp((p.y - d.diveY) / 300, 0, 1);
      if (d.dive === 'sig') {
        if (m) slamHeld(w, p, m, 0.4);
        blast(w, p.x, p.y, 230, 0.3, 640, { skip: m?.id, by: p.id, noHeat: true });
      } else {
        if (m) slamHeld(w, p, m, 0.3 + 0.35 * k);
        blast(w, p.x + p.face * 20, p.y, 100 + 140 * k, 0.12 + 0.12 * k, 380 + 260 * k, { skip: m?.id, by: p.id });
        if (k > 0.5) w.emit({ t: 'float', x: p.x, y: p.y - 100, text: 'from the top', color: COLORS.gold, size: 18 });
      }
      d.dive = null;
      d.sq = 0.18;
      d.cd = 0.2;
    }
    // Carry the held thing overhead.
    const h = held(w, p);
    if (h) {
      h.x = p.x;
      h.y = p.y - 66;
      h.vx = h.vy = 0;
      h.onGround = false;
    }
  },

  runFactor: (p) => (p.data.grab ? (p.data.grabT > 0 ? 0 : 0.75) : 1),
  canJump: (p) => !(p.data.grab && p.data.grabT > 0),
  canDash: (p) => !p.data.grab,
  busy: (p) => !!p.data.dive,
  power: pw,
  onHurt(p) {
    p.data.heat = Math.max(0, p.data.heat * 0.7 - 5);
  },
  credit(p, n) {
    p.data.heat = Math.min(100, p.data.heat + n);
    p.data.heatT = 1.6;
  },
  reset(_w, p) {
    Object.assign(p.data, { heat: 0, heatT: 0, dive: null, swing: -1, grabT: 0, holdT: 0 });
  },
};
