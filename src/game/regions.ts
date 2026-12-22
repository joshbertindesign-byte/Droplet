import { hurtBee } from './beeSkills';
import type { NestBands } from '../content/types';
import type { Entity } from '../sim/entity';
import { sign } from '../sim/math';
import { moveEntity } from '../sim/physics';
import type { Surface } from '../sim/tiles';
import { World, type Behavior } from '../sim/world';
import { COLORS, fling } from './combat';
import { makeChest } from './loot';

/**
 * Regions and burrows.
 *
 * Monsters crawl out of burrows. Each region has its own monster types; a burrow
 * usually releases the weakest, and a rare one (about 18%) the strongest.
 *
 * Zones with nest bands use destructible targets. Each cycle samples one
 * site per elevation. Only the final destruction triggers the area reward.
 *
 * In other zones, close a burrow by resting something with the `plug` flag on it (a crate, a
 * big cannonball, a still bee, a chest) until its seal timer fills, which only
 * finishes once every monster it released is gone. Its monsters come back to
 * shove the plug off. Throwing one of its own monsters back into it also works,
 * and doing that to the last one stuffs it shut.
 *
 * Close every burrow in a region and it goes calm for a while. Everyone who
 * helped gets a reward, by how much they did:
 *   1–2: loot sack · 3–7: wooden chest · 8–14: silver chest · 15+: gold chest
 * (each kill of a burrow's monster you hit counts 1; being near a seal counts 3)
 */

export interface RegionDef {
  id: string;
  name: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  nests?: NestBands;
  /** Monster types, weakest first, strongest last. */
  types: string[];
  /** Burrows per cycle for one player (more players add up to 3 more). */
  base: number;
  /** How tough its monsters are (1 = easiest): more health, for now. Not tied to player level. */
  toughness?: number;
  /** Where flying monsters hang (under floating islands, or along the top of the region). */
  roosts?: { x: number; y: number }[];
}

interface RegionState {
  def: RegionDef;
  phase: 'active' | 'calm';
  cycle: number;
  calmT: number;
  sites?: [number, number][];
  nestIds?: number[];
  /** Contribution per player id this cycle. */
  contrib: Record<number, number>;
}

export const CALM_TIME = 45;
import { MONSTERS, ON_SEAL } from './registry';
export { MONSTERS, ON_SEAL };
export const RARE_CHANCE = 0.18;


export const regions = (w: World): RegionState[] => (w.state.regions ??= []);
export const regionOf = (w: World, id: string) => regions(w).find((r) => r.def.id === id);
const players = (w: World) => w.players().filter((e) => e.data.dead <= 0);
const inside = (r: RegionDef, x: number, y: number) => x >= r.x0 && x < r.x1 && y >= r.y0 && y <= r.y1;
const playersIn = (w: World, r: RegionDef) => players(w).filter((p) => inside(r, p.x, p.y)).length;
export const burrowsIn = (w: World, id: string) => w.ents.filter((e) => e.kind === 'burrow' && e.data.region === id && !e.gone);

/** Sample just inside the arena so a cliff edge or a wall at the end of a
 * floor still gets a pennant. Floating routes can begin on a one-way ledge. */
export function arenaBorders(w: World) {
  return regions(w).flatMap(({ def }) => {
    if (!def.nests) return [];
    return [1, -1].map(dir => {
      const x = dir > 0 ? def.x0 : def.x1;
      const foot = x + dir;
      const surfaces = w.map.surfaces.filter(s => s.w && s.y >= def.y0 && s.y <= def.y1 &&
        foot >= s.x && foot < s.x + s.w);
      const ground = surfaces.find(s => s.floor);
      const island = surfaces.find(s => s.style === 'island');
      const y = ground?.y ?? island?.y ?? surfaces[0]?.y ?? def.y1 - 40;
      return { x, y, dir, top: def.y0, name: def.name };
    });
  });
}

export function addRegion(w: World, def: RegionDef) {
  regions(w).push({ def, phase: 'active', cycle: 0, calmT: 0, contrib: {} });
}

export function addBurrow(w: World, regionId: string, x: number, s: Surface, rare: boolean, delay = 0): Entity {
  const r = regionOf(w, regionId)!.def;
  // Rare burrows release the strongest type; common ones usually the weakest, sometimes one in between.
  const mid = r.types.slice(1, -1);
  const type = rare ? r.types[r.types.length - 1] : mid.length && w.rng.chance(0.3) ? w.rng.pick(mid) : r.types[0];
  return w.add('burrow', x, s.y, {
    hw: 34,
    h: 28,
    data: { region: regionId, platId: s.id, rare, type, state: delay > 0 ? 'rumble' : 'open', t: delay, spawnT: 0.3, brood: [] as number[], plugId: 0, plugT: 0, seal: rare ? 16 : 10, fade: 0 },
  });
}

