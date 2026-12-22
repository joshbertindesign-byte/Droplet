import type { Entity } from '../sim/entity';
import type { Input } from '../sim/input';
import { clamp } from '../sim/math';
import { GRAVITY } from '../sim/physics';
import type { Behavior, World } from '../sim/world';
import { COLORS, releaseHeld } from './combat';
import { carrierHurt, carryChest, useAction } from './loot';
import { runCommand } from './registry';
import { boost, starterHats } from './gear';

/**
 * What a class plugs into the shared player. Every class moves, jumps, drops and
 * dashes the same way; the class decides what its buttons do and can slow or lock
 * movement while it's busy.
 */
export interface PlayerClass {
  name: string;
  /** Called while the player is free to act. */
  act(w: World, p: Entity, inp: Input): void;
  /** Called every live tick before the physics move (holding, diving...). */
  beforeMove(w: World, p: Entity, inp: Input, dt: number): void;
  /** Called every live tick after the physics move (landings...). */
  afterMove(w: World, p: Entity): void;
  /** Multiplier on run speed right now. */
  runFactor(p: Entity): number;
  canJump(p: Entity): boolean;
  canDash(p: Entity): boolean;
  /** True while the class is driving the body itself (e.g. a slam dive). */
  busy(p: Entity): boolean;
  /** Damage multiplier for things this player throws or blasts. */
  power(p: Entity): number;
  /** Absorb a hit before knockback and dropping held objects. */
  absorbHit?(w: World, p: Entity, damage: number): boolean;
  onHurt(p: Entity): void;
  /** Called when something this player sent flying causes a collision (the luchador gains heat). */
  credit?(p: Entity, n: number): void;
  /** The class's one weapon, kept forever, and the fixed slots its attachments go in. */
  weapon?: { name: string; slots: string[] };
  /** Reset class-specific state, e.g. when switching class. */
  reset?(w: World, p: Entity): void;
}

import { CLASSES } from './registry';
export { CLASSES };
/** Skills a player starts with in this test build. The skill trees will hand these out later. */
export const STARTING_SKILLS: Record<string, number> = { roll: 1 };
export const hasSkill = (p: Entity, s: string) => ((p.data.skills as Record<string, number>)[s] ?? 0) > 0;

const BUFFER = 0.12;
export const JUMP_HEIGHT = 125;
export const CARRY_JUMP = 110;
const RUN = 216;

export function makePlayer(w: World, x: number, y: number, cls = 'lucha'): Entity {
  const p = w.add('player', x, y, {
    hw: 14,
    h: 40,
    hp: 100,
    maxHp: 100,
    flags: {},
    data: {
      cls,
      spawnX: x,
      spawnY: y,
      inv: 1,
      lock: 0,
      dead: 0,
      coyote: 0,
      sq: 0,
      dash: 0,
      dashCd: 0,
      dashDir: 1,
      cd: 0,
      regen: 0,
      buf: { jump: 0, action: 0, sig: 0, dash: 0, use: 0, swap: 0 },
      skills: { ...STARTING_SKILLS },
      // pirate
      charging: false,
      ch: 0,
      reload: 0,
      reloadMax: 1,
      kick: 0,
      aim: 0.7,
      // beekeeper
      hive: 0,
      carry: 0,
      slots: [0, 1, 2].map(() => ({ hp: 100, down: 0 })),
      // loot
      ing: [0, 0, 0],
      chest: 0,
      keys: [] as number[],
      bankKeys: [0, 0, 0],
      bag: [] as unknown[],
      heat: 0,
      heatT: 0,
      swing: -1,
      grab: 0,
      grab2: 0,
      holdT2: 0,
      secondTarget: 0,
      grabT: 0,
      holdT: 0,
      dive: null,
      diveY: 0,
    },
  });
  // Everyone starts with each class's level 1 hat.
  starterHats(p);
  return p;
}

export const classOf = (p: Entity) => CLASSES[p.data.cls as string];
export const power = (e: Entity) => (e.kind === 'player' ? classOf(e).power(e) : 1);

/** Something this player sent flying hit something. What that's worth is up to the class. */
export function credit(p: Entity, n: number) {
  if (p.kind !== 'player' || p.data.dead > 0) return;
  classOf(p).credit?.(p, n);
}

function switchClass(w: World, p: Entity) {
  const names = Object.keys(CLASSES);
  const next = names[(names.indexOf(p.data.cls) + 1) % names.length];
  dropHeld(w, p, 0.4);
  classOf(p).reset?.(w, p);
  p.data.cls = next;
  classOf(p).reset?.(w, p);
  w.emit({ t: 'float', x: p.x, y: p.y - 96, text: CLASSES[next].name, color: COLORS.gold, size: 22 });
}

export function hurtPlayer(w: World, p: Entity, dmg: number, dir: number, kx: number, ky: number, lock: number) {
  const d = p.data;
  if (d.dead > 0 || d.inv > 0) return;
  const cls = classOf(p);
  d.inv = 0.9;
  if (cls.absorbHit?.(w, p, dmg)) return;
  dropHeld(w, p, 0.4);
  cls.onHurt(p);
  p.hp -= dmg;
  carrierHurt(w, p, dmg);
  d.lock = lock;
  d.regen = 2;
  d.swing = -1;
  d.dash = 0;
  d.dive = null;
  p.vx = dir * kx;
  p.vy = -ky;
  p.onGround = false;
  w.emit({ t: 'float', x: p.x, y: p.y - 76, text: '-' + dmg, color: COLORS.red, size: dmg > 20 ? 26 : 20 });
  w.emit({ t: 'splat', x: p.x, y: p.y - 28, color: COLORS.water, n: 5 });
  if (p.hp <= 0) {
    p.hp = 0;
    d.dead = 1.4;
    w.emit({ t: 'splat', x: p.x, y: p.y - 28, color: 0x58b6f0, n: 16 });
    w.emit({ t: 'float', x: p.x, y: p.y - 96, text: 'splashed', color: COLORS.red, size: 20 });
  }
}

