import { honeySpeed } from './beeSkills';
import type { Entity } from '../sim/entity';
import { clamp, sign } from '../sim/math';
import { TS } from '../sim/tiles';
import type { Behavior, World } from '../sim/world';
import { COLORS, fling, pct, strike } from './combat';
import { makeChest, nearChest } from './loot';
import { hurtPlayer } from './player';
import type { BossMaker } from './registry';
import { townAt } from './towns';

/**
 * Boss altars.
 *
 * Sealing a burrow sometimes leaves a summoning token (usually for a rare burrow).
 * Tokens are carried like a chest (no skills, slower) and placed on an altar with F.
 * Other adventurers add tokens over time too, up to one short of full. When the
 * altar holds 3 it wakes and, after a short warning, summons its boss for everyone
 * nearby. Rewards go by how many times you hit the boss:
 *   1–4 a loot sack · 5–14 wooden · 15–29 silver · 30+ gold (sometimes a silver too)
 *
 * The Bat Matriarch hovers, summons bats, swoops along a line she shows first, and
 * drops rocks on a marked spot. Knocks fill her stagger bar; when it's full she
 * crashes down for 5 s and takes much more damage.
 */
export const TOKENS_NEEDED = 3;
export const WAKE_TIME = 6;
export const TOKEN_CHANCE = { rare: 0.6, common: 0.12 };
export const BOSS_HP = 1125;
const ARENA_HALF = 760;

const players = (w: World) => w.players().filter((e) => e.data.dead <= 0);

// ---------------------------------------------------------------- tokens

export function makeToken(w: World, x: number, y: number): Entity {
  w.emit({ t: 'float', x, y: y - 70, text: 'a summoning token!', color: 0xc58cff, size: 22 });
  return w.add('token', x, y, { vx: w.rng.range(-60, 60), vy: -420, hw: 16, h: 36, bounce: 0.25, data: { lost: 0, flash: 0, carriable: true, label: 'the summoning token', hint: 'carrying a token: take it to the altar', color: 0xc58cff } });
}

/** Hooked to burrow seals in game/index.ts. */
export function maybeDropToken(w: World, burrow: Entity) {
  if (w.rng.chance(burrow.data.rare ? TOKEN_CHANCE.rare : TOKEN_CHANCE.common)) makeToken(w, burrow.x, burrow.y - 30);
}

// ---------------------------------------------------------------- altar

/** An altar. `arena` is where its boss may fly (defaults to ARENA_HALF either side). */
export function makeAltar(w: World, x: number, y: number, arena?: { x0: number; x1: number }): Entity {
  const a = arena ?? { x0: x - ARENA_HALF, x1: x + ARENA_HALF };
  return w.add('altar', x, y, { hw: 54, h: 52, data: { tokens: 0, need: TOKENS_NEEDED, state: 'idle', t: 0, npcT: w.rng.range(80, 150), boss: 0, arena: a } });
}

export const nearAltar = (w: World, p: Entity) => w.ents.find((a) => a.kind === 'altar' && Math.abs(p.x - a.x) < 80 && Math.abs(p.y - a.y) < 60);

/** F at an altar: place a carried token, or read how full it is. Returns true if it handled the press. */
export function altarUse(w: World, p: Entity): boolean {
  const a = nearAltar(w, p);
  if (!a) return false;
  const carried = w.get(p.data.chest);
  const say = (text: string, color = 0xc58cff) => w.emit({ t: 'float', x: a.x, y: a.y - 110, text, color, size: 18 });
  if (carried?.kind === 'token') {
    if (a.data.state !== 'idle') {
      say('the altar is already awake', COLORS.grey);
      return true;
    }
    p.data.chest = 0;
    carried.gone = true;
    a.data.tokens++;
    w.emit({ t: 'splat', x: a.x, y: a.y - 40, color: 0xc58cff, n: 10 });
    say(`token placed (${a.data.tokens}/${a.data.need})`);
    if (a.data.tokens >= a.data.need) wake(w, a);
    return true;
  }
  if (carried || nearChest(w, p)) return false; // F sets a chest down, or picks up what's at your feet
  say(a.data.state === 'idle' ? `The altar holds ${a.data.tokens} of ${a.data.need} tokens` : a.data.state === 'waking' ? 'The altar is waking...' : 'The Matriarch is here!', COLORS.grey);
  return true;
}

