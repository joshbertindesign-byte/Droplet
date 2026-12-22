import { honeySpeed } from './beeSkills';
import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import type { World } from '../sim/world';
import { blast, COLORS } from './combat';
import { chestTier, makeChest } from './loot';
import { hurtPlayer } from './player';
import type { Feature } from './registry';
import { townAt, zones } from './towns';

/**
 * Golems: big stone droplets, one to a region's widest floor.
 *
 * A golem plods between spots on its floor (it no longer shows where it's going;
 * its walk and its slam wind-up are the warning). Touching it hurts. Get close and it winds up (a red
 * circle grows to show the reach) and slams the ground: everything inside is
 * thrown, monsters included.
 *
 * It's a boss for the rules: hits and knocks fill its stagger bar, and when the bar
 * is full it's down for 3.5 s and takes much more damage. A luchador can boss-slam
 * it once while it's down. When it crumbles, everyone who hit it gets a reward, and
 * it rebuilds itself 30 s later.
 *
 * Level data: { kind: 'golem', zone, name?, power?, size? }. `power` scales its
 * health; health also grows with the region's toughness.
 */
export const SLAM_R = 230;
export const WIND = 1.1;
export const DOWN = 3.5;
export const REBUILD = 30;
const SPEED = 15;
const BASE_HP = 500;

/** Which chest a golem drops, by region toughness (tunable). */
export const golemChestTier = (toughness: number, r: number) => chestTier(toughness, r, 0.15);

interface GolemSpec {
  x0: number;
  x1: number;
  floorY: number;
  name: string;
  hp: number;
  size: number;
  toughness: number;
}

function makeGolem(w: World, spec: GolemSpec): Entity {
  const x = (spec.x0 + spec.x1) / 2;
  const g = w.add('golem', x, spec.floorY, {
    hw: 54 * spec.size,
    h: 180 * spec.size,
    // Its fists reach well outside its body: things hit it there too.
    hitHw: 80 * spec.size,
    size: spec.size,
    hp: spec.hp,
    maxHp: spec.hp,
    mass: 8,
    face: -1,
    flags: { hittable: true, boss: true },
    data: { spec, name: spec.name, state: 'idle', t: 0, cool: 3, stag: 0, tx: x, rest: w.rng.range(2, 5), step: 0, slammed: false, hits: {} },
  });
  nextSpot(w, g);
  return g;
}

/** Pick a new spot on its floor, well away from where it stands. */
function nextSpot(w: World, g: Entity) {
  const S: GolemSpec = g.data.spec;
  let x = g.x;
  for (let i = 0; i < 20; i++) {
    x = w.rng.range(S.x0 + 80, S.x1 - 80);
    if (Math.abs(x - g.x) > 120) break;
  }
  g.data.tx = x;
}

const players = (w: World) => w.players().filter((p) => p.data.dead <= 0);

function slam(w: World, g: Entity) {
  const cy = g.y - 60;
  const R = SLAM_R * g.size;
  w.emit({ t: 'shake', s: 0.35 });
  w.emit({ t: 'ring', x: g.x, y: cy, r: R, color: 0xffdca0 });
  w.emit({ t: 'splat', x: g.x, y: g.y, color: COLORS.stone, n: 24 });
  for (const p of players(w))
    if (p.data.inv <= 0 && Math.hypot(p.x - g.x, p.y - 28 - cy) < R) hurtPlayer(w, p, Math.round(w.rng.range(34, 44)), sign(p.x - g.x) || 1, 520, 560, 0.5, true);
  blast(w, g.x, g.y, R, 0.2, 400, { skip: g.id, noHeat: true });
}