/** Sample whole layouts so an unlucky first pick never blocks a later tier. */
function placeNests(w: World, st: RegionState, bands: NestBands) {
  type Site = [number, number];
  let layouts: Site[][] = [[]];
  for (const band of bands) {
    layouts = layouts.flatMap(row => band
      .filter(([x, y]) => row.every(([a, b]) => b - y >= 80 && Math.hypot(a - x, b - y) >= 250))
      .map(site => [...row, site]));
  }
  if (!layouts.length) throw new Error('No valid nest layout in ' + st.def.name);
  const fresh = layouts.filter(row => row.every((site, i) => site !== st.sites?.[i]));
  const choices = fresh.length ? fresh : layouts;
  const clear = choices.filter(row => row.every(([x, y]) =>
    !w.players().some(p => Math.hypot(p.x - x, p.y - y) < (st.cycle === 1 ? 60 : 110))));
  st.sites = w.rng.pick(clear.length ? clear : choices);
  st.nestIds = [];
  for (const [x, y] of st.sites) {
    const surface = w.map.surfaces.find(s => s.y === y && x >= s.x + 34 && x <= s.x + s.w - 34);
    if (!surface) throw new Error('Unsupported nest at ' + x + ', ' + y);
    const rare = w.rng.chance(RARE_CHANCE);
    const b = addBurrow(w, st.def.id, x, surface, rare);
    b.flags = { hittable: true, noPush: true, heavy: true };
    b.hp = b.maxHp = rare ? 270 : 180;
    b.h = rare ? 56 : 44;
    b.hw = rare ? 44 : 34;
    st.nestIds.push(b.id);
    b.data.destructible = true;
    b.data.spawnT = 2;
  }
}

/** Ground monsters spring out after their emergence animation. Sample the
 * actual terrain physics so the jump can cross gaps, steps and one-way ledges.
 * This is ordinary movement, never a damaging projectile launch. */
export function leaveNest(w: World, m: Entity) {
  const nest = w.get(m.data.burrow);
  if (!nest?.data.destructible) return;
  const region = regionOf(w, nest.data.region)!.def;
  const others = w.ents.filter(e => e !== m && e.data.region === region.id &&
    e.kind === 'zombie' && !e.gone && e.hp > 0 && !e.heldBy);
  let best = -Infinity;
  for (const vx of [-350, -280, -235, -150, 150, 235, 280, 350]) {
    for (const vy of [-470, -730, -840]) {
      const ghost: Entity = { ...m, vx, vy, onGround: false, ground: null };
      for (let i = 0; i < 80; i++) {
        moveEntity(ghost, w.map, w.tops, World.DT);
        if (ghost.wallHit || !inside(region, ghost.x, ghost.y)) break;
        if (!ghost.onGround) continue;
        const s = ghost.ground!;
        const distance = Math.abs(ghost.x - nest.x);
        if (s.ent || ghost.x < s.x + 30 || ghost.x > s.x + s.w - 30 ||
            ghost.x < region.x0 + 40 || ghost.x > region.x1 - 40 || distance < 100) break;
        let space = 300;
        for (const other of others) space = Math.min(space, Math.hypot(other.x - ghost.x, other.y - ghost.y));
        const score = space + Math.min(distance, 320) * 0.5 +
          (s.id === nest.data.platId ? 0 : 80) + w.rng.range(0, 80);
        if (score > best) {
          best = score;
          m.vx = vx;
          m.vy = vy;
        }
        break;
      }
    }
  }
  if (best === -Infinity) return;
  m.onGround = false;
  m.ground = null;
  m.face = m.vx > 0 ? 1 : -1;
  m.data.dir = m.face;
}

/** Reserve different perches even while the earlier bats are still rising. */
function openRoosts(w: World, r: RegionDef, nest: Entity) {
  const roosts = r.roosts ?? [];
  const bats = w.ents.filter(e => e.kind === 'bat' && !e.gone && e.hp > 0 && e.data.region === r.id);
  const free = roosts.filter(s => !bats.some(b => b.data.roostX === s.x && b.data.roostY === s.y));
  const available = free.length ? free : roosts;
  const spread = available.filter(s => Math.abs(s.x - nest.x) >= 180);
  return spread.length ? spread : available;
}