export function altarPrompt(w: World, p: Entity): string {
  const a = nearAltar(w, p);
  if (!a) return '';
  const carried = w.get(p.data.chest);
  if (carried?.kind === 'token' && a.data.state === 'idle') return `F place the token (${a.data.tokens}/${a.data.need})`;
  return carried || nearChest(w, p) ? '' : 'F look at the altar';
}

function wake(w: World, a: Entity) {
  a.data.state = 'waking';
  a.data.t = WAKE_TIME;
  w.emit({ t: 'float', x: a.x, y: a.y - 140, text: 'The altar is waking...', color: 0xc58cff, size: 26 });
  w.emit({ t: 'shake', s: 0.2 });
}

export const altarBehavior: Behavior = {
  update(w, a, dt) {
    const d = a.data;
    if (d.state === 'waking') {
      d.t -= dt;
      w.emit({ t: 'shake', s: 0.03 });
      if (d.t <= 0) {
        d.state = 'boss';
        d.boss = spawnBoss(w, a).id;
      }
    } else if (d.state === 'boss') {
      if (!w.get(d.boss)) reset(w, a);
    } else {
      // Other adventurers bring tokens too, but never the last one.
      d.npcT -= dt;
      if (d.npcT <= 0) {
        d.npcT = w.rng.range(80, 150);
        if (d.tokens < d.need - 1) {
          d.tokens++;
          w.emit({ t: 'float', x: a.x, y: a.y - 110, text: `another adventurer placed a token (${d.tokens}/${d.need})`, color: 0xaac8f0, size: 16 });
        }
      }
    }
  },
};

function reset(w: World, a: Entity) {
  Object.assign(a.data, { state: 'idle', tokens: 0, boss: 0, npcT: w.rng.range(60, 120) });
}

// ---------------------------------------------------------------- the Bat Matriarch

function spawnBoss(w: World, a: Entity): Entity {
  const b = summonMatriarch(w, a.x, a.y, a.data.arena);
  b.data.altar = a.id;
  return b;
}

/** The Bat Matriarch, over a floor at height fy, flying between arena.x0 and arena.x1. */
export const summonMatriarch: BossMaker = (w, x, fy, a) => {
  const arena = { x0: a.x0, x1: a.x1, fy };
  const b = w.add('boss', x, fy - 270, {
    hw: 40,
    h: 100,
    size: 2.6,
    hp: BOSS_HP,
    maxHp: BOSS_HP,
    spawn: 1.2,
    face: -1,
    flags: { hittable: true, boss: true },
    data: { arena, altar: 0, type: 'matriarch', state: 'hover', bt: 2.5, stag: 0, tx: 0, ty: 0, sx: 0, sy: 0, hitP: false, hits: {}, name: 'The Bat Matriarch' },
  });
  for (const p of players(w)) if (p.x > a.x0 - 600 && p.x < a.x1 + 600 && Math.abs(p.y - fy) < 700) w.emit({ t: 'float', x: p.x, y: p.y - 130, text: 'The Bat Matriarch!', color: 0xc58cff, size: 30 });
  w.emit({ t: 'shake', s: 0.3 });
  return b;
};

/** Nearest live player inside the arena. */
function target(w: World, m: Entity): Entity | undefined {
  const A = m.data.arena;
  return players(w)
    .filter((p) => p.x > A.x0 - 200 && p.x < A.x1 + 200 && Math.abs(p.y - A.fy) < 700)
    .sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
}

/** With nobody left to fight her for this long, she leaves (and can be summoned again). */
const BOSS_LEAVE = 20;