export const golemBehavior = {
  update(w: World, g: Entity, dt: number) {
    const d = g.data;
    const S: GolemSpec = d.spec;
    const ps = players(w).filter((p) => !townAt(w, p.x, p.y - 10) && Math.abs(p.y - g.y) < 500);
    const p = ps.sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x))[0];
    g.vx = g.vy = 0;
    d.hop = Math.max(0, (d.hop ?? 0) - dt);
    if (d.stag >= 100 && d.state !== 'down') {
      d.state = 'down';
      d.t = DOWN;
      d.stag = 100;
      d.slammed = false;
      w.emit({ t: 'shake', s: 0.25 });
      w.emit({ t: 'float', x: g.x, y: g.y - 215 * g.size, text: 'staggered', color: COLORS.gold, size: 24 });
    }
    if (d.state === 'down') {
      d.t -= dt;
      d.stag = (100 * Math.max(0, d.t)) / DOWN;
      if (d.t <= 0) {
        d.state = 'idle';
        d.cool = 1.5;
        d.stag = 0;
      }
    } else if (d.state === 'idle') {
      if (d.rest > 0) d.rest -= dt;
      else {
        const to = d.tx - g.x;
        if (Math.abs(to) < 2) {
          g.x = d.tx;
          d.rest = w.rng.range(5, 7);
          nextSpot(w, g);
        } else {
          g.x += sign(to) * Math.min(Math.abs(to), SPEED * dt * honeySpeed(w, g));
          d.step += dt;
        }
      }
      if (p) g.face = (sign(p.x - g.x) || g.face) as 1 | -1;
      d.cool -= dt;
      d.stag = Math.max(0, d.stag - 4 * dt);
      if (d.cool <= 0 && p && Math.hypot(p.x - g.x, p.y - 28 - (g.y - 60)) < SLAM_R * g.size + 140) {
        d.state = 'wind';
        d.t = WIND;
      }
    } else if (d.state === 'wind') {
      d.t -= dt;
      if (d.t <= 0) {
        slam(w, g);
        d.state = 'slam';
        d.t = 0.45;
        d.cool = w.rng.range(3.5, 5);
      }
    } else {
      d.t -= dt;
      if (d.t <= 0) d.state = 'idle';
    }
    g.x = clamp(g.x, S.x0 + 40, S.x1 - 40);
    // Bumping into it hurts.
    if (d.state !== 'down')
      for (const q of ps)
        if (q.data.inv <= 0 && Math.abs(q.x - g.x) < 60 * g.size && q.y > g.y - 165 * g.size) hurtPlayer(w, q, Math.round(w.rng.range(18, 26)), sign(q.x - g.x) || 1, 400, 420, 0.35, true);
  },
};

/** It crumbles: rewards for everyone who hit it, then rubble that rebuilds it. */
function golemDown(w: World, g: Entity) {
  const S: GolemSpec = g.data.spec;
  w.emit({ t: 'shake', s: 0.4 });
  w.emit({ t: 'splat', x: g.x, y: g.y - 80, color: 0x8d93a6, n: 34 });
  w.emit({ t: 'float', x: g.x, y: g.y - 200, text: 'crumbled', color: COLORS.gold, size: 24 });
  const hits: Record<number, number> = g.data.hits ?? {};
  for (const [id, n] of Object.entries(hits)) {
    const p = w.get(Number(id));
    if (!p || p.kind !== 'player') continue;
    if (n >= 3) makeChest(w, g.x + w.rng.range(-40, 40), g.y - 120, golemChestTier(S.toughness, w.rng.next()), p.id);
    else w.add('sack', g.x, g.y - 60, { vx: w.rng.range(-80, 80), vy: -300, hw: 14, h: 26, bounce: 0.3, data: { owner: p.id, t: 0 } });
  }
  w.add('rubble', g.x, g.y, { hw: 50, h: 30, flags: { noPush: true }, data: { spec: S, t: REBUILD } });
}

export const rubbleBehavior = {
  update(w: World, r: Entity, dt: number) {
    r.data.t -= dt;
    if (r.data.t > 0) return;
    r.gone = true;
    makeGolem(w, r.data.spec);
    w.emit({ t: 'float', x: r.x, y: r.y - 200, text: 'the golem rebuilds itself', color: COLORS.grey, size: 16 });
  },
};

export const golemFeature: Feature = {
  // A crumbled golem rebuilds after 30 s, wherever everyone is.
  awake: ['golem'],
  name: 'golems',
  behaviors: { golem: golemBehavior, rubble: rubbleBehavior },
  onDestroy: { golem: golemDown },
  spawners: {
    golem: (w, s) => {
      const z = zones(w).find((q) => q.id === s.zone);
      if (!z) return;
      // Its home is the widest stretch of ground in the region.
      const inZone = (f: { x: number; w: number }) => Math.min(f.x + f.w, z.x1) - Math.max(f.x, z.x0);
      const floor = w.map.surfaces.filter((f) => f.floor && f.w > 0 && inZone(f) > 0 && f.y >= z.y0 && f.y <= z.y1 + 40).sort((a, b) => inZone(b) - inZone(a))[0];
      if (!floor) return;
      const t = z.toughness ?? 1;
      const power = typeof s.power === 'number' ? s.power : 1;
      return makeGolem(w, {
        x0: Math.max(floor.x, z.x0),
        x1: Math.min(floor.x + floor.w, z.x1),
        floorY: floor.y,
        name: String(s.name ?? 'Stone Golem'),
        hp: Math.round(BASE_HP * power * (1 + 0.15 * (t - 1))),
        size: typeof s.size === 'number' ? s.size : 1,
        toughness: t,
      });
    },
  },
};