function newCycle(w: World, st: RegionState) {
  const r = st.def;
  st.phase = 'active';
  st.cycle++;
  st.contrib = {};
  if (r.nests) return placeNests(w, st, r.nests);
  const n = Math.max(1, playersIn(w, r));
  const want = r.base + Math.min(3, n - 1);
  const floors = w.map.surfaces.filter((s) => s.floor && s.w >= 120 && s.x + s.w > r.x0 && s.x < r.x1 && s.y >= r.y0 && s.y <= r.y1);
  let made = 0;
  for (let tries = 0; tries < 80 && made < want && floors.length; tries++) {
    const s = w.rng.pick(floors);
    const lo = Math.max(s.x, r.x0) + 50;
    const hi = Math.min(s.x + s.w, r.x1) - 50;
    if (lo > hi) continue;
    const x = w.rng.range(lo, hi);
    if (burrowsIn(w, r.id).some((b) => b.data.state !== 'sealed' && Math.abs(b.x - x) < 220 && Math.abs(b.y - s.y) < 120)) continue;
    if (st.cycle > 1 && players(w).some((p) => Math.abs(p.x - x) < 240 && Math.abs(p.y - s.y) < 120)) continue;
    // Not right under a boss that lives on the ground (a golem).
    if (w.ents.some((b) => b.flags.boss && b.kind === 'golem' && Math.abs(b.x - x) < 220 && Math.abs(b.y - s.y) < 40)) continue;
    addBurrow(w, r.id, x, s, w.rng.chance(RARE_CHANCE), made * w.rng.range(1.5, 3) + w.rng.range(0.5, 1.5));
    made++;
  }
}

/** Runs once per tick: starts cycles, ends calm spells. */
export function regionSystem(w: World, dt: number) {
  for (const st of regions(w)) {
    if (st.phase === 'calm') {
      st.calmT -= dt;
      if (st.calmT <= 0) {
        for (const b of burrowsIn(w, st.def.id)) b.gone = true;
        newCycle(w, st);
      }
    } else if (!st.cycle) newCycle(w, st);
    else if (st.nestIds) {
      for (const id of st.nestIds) {
        const b = w.get(id);
        if (b && !b.gone && b.data.state === 'open' && b.hp <= 0) sealBurrow(w, b, 'destroy');
      }
    }
  }
}

function addContrib(w: World, regionId: string, playerId: number, n: number) {
  const st = regionOf(w, regionId);
  if (st && w.get(playerId)?.kind === 'player') st.contrib[playerId] = (st.contrib[playerId] ?? 0) + n;
}

/** Something resting on the burrow with the plug flag. */
function findPlug(w: World, b: Entity): Entity | undefined {
  return w.ents.find(
    (e) =>
      e.flags.plug &&
      !e.heldBy &&
      !e.gone &&
      Math.abs(e.x - b.x) < Math.min(e.hw, 40) + 8 &&
      Math.abs(e.y - b.y) < 14 &&
      Math.hypot(e.vx, e.vy) < 60 &&
      (e.onGround || e.data.mode === 'plat'),
  );
}

function sealBurrow(w: World, b: Entity, how: 'plug' | 'stuff' | 'destroy') {
  const d = b.data;
  d.state = 'sealed';
  if (how === 'destroy') {
    b.flags.hittable = false;
    delete d.burn;
    w.emit({ t: 'splat', x: b.x, y: b.y - 18, color: COLORS.wood, n: 22 });
    w.emit({ t: 'ring', x: b.x, y: b.y - 8, r: 72, color: COLORS.gold });
  }
  d.fade = 0;
  d.plugId = 0;
  w.emit({ t: 'splat', x: b.x, y: b.y - 10, color: 0xfff1a0, n: 16 });
  w.emit({ t: 'shake', s: 0.12 });
  w.emit({ t: 'float', x: b.x, y: b.y - 70, text: how === 'destroy' ? 'Nest destroyed!' : how === 'stuff' ? 'stuffed shut!' : 'burrow sealed!', color: 0x5fd08a, size: 22 });
  for (const p of players(w)) if ((Math.abs(p.x - b.x) < 700 && Math.abs(p.y - b.y) < 500) || b.data.hitBy?.includes(p.id)) addContrib(w, d.region, p.id, 3);
  w.emit({ t: 'sealed', x: b.x, y: b.y, rare: d.rare, region: d.region });
  for (const hook of ON_SEAL) hook(w, b);

  const st = regionOf(w, d.region)!;
  if (burrowsIn(w, st.def.id).some((o) => o.data.state === 'open' || o.data.state === 'rumble')) return;
  st.phase = 'calm';
  st.calmT = CALM_TIME;
  for (const p of players(w)) {
    if (inside(st.def, p.x, p.y)) w.emit({ t: 'float', x: p.x, y: p.y - (st.def.nests ? 160 : 140), text: st.def.nests ? st.def.name + ' cleared!' : `${st.def.name} is calm!`, color: 0x5fd08a, size: 28 });
    reward(w, p, st.contrib[p.id] ?? 0);
  }
}

