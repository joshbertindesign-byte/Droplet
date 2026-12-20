import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { GRAVITY, moveEntity } from '../sim/physics';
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
 *
 * Gunner path skills (each builds on the last; none takes away what already happens):
 *   hotshot   some balls come out red hot and hit harder (never grape shot)
 *   deck      one more ball on the field
 *   grape     the smallest charge (a quick tap) fires a fan of small grape shot
 *             instead of one small ball: weaker hits, more knock-back
 *   through   ↓ + fire in the air shoots straight down, through platforms, to the
 *             ground below, and the kick launches you upward like a jump (once
 *             per time in the air). On the ground ↓ is still the low shot.
 *   shadow    a shadow ball trails behind every ball: weaker, less knock-back (not grape shot)
 *   crack     the cannon reloads much faster
 */
export const GUNNER = {
  hotChance: 0.25,
  hotDamage: 1.5,
  grapeMaxCharge: 0.35,
  grapeCount: 5,
  grapeSpread: 0.5,
  grapeDamage: 0.4,
  grapeKnock: 1.4,
  shadowDelay: 0.12,
  shadowDamage: 0.5,
  shadowKnock: 0.6,
  crackReload: 0.35,
  /** How high a downward shot launches you: like a jump, a bit more for a bigger charge. */
  downLift: (k: number) => 100 + 60 * k,
};
export const CHARGE_MAX = 2.4;
export const MAX_BALLS = 3;
/** How many full balls a pirate can have out at once. */
export const maxBalls = (p: Entity) => MAX_BALLS + (hasSkill(p, 'deck') ? 1 : 0);
/** Balls that count toward the limit: not grape shot, not shadows. */
export const countsAsBall = (b: Entity) => b.kind === 'ball' && !b.data.grape && !b.data.shadow && !b.gone;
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

/** Extra things about one shot (grape shot, shadow balls, red hot). */
interface ShotKind {
  grape?: boolean;
  shadow?: boolean;
  hot?: boolean;
  through?: boolean;
}

/** Puts one ball on the field. */
function spawnBall(w: World, p: Entity, s: BallSpec, kind: ShotKind) {
  // Don't spawn a ball inside a wall.
  const x = w.map.solid(Math.floor(s.x / 40), Math.floor((s.y - s.r) / 40)) ? p.x : s.x;
  const solid = !kind.grape && !kind.shadow;
  return w.add('ball', x, s.y, {
    vx: s.vx,
    vy: s.vy,
    hw: s.r,
    h: 2 * s.r,
    foot: 2,
    topHalf: s.r * 0.75,
    mass: (1 + s.k * 2) * (kind.shadow ? 0.6 : 1),
    bounce: 0.55,
    // Grape shot and shadows are just projectiles: nothing stands on them or plugs with them.
    flags: { standable: solid, plug: solid && s.r >= 18 },
    data: { owner: p.id, r: s.r, k: s.k, life: s.life, max: s.life, hits: [] as number[], spin: 0, ...kind },
  });
}

/** What releasing the charge right now would fire. */
export function shotMode(p: Entity): 'down' | 'grape' | 'ball' {
  const d = p.data;
  // In the air, ↓ fires straight down; on any ground it's the low shot.
  if (hasSkill(p, 'through') && !p.onGround && d.aim === aimAngle(false, true)) return 'down';
  if (hasSkill(p, 'grape') && d.ch <= GUNNER.grapeMaxCharge) return 'grape';
  return 'ball';
}

