import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { moveEntity } from '../sim/physics';
import type { TileMap } from '../sim/tiles';
import { World, type Behavior } from '../sim/world';
import { fling, pct, strike } from './combat';
import { hasSkill, type PlayerClass } from './player';

/**
 * The pirate: puts cannonballs on the field.
 *
 *   hold A      charge the cannon (longer = bigger ball that lasts longer); release to fire
 *   ↑ / ↓       held as you release: high lob / low skimming shot
 *
 * Balls arc, bounce, then roll along and off platforms, bowling over what they hit.
 * A slow or resting ball is a wall, and anyone can stand on it. Riding a rolling
 * ball takes the "roll" skill.
 */
export const CHARGE_MAX = 2.4;
export const MAX_BALLS = 3;
const BALL_GRAVITY = 1000 / 1800; // balls fall slower than droplets
/** Above this speed a ball counts as rolling: only riders with the skill can stay on. */
export const ROLL_SPEED = 60;

export const aimAngle = (up: boolean, down: boolean) => (up ? 1.2 : down ? 0.2 : 0.7);

export interface BallSpec {
  k: number;
  r: number;
  life: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export function ballSpec(p: Entity, charge: number, angle: number): BallSpec {
  const k = Math.min(1, charge / CHARGE_MAX);
  const v = 640 + 120 * k;
  const r = 14 + 26 * k;
  // Leaves the muzzle at chest height, but never with its bottom below the pirate's feet.
  const centre = p.y - Math.max(34, r + 2);
  return { k, r, life: 2 + 4 * k, x: p.x + p.face * 44, y: centre + r, vx: Math.cos(angle) * v * p.face, vy: -Math.sin(angle) * v };
}

/** Where a ball fired now would first touch down. Used to draw the aiming arc. */
export function predictBall(map: TileMap, s: BallSpec, steps = 90): { pts: { x: number; y: number }[]; end: { x: number; y: number } | null } {
  const b = { x: s.x, y: s.y, vx: s.vx, vy: s.vy, hw: s.r, h: 2 * s.r, foot: 2, bounce: 0.55, onGround: false, ground: null, wallHit: 0, impact: 0, dropT: 0, dropFrom: null } as unknown as Entity;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < steps; i++) {
    moveEntity(b, map, [], World.DT, 1800 * BALL_GRAVITY);
    if (i % 4 === 0) pts.push({ x: b.x, y: b.y - s.r });
    if (b.onGround || b.wallHit) return { pts, end: { x: b.x, y: b.y - s.r } };
  }
  return { pts, end: null };
}

function fire(w: World, p: Entity) {
  const d = p.data;
  const s = ballSpec(p, d.ch, d.aim);
  // Don't spawn a ball inside a wall.
  const x = w.map.solid(Math.floor(s.x / 40), Math.floor((s.y - s.r) / 40)) ? p.x : s.x;
  w.add('ball', x, s.y, {
    vx: s.vx,
    vy: s.vy,
    hw: s.r,
    h: 2 * s.r,
    foot: 2,
    topHalf: s.r * 0.75,
    mass: 1 + s.k * 2,
    bounce: 0.55,
    flags: { standable: true, plug: s.r >= 18 },
    data: { owner: p.id, r: s.r, k: s.k, life: s.life, max: s.life, hits: [] as number[], spin: 0 },
  });
  // Oldest ball goes when there are too many.
  const mine = w.ents.filter((e) => e.kind === 'ball' && e.data.owner === p.id && !e.gone);
  for (let i = 0; i < mine.length - MAX_BALLS; i++) popBall(w, mine[i]);

  p.vx -= p.face * (120 + 220 * s.k);
  d.reload = d.reloadMax = 1 + 1.2 * s.k;
  d.charging = false;
  d.ch = 0;
  d.kick = 0.2;
  w.emit({ t: 'shake', s: 0.05 + 0.12 * s.k });
  w.emit({ t: 'splat', x: p.x + p.face * 70, y: p.y - 50, color: 0xe9ecf7, n: 10 });
}

function popBall(w: World, b: Entity) {
  if (b.gone) return;
  b.gone = true;
  w.emit({ t: 'splat', x: b.x, y: b.y - b.data.r, color: 0xc9cedb, n: 8 });
}