/** Drop whatever the player is carrying, leaving it dazed for a moment. */
export function dropHeld(w: World, p: Entity, stun: number) {
  for (const id of [p.data.grab, p.data.grab2]) dropHand(w, p, id, stun);
}

export function dropHand(w: World, p: Entity, id: number, stun: number) {
  const m = w.get(releaseHeld(p, id));
  if (!m || m.heldBy !== p.id) return;
  m.heldBy = 0;
  m.stun = Math.max(m.stun, stun);
}

export const playerBehavior: Behavior = {
  update(w, p, dt) {
    const d = p.data;
    const inp = w.input(p.id);

    for (const c of inp.cmds ?? []) runCommand(w, p, c);
    for (const k of ['jump', 'action', 'sig', 'dash', 'use', 'swap'] as const) {
      d.buf[k] = inp.pressed[k] ? BUFFER : Math.max(0, d.buf[k] - dt);
    }

    if (d.dead > 0) {
      d.dead -= dt;
      if (d.dead <= 0) {
        Object.assign(d, { inv: 2, lock: 0, swing: -1, dash: 0, dive: null, heat: 0 });
        p.x = p.px = d.spawnX;
        p.y = p.py = d.spawnY;
        p.vx = p.vy = 0;
        p.hp = p.maxHp;
      }
      return;
    }

    if (d.buf.swap > 0) {
      d.buf.swap = 0;
      switchClass(w, p);
    }
    const cls = classOf(p);
    for (const k of ['inv', 'lock', 'cd', 'sq', 'dashCd', 'heatT'] as const) d[k] = Math.max(0, d[k] - dt);
    d.coyote = p.onGround ? 0.09 : Math.max(0, d.coyote - dt);
    if (d.swing >= 0) {
      d.swing += dt / 0.18;
      if (d.swing >= 1) d.swing = -1;
    }

    // Carrying a chest: slower, lower jumps, no dash and no class actions.
    const carrying = !!d.chest;
    if (d.lock <= 0 && !cls.busy(p)) {
      const ax = clamp(inp.ax, -1, 1);
      const dir = ax > 0.05 ? 1 : ax < -0.05 ? -1 : 0;
      p.vx += (ax * (RUN + boost(p, 'speed')) * (carrying ? 0.6 : cls.runFactor(p)) - p.vx) * Math.min(1, dt * (p.onGround ? 18 : 9));
      if (dir) p.face = dir as 1 | -1;

      if (d.buf.jump > 0 && inp.down && p.onGround && p.ground && !p.ground.floor) {
        p.dropT = 0.22;
        p.dropFrom = p.ground;
        d.buf.jump = 0;
      } else if (d.buf.jump > 0 && d.coyote > 0 && cls.canJump(p)) {
        p.vy = -Math.sqrt(2 * GRAVITY * (carrying ? CARRY_JUMP + boost(p, 'jump') * 0.8 : JUMP_HEIGHT + boost(p, 'jump')));
        d.coyote = 0;
        d.buf.jump = 0;
        p.onGround = false;
      }
      if (d.buf.use > 0) {
        d.buf.use = 0;
        useAction(w, p, inp);
      }
      if (d.buf.dash > 0 && d.dashCd <= 0 && !carrying && cls.canDash(p)) {
        d.dash = 0.16 * (1 + boost(p, 'dash') / 100);
        d.dashCd = 0.65;
        d.inv = Math.max(d.inv, 0.24);
        d.buf.dash = 0;
        d.dashDir = dir || p.face;
        p.face = d.dashDir;
      }
      if (!carrying) cls.act(w, p, inp);
      else d.buf.action = d.buf.sig = 0;
    }

    // Actions use the heat visible when the button was pressed.
    if (d.heatT <= 0) d.heat = Math.max(0, d.heat - 6 * dt);
    cls.beforeMove(w, p, inp, dt);
    if (d.dash > 0) {
      d.dash -= dt;
      p.vx = d.dashDir * 640;
      p.vy = 0;
    }
    w.move(p);
    const ledge = p.ground;
    if (p.impact > 90 && ledge && !ledge.floor && !ledge.ent && ledge.style !== 'island') {
      w.emit({ t: 'leaf', surface: ledge.id, impact: p.impact });
    }
    if (p.impact > 300) d.sq = 0.18;
    cls.afterMove(w, p);
    if (d.chest) carryChest(w, p);

    if (d.regen > 0) d.regen -= dt;
    else p.hp = Math.min(p.maxHp, p.hp + 3 * dt);
  },
};

/** Something to grab within reach, in front of or overlapping the player. */
export function grabTarget(w: World, p: Entity, reach: number, eligible?: (m: Entity) => boolean): Entity | null {
  let best: Entity | null = null;
  let bd = Infinity;
  for (const m of w.ents) {
    if (!m.flags.grabbable || m.heldBy || m.gone || m.spawn > 0 || (m.flags.hittable && m.hp <= 0)) continue;
    const dx = Math.abs(m.x - p.x);
    const dy = Math.abs(m.y - m.h / 2 - (p.y - 28));
    if (dx < reach && dy < 64 && dx < bd && (!eligible || eligible(m))) {
      bd = dx;
      best = m;
    }
  }
  return best;
}
