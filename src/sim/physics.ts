import type { Entity } from './entity';
import { TS, type Surface, type TileMap } from './tiles';

export const GRAVITY = 1800;
export const MAX_FALL = 1500;

// Fraction of normal speed retained after a collision. Floors are softer
// so gravity settles a throw after a few skips.
export const REBOUND = { hard: 0.82, floor: 0.55, minSpeed: 200 };

export function inFlight(e: Entity) {
  return (e.flying > 0 || e.corpse > 0) && e.kind !== 'ball';
}

/** Round the contact normal using the combined hitbox radii. */
export function hardContact(a: Entity, b: Entity) {
  const ah = a.hitH ?? a.h;
  const bh = b.hitH ?? b.h;
  const rx = (a.hitHw ?? a.hw) + (b.hitHw ?? b.hw);
  const ry = (ah + bh) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y + (ah - bh) / 2;
  if (Math.abs(dx) > rx || Math.abs(dy) > ry) return;
  const x = dx / (rx * rx);
  const y = dy / (ry * ry);
  const len = Math.hypot(x, y);
  if (!len) return;
  const nx = x / len, ny = y / len;
  const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (closing <= REBOUND.minSpeed) return;
  return { nx, ny, closing };
}

/** Only the closing component changes. A fixed target has zero inverse mass. */
export function impactImpulse(a: Entity, b: Entity) {
  const contact = hardContact(a, b);
  if (!contact) return;
  const { nx, ny, closing } = contact;
  const invA = 1 / a.mass;
  const invB = b.flags.boss || b.flags.noPush ? 0 : 1 / b.mass;
  const impulse = (1 + REBOUND.hard) * closing / (invA + invB);
  a.vx -= impulse * invA * nx;
  a.vy -= impulse * invA * ny;
  if (a.vy < 0) {
    a.onGround = false;
    a.ground = null;
  }
  return { closing, vx: b.vx + impulse * invB * nx, vy: b.vy + impulse * invB * ny };
}

/** Kinematic movement until a launch turns a body into a ricocheting projectile. */
export function moveEntity(e: Entity, map: TileMap, tops: readonly Surface[], dt: number, gravity = GRAVITY, rebound = inFlight(e) ? REBOUND : null) {
  e.vy = Math.min(MAX_FALL, e.vy + gravity * dt);
  const bounce = rebound?.hard ?? e.bounce;
  const R = e.hw;
  const HH = e.h;
  const prevY = e.y;
  const wasGround = e.onGround;
  e.wallHit = 0;
  e.wallTile = 0;
  e.impact = 0;

  // Horizontal: stop at the first solid column in the way.
  e.x += e.vx * dt;
  {
    const r0 = Math.floor((e.y - HH) / TS);
    const r1 = Math.floor((e.y - 1) / TS);
    let c = Math.floor((e.x + R) / TS);
    for (let r = r0; r <= r1; r++)
      if (map.solid(c, r)) {
        e.x = c * TS - R - 0.01;
        e.wallHit = Math.abs(e.vx);
        e.wallTile = map.tile(c, r);
        e.vx *= -bounce;
        break;
      }
    c = Math.floor((e.x - R) / TS);
    for (let r = r0; r <= r1; r++)
      if (map.solid(c, r)) {
        e.x = (c + 1) * TS + R + 0.01;
        e.wallHit = Math.max(e.wallHit, Math.abs(e.vx));
        e.wallTile = map.tile(c, r);
        e.vx *= -bounce;
        break;
      }
  }

  // Vertical.
  e.y += e.vy * dt;
  e.onGround = false;
  let best: Surface | null = null;
  const F = e.foot ?? R;
  const c0 = Math.floor((e.x - Math.max(F - 3, 0)) / TS);
  const c1 = Math.floor((e.x + Math.max(F - 3, 0)) / TS);
  const cm = Math.floor(e.x / TS);
  if (e.vy >= 0) {
    // Solid ground crossed this step.
    for (let r = Math.max(0, Math.floor(prevY / TS)); r <= Math.floor(e.y / TS) && !best; r++) {
      const top = r * TS;
      if (!(prevY <= top + 0.5 && e.y >= top)) continue;
      let hit = -1;
      if (map.solid(cm, r) && !map.solid(cm, r - 1)) hit = cm;
      else for (let c = c0; c <= c1; c++) if (map.solid(c, r) && !map.solid(c, r - 1)) { hit = c; break; }
      if (hit >= 0) best = map.groundSurface(hit, r) ?? { id: -1, x: hit * TS, y: top, w: TS, floor: true };
    }
    // One-way ledges and the tops of standable things.
    for (const list of [map.ledgesAt(e.x), tops])
      for (const s of list) {
        if (s.ent === e.id) continue;
        if (!s.floor && e.dropT > 0) continue;
        if (s === e.dropFrom || (e.dropFrom && s.ent && s.ent === e.dropFrom.ent)) continue;
        if (e.x > s.x - 8 && e.x < s.x + s.w + 8 && prevY <= s.y + 0.5 && e.y >= s.y && (!best || s.y < best.y)) best = s;
      }
  } else {
    // Rising: bump the head.
    const r = Math.floor((e.y - HH) / TS);
    for (let c = c0; c <= c1; c++)
      if (map.solid(c, r)) {
        e.y = (r + 1) * TS + HH + 0.01;
        e.vy = rebound ? -e.vy * bounce : 0;
        break;
      }
  }
  if (e.dropFrom && e.y > e.dropFrom.y + 40) e.dropFrom = null;
  if (best) {
    e.dropFrom = null;
    e.impact = wasGround ? 0 : e.vy;
    e.y = best.y;
    const skip = rebound && e.impact > rebound.minSpeed;
    e.vy = skip ? -e.impact * rebound.floor : 0;
    e.onGround = !skip;
    e.ground = skip ? null : best;
    if (e.onGround && e.groundFriction) {
      e.vx = Math.sign(e.vx) * Math.max(0, Math.abs(e.vx) - e.groundFriction * dt) || 0;
    }
  } else e.ground = null;
  // Stay inside the map sideways.
  if (e.x < R) { e.x = R; e.wallHit = Math.max(e.wallHit, Math.abs(e.vx)); e.vx *= -bounce; }
  if (e.x > map.width - R) { e.x = map.width - R; e.wallHit = Math.max(e.wallHit, Math.abs(e.vx)); e.vx *= -bounce; }
}