// ---------------------------------------------------------------- rewards

export const CHEST_NAMES = ['wooden', 'silver', 'gold'];

export function rewardFor(c: number): 'none' | 'sack' | 0 | 1 | 2 {
  if (c <= 0) return 'none';
  if (c <= 2) return 'sack';
  return c >= 15 ? 2 : c >= 8 ? 1 : 0;
}

function reward(w: World, p: Entity, c: number) {
  const r = rewardFor(c);
  if (r === 'none') return;
  if (r === 'sack') {
    w.add('sack', p.x + p.face * 30, p.y - 30, { vx: p.face * 60, vy: -300, hw: 14, h: 26, bounce: 0.3, data: { owner: p.id, t: 0 } });
    w.emit({ t: 'float', x: p.x, y: p.y - 110, text: 'loot sack for your help', color: COLORS.gold, size: 16 });
  } else {
    makeChest(w, p.x + p.face * 30, p.y - 40, r, p.id);
    w.emit({ t: 'float', x: p.x, y: p.y - 110, text: `${CHEST_NAMES[r]} chest for your help`, color: COLORS.gold, size: 16 });
  }
}


export const INGREDIENTS = ['common', 'uncommon', 'rare'];
const ING_ODDS = [0.8, 0.15, 0.05];

export const sackBehavior: Behavior = {
  update(w, s, dt) {
    w.move(s);
    if (s.onGround) s.vx *= Math.pow(0.02, dt);
    s.data.t += dt;
    const p = w.get(s.data.owner);
    if (!p || p.data.dead > 0 || s.data.t < 0.4 || Math.abs(p.x - s.x) > 34 || Math.abs(p.y - s.y) > 50) return;
    s.gone = true;
    w.emit({ t: 'splat', x: s.x, y: s.y - 14, color: 0xfff1a0, n: 8 });
    const n = 2 + Math.floor(w.rng.next() * 3);
    for (let i = 0; i < n; i++) {
      const roll = w.rng.next();
      const k = roll < ING_ODDS[2] ? 2 : roll < ING_ODDS[2] + ING_ODDS[1] ? 1 : 0;
      w.add('pickup', s.x, s.y - 20, { vx: w.rng.range(-160, 160), vy: w.rng.range(-420, -220), hw: 6, h: 12, bounce: 0.4, data: { owner: p.id, k, t: 0 } });
    }
  },
};

export const pickupBehavior: Behavior = {
  update(w, q, dt) {
    const landing = !q.onGround;
    w.move(q);
    if (landing && q.onGround && q.impact > 120) {
      q.vy = -q.impact * 0.35;
      q.vx *= 0.7;
      q.onGround = false;
    } else if (q.onGround) q.vx *= Math.pow(0.02, dt);
    q.data.t += dt;
    const p = w.get(q.data.owner);
    if (p && p.data.dead <= 0 && q.data.t > 0.35 && Math.abs(p.x - q.x) < 30 && Math.abs(p.y - 20 - (q.y - 6)) < 44) {
      q.gone = true;
      const ing: number[] = (p.data.ing ??= [0, 0, 0]);
      ing[q.data.k]++;
      w.emit({ t: 'float', x: q.x, y: q.y - 20, text: `+1 ${INGREDIENTS[q.data.k]}`, color: [0xc9d1e8, 0x7cc9f7, 0xc58cff][q.data.k], size: 14 });
      return;
    }
    if (q.data.t > 25) q.gone = true;
  },
};

// ---------------------------------------------------------------- burrows

