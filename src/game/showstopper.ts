import type { Entity } from '../sim/entity';
import { TS } from '../sim/tiles';
import type { Behavior, World } from '../sim/world';
import { COLORS, pct, strike } from './combat';
import { hasSkill } from './player';

export const SHOWSTOPPER = {
  fullHeatTime: 4,
  reach: 148,
  shadowChance: 0.25,
  shadowDelay: 0.14,
  shadowShare: 0.15,
  bigScale: 1.12,
  bigDamage: 1.12,
  starCount: 10,
  starLife: 0.42,
};

export const isBigStar = (p: Entity) => p.data.cls === 'lucha' && p.data.heat > 50 && hasSkill(p, 'bigstar');
export const heatPause = (p: Entity) => p.data.heat >= 100 && hasSkill(p, 'caliente') ? SHOWSTOPPER.fullHeatTime : 1.6;
function validTarget(e: Entity) {
  return e.flags.hittable && e.kind !== 'player' && !e.gone && e.hp > 0 && !e.heldBy && e.spawn <= 0;
}

/** Only direct monster throws roll these skills. Echoes cannot roll again or drop loot. */
export function onMonsterThrow(w: World, p: Entity, m: Entity, damage: number) {
  if (hasSkill(p, 'shadowbox') && w.rng.chance(SHOWSTOPPER.shadowChance)) {
    const { ai, swift, brood } = m.data;
    w.add('shadowThrow', m.x, m.y, {
      hw: m.hw, h: m.h, size: m.size, face: p.face, flags: { noPush: true, heavy: m.flags.heavy },
      data: { owner: p.id, source: m.id, kind: m.kind, ai, swift, brood, vx: m.vx, vy: m.vy, damage },
    });
  }
  if (hasSkill(p, 'starpower')) m.data.starThrow = p.id;
}

export const shadowThrow: Behavior = {
  update(w, e) {
    const d = e.data;
    if (e.age < SHOWSTOPPER.shadowDelay) return;
    if (!d.launched) {
      d.launched = true;
      e.vx = d.vx;
      e.vy = d.vy;
    }
    w.move(e);
    for (const m of w.near(e.x - 90, e.y - 120, e.x + 90, e.y + 80)) {
      if (m.id === d.source || !validTarget(m)) continue;
      if (Math.abs(m.x - e.x) > e.hw + (m.hitHw ?? m.hw) || m.y < e.y - e.h || m.y - (m.hitH ?? m.h) > e.y) continue;
      strike(w, m, pct(m, SHOWSTOPPER.shadowShare * d.damage), 0xb997ff, 16, d.owner);
      e.gone = true;
      break;
    }
    if (e.wallHit || e.onGround || e.age > 1.7) e.gone = true;
    if (e.gone) w.emit({ t: 'splat', x: e.x, y: e.y - e.h / 2, color: 0xad87f3, n: 6 });
  },
};

export function starBurst(w: World, m: Entity, by: number) {
  for (let i = 0; i < SHOWSTOPPER.starCount; i++) {
    const a = (i * Math.PI * 2) / SHOWSTOPPER.starCount;
    w.add('powerStar', m.x, m.y - m.h / 2, {
      hw: 5, h: 10, vx: 345 * Math.cos(a), vy: 345 * Math.sin(a), flags: { noPush: true },
      data: { owner: by, source: m.id },
    });
  }
}

export const powerStar: Behavior = {
  update(w, e, dt) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    if (e.age >= SHOWSTOPPER.starLife || w.map.solid(Math.floor(e.x / TS), Math.floor(e.y / TS))) {
      e.gone = true;
      return;
    }
    for (const m of w.near(e.x - 5, e.y - 5, e.x + 5, e.y + 5)) {
      if (m.id === e.data.source || !validTarget(m)) continue;
      if (Math.abs(e.x - m.x) > (m.hitHw ?? m.hw) + 5 || e.y < m.y - (m.hitH ?? m.h) - 5 || e.y > m.y + 5) continue;
      strike(w, m, 1, COLORS.gold, 12, e.data.owner, true);
      w.emit({ t: 'splat', x: e.x, y: e.y, color: COLORS.gold, n: 3 });
      e.gone = true;
      break;
    }
  },
};