export const pirate: PlayerClass = {
  name: 'Pirate',
  // Cannon attachments (slots are placeholders): gold wheels go in 'wheels'.
  weapon: { name: 'cannon', slots: ['wheels', 'barrel', 'fuse', 'carriage', 'flag'] },

  act(w, p, inp) {
    const d = p.data;
    d.aim = aimAngle(inp.up, inp.down);
    d.buf.action = 0;
    if (inp.action && !d.charging && d.reload <= 0 && d.dash <= 0) {
      d.charging = true;
      d.ch = 0;
    }
    if (d.charging) {
      d.ch = Math.min(CHARGE_MAX, d.ch + World.DT);
      if (!inp.action) fire(w, p);
    }
  },

  beforeMove(_w, p, _inp, dt) {
    const d = p.data;
    d.reload = Math.max(0, d.reload - dt);
    d.kick = Math.max(0, d.kick - dt);
    if (d.charging && (d.lock > 0 || d.dash > 0)) {
      d.charging = false;
      d.ch = 0;
    }
  },

  afterMove() {},
  runFactor: (p) => (p.data.charging ? 0.45 : 1),
  canJump: () => true,
  canDash: () => true,
  busy: () => false,
  power: () => 1,
  onHurt(p) {
    p.data.charging = false;
    p.data.ch = 0;
  },
  reset(_w, p) {
    Object.assign(p.data, { charging: false, ch: 0, reload: 0, kick: 0 });
  },
};

/** Is this player riding this ball right now? */
const riding = (p: Entity, b: Entity) => p.kind === 'player' && p.onGround && p.ground?.ent === b.id;

export const ballBehavior: Behavior = {
  update(w, b, dt) {
    const d = b.data;
    d.life -= dt;
    w.move(b, BALL_GRAVITY);

    // Bounce on hard landings, otherwise roll and slow down.
    if (b.onGround && b.impact > 220) {
      b.vy = -b.impact * 0.42;
      b.vx *= 0.92;
      b.onGround = false;
      if (b.vy < -200) w.emit({ t: 'shake', s: 0.03 + 0.05 * d.k });
    } else if (b.onGround) {
      b.vx *= Math.pow(0.82, dt);
      if (Math.abs(b.vx) < 18) b.vx = 0;
    }
    d.spin += (b.vx * dt) / d.r;

    const sp = Math.hypot(b.vx, b.vy);
    const sf = Math.min(1, sp / 600);
    const cy = b.y - d.r;
    const owner = w.get(d.owner);
    const ridden = !!owner && riding(owner, b) && hasSkill(owner, 'roll');
    d.ridden = ridden;

    for (const m of w.ents) {
      if (m === b || m.kind === 'player' || m.kind === 'ball' || m.heldBy || m.spawn > 0 || m.gone) continue;
      const alive = m.flags.hittable && m.hp > 0;
      if (!alive && m.kind !== 'crate') continue;
      const mr = m.kind === 'crate' ? 20 : 20 * m.size;
      const dx = m.x - b.x;
      const dy = m.y - m.h / 2 - cy;
      if (dx * dx + dy * dy > (d.r + mr) * (d.r + mr)) continue;
      const onTop = m.ground?.ent === b.id || m.y <= b.y - 2 * d.r + 6;

      if (sp > 130 && !d.hits.includes(m.id) && m.ground?.ent !== b.id) {
        // Bowl it over. Each monster is hit once per ball, and every hit wears the ball down.
        d.hits.push(m.id);
        const dir = sign(b.vx || dx || 1);
        const rm = ridden ? 1.6 : 1;
        if (alive) {
          strike(w, m, pct(m, (0.06 + 0.17 * sf) * (0.6 + (0.4 * d.r) / 40) * rm), ridden ? 0xff9a3d : 0xe9ecf7, (16 + 8 * d.k) * (ridden ? 1.25 : 1), d.owner);
          d.life -= 0.5 + 0.4 * (1 - d.k);
        }
        const heavy = m.flags.heavy ? 0.7 : 1;
        fling(m, dir * (180 + sp * 0.8) * heavy * (ridden ? 1.45 : 1), (-220 - 120 * sf) * (ridden ? 1.35 : 1), 0.7 + 0.5 * sf, 0.9 + 0.4 * sf);
        m.thrower = d.owner;
        m.throwerT = 1.5;
        b.vx *= 1 - 0.22 * (14 / d.r);
        w.emit({ t: 'hitstop', s: 0.02 + 0.03 * d.k });
        if (ridden) {
          w.emit({ t: 'shake', s: 0.08 });
          w.emit({ t: 'splat', x: m.x, y: m.y - 20, color: 0xff9a3d, n: 5 });
        }
      } else if (sp <= 130 && !onTop) {
        // A slow ball is a wall (from the sides; its top is a platform).
        const s = sign(dx) || 1;
        m.x = clamp(b.x + s * (d.r + mr), m.hw, w.map.width - m.hw);
        if (sign(m.vx) === -s) m.vx = 0;
      }
    }
    if (d.life <= 0 || b.y > w.map.height + 100) popBall(w, b);
  },
};

/** Only someone with the "roll" skill can stay on a ball while it rolls. */
export function canStandOn(stander: Entity, top: Entity): boolean {
  if (top.kind !== 'ball' || Math.abs(top.vx) <= ROLL_SPEED) return true;
  return stander.kind === 'player' && hasSkill(stander, 'roll');
}
