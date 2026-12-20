import type { Entity } from './entity';
import { TS, type Surface, type TileMap } from './tiles';

export const GRAVITY = 1800;
export const MAX_FALL = 1500;

/**
 * Moves one entity for one step: gravity, walls, ground, one-way ledges, and the
 * tops of standable entities. Kinematic on purpose: things go where their velocity
 * says and stop dead on contact, which keeps movement crisp and easy to predict
 * over a network.
 */
export function moveEntity(e: Entity, map: TileMap, tops: readonly Surface[], dt: number, gravity = GRAVITY) {
  e.vy = Math.min(MAX_FALL, e.vy + gravity * dt);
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
        e.vx *= -e.bounce;
        break;
      }
    c = Math.floor((e.x - R) / TS);
    for (let r = r0; r <= r1; r++)
      if (map.solid(c, r)) {
        e.x = (c + 1) * TS + R + 0.01;
        e.wallHit = Math.max(e.wallHit, Math.abs(e.vx));
        e.wallTile = map.tile(c, r);
        e.vx *= -e.bounce;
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
        e.vy = 0;
        break;
      }
  }
  if (e.dropFrom && e.y > e.dropFrom.y + 40) e.dropFrom = null;
  if (best) {
    e.dropFrom = null;
    e.impact = wasGround ? 0 : e.vy;
    e.y = best.y;
    e.vy = 0;
    e.onGround = true;
    e.ground = best;
  } else e.ground = null;
  // Stay inside the map sideways.
  if (e.x < R) { e.x = R; e.wallHit = Math.max(e.wallHit, Math.abs(e.vx)); e.vx *= -e.bounce; }
  if (e.x > map.width - R) { e.x = map.width - R; e.wallHit = Math.max(e.wallHit, Math.abs(e.vx)); e.vx *= -e.bounce; }
}