export const bossBehavior: Behavior = {
  update(w, m, dt) {
    if (m.spawn > 0) {
      m.spawn = Math.max(0, m.spawn - dt);
      return;
    }
    const d = m.data;
    const A = d.arena;
    dt *= honeySpeed(w, m);
    const fy = A.fy;
    const hy = fy - 230;
    const p = target(w, m);
    d.alone = p ? 0 : (d.alone ?? 0) + dt;
    if (d.alone > BOSS_LEAVE) {
      m.gone = true;
      w.emit({ t: 'splat', x: m.x, y: m.y - 56, color: 0x3b2758, n: 12 });
      return;
    }
    d.bt -= dt;
    if (d.stag >= 100 && d.state !== 'down') {
      d.state = 'down';
      d.bt = 5;
      d.stag = 0;
      d.slammed = false;
      m.vy = 0;
      w.emit({ t: 'float', x: m.x, y: m.y - 160, text: 'She is down! Hit her now!', color: COLORS.gold, size: 22 });
      w.emit({ t: 'shake', s: 0.3 });
    }
    switch (d.state) {
      case 'down':
        m.vy = Math.min(900, m.vy + 1800 * dt);
        m.y = Math.min(fy, m.y + m.vy * dt);
        if (d.bt <= 0) {
          d.state = 'hover';
          d.bt = 1.5;
        }
        return;
      case 'hover': {
        const tx = clamp(p ? p.x : m.x, A.x0 + 120, A.x1 - 120);
        m.x += (tx - m.x) * Math.min(1, dt * 1.1);
        m.y += (hy + Math.sin(m.age * 2) * 18 - m.y) * Math.min(1, dt * 2);
        if (p) m.face = (sign(p.x - m.x) || m.face) as 1 | -1;
        if (d.bt <= 0 && p) {
          const bats = w.ents.filter((o) => o.kind === 'bat' && o.data.from === m.id && o.hp > 0).length;
          const r = w.rng.next();
          if (bats < 3 && r < 0.35) {
            d.state = 'summon';
            d.bt = 1.1;
            w.emit({ t: 'float', x: m.x, y: m.y - 170, text: 'SCREEEECH', color: 0xc58cff, size: 22 });
          } else if (r < 0.7) {
            d.state = 'wind';
            d.bt = 0.9;
            d.tx = p.x;
            d.ty = p.y - 20;
          } else {
            d.state = 'carry';
            d.bt = 1.5;
          }
        }
        return;
      }
      case 'summon':
        if (d.bt <= 0) {
          for (let i = 0; i < 3; i++) makeBat(w, w.rng.range(A.x0 + 200, A.x1 - 200), fy - 420, i === 0, m.id).data.state = 'rise';
          d.state = 'hover';
          d.bt = w.rng.range(2, 3);
        }
        return;
      case 'wind':
        m.face = (sign(d.tx - m.x) || m.face) as 1 | -1;
        if (d.bt <= 0) {
          const ax = d.tx - m.x;
          const ay = d.ty - m.y;
          const L = Math.hypot(ax, ay) || 1;
          d.sx = (ax / L) * 720;
          d.sy = (ay / L) * 720;
          d.state = 'swoop';
          d.bt = 1.3;
          d.hitP = false;
        }
        return;
      case 'swoop':
        m.x += d.sx * dt;
        m.y += d.sy * dt;
        if (m.y > fy - 6) {
          m.y = fy - 6;
          d.sy = -Math.abs(d.sy) * 0.3;
        }
        if (!d.hitP)
          for (const q of players(w))
            if (q.data.inv <= 0 && Math.abs(q.x - m.x) < 64 && Math.abs(q.y - 20 - (m.y - 50)) < 72) {
              d.hitP = true;
              hurtPlayer(w, q, 26, sign(q.x - m.x) || 1, 460, 380, 0.4, true);
            }
        if (d.bt <= 0 || m.x < A.x0 || m.x > A.x1) {
          m.x = clamp(m.x, A.x0, A.x1);
          d.state = 'hover';
          d.bt = w.rng.range(1.5, 2.5);
        }
        return;
      case 'carry':
        if (p) m.x += (p.x - m.x) * Math.min(1, dt * 2.4);
        m.y += (hy - 90 - m.y) * Math.min(1, dt * 2);
        if (d.bt <= 0) {
          w.add('rock', m.x, m.y - 10, { hw: 18, h: 36, data: {} });
          d.state = 'hover';
          d.bt = w.rng.range(1.8, 2.8);
        }
        return;
    }
  },
};

