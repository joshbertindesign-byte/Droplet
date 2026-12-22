import { HAT_RECOVERY_RATE, wornHatSteps } from './gear';
import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { GRAVITY, impactImpulse, moveEntity } from '../sim/physics';
import type { TileMap } from '../sim/tiles';
import { World, type Behavior } from '../sim/world';
import { fling, nestDamage, pct, strike } from './combat';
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
 *   grape     the smallest charge (a quick tap) fires the small ball as usual,
 *             plus a fan of grape pellets around it that hit far weaker
 *   through   ↓ + fire in the air shoots straight down, through platforms, to the
 *             ground below, and the kick launches you upward like a jump (once
 *             per time in the air). On the ground ↓ is still the low shot.
 *   shadow    a shadow ball trails behind every ball: weaker, less knock-back (not grape shot)
 *   crack     the cannon reloads much faster
 *
 * Cannoneer path skills (each builds on the last):
 *   roll      Roll Down: ride rolling balls; a ball you ride hits harder
 *   sealegs   Sea Legs: ←/→ while riding pushes the ball that way; jumping off
 *             gives it a last kick in that direction
 *   wrought   Wrought Iron: balls last longer
 *   call      Call of Iron: hold ↑ and your rolling balls roll back toward you
 *   belly     Iron Belly: run into a ball and it bounces off the way you hit it
 *   spikes    Davy Jones' Spikes: monsters a rolling ball hits get skewered on
 *             its spikes and ride along at its front, ploughing into everything
 *             else, until it slows down and they drop off. Big monsters and
 *             bosses are still knocked away. Bigger balls carry more.
 */
