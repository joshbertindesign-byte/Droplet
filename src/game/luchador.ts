import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { blast, COLORS, crumble, EN_FUEGO, fling, pct, releaseHeld, RING_OUT_DISTANCE, ropeDistance, strike } from './combat';
import { heatPause, isBigStar, onMonsterThrow, SHOWSTOPPER, starBurst } from './showstopper';
import { TS } from '../sim/tiles';
import { dropHand, grabTarget, hasSkill, type PlayerClass } from './player';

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
const reach = (p: Entity) => hasSkill(p, 'whirlwind') ? SHOWSTOPPER.reach : 74;
export const UNLIMITED = { heat: 50, lifetime: 2, damage: 0.5 };
const basePower = (p: Entity) => 0.5 + p.data.heat / 100;
const pw = (p: Entity) => basePower(p) * (isBigStar(p) || (p.data.dive === 'sig' && p.data.bigSig) ? SHOWSTOPPER.bigDamage : 1);

function held(w: World, p: Entity): Entity | undefined {
  for (const id of [p.data.grab2, p.data.grab]) {
    if (!id) continue;
    const m = w.get(id);
    if (!m || m.gone || m.heldBy !== p.id) releaseHeld(p, id);
  }
  return w.get(p.data.grab);
}

const SECOND_HOLD = 0.15;
const JUGGLE = { drift: 55, catchReach: 104, grabBuffer: 0.52 };
const enemy = (m: Entity) => m.kind === 'zombie' || m.kind === 'bat';

const canLiftEnemy = (w: World, p: Entity, t: Entity) =>
  enemy(t) && (!t.flags.heavy || t.stun > 0 || p.data.heat >= 40) && clearReach(w, p, t);

// Test solid terrain only. One-way platforms still allow upward tosses and catches.
function clearReach(w: World, p: Entity, m: Entity) {
  if (covered(w, p, m.x)) return false;
  const dx = m.x - p.x;
  const dy = m.y - m.h / 2 - (p.y - 28);
  const steps = Math.ceil(Math.hypot(dx, dy) / 6);
  for (let i = 1; i <= steps; i++)
    if (w.map.solid(Math.floor((p.x + dx * i / steps) / TS), Math.floor((p.y - 28 + dy * i / steps) / TS))) return false;
  return true;
}

// Tuck carried enemies closer under ceilings and beside walls. Never push a
// released body through a thin wall just because the desired endpoint fits.
function place(w: World, p: Entity, m: Entity, dx: number, lift: number) {
  m.x = clamp(p.x, m.hw, w.map.width - m.hw);
  m.y = p.y;
  const fits = (x: number, y: number) => {
    if (x < m.hw || x > w.map.width - m.hw || y < m.h) return false;
    for (let c = Math.floor((x - m.hw) / TS); c <= Math.floor((x + m.hw) / TS); c++)
      for (let r = Math.floor((y - m.h) / TS); r <= Math.floor((y - 0.01) / TS); r++)
        if (w.map.solid(c, r)) return false;
    return true;
  };
  while (m.y > p.y - lift && fits(m.x, Math.max(p.y - lift, m.y - 4))) m.y = Math.max(p.y - lift, m.y - 4);
  for (let i = 4; i < Math.abs(dx) + 4; i += 4) {
    const x = p.x + sign(dx) * Math.min(i, Math.abs(dx));
    if (!fits(x, m.y)) break;
    m.x = x;
  }
}

function take(p: Entity, m: Entity, caught = false) {
  const d = p.data;
  delete m.data.ringOut;
  delete m.data.starThrow;
  m.heldBy = p.id;
  m.data.state = 'walk';
  m.flying = m.thrower = m.throwerT = m.data.tossedBy = 0;
  if (d.grab) {
    d.grab2 = m.id;
    d.holdT2 = 0;
  } else {
    d.pogoUsed = false;
    d.grab = m.id;
    d.holdT = 0;
  }
  if (!caught) {
    // A deliberate second grab already spent its wind-up moving into reach.
    if (!d.grab2) d.grabT = 0.26 - (0.1 * d.heat) / 100;
    // Digging up rocks must not grant repeatable grab invulnerability.
    if (m.kind !== 'slamRock') d.inv = Math.max(d.inv, 0.45);
  }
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
  return hit;
}