/** Rewards by hits, for everyone who landed one. (Registered as the boss's ON_DESTROY in game/index.ts.) */
export function bossDefeated(w: World, m: Entity) {
  w.emit({ t: 'splat', x: m.x, y: m.y - 56, color: 0x3b2758, n: 30 });
  w.emit({ t: 'shake', s: 0.5 });
  const hits: Record<number, number> = m.data.hits ?? {};
  const A = m.data.arena;
  for (const p of players(w)) {
    if (!hits[p.id] && !(p.x > A.x0 - 600 && p.x < A.x1 + 600 && Math.abs(p.y - A.fy) < 800)) continue;
    w.emit({ t: 'float', x: p.x, y: p.y - 150, text: 'The Matriarch is driven off!', color: COLORS.gold, size: 30 });
    const c = hits[p.id] ?? 0;
    if (c <= 0) continue;
    if (c <= 4) {
      w.add('sack', p.x + p.face * 30, p.y - 30, { vx: p.face * 60, vy: -300, hw: 14, h: 26, bounce: 0.3, data: { owner: p.id, t: 0 } });
      w.emit({ t: 'float', x: p.x, y: p.y - 110, text: 'loot sack for your help', color: COLORS.gold, size: 16 });
    } else {
      makeChest(w, p.x + p.face * 30, p.y - 40, c >= 30 ? 2 : c >= 15 ? 1 : 0, p.id);
      if (c >= 30 && w.rng.chance(0.5)) makeChest(w, p.x - p.face * 30, p.y - 40, 1, p.id);
    }
  }
}

// ---------------------------------------------------------------- rocks

export const rockBehavior: Behavior = {
  update(w, r, dt) {
    const py = r.y;
    r.vy = Math.min(1200, r.vy + 1800 * dt);
    r.y += r.vy * dt;
    let hit = false;
    for (const p of players(w))
      if (p.data.inv <= 0 && Math.abs(p.x - r.x) < 34 && r.y > p.y - 50 && r.y - 24 < p.y) {
        hurtPlayer(w, p, 21, sign(p.x - r.x) || 1, 300, 300, 0.35, true);
        hit = true;
      }
    for (const m of w.near(r.x - 100, r.y - 80, r.x + 100, r.y + 120)) {
      if (m.flags.boss || !m.flags.hittable || m.kind === 'player' || m.hp <= 0 || m.spawn > 0) continue;
      if (Math.abs(m.x - r.x) < 30 * m.size && Math.abs(m.y - 20 - r.y) < 40) {
        strike(w, m, pct(m, 0.3), COLORS.grey, 18);
        fling(m, (sign(m.x - r.x) || 1) * 260, -260, 0.8, 0.8);
        hit = true;
      }
    }
    for (const s of w.map.surfaces) if (r.x > s.x && r.x < s.x + s.w && py <= s.y && r.y >= s.y) hit = true;
    if (w.map.solid(Math.floor(r.x / TS), Math.floor(r.y / TS)) || r.y > w.map.height) hit = true;
    if (hit) {
      r.gone = true;
      w.emit({ t: 'splat', x: r.x, y: r.y, color: 0x8a7f9e, n: 12 });
      w.emit({ t: 'shake', s: 0.06 });
    }
  },
};

/** Where a falling rock will land, for the ground marker. */
export function rockLanding(w: World, r: Entity): number {
  for (let row = Math.floor(r.y / TS); row < w.map.rows; row++) {
    const s = w.map.ledges.find((l) => r.x > l.x && r.x < l.x + l.w && l.y >= r.y && l.y < (row + 1) * TS);
    if (s) return s.y;
    if (w.map.solid(Math.floor(r.x / TS), row)) return row * TS;
  }
  return w.map.height;
}