function fire(w: World, p: Entity) {
  const d = p.data;
  const mode = shotMode(p);
  const down = mode === 'down';
  const grape = mode === 'grape';
  const s = ballSpec(p, d.ch, d.aim);
  const shots: BallSpec[] = [];
  if (down) {
    // Straight down through the platform under you.
    const v = 640 + 120 * s.k;
    shots.push({ ...s, x: p.x, y: p.y + 2 * s.r + 6, vx: 0, vy: v });
  } else if (grape) {
    const n = GUNNER.grapeCount;
    for (let i = 0; i < n; i++) {
      const a = d.aim + GUNNER.grapeSpread * (i / (n - 1) - 0.5);
      const v = 700;
      shots.push({ k: 0, r: 8, life: 1.2, x: s.x, y: p.y - 30, vx: Math.cos(a) * v * p.face, vy: -Math.sin(a) * v });
    }
  } else shots.push(s);
  // Grape shot stays plain: never red hot, and no shadows (together they shredded everything).
  const hot = !grape && hasSkill(p, 'hotshot') && w.rng.chance(GUNNER.hotChance);
  for (const shot of shots) {
    spawnBall(w, p, shot, { grape, hot, through: down });
    // A shadow ball follows the same path a moment later.
    if (!grape && hasSkill(p, 'shadow')) (d.shadows ??= []).push({ t: GUNNER.shadowDelay, spec: shot, through: down });
  }
  if (hot) w.emit({ t: 'float', x: p.x + p.face * 50, y: p.y - 80, text: 'hot shot!', color: 0xff6b3d, size: 16 });
  // Oldest ball goes when there are too many.
  const mine = w.ents.filter((e) => countsAsBall(e) && e.data.owner === p.id);
  for (let i = 0; i < mine.length - maxBalls(p); i++) popBall(w, mine[i]);

  if (!down) p.vx -= p.face * (120 + 220 * s.k);
  else if (!d.lifted) {
    // The kick launches you upward like a jump, once per time in the air.
    p.vy = Math.min(p.vy, -Math.sqrt(2 * GRAVITY * GUNNER.downLift(s.k)));
    d.lifted = true;
    w.emit({ t: 'splat', x: p.x, y: p.y + 10, color: 0xe9ecf7, n: 10 });
  }
  d.reload = d.reloadMax = (1 + 1.2 * s.k) * (hasSkill(p, 'crack') ? GUNNER.crackReload : 1);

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

  beforeMove(w, p, _inp, dt) {
    const d = p.data;
    d.reload = Math.max(0, d.reload - dt);
    if (p.onGround) d.lifted = false;
    // Shadow balls waiting to follow their shot.
    if (d.shadows?.length) {
      for (const q of d.shadows) q.t -= dt;
      for (const q of d.shadows.filter((q: { t: number }) => q.t <= 0)) spawnBall(w, p, q.spec, { shadow: true, through: q.through });
      d.shadows = d.shadows.filter((q: { t: number }) => q.t > 0);
    }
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
    // A downward shot drops through platforms until it reaches solid ground.
    if (d.through) {
      b.dropT = 0.05;
      if (b.onGround && b.ground?.floor) d.through = false;
    }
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
        // Riding, red hot, grape shot and shadows change how hard it hits and how far it throws.
        const rm = (ridden ? 1.6 : 1) * (d.hot ? GUNNER.hotDamage : 1) * (d.grape ? GUNNER.grapeDamage : 1) * (d.shadow ? GUNNER.shadowDamage : 1);
        const km = (d.grape ? GUNNER.grapeKnock : 1) * (d.shadow ? GUNNER.shadowKnock : 1);
        if (alive) {
          strike(w, m, pct(m, (0.06 + 0.17 * sf) * (0.6 + (0.4 * d.r) / 40) * rm), ridden || d.hot ? 0xff9a3d : 0xe9ecf7, (16 + 8 * d.k) * (ridden ? 1.25 : 1), d.owner);
          d.life -= 0.5 + 0.4 * (1 - d.k);
        }
        const heavy = m.flags.heavy ? 0.7 : 1;
        fling(m, dir * (180 + sp * 0.8) * heavy * (ridden ? 1.45 : 1) * km, (-220 - 120 * sf) * (ridden ? 1.35 : 1) * Math.sqrt(km), 0.7 + 0.5 * sf, 0.9 + 0.4 * sf);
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