/** Put the held thing down hard in front of you. */
function slamHeld(w: World, p: Entity, share: number) {
  const first = held(w, p);
  const second = w.get(p.data.grab2);
  if (first) slamOne(w, p, first, share, p.face);
  if (second) slamOne(w, p, second, share, -p.face);

  // Resolve both impacts first. Re-grip survivors without another wind-up
  // or invulnerability, and let ordinary movement handle ceilings and ledges.
  const d = p.data;
  if (d.dive === 'sig' || d.pogoUsed || !hasSkill(p, 'pogo')) return;
  for (const m of [first, second]) {
    if (m && enemy(m) && m.hp > 0 && !m.gone) take(p, m, true);
  }
  if (!d.grab) return;
  d.pogoUsed = true;
  d.coyote = 0;
  d.cd = 0.1;
  p.onGround = false;
  p.ground = null;
  p.vy = -660;
}

function slamOne(w: World, p: Entity, m: Entity, share: number, dir: number) {
  releaseHeld(p);
  m.heldBy = 0;
  place(w, p, m, dir * 30, 0);
  m.vx = m.vy = 0;
  m.onGround = true;
  m.ground = p.ground;
  if (m.kind === 'slamRock') {
    crumble(w, m);
    return;
  }
  m.stun = 1.3;
  m.flying = 0;
  m.data.state = 'walk';
  if (enemy(m) && hasSkill(p, 'starpower')) starBurst(w, m, p.id);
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
        d.secondTarget = 0;
        d.ropeAim = null;
        d.bigSig = isBigStar(p);
        d.enFuego = d.heat >= EN_FUEGO.heat && hasSkill(p, 'fuego');
        d.heat -= 50;
        d.dive = 'sig';
        d.diveY = p.y;
        if (p.onGround) {
          p.vy = -560;
          p.onGround = false;
        }
        w.emit({ t: 'float', x: p.x, y: p.y - 96, text: d.enFuego ? 'En Fuego!' : 'signature slam', color: d.enFuego ? COLORS.fire : COLORS.gold, size: 20 });
      } else w.emit({ t: 'float', x: p.x, y: p.y - 80, text: 'needs 50 heat', color: COLORS.grey, size: 14 });
    }
    // On keyboards ↑ also jumps. Buffer a follow-up through the jump apex,
    // even when the grab was pressed during the toss recovery.
    const toss = d.juggleToss && w.get(d.juggleToss);
    const juggling = !d.grab && toss && toss.data.tossedBy === p.id && toss.flying > 0 &&
      !toss.heldBy && !toss.onGround && toss.hp > 0 && hasSkill(p, 'double');
    if (juggling && !p.onGround && inp.pressed.action) d.buf.action = JUGGLE.grabBuffer;
    if (!(d.buf.action > 0 || d.secondTarget || d.ropeAim) || d.cd > 0 || d.dash > 0 || d.dive) return;

    const m = held(w, p);
    if (m) {
      if (d.grabT > 0) return; // still getting a grip
      d.buf.action = 0;
      // A fresh press may follow a release between simulation ticks.
      if (inp.pressed.action) d.ropeAim = null;
      const ropes = enemy(m) && hasSkill(p, 'ringout');
      const holding = !inp.down && !inp.up && inp.action;
      // Resolve Double Trouble first. Once aiming, walking past another
      // target must never change a throw into a second grab.
      if (holding && !d.ropeAim && !d.grab2 && enemy(m) && hasSkill(p, 'double')) {
        if (d.secondTarget && w.time < d.secondAt) return;
        const target = grabTarget(w, p, reach(p), (t) =>
          (!d.secondTarget || t.id === d.secondTarget) && (t.x - p.x) * p.face >= -p.hw && canLiftEnemy(w, p, t));
        if (d.secondTarget) {
          d.secondTarget = 0;
          if (target) {
            take(p, target);
            // Give the player time to release with both hands still full.
            if (ropes) d.ropeAim = { start: w.time + 0.25, distance: 0, secondGrab: true };
          }
          return;
        }
        if (target) {
          d.secondTarget = target.id;
          d.secondAt = w.time + SECOND_HOLD;
          return;
        }
      }
      d.secondTarget = 0;
      if (holding && ropes) {
        const aim = (d.ropeAim ??= { start: w.time + 0.08, distance: 0 });
        if (w.time >= aim.start) aim.distance = ropeDistance(w.time - aim.start);
        return;
      }
      const aim = d.ropeAim;
      d.ropeAim = null;
      if (aim && !inp.up && !inp.down && (!ropes || (aim.secondGrab && !aim.distance))) return;
      d.cd = 0.25;
      if (inp.down) {
        if (p.onGround) {
          const skipSecond = d.grab2;
          slamHeld(w, p, 0.3);
          blast(w, p.x + p.face * 30, p.y, 95, 0.12, 380, { skip: m.id, skipSecond, by: p.id, rockDamageScale: m.kind === 'slamRock' ? m.data.damage : undefined });
        } else {
          d.dive = 'slam';
          d.diveY = p.y;
        }
        return;
      }
      releaseHeld(p);
      m.heldBy = 0;
      const sp = 560 * (0.8 + 0.4 * basePower(p)) * (m.flags.heavy ? 0.75 : 1);
      if (inp.up) {
        const juggle = hasSkill(p, 'double') && enemy(m);
        // A neutral toss drops back into your hands. A little directional
        // momentum lets you step toward the next target without chasing it.
        place(w, p, m, juggle ? 0 : p.face * 30, 66);
        fling(m, juggle ? inp.ax * JUGGLE.drift : p.face * 120, -900, 1.2, 1.5);
        if (juggle) {
          m.data.tossedBy = p.id;
          d.juggleToss = m.id;
        }
      } else {
        // Hurled forward from chest height, so it hits enemies standing right in front.
        fling(m, p.face * sp, -190, 1, 1.2);
        place(w, p, m, p.face * 30, 24);
      }
      if (ropes) {
        const aimed = !inp.up && aim?.distance > 0;
        m.data.ringOut = {
          by: p.id, originX: p.x, originY: p.y, view: inp.view, returning: false,
          aimed, distance: aimed ? aim.distance : RING_OUT_DISTANCE,
        };
      }
      m.thrower = p.id;
      m.throwerT = 2.5;
      m.hitCd = 0;
      if (enemy(m)) onMonsterThrow(w, p, m, pw(p));
      w.emit({ t: 'hitstop', s: 0.05 });
      return;
    }

    const t = grabTarget(w, p, reach(p), (target) => clearReach(w, p, target));
    const boss = t ? undefined : downedBoss(w, p);
    if (!t && !boss && juggling && !p.onGround && w.ents.some((other) =>
      other !== toss && enemy(other) && other.flags.grabbable && !other.heldBy && other.hp > 0 &&
      !other.gone && other.spawn <= 0 && Math.abs(other.x - p.x) < reach(p) &&
      other.y > p.y && other.y - p.y <= 150 && clearReach(w, p, other))) return;
    d.buf.action = 0;
    d.cd = 0.22;
    if (t && t.data.needHeat && d.heat < t.data.needHeat) {
      // Some things need heat to rip free (a planted shield).
      w.emit({ t: 'float', x: t.x, y: t.y - 90, text: `needs ${t.data.needHeat} heat`, color: COLORS.grey, size: 14 });
      chop(w, p);
    } else if (boss) {
      boss.data.slammed = true;
      if (hasSkill(p, 'starpower')) starBurst(w, boss, p.id);
      strike(w, boss, boss.maxHp * (0.05 + (0.06 * d.heat) / 100) * (isBigStar(p) ? SHOWSTOPPER.bigDamage : 1), COLORS.gold, 30, p.id);
      boss.data.hop = 0.5;
      d.heat = Math.min(100, d.heat + 20);
      d.heatT = heatPause(p);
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
      take(p, t);
    } else if (!chop(w, p) && p.onGround && p.ground?.floor && d.heat > UNLIMITED.heat && hasSkill(p, 'unlimited')) {
      const rock = w.add('slamRock', p.x, p.y, {
        hw: 18, h: 36, mass: 0.6,
        data: { lifetime: UNLIMITED.lifetime, damage: UNLIMITED.damage },
      });
      d.swing = -1;
      take(p, rock);
      w.emit({ t: 'splat', x: p.x, y: p.y, color: COLORS.stone, n: 10 });
    }
  },

  beforeMove(w, p, _inp, dt) {
    const d = p.data;
    held(w, p);
    // The movement step decrements dash before afterMove, including its final tick.
    d.dashGrabbing = d.dash > 0 && !d.grab && !d.dive && !d.chest && hasSkill(p, 'dashgrab');
    if (d.grab2 && !hasSkill(p, 'double')) dropHand(w, p, d.grab2, 0.4);
    if (d.grab && d.grabT > 0) {
      d.grabT -= dt;
      p.vx = 0;
    }
    for (const id of [d.grab2, d.grab]) {
      const m = w.get(id);
      if (!m || !m.flags.hittable) continue;
      if (m.hp <= 0) {
        dropHand(w, p, id, 0);
        continue;
      }
      m.stun = 1;
      const timer = id === d.grab ? 'holdT' : 'holdT2';
      d[timer] += dt;
      if (d[timer] > 4 && !d.dive) {
        w.emit({ t: 'float', x: p.x, y: p.y - 110, text: 'wriggled free', color: COLORS.grey, size: 14 });
        dropHand(w, p, id, 0.4);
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
    if (d.dashGrabbing) {
      const target = grabTarget(w, p, reach(p), (t) =>
        (t.x - p.x) * d.dashDir >= -p.hw && canLiftEnemy(w, p, t));
      if (target) {
        // The dash supplies the wind-up. Finish it at full speed, ready to throw.
        take(p, target, true);
        d.grabT = d.buf.action = 0;
      }
    }
    const m = held(w, p);
    if (d.dive && p.onGround) {
      d.cd = 0.2;
      const skipSecond = d.grab2;
      const k = clamp((p.y - d.diveY) / 300, 0, 1);
      if (d.dive === 'sig') {
        if (m) slamHeld(w, p, 0.4);
        blast(w, p.x, p.y, 230, 0.3, 640, { skip: m?.id, skipSecond, by: p.id, noHeat: true, fire: d.enFuego });
        d.enFuego = false;
      } else {
        if (m) slamHeld(w, p, 0.3 + 0.35 * k);
        blast(w, p.x + p.face * 20, p.y, 100 + 140 * k, 0.12 + 0.12 * k, 380 + 260 * k, { skip: m?.id, skipSecond, by: p.id, rockDamageScale: m?.kind === 'slamRock' ? m.data.damage : undefined });
        if (k > 0.5) w.emit({ t: 'float', x: p.x, y: p.y - 100, text: 'from the top', color: COLORS.gold, size: 18 });
      }
      d.dive = null;
      d.sq = 0.18;
    }
    if (m && d.grab && !d.grab2 && !d.dive && !d.secondTarget && enemy(m) && hasSkill(p, 'double')) {
      const falling = w.ents.find((t) => t.data.tossedBy === p.id && t.thrower === p.id && t.flying > 0 &&
        !t.heldBy && !t.gone && t.hp > 0 && !t.onGround && t.vy > 0 && Math.abs(t.x - p.x) < JUGGLE.catchReach + t.hw &&
        t.y >= p.y - 92 && t.y <= p.y && clearReach(w, p, t));
      if (falling) take(p, falling, true);
    }
    for (const id of [d.grab, d.grab2]) {
      const h = w.get(id);
      if (!h) continue;
      place(w, p, h, d.grab2 ? (id === d.grab ? 30 : -30) * p.face : 0, 66);
      h.vx = h.vy = 0;
      h.onGround = false;
    }
  },

  runFactor: (p) => (p.data.grab ? (p.data.grabT > 0 ? 0 : 0.75) : 1),
  canJump: (p) => !(p.data.grab && p.data.grabT > 0),
  canDash: (p) => !p.data.grab,
  busy: (p) => !!p.data.dive,
  power: pw,
  absorbHit(w, p, damage) {
    if (!hasSkill(p, 'heel')) return false;
    for (const id of [p.data.grab, p.data.grab2]) {
      const m = w.get(id);
      if (!m || !enemy(m) || m.heldBy !== p.id || m.gone || m.hp <= 0) continue;
      strike(w, m, damage, COLORS.cyan, 20, p.id);
      w.emit({ t: 'float', x: m.x, y: m.y - m.h - 55, text: 'Turn Heel!', color: COLORS.gold, size: 16 });
      if (m.hp <= 0) dropHand(w, p, id, 0);
      return true;
    }
    return false;
  },
  onHurt(p) {
    p.data.heat = Math.max(0, p.data.heat * 0.7 - 5);
  },
  credit(p, n) {
    p.data.heat = Math.min(100, p.data.heat + n);
    p.data.heatT = heatPause(p);
  },
  reset(_w, p) {
    Object.assign(p.data, { heat: 0, heatT: 0, dive: null, swing: -1, grabT: 0, holdT: 0 });
  },
};