// ---------------------------------------------------------------- bats

/** Bat kinds: plain, swift (faster, reaches further) and brood (big and tough). */
export type BatKind = 'bat' | 'swift' | 'brood';
const BAT_KINDS: Record<BatKind, { hp: number; size: number; spd: number; rng: number }> = {
  bat: { hp: 53, size: 0.8, spd: 1, rng: 1 },
  swift: { hp: 69, size: 0.8, spd: 1.5, rng: 1.5 },
  brood: { hp: 137, size: 1.05, spd: 1.1, rng: 1.3 },
};

export function makeBat(w: World, x: number, y: number, kind: BatKind | boolean = 'bat', from = 0): Entity {
  const type: BatKind = kind === true ? 'swift' : kind === false ? 'bat' : kind;
  const k = BAT_KINDS[type];
  const s = k.size / 0.8;
  return w.add('bat', x, y, {
    hw: 12 * s,
    h: 24 * s,
    hitHw: 22 * s,
    size: k.size,
    hp: k.hp,
    maxHp: k.hp,
    bounce: 0.35,
    flags: { grabbable: true, hittable: true },
    data: { state: 'hang', roostX: x, roostY: y, cd: w.rng.range(0, 2), st: 0, spd: k.spd, rng: k.rng, swift: type === 'swift', brood: type === 'brood', from },
  });
}

export const batBehavior: Behavior = {
  update(w, m, dt) {
    // Coming out of a burrow: wait, then fly off (untouchable until then, like every monster).
    if (m.spawn > 0) {
      m.spawn = Math.max(0, m.spawn - dt);
      return;
    }
    if (m.heldBy) return;
    const d = m.data;
    if (m.stun > 0 || m.flying > 0 || m.corpse > 0 || m.hp <= 0) {
      w.move(m);
      d.state = 'rise';
      return;
    }
    dt *= honeySpeed(w, m);
    m.onGround = false;
    const p = players(w).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
    if (d.state === 'hang') {
      m.vx = m.vy = 0;
      m.x = d.roostX;
      m.y = d.roostY;
      d.cd -= dt;
      if (d.cd <= 0 && p && !townAt(w, p.x, p.y - 10) && Math.abs(p.x - m.x) < 240 * d.rng && p.y - 60 > m.y && p.y - m.y < 470) {
        d.state = 'swoop';
        d.st = 0;
        const ax = p.x - m.x;
        const ay = p.y - 30 - m.y;
        const L = Math.hypot(ax, ay) || 1;
        m.vx = (ax / L) * 340 * d.spd;
        m.vy = (ay / L) * 340 * d.spd;
        m.face = (sign(ax) || 1) as 1 | -1;
      }
      return;
    }
    if (d.state === 'swoop') {
      d.st += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (d.st > 1.4 || (p && m.y > p.y + 12) || w.map.solid(Math.floor(m.x / TS), Math.floor((m.y + 12) / TS))) d.state = 'rise';
      for (const q of players(w))
        if (q.data.inv <= 0 && Math.abs(m.x - q.x) < 26 * m.size + 4 && Math.abs(m.y - q.y) < 44) {
          d.state = 'rise';
          hurtPlayer(w, q, Math.round(w.rng.range(9, 14)), sign(q.x - m.x) || 1, 300, 360, 0.3, true);
        }
    } else {
      const ax = d.roostX - m.x;
      const ay = d.roostY - m.y;
      const L = Math.hypot(ax, ay);
      if (L <= 210 * dt + 1) {
        m.x = d.roostX;
        m.y = d.roostY;
        d.state = 'hang';
        d.cd = w.rng.range(1.2, 2.6) / d.spd;
        return;
      }
      m.vx = (ax / L) * 210;
      m.vy = (ay / L) * 210;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (Math.abs(ax) > 4) m.face = (sign(ax) || 1) as 1 | -1;
    }
    m.x = clamp(m.x, 20, w.map.width - 20);
  },
};