export const CANNONEER = {
  seaLegsPush: 380,
  seaLegsKick: 320,
  wroughtLife: 1.6,
  callPull: 650,
  callMax: 380,
  bellyKick: 380,
  /** How many monsters a spiked ball can carry, by its size. */
  skewerCap: (r: number) => 1 + Math.max(0, Math.floor((r - 14) / 12)),
  /** Longest a monster stays skewered. */
  skewerTime: 4,
};
export const GUNNER = {
  hotChance: 0.25,
  hotDamage: 1.5,
  grapeMaxCharge: 0.35,
  /** Grape pellets fired around the real ball. */
  grapeCount: 2,
  grapeSpread: 0.5,
  grapeDamage: 0.08,
  grapeKnock: 0.9,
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

/** How fast cannonballs go. One place to tune them all. */
export const BALLS = {
  /** Launch speed: base, plus this much more at full charge. */
  launch: 560,
  launchCharge: 100,
  /** Share of rolling speed kept each second on the ground (lower = they settle sooner). */
  rollKeep: 0.5,
  /** Top speed of a ball someone is riding, so riding stays controllable. */
  rideMax: 320,
};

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
  const v = BALLS.launch + BALLS.launchCharge * k;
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
  if (solid && hasSkill(p, 'wrought')) s = { ...s, life: s.life * CANNONEER.wroughtLife };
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
    data: { owner: p.id, r: s.r, k: s.k, life: s.life, max: s.life, hits: [] as number[], spin: 0, spikes: solid && hasSkill(p, 'spikes'), ...kind },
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
  // The real cannonball (straight down with "through the deck").
  const ball: BallSpec = down ? { ...s, x: p.x, y: p.y + 2 * s.r + 6, vx: 0, vy: BALLS.launch + BALLS.launchCharge * s.k } : s;
  const hot = hasSkill(p, 'hotshot') && w.rng.chance(GUNNER.hotChance);
  spawnBall(w, p, ball, { hot, through: down });
  // A shadow ball follows the real one a moment later.
  if (hasSkill(p, 'shadow')) (d.shadows ??= []).push({ t: GUNNER.shadowDelay, spec: ball, through: down });
  // Grape shot: a fan of much weaker pellets around the real ball (never red hot, no shadows).
  if (grape) {
    const n = GUNNER.grapeCount;
    for (let i = 0; i < n; i++) {
      const a = d.aim + GUNNER.grapeSpread * ((i + 0.5) / n - 0.5);
      const v = 700;
      spawnBall(w, p, { k: 0, r: 8, life: 1.2, x: s.x, y: p.y - 30, vx: Math.cos(a) * v * p.face, vy: -Math.sin(a) * v }, { grape: true });
    }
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
  for (const id of (b.data.skewer as number[] | undefined) ?? []) {
    const m = w.get(id);
    if (m && m.heldBy === b.id) unskewer(m, sign(b.vx) || 1);
  }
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

  beforeMove(w, p, inp, dt) {
    const d = p.data;
    d.reload = Math.max(0, d.reload - dt * (1 + wornHatSteps(p) * HAT_RECOVERY_RATE));
    if (p.onGround) d.lifted = false;
    const dir = inp.ax > 0.05 ? 1 : inp.ax < -0.05 ? -1 : 0;

    // Sea Legs: lean on the ball you're riding to push it, and kick it off as you jump.
    const ride = p.onGround && p.ground?.ent ? w.get(p.ground.ent) : undefined;
    const ball = ride?.kind === 'ball' ? ride : undefined;
    if (hasSkill(p, 'sealegs')) {
      if (ball && dir) {
        // Get it rolling, then keep pushing.
        if (sign(ball.vx) !== dir || Math.abs(ball.vx) < 80) ball.vx = dir * Math.max(80, sign(ball.vx) === dir ? Math.abs(ball.vx) : 0);
        ball.vx = clamp(ball.vx + dir * CANNONEER.seaLegsPush * dt, -BALLS.rideMax, BALLS.rideMax);
        p.vx = 0; // you stay on top while you lean
      }
      const left = w.get(d.rideBall);
      if (!ball && left && !left.gone && p.vy < -200) {
        left.vx = clamp(left.vx + (dir || p.face) * CANNONEER.seaLegsKick, -BALLS.rideMax * 2, BALLS.rideMax * 2);
        left.data.hits = [];
        w.emit({ t: 'splat', x: left.x, y: left.y - left.data.r, color: 0xe9ecf7, n: 8 });
      }
    }
    d.rideBall = ball ? ball.id : 0;

    // Call of Iron: holding ↑ calls your rolling balls back.
    d.calling = hasSkill(p, 'call') && inp.up;
    if (d.calling)
      for (const b of w.ents) {
        // Rolling balls answer the call (and keep answering while it lasts).
        if (b.kind !== 'ball' || b.data.owner !== p.id || b.gone || !b.onGround || (Math.abs(b.vx) < 18 && !(b.data.called > 0)) || b.data.grape || b.data.shadow) continue;
        if (Math.abs(b.y - p.y) > 240 || Math.abs(b.x - p.x) < 50) continue;
        const to = sign(p.x - b.x);
        b.vx = clamp(b.vx + to * CANNONEER.callPull * dt, -CANNONEER.callMax, CANNONEER.callMax);
        if (Math.abs(b.vx) < 80) b.vx = to * 80; // turn round without stalling
        if (sign(b.vx) === to) b.data.hits = []; // coming back, it can bowl things over again
        b.data.called = 0.1;
      }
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

  afterMove(w, p) {
    // Iron Belly: run into a ball and it bounces off the way you hit it.
    if (!hasSkill(p, 'belly') || Math.abs(p.vx) < 80) return;
    const d = p.data;
    for (const b of w.ents) {
      if (b.kind !== 'ball' || b.gone || b.data.grape || b.data.shadow || (b.data.bellyCd ?? 0) > w.time) continue;
      if (p.onGround && p.ground?.ent === b.id) continue; // riding it, not running into it
      const r = b.data.r;
      const dx = b.x - p.x;
      if (Math.abs(dx) > r + p.hw || p.y < b.y - 2 * r + 8 || p.y - p.h > b.y) continue;
      if (sign(dx) !== sign(p.vx)) continue;
      const dir = sign(p.vx);
      b.vx = dir * Math.max(CANNONEER.bellyKick, Math.abs(p.vx) * 1.6);
      if (b.onGround) b.vy = -160;
      b.onGround = false;
      b.data.hits = [];
      b.data.bellyCd = w.time + 0.3;
      w.emit({ t: 'shake', s: 0.05 });
      w.emit({ t: 'splat', x: b.x - dir * r, y: b.y - r, color: 0xe9ecf7, n: 6 });
      d.sq = 0.12;
    }
  },
  runFactor: (p) => (p.data.charging ? 0.45 : 1),
  canJump: () => true,
  canDash: () => true,
  busy: () => false,
  power: () => 1,
  onHurt(p) {
    p.data.charging = false;
    p.data.ch = 0;
  },
};

/** Is this player riding this ball right now? */
const riding = (p: Entity, b: Entity) => p.kind === 'player' && p.onGround && p.ground?.ent === b.id;

export const ballBehavior: Behavior = {
  update(w, b, dt) {
    const d = b.data;
    d.life -= dt;
    if (d.called > 0) d.called -= dt;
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
      b.vx *= Math.pow(BALLS.rollKeep, dt);
      if (Math.abs(b.vx) < 18) b.vx = 0;
    }
    d.spin += (b.vx * dt) / d.r;

    const sp = Math.hypot(b.vx, b.vy);
    const sf = Math.min(1, sp / 600);
    const cy = b.y - d.r;
    const owner = w.get(d.owner);
    const ridden = !!owner && riding(owner, b) && hasSkill(owner, 'roll');
    d.ridden = ridden;
    // Anyone riding it keeps it to a speed they can handle.
    if (b.onGround && w.players().some((q) => q.onGround && q.ground?.ent === b.id)) b.vx = clamp(b.vx, -BALLS.rideMax, BALLS.rideMax);

    // Monsters skewered on its spikes plough into things too.
    const skewered: Entity[] = ((d.skewer as number[] | undefined) ?? []).map((id) => w.get(id)!).filter((m) => m && !m.gone && m.heldBy === b.id);
    d.skewer = skewered.map((m) => m.id);
    // Hits are tested against each thing's real box (a golem is big, a bat is small).
    const touching = (m: Entity, mr: number) => {
      const hw = m.hitHw ?? m.hw;
      const h = m.hitH ?? m.h;
      const qx = clamp(b.x, m.x - hw, m.x + hw);
      const qy = clamp(cy, m.y - h, m.y);
      if ((b.x - qx) ** 2 + (cy - qy) ** 2 <= (d.r + 4) ** 2) return true;
      return skewered.some((s) => Math.hypot(m.x - s.x, m.y - m.h / 2 - (s.y - s.h / 2)) <= 20 * s.size + mr);
    };
    const bossCd: Record<number, number> = (d.bossCd ??= {});

    // (Only things near the ball: anything it or a skewered monster can reach.)
    for (const m of w.near(b.x - d.r - 120, cy - d.r - 120, b.x + d.r + 120, cy + d.r + 120)) {
      if (m === b || m.kind === 'player' || m.kind === 'ball' || m.heldBy || m.spawn > 0 || m.gone) continue;
      const alive = m.flags.hittable && m.hp > 0;
      if (!alive && m.kind !== 'crate') continue;
      const mr = m.kind === 'crate' ? 20 : 20 * m.size;
      const dx = m.x - b.x;
      if (!touching(m, mr)) continue;
      if (m.kind === 'burrow') {
        const hit = impactImpulse(b, m);
        if (hit) {
          strike(w, m, nestDamage(b, hit.closing), 0xffd84a, 22, d.owner);
          d.life -= 0.5;
          d.hits = [];
          w.emit({ t: 'hitstop', s: 0.04 });
        }
        continue;
      }
      const onTop = m.ground?.ent === b.id || m.y <= b.y - 2 * d.r + 6;

      // Bosses can be hit again after a moment (the ball bounces off them); others once per ball.
      const fresh = m.flags.boss ? (bossCd[m.id] ?? 0) <= w.time : !d.hits.includes(m.id);
      if (sp > 130 && fresh && m.ground?.ent !== b.id) {
        // Bowl it over. Every hit wears the ball down.
        if (m.flags.boss) bossCd[m.id] = w.time + 0.35;
        else d.hits.push(m.id);
        const dir = sign(b.vx || dx || 1);
        // Riding, red hot, grape shot and shadows change how hard it hits and how far it throws.
        const rm = (ridden ? 1.6 : 1) * (d.hot ? GUNNER.hotDamage : 1) * (d.grape ? GUNNER.grapeDamage : 1) * (d.shadow ? GUNNER.shadowDamage : 1);
        const km = (d.grape ? GUNNER.grapeKnock : 1) * (d.shadow ? GUNNER.shadowKnock : 1);
        if (alive) {
          strike(w, m, pct(m, (0.06 + 0.17 * sf) * (0.6 + (0.4 * d.r) / 40) * rm), ridden || d.hot ? 0xff9a3d : 0xe9ecf7, (16 + 8 * d.k) * (ridden ? 1.25 : 1), d.owner);
          d.life -= 0.5 + 0.4 * (1 - d.k);
        }
        const heavy = m.flags.heavy ? 0.7 : 1;
        for (const s of skewered) strike(w, s, pct(s, 0.05), 0xc9d1e8, 14, d.owner); // the skewered take a knock too
        // Davy Jones' Spikes: small and middling monsters get stuck on the front.
        if (d.spikes && alive && m.hp > 0 && !m.flags.heavy && !m.flags.boss && skewered.length < CANNONEER.skewerCap(d.r)) {
          m.heldBy = b.id;
          m.flying = 0;
          m.stun = Math.max(m.stun, 1);
          m.data.state = 'walk';
          m.data.skewerT = CANNONEER.skewerTime;
          skewered.push(m);
          d.skewer.push(m.id);
          w.emit({ t: 'float', x: m.x, y: m.y - 70 * m.size, text: 'skewered!', color: 0xc9d1e8, size: 15 });
          b.vx *= 1 - 0.12 * (14 / d.r);
          continue;
        }
        fling(m, dir * (180 + sp * 0.8) * heavy * (ridden ? 1.45 : 1) * km, (-220 - 120 * sf) * (ridden ? 1.35 : 1) * Math.sqrt(km), 0.7 + 0.5 * sf, 0.9 + 0.4 * sf);
        if (m.flags.boss) {
          // Bosses don't budge: the ball bounces back the way it came (even if it was
          // fired from point blank and started half inside).
          const side = Math.abs(b.vx) > 40 ? -sign(b.vx) : sign(b.x - m.x) || -dir;
          b.x = m.x + side * ((m.hitHw ?? m.hw) + d.r + 1);
          b.vx = side * Math.max(140, Math.abs(b.vx) * 0.45);
          d.hits = []; // bouncing back, it can bowl things over again
          w.emit({ t: 'hitstop', s: 0.03 + 0.03 * d.k });
          w.emit({ t: 'splat', x: b.x - side * d.r, y: cy, color: 0xc9d1e8, n: 6 });
          continue;
        }
        m.thrower = d.owner;
        m.throwerT = 1.5;
        b.vx *= 1 - 0.22 * (14 / d.r);
        w.emit({ t: 'hitstop', s: 0.02 + 0.03 * d.k });
        if (ridden) {
          w.emit({ t: 'shake', s: 0.08 });
          w.emit({ t: 'splat', x: m.x, y: m.y - 20, color: 0xff9a3d, n: 5 });
        }
      } else if (sp <= 130 && !onTop) {
        if (m.flags.boss || m.flags.noPush) {
          // A boss isn't pushed by a slow ball; the ball stops against it instead.
          const side = sign(b.x - m.x) || 1;
          b.x = m.x + side * ((m.hitHw ?? m.hw) + d.r + 1);
          if (sign(b.vx) === -side) b.vx = 0;
          continue;
        }
        // A slow ball is a wall (from the sides; its top is a platform).
        const s = sign(dx) || 1;
        m.x = clamp(b.x + s * (d.r + mr), m.hw, w.map.width - m.hw);
        if (sign(m.vx) === -s) m.vx = 0;
      }
    }
    // Carry the skewered at the front; once the ball slows (or they've been on long enough) they drop off.
    if (skewered.length) {
      const dir = sign(b.vx) || d.skewDir || 1;
      d.skewDir = dir;
      const ANG = [0, -0.6, 0.6];
      skewered.forEach((m, i) => {
        m.data.skewerT -= dt;
        if (sp < 130 || m.data.skewerT <= 0) return unskewer(m, dir);
        const a = ANG[i % ANG.length];
        const reach = d.r + 16 * m.size;
        m.x = b.x + dir * Math.cos(a) * reach;
        m.y = cy + Math.sin(a) * reach + m.h / 2;
        m.vx = b.vx;
        m.vy = 0;
        m.stun = Math.max(m.stun, 0.5);
      });
    }
    if (d.life <= 0 || b.y > w.map.height + 100) popBall(w, b);
  },
};

/** A skewered monster drops off the spikes. */
function unskewer(m: Entity, dir: number) {
  m.heldBy = 0;
  m.vx = dir * 160;
  m.vy = -240;
  m.onGround = false;
  m.stun = Math.max(m.stun, 0.6);
}

/** Only someone with the "roll" skill can stay on a ball while it rolls. */
export function canStandOn(stander: Entity, top: Entity): boolean {
  if (top.kind !== 'ball' || Math.abs(top.vx) <= ROLL_SPEED) return true;
  return stander.kind === 'player' && (hasSkill(stander, 'roll') || hasSkill(stander, 'sealegs'));
}
