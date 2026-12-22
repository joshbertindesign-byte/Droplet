import type { Entity } from '../sim/entity';
import type { Behavior, World } from '../sim/world';
import { TS, type Surface } from '../sim/tiles';
import { COLORS, pct, strike } from './combat';
import { hasSkill } from './player';

export const BEE_NEST_DAMAGE_SCALE = 1.25;

export const liveMonster = (m: Entity) => (m.kind === 'zombie' || m.kind === 'bat' || m.flags.boss)
  && !m.gone && !m.heldBy && m.spawn <= 0 && m.hp > 0;

function nearbyMonsters(w: World, x: number, y: number, radius: number) {
  return w.near(x - radius, y - radius, x + radius, y + radius).filter(m =>
    liveMonster(m) && monsterDistance(m, x, y) <= radius);
}

// Distance to the hurtbox so a bee at a golem's feet can sting it.
function monsterDistance(m: Entity, x: number, y: number) {
  const dx = Math.max(0, Math.abs(m.x - x) - (m.hitHw ?? m.hw));
  const dy = Math.max(0, y - m.y, m.y - (m.hitH ?? m.h) - y);
  return Math.hypot(dx, dy);
}

export function sting(w: World, m: Entity, damage: number, by: Entity) {
  const venom = liveMonster(m) && hasSkill(by, 'venom');
  const scale = m.data.destructible ? BEE_NEST_DAMAGE_SCALE : 1;
  strike(w, m, damage * scale, COLORS.gold, 19, by.id);
  if (venom && m.hp > 0) {
    m.data.venom = { by: by.id, until: m.age + 3, next: m.data.venom?.next ?? m.age + 1 };
  }
}

export function hurtBee(w: World, b: Entity, damage: number) {
  b.data.hp -= damage;
  b.data.lastHurt = w.time;
  b.data.flash = 0.15;
}

export function finalSting(w: World, b: Entity, p: Entity) {
  if (!hasSkill(p, 'forthehive')) return;
  const y = b.y - 22;
  const targets = nearbyMonsters(w, b.x, y, 100);
  targets.sort((a, c) => monsterDistance(a, b.x, y) - monsterDistance(c, b.x, y));
  if (targets.length) {
    sting(w, targets[0], pct(targets[0], 0.35), p);
    w.emit({ t: 'ring', x: b.x, y, r: 100, color: COLORS.gold });
  }
}

export function stingsInFlight(w: World, b: Entity, p: Entity, hit: number[], share: number, skipId?: number) {
  for (const m of nearbyMonsters(w, b.x, b.y - 22, b.hw)) {
    if (m.id === skipId || hit.includes(m.id)) continue;
    hit.push(m.id);
    sting(w, m, pct(m, share), p);
  }
}

export function splitSwarm(w: World, b: Entity, owner: Entity, target: Entity) {
  if (!b.data.swarmReady) return;
  b.data.swarmReady = false;
  if (!hasSkill(owner, 'hiveswarm')) return;
  for (const side of [-1, 1]) {
    w.add('swarmBee', b.x, b.y, {
      hw: 15, h: 26, flags: { noPush: true },
      data: { parent: b.id, owner: owner.id, side, primary: target.id, hit: [], t: 0, mode: 'thrown', dir: b.data.tdir },
    });
  }
}

export const swarmBehavior: Behavior = {
  update(w, b, dt) {
    const d = b.data;
    const parent = w.get(d.parent);
    const owner = w.get(d.owner);
    if (!parent || parent.gone || parent.data.hp <= 0 || !owner || !owner.data.hive || parent.heldBy) {
      b.gone = true;
      return;
    }
    d.t += dt;
    const phase = Math.min(1, d.t / 0.65);
    const spread = Math.sin(Math.PI * phase);
    const dx = d.side * 65 * spread;
    const dy = -(d.side > 0 ? 22 : 44) * spread;
    let x = parent.x, y = parent.y;
    // Contract the flank alongside a wall so both bees can still return to their parent.
    const steps = Math.ceil(Math.hypot(dx, dy) / 10);
    for (let i = 1; i <= steps; i++) {
      const nextX = parent.x + dx * i / steps;
      const nextY = parent.y + dy * i / steps;
      if (w.map.solid(Math.floor(nextX / TS), Math.floor((nextY - 22) / TS))) break;
      x = nextX;
      y = nextY;
    }
    b.vx = (x - b.x) / dt;
    b.vy = (y - b.y) / dt;
    b.x = x;
    b.y = y;
    stingsInFlight(w, b, owner, d.hit, 0.08, phase < 0.5 ? d.primary : undefined);
    if (phase === 1) b.gone = true;
  },
};

export interface HoneyNet {
  platform: Surface;
  left: number;
  right: number;
}

export function honeyNets(w: World, bees: Entity[]): HoneyNet[] {
  const patrols = new Map<number, number[]>();
  for (const b of bees) {
    if (b.data.mode !== 'plat' || !b.vx || b.heldBy || b.data.hp <= 0) continue;
    const id = b.data.platId;
    const positions = patrols.get(id);
    if (positions) positions.push(b.x);
    else patrols.set(id, [b.x]);
  }
  const nets: HoneyNet[] = [];
  for (const [id, xs] of patrols) {
    const platform = w.map.surfaces[id - 1];
    if (xs.length >= 2 && platform) nets.push({ platform, left: Math.min(...xs), right: Math.max(...xs) });
  }
  return nets;
}

/** Scripted bosses don't stand on a physics surface, so also test their feet. */
export function honeySpeed(w: World, m: Entity) {
  for (const p of w.players()) {
    const nets: HoneyNet[] | undefined = w.get(p.data.hive)?.data.nets;
    if (nets?.some(({ platform: s }) => m.ground?.id === s.id && m.onGround
      || (m.x >= s.x && m.x < s.x + s.w && Math.abs(m.y - s.y) <= 12))) return 0.5;
  }
  return 1;
}
