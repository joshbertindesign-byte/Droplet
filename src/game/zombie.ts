import { honeySpeed } from './beeSkills';
import type { Entity } from '../sim/entity';
import { sign } from '../sim/math';
import type { Behavior, World } from '../sim/world';
import { hurtPlayer } from './player';
import { defendBurrow, leaveNest } from './regions';
import { MONSTER_AI } from './registry';
import { monsterBlocked, wayOutOfTown } from './towns';

/** Zombie droplets: shamble along their platform, chase you if you're on it, wind up and lunge. */
export function makeZombie(w: World, x: number, y: number, big = w.rng.chance(0.2)): Entity {
  const size = big ? 1.35 : w.rng.range(0.9, 1.1);
  const hp = big ? 105 : 60;
  return w.add('zombie', x, y, {
    hw: 14 * size,
    h: 40 * size,
    hitHw: 22 * size,
    hitH: 58 * size,
    size,
    hp,
    maxHp: hp,
    mass: big ? 1.6 : 1,
    bounce: 0.35,
    face: w.rng.chance(0.5) ? 1 : -1,
    spawn: 1,
    flags: { grabbable: true, hittable: true, heavy: big },
    data: { state: 'walk', st: 0, dir: 0, spd: big ? 30 : w.rng.range(42, 68), lungeCd: w.rng.range(1, 3) },
  });
}

const townAtP = (w: World, p: Entity) => !!wayOutOfTown(w, { ...p, y: p.y } as Entity);

export const zombieBehavior: Behavior = {
  update(w, m, dt) {
    const d = m.data;
    if (m.spawn > 0) {
      m.spawn = Math.max(0, m.spawn - dt);
      if (!m.spawn && m.data.burrow) leaveNest(w, m);
      return;
    }
    if (m.heldBy) return;
    d.lungeCd = Math.max(0, d.lungeCd - dt);

    if (m.onGround && m.corpse <= 0 && m.hp > 0) {
      if (m.stun > 0) {
        // Aimed throws skid to the selected ropes instead of stopping short.
        const out = d.ringOut;
        if (!out?.aimed || out.returning || m.vx * (m.x - out.originX) <= 0) m.vx *= Math.pow(0.02, dt);
        d.state = 'walk';
      } else if (d.state === 'wind') {
        m.vx = 0;
        d.st -= dt;
        if (d.st <= 0) {
          d.state = 'lunge';
          m.vx = m.face * (m.flags.heavy ? 250 : 360);
          m.vy = -300;
          m.onGround = false;
        }
      } else if (d.state === 'lunge') {
        d.state = 'rec';
        d.st = 0.5;
        m.vx = 0;
      } else if (d.state === 'rec') {
        m.vx = 0;
        d.st -= dt;
        if (d.st <= 0) d.state = 'walk';
      } else if (!(d.ai && MONSTER_AI[d.ai]?.(w, m, dt))) walk(w, m);
      if (m.stun <= 0 && m.flying <= 0) m.vx *= honeySpeed(w, m);
    }
    w.move(m);

    // Touching a player hurts them.
    if (m.stun <= 0 && m.hp > 0 && m.flying <= 0)
      for (const p of w.players()) {
        if (p.data.dead > 0 || p.data.inv > 0) continue;
        if (Math.abs(m.x - p.x) < 26 * m.size + 4 && Math.abs(m.y - p.y) < 44) {
          const lunge = d.state === 'lunge';
          const dmg = Math.round(lunge ? w.rng.range(18, 24) : w.rng.range(9, 14));
          hurtPlayer(w, p, dmg, sign(p.x - m.x) || 1, lunge ? 380 : 300, lunge ? 420 : 360, 0.3, true);
        }
      }
    if (m.y > w.map.height + 40) m.gone = true;
  },
};

function walk(w: World, m: Entity) {
  const d = m.data;
  const pl = m.ground;
  if (!pl) return;
  if (defendBurrow(w, m)) return;
  // Chase the nearest live player standing on the same platform.
  let target: Entity | null = null;
  for (const p of w.players()) {
    if (p.data.dead > 0 || !p.onGround || !p.ground || townAtP(w, p)) continue;
    const same = p.ground === pl || (p.ground.ent !== undefined && p.ground.ent === pl.ent) || p.ground.id === pl.id;
    if (same && Math.abs(p.x - m.x) < 420 && Math.abs(p.y - m.y) < 70 && (!target || Math.abs(p.x - m.x) < Math.abs(target.x - m.x))) target = p;
  }
  const dx = target ? target.x - m.x : 0;
  let dir = target ? (Math.abs(dx) > 6 ? sign(dx) : 0) : d.dir || m.face;
  const nx = m.x + dir * 12;
  if (nx < pl.x + 30 || nx > pl.x + pl.w - 30) dir = target ? 0 : -dir;
  // Towns are safe: turn back at the edge, and walk out if somehow inside.
  const out = wayOutOfTown(w, m);
  if (out) dir = out;
  else if (monsterBlocked(w, m, dir)) dir = target ? 0 : -dir;
  if (!target) d.dir = dir;
  if (dir) m.face = dir as 1 | -1;
  m.vx = dir * d.spd * (target ? 1 : 0.5) * (0.6 + 0.4 * Math.abs(Math.sin(m.age * 4)));
  if (target && Math.abs(dx) < 130 && Math.abs(dx) > 50 && d.lungeCd <= 0) {
    d.state = 'wind';
    d.st = 0.45;
    d.lungeCd = w.rng.range(2.2, 3.5);
    m.face = (sign(dx) || m.face) as 1 | -1;
    m.vx = 0;
  }
}

/** Keeps the field stocked: tops zombies back up away from players. */
export function zombieSpawner(target: number) {
  let timer = 0;
  return (w: World, dt: number) => {
    timer -= dt;
    if (timer > 0) return;
    timer = 2.5;
    if (w.ents.filter((e) => e.kind === 'zombie').length >= target) return;
    const floors = w.map.surfaces.filter((s) => s.w >= 120);
    for (let tries = 0; tries < 20; tries++) {
      const s = w.rng.pick(floors);
      const x = w.rng.range(s.x + 34, s.x + s.w - 34);
      if (w.ents.some((p) => p.kind === 'player' && Math.abs(p.x - x) < 260 && Math.abs(p.y - s.y) < 200)) continue;
      const z = makeZombie(w, x, s.y);
      z.onGround = true;
      z.ground = s;
      return;
    }
  };
}