export const burrowBehavior: Behavior = {
  update(w, b, dt) {
    const d = b.data;
    if (d.state === 'sealed') {
      d.fade += dt;
      if (d.fade > 20) b.gone = true;
      return;
    }
    const st = regionOf(w, d.region);
    if (!st) {
      b.gone = true;
      return;
    }
    // Count kills of its brood, and forget monsters that are gone.
    const brood: number[] = d.brood;
    d.brood = brood.filter((id) => {
      const m = w.get(id);
      if (m && !m.gone && m.hp > 0) return true;
      if (m && !m.data.counted) {
        m.data.counted = true;
        for (const pid of (m.data.hitBy as number[] | undefined) ?? []) addContrib(w, d.region, pid, 1);
      }
      return false;
    });
    const n = playersIn(w, st.def);

    if (d.state === 'rumble') {
      if (n > 0) {
        d.t -= dt;
        if (d.t <= 0) {
          d.state = 'open';
          d.spawnT = 0.3;
          w.emit({ t: 'splat', x: b.x, y: b.y - 6, color: 0x8b6a45, n: 14 });
        }
      }
      return;
    }

    if (b.hp <= 0) return;
    if (!st.def.nests) {
      // Stuffing: one of its own monsters thrown back in.
      for (const id of d.brood as number[]) {
        const m = w.get(id)!;
        if (m.spawn > 0 || m.flying <= 0 || Math.hypot(m.vx, m.vy) < 140) continue;
        if (Math.abs(m.x - b.x) > 34 || m.y < b.y - 30 || m.y > b.y + 20) continue;
        const stuffer = w.get(m.thrower);
        if (!stuffer || stuffer.kind !== 'player') continue;
        m.gone = true;
        m.data.counted = true;
        addContrib(w, d.region, stuffer.id, 1);
        d.brood = (d.brood as number[]).filter((x) => x !== id);
        w.emit({ t: 'float', x: b.x, y: b.y - 50, text: 'stuffed!', color: COLORS.gold, size: 18 });
        if (!d.brood.length) return sealBurrow(w, b, 'stuff');
      }

      const plug = findPlug(w, b);
      d.plugId = plug?.id ?? 0;
      if (plug) {
        d.plugT = Math.min(d.seal, d.plugT + dt);
        if (d.plugT >= d.seal && !d.brood.length) sealBurrow(w, b, 'plug');
        return;
      }
      d.plugT = Math.max(0, d.plugT - dt * 2);
    }
    if (n <= 0) return;

    d.spawnT -= dt;
    const cap = st.def.nests ? (d.rare ? 1 : 2) : d.rare ? 2 : 3 + Math.min(2, n - 1);
    if (d.spawnT <= 0) {
      d.spawnT = d.rare ? 8 : 4;
      if (d.brood.length < cap) {
        const make = MONSTERS[d.type] ?? MONSTERS.zombie;
        const t = st.def.toughness ?? 1;
        const roosts = st.def.nests && ['bat', 'brood', 'swift'].includes(d.type) ? openRoosts(w, st.def, b) : st.def.roosts ?? [];
        const m = make(w, b.x, b.y, { id: st.def.id, toughness: t, roosts });
        // Tougher regions, tougher monsters (independent of anyone's level).
        m.maxHp = m.hp = Math.round(m.maxHp * (1 + 0.15 * (t - 1)));
        m.data.toughness = t;
        m.data.region = st.def.id; // where it came from (quests count kills by region)
        m.spawn = 0.7;
        m.onGround = true;
        m.ground = w.map.surfaces[d.platId - 1] ?? null;
        m.data.burrow = b.id;
        d.brood.push(m.id);
        w.emit({ t: 'splat', x: b.x, y: b.y - 6, color: d.rare ? 0x5b4a8a : 0x8b6a45, n: 8 });
      }
    }
  },
};

/**
 * A burrow's monster defending it: if its burrow is plugged and it's on the same
 * ground, it walks over and shoves the plug off (or stings a bee for damage).
 * Returns true if it's busy defending.
 */
export function defendBurrow(w: World, m: Entity): boolean {
  const b = w.get(m.data.burrow);
  if (!b || b.data.state !== 'open' || !b.data.plugId || m.ground?.id !== b.data.platId) return false;
  const dx = b.x - m.x;
  if (Math.abs(dx) > 30) {
    m.vx = sign(dx) * m.data.spd * 1.2;
    m.face = (sign(dx) || m.face) as 1 | -1;
    return true;
  }
  m.vx = 0;
  m.face = (sign(dx) || m.face) as 1 | -1;
  m.data.dfT = (m.data.dfT ?? 0) - World.DT;
  if (m.data.dfT > 0) return true;
  m.data.dfT = 0.9;
  const q = w.get(b.data.plugId);
  if (!q) return true;
  if (q.kind === 'bee') {
    hurtBee(w, q, 10);
  } else if (!q.flags.noPush) {
    fling(q, (sign(q.x - m.x) || 1) * 280, -120, 0, 0);
    w.emit({ t: 'float', x: q.x, y: q.y - q.h - 10, text: 'shoved', color: 0xff9a8a, size: 13 });
  }
  return true;
}
