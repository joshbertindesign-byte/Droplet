import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { CLASSES, makePlayer } from '../src/game/player';
import { arenaCrates, makeCrate, placeCrate } from '../src/game/props';
import { makeZombie } from '../src/game/zombie';
import { emptyInput, type Input } from '../src/sim/input';
import { Rng } from '../src/sim/math';
import { TileMap } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { COLORS, collisions } from '../src/game/combat';
import { playerBehavior } from '../src/game/player';
import { zombieBehavior } from '../src/game/zombie';

const FLAT = `
..............................
..............................
..............................
..............................
..........======..............
..............................
..............................
##############################
`;

function flatWorld() {
  const w = new World(new TileMap(FLAT), 7);
  w.setBehavior('player', playerBehavior);
  w.setBehavior('zombie', zombieBehavior);
  w.addSystem(collisions);
  return w;
}

const press = (k: keyof Input['pressed'], extra: Partial<Input> = {}): Input => {
  const i = { ...emptyInput(), ...extra };
  i.pressed = { ...i.pressed, [k]: true };
  return i;
};

function run(w: World, n: number, id = 0, inp: Input = emptyInput()) {
  for (let i = 0; i < n; i++) w.step(id ? new Map([[id, i === 0 ? inp : { ...inp, pressed: emptyInput().pressed }]]) : new Map());
}

describe('physics', () => {
  it('drops things onto the ground and keeps them there', () => {
    const w = flatWorld();
    const c = makeCrate(w, 100, 40);
    run(w, 120);
    expect(c.onGround).toBe(true);
    expect(c.y).toBe(7 * 40);
  });

  it('lands on one-way ledges and drops through with down + jump', () => {
    const w = flatWorld();
    const p = makePlayer(w, 500, 120);
    run(w, 60);
    expect(p.y).toBe(4 * 40);
    run(w, 1, p.id, press('jump', { down: true }));
    run(w, 60);
    expect(p.y).toBe(7 * 40);
  });

  it('lets anything stand on a standable object', () => {
    const w = flatWorld();
    makeCrate(w, 200, 280);
    const z = makeZombie(w, 200, 100, false);
    z.spawn = 0;
    run(w, 60);
    expect(z.onGround).toBe(true);
    expect(z.y).toBe(280 - 40);
  });
});

describe('luchador', () => {
  it('grabs a zombie in reach, throws it, and the throw hurts another zombie', () => {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    p.data.inv = 0;
    const a = makeZombie(w, 240, 280, false);
    const b = makeZombie(w, 520, 280, false);
    a.spawn = b.spawn = 0;
    b.data.lungeCd = 99;
    run(w, 2);
    run(w, 1, p.id, press('action'));
    expect(p.data.grab).toBe(a.id);
    expect(a.heldBy).toBe(p.id);
    run(w, 20);
    const hpB = b.hp;
    run(w, 1, p.id, press('action'));
    expect(a.heldBy).toBe(0);
    expect(a.flying).toBeGreaterThan(0);
    run(w, 40);
    expect(b.hp).toBeLessThan(hpB);
    expect(p.data.heat).toBeGreaterThan(0);
  });

  it('can grab and throw a crate, and a thrown crate hits zombies', () => {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    const c = makeCrate(w, 240, 280);
    const z = makeZombie(w, 480, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    run(w, 2);
    run(w, 1, p.id, press('action'));
    expect(c.heldBy).toBe(p.id);
    run(w, 20);
    run(w, 1, p.id, press('action'));
    run(w, 40);
    expect(z.hp).toBeLessThan(z.maxHp);
  });

  it('signature slam needs 50 heat and blasts nearby zombies', () => {
    const w = flatWorld();
    const p = makePlayer(w, 300, 280);
    p.data.inv = 0;
    const z = makeZombie(w, 400, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    run(w, 2);
    run(w, 1, p.id, press('sig'));
    expect(p.data.dive).toBe(null);
    p.data.heat = 60;
    run(w, 1, p.id, press('sig'));
    expect(p.data.dive).toBe('sig');
    run(w, 90);
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(p.data.heat).toBeLessThan(15);
  });
});

describe('the whole game', () => {
  function randomRun(seed: number, ticks: number) {
    const { world, playerId } = createGame(seed, TEST_AREA);
    const r = new Rng(seed * 31);
    let inp = emptyInput();
    for (let i = 0; i < ticks; i++) {
      if (i % 15 === 0) {
        inp = emptyInput();
        inp.ax = r.pick([-1, 0, 1]);
        inp.up = r.chance(0.15);
        inp.down = r.chance(0.15);
        for (const k of ['jump', 'action', 'sig', 'dash'] as const) inp.pressed[k] = r.chance(0.35);
        inp.pressed.swap = r.chance(0.03);
        inp.jump = inp.pressed.jump;
        inp.action = r.chance(0.5);
        world.step(new Map([[playerId, inp]]));
      } else world.step(new Map([[playerId, { ...inp, pressed: emptyInput().pressed }]]));
      world.events.length = 0;
    }
    return world;
  }

  it('runs for five minutes of random play without breaking', () => {
    const w = randomRun(3, 60 * 300);
    for (const e of w.ents) {
      for (const v of [e.x, e.y, e.vx, e.vy, e.hp]) expect(Number.isFinite(v)).toBe(true);
      expect(e.x).toBeGreaterThanOrEqual(0);
      expect(e.x).toBeLessThanOrEqual(w.map.width);
      expect(e.y).toBeLessThanOrEqual(w.map.height + 60);
    }
    expect(w.ents.filter((e) => e.kind === 'zombie').length).toBeGreaterThan(0);
  });

  it('is deterministic: same seed and inputs give the same world', () => {
    expect(randomRun(11, 3000).hash()).toBe(randomRun(11, 3000).hash());
  });

  it('steps fast enough to leave room for drawing', () => {
    const { world } = createGame(5, TEST_AREA);
    const t0 = performance.now();
    for (let i = 0; i < 3000; i++) {
      world.step();
      world.events.length = 0;
    }
    const msPerTick = (performance.now() - t0) / 3000;
    expect(msPerTick).toBeLessThan(1);
  });
});

import { ballBehavior, canStandOn, CHARGE_MAX, MAX_BALLS } from '../src/game/pirate';

function pirateWorld() {
  const w = flatWorld();
  w.setBehavior('ball', ballBehavior);
  w.standRule = canStandOn;
  return w;
}
const hold = (extra: Partial<Input> = {}): Input => ({ ...emptyInput(), action: true, ...extra });

/** Hold A for `ticks`, then release. */
function chargeAndFire(w: World, id: number, ticks: number, extra: Partial<Input> = {}) {
  for (let i = 0; i < ticks; i++) w.step(new Map([[id, hold(extra)]]));
  w.step(new Map([[id, { ...emptyInput(), ...extra }]]));
}

describe('pirate', () => {
  it('charges, fires a ball whose size follows the charge, then reloads', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    run(w, 2);
    chargeAndFire(w, p.id, 10);
    const small = w.ents.find((e) => e.kind === 'ball')!;
    expect(small).toBeTruthy();
    expect(p.data.reload).toBeGreaterThan(0);
    run(w, 200);
    chargeAndFire(w, p.id, Math.ceil(CHARGE_MAX * 60) + 5);
    const big = w.ents.filter((e) => e.kind === 'ball').pop()!;
    expect(big.data.r).toBeGreaterThan(small.data.r * 2);
  });

  it('keeps at most three balls on the field', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    run(w, 2);
    for (let i = 0; i < 5; i++) {
      chargeAndFire(w, p.id, 60);
      run(w, 150);
    }
    expect(w.ents.filter((e) => e.kind === 'ball' && !e.gone).length).toBeLessThanOrEqual(MAX_BALLS);
  });

  it('bowls over a zombie, which then flies and hurts', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    const z = makeZombie(w, 420, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    run(w, 2);
    chargeAndFire(w, p.id, 40, { down: true });
    run(w, 90);
    expect(z.hp).toBeLessThan(z.maxHp);
  });

  it('a resting ball can be stood on; Roll Down lets a player ride it in motion', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    run(w, 2);
    chargeAndFire(w, p.id, 150, { down: true });
    run(w, 60);
    const b = w.ents.find((e) => e.kind === 'ball')!;
    expect(b).toBeTruthy();
    b.data.life = 99;
    b.x = 900;
    b.vx = 0; // as if it had rolled to a stop
    run(w, 30);
    expect(b.onGround).toBe(true);
    const z = makeZombie(w, b.x, 0, false);
    z.spawn = 0;
    run(w, 60);
    expect(z.ground?.ent).toBe(b.id);
    // Roll it: a zombie without the skill falls off, a skilled player stays on.
    const q = makePlayer(w, b.x, 0, 'pirate');
    q.data.skills.roll = 1;
    q.data.inv = 99; // the zombie sharing the ball would otherwise knock him off
    run(w, 60);
    expect(q.ground?.ent).toBe(b.id);
    b.vx = 300;
    run(w, 10);
    expect(q.ground?.ent).toBe(b.id);
    expect(z.ground?.ent).not.toBe(b.id);
    q.data.skills = {};
    run(w, 10);
    expect(q.ground?.ent ?? 0).not.toBe(b.id);
  });

  it('keeps its chosen class when an old client sends swap', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    run(w, 1, p.id, press('swap'));
    expect(p.data.cls).toBe('pirate');
  });
});

describe('pirate edge cases', () => {
  it('a full-charge low shot leaves the cannon cleanly and rolls along the ground', () => {
    const w = pirateWorld();
    const p = makePlayer(w, 100, 280, 'pirate');
    run(w, 2);
    chargeAndFire(w, p.id, 160, { down: true });
    const b = w.ents.find((e) => e.kind === 'ball')!;
    run(w, 30);
    expect(b.x).toBeGreaterThan(300);
    expect(b.y).toBeLessThanOrEqual(280);
  });
});

import { beeBehavior, beesOf, hiveBehavior, HIVE_LEAVE, keeperTarget, PATROL, SWOOP } from '../src/game/beekeeper';

function beeWorld() {
  const w = pirateWorld();
  w.setBehavior('hive', hiveBehavior);
  w.setBehavior('bee', beeBehavior);
  return w;
}
const step = (w: World, id: number, inp: Partial<Input> = {}, pressed: Partial<Input['pressed']> = {}) =>
  w.step(new Map([[id, { ...emptyInput(), ...inp, pressed: { ...emptyInput().pressed, ...pressed } }]]));

describe('beekeeper', () => {
  function keeper() {
    const w = beeWorld();
    const p = makePlayer(w, 300, 280, 'bee');
    p.data.inv = 0;
    run(w, 2);
    return { w, p };
  }

  it.each([[400, 432], [640, 608]])('keeps the hive and preview inside the ledge at x=%i', (x, center) => {
    const w = beeWorld();
    const p = makePlayer(w, x, 160, 'bee');
    run(w, 2);
    expect(keeperTarget(w, p)).toMatchObject({ act: 'hive', hiveX: center });
    step(w, p.id, {}, { action: true });
    expect(w.get(p.data.hive)).toMatchObject({ x: center, y: 160, hw: 32 });
    expect(keeperTarget(w, p).act).toBe('take');
  });

  it('requires enough room for the full hive', () => {
    const { w, p } = keeper();
    p.ground = { ...p.ground!, x: 300, w: 63 };
    expect(keeperTarget(w, p).act).toBe('none');
    step(w, p.id, {}, { action: true });
    expect(w.ents.some(e => e.kind === 'hive')).toBe(false);
    p.ground = { ...p.ground!, x: 300, w: 64 };
    expect(keeperTarget(w, p)).toMatchObject({ act: 'hive', hiveX: 332 });
  });

  it('places a hive, takes a bee, sets it down to patrol', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    expect(w.ents.some((e) => e.kind === 'hive')).toBe(true);
    step(w, p.id, {}, { action: true });
    const b = w.get(p.data.carry)!;
    expect(b.kind).toBe('bee');
    expect(b.heldBy).toBe(p.id);
    step(w, p.id, {}, { action: true });
    expect(b.heldBy).toBe(0);
    expect(b.data.mode).toBe('plat');
    const x0 = b.x;
    run(w, 30);
    expect(b.x).not.toBe(x0);
  });

  it('a set-down bee stings and blocks a zombie walking into it', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    step(w, p.id, { down: true }, { action: true }); // stays still
    const b = beesOf(w, p)[0];
    expect(b.vx).toBe(0);
    const z = makeZombie(w, b.x + 50, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    z.vx = -200;
    run(w, 30);
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(b.data.hp).toBeLessThan(100);
  });

  it('a swooped bee is quicker than a patrolling one, but not a blur', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    step(w, p.id, { ax: 1, down: true }, { action: true });
    const b = beesOf(w, p)[0];
    expect(b.data.mode).toBe('swoop');
    let top = 0;
    let fastest = 0;
    for (let i = 0; i < 60 && b.data.mode === 'swoop'; i++) {
      const x = b.x;
      const y = b.y;
      run(w, 1);
      const v = Math.hypot(b.x - x, b.y - y) * 60;
      top = Math.max(top, v);
      if (i > 2) fastest = Math.max(fastest, Math.abs(b.vx));
    }
    expect(top).toBeLessThanOrEqual(SWOOP.dive + 1);
    expect(fastest).toBeGreaterThan(PATROL);
  });

  function liftBox(x = 390, ceiling = false, y0 = 60) {
    const { w, p } = keeper();
    if (ceiling) w.map.setTiles([[9, 3]], 1);
    zones(w).push({ id: 'field', name: 'Field', x0: 200, x1: 600, y0, y1: 300 });
    w.addSystem(arenaCrates());
    const crate = placeCrate(w, x, 280)!;
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    for (let i = 0; i < 10; i++) step(w, p.id, { ax: 1 });
    step(w, p.id, { ax: 1 }, { action: true });
    const bee = beesOf(w, p)[0];
    run(w, 18);
    expect(bee.data.mode).toBe('lift');
    expect(crate.heldBy).toBe(bee.id);
    expect(crate.y).toBeLessThan(280);
    expect(crate.y - crate.h).toBeCloseTo(bee.y);
    return { w, p, crate, bee };
  }

  it('lifts a crate and drops it onto a monster with credit for its keeper', () => {
    const { w, p, crate, bee } = liftBox();
    const z = makeZombie(w, crate.x, 280, false);
    z.spawn = 0;
    z.data.spd = 0;
    z.data.lungeCd = 99;
    for (let i = 0; i < 45 && crate.heldBy; i++) run(w, 1);
    expect(crate.heldBy).toBe(0);
    expect(crate.y).toBeCloseTo(140);
    expect(crate.thrower).toBe(p.id);
    expect(crate.flying).toBeGreaterThan(0);
    expect(bee.data.mode).toBe('air');
    run(w, 22);
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(z.data.hitBy).toContain(p.id);
  });

  it('shortens the lift under a low ceiling and keeps the crate in its arena', () => {
    const { w, crate, bee } = liftBox(390, true);
    run(w, 25);
    expect(bee.y - bee.h).toBeCloseTo(160);
    expect(crate.y).toBeCloseTo(244);
    run(w, 60);
    expect(w.get(crate.id)).toBe(crate);
    expect(crate.onGround).toBe(true);
  });

  it('stops climbing before the top boundary of a shallow arena', () => {
    const { w, crate, bee } = liftBox(390, false, 150);
    run(w, 25);
    expect(bee.y).toBeCloseTo(160);
    expect(crate.heldBy).toBe(bee.id);
    run(w, 60);
    expect(w.get(crate.id)).toBe(crate);
    expect(crate.heldBy).toBe(0);
  });

  it('drops cargo immediately when recalled or packed', () => {
    for (const x of [300, 180]) {
      const { w, p, crate } = liftBox(440);
      p.x = x;
      step(w, p.id, {}, { sig: true });
      expect(crate.heldBy).toBe(0);
      expect(crate.thrower).toBe(p.id);
      run(w, 60);
      expect(crate.onGround).toBe(true);
    }
  });

  it('a bee rebounds from a zombie and transfers its momentum', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    const b = beesOf(w, p)[0];
    p.data.carry = b.heldBy = 0;
    Object.assign(b.data, { mode: 'thrown', timer: 0.95 });
    Object.assign(b, { x: 300, y: 215, vx: 600, vy: -500 / 60 });
    const target = makeZombie(w, 360, 213, false);
    target.spawn = 0;
    target.hitH = 40;
    target.hitHw = 20;
    run(w, 1);
    expect(b.vx).toBeLessThan(0);
    expect(target.vx).toBeGreaterThan(0);
    expect(b.mass * b.vx + target.mass * target.vx).toBeCloseTo(b.mass * 600);
    expect(target.vx - b.vx).toBeCloseTo(600 * 0.82);
    const hp = b.data.hp;
    run(w, 1);
    expect(b.data.hp).toBe(hp);
  });

  function keeperByWall() {
    const w = new World(new TileMap([...Array(7).fill('..............#'), '###############'].join('\n')), 7);
    w.setBehavior('player', playerBehavior);
    w.setBehavior('hive', hiveBehavior);
    w.setBehavior('bee', beeBehavior);
    const p = makePlayer(w, 300, 280, 'bee');
    run(w, 2);
    return { w, p };
  }

  it('can sting the same anchored target again after banking off a wall', () => {
    const { w, p } = keeperByWall();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    const b = beesOf(w, p)[0];
    p.data.carry = b.heldBy = 0;
    Object.assign(b.data, { mode: 'thrown', timer: 0.95 });
    Object.assign(b, { x: 440, y: 222, vx: -600, vy: -500 / 60 });
    const bumper = w.add('zombie', 380, 280, {
      hw: 20, h: 160, hp: 100, maxHp: 100, flags: { hittable: true, noPush: true },
    });
    run(w, 1);
    expect(bumper.hp).toBe(80);
    expect(b.vx).toBeGreaterThan(0);
    run(w, 10);
    expect(bumper.hp).toBe(80);
    for (let i = 0; i < 25 && bumper.hp === 80; i++) run(w, 1);
    expect(bumper.hp).toBe(60);
    expect(b.vy).toBeGreaterThan(250); // second impact is off-centre
  });

  it('banks a throw off a wall and skips off the ground before patrolling', () => {
    const { w, p } = keeperByWall();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    for (let i = 0; i < 10; i++) step(w, p.id, { ax: 1 });
    step(w, p.id, { ax: 1 }, { action: true });
    const b = beesOf(w, p)[0];
    const vy = b.vy;
    run(w, 1);
    expect(b.vy - vy).toBeCloseTo(500 / 60);
    for (let i = 0; i < 20 && !b.wallHit; i++) run(w, 1);
    expect(b.wallHit).toBeGreaterThan(0);
    expect(b.vx).toBeLessThan(0);
    for (let i = 0; i < 50 && !b.impact; i++) run(w, 1);
    expect(b.impact).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
    expect(b.vx).toBeLessThan(0);
    run(w, 25);
    expect(['plat', 'air']).toContain(b.data.mode);
  });

  it('a thrown bee deflects off a monster, then settles into patrol', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    const z = makeZombie(w, 420, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    for (let i = 0; i < 10; i++) step(w, p.id, { ax: 1 });
    step(w, p.id, { ax: 1 }, { action: true });
    const b = beesOf(w, p)[0];
    expect(b.data.mode).toBe('thrown');
    run(w, 60);
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(['plat', 'air', 'home']).toContain(b.data.mode);
  });

  it('anyone can stand on a bee', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    step(w, p.id, { down: true }, { action: true });
    const b = beesOf(w, p)[0];
    const z = makeZombie(w, b.x, 100, false);
    z.spawn = 0;
    run(w, 30);
    expect(z.ground?.ent === b.id || z.hp < z.maxHp).toBe(true); // it lands on top (and gets stung)
  });

  it('S calls bees home; leaving the ring packs the hive up', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    run(w, 5);
    p.x = 100; // away from the hive, still inside the ring
    step(w, p.id, {}, { sig: true });
    expect(beesOf(w, p)[0].data.mode).toBe('home');
    run(w, 120);
    expect(beesOf(w, p).length).toBe(0);
    expect(keeperTarget(w, p).act).toBe('none');
    p.x = 1100;
    run(w, Math.ceil(HIVE_LEAVE * 60) + 5);
    expect(w.ents.some((e) => e.kind === 'hive')).toBe(false);
  });

  it('a legacy class button leaves the hive deployed', () => {
    const { w, p } = keeper();
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { action: true });
    step(w, p.id, {}, { swap: true });
    run(w, 2);
    expect(w.ents.filter((e) => e.kind === 'hive' || e.kind === 'bee').length).toBeGreaterThan(0);
  });
});

import { addBurrow, addRegion, burrowBehavior, burrowsIn, pickupBehavior, regionOf, regionSystem, rewardFor, sackBehavior } from '../src/game/regions';

function burrowWorld() {
  const w = beeWorld();
  w.setBehavior('burrow', burrowBehavior);
  w.setBehavior('sack', sackBehavior);
  w.setBehavior('pickup', pickupBehavior);
  w.addSystem(regionSystem);
  addRegion(w, { id: 'r', name: 'Test', x0: 0, x1: w.map.width, y0: 0, y1: w.map.height, types: ['zombie', 'big'], base: 1 });
  regionOf(w, 'r')!.cycle = 1; // we place burrows by hand
  return w;
}
const floor = (w: World) => w.map.surfaces.find((s) => s.floor)!;

describe('burrows', () => {
  it('opens and releases monsters while a player is in the region', () => {
    const w = burrowWorld();
    makePlayer(w, 100, 280).data.inv = 99;
    const b = addBurrow(w, 'r', 800, floor(w), false);
    run(w, 60 * 9);
    expect(b.data.brood.length).toBeGreaterThan(0);
    expect(w.ents.some((e) => e.kind === 'zombie' && e.data.burrow === b.id)).toBe(true);
  });

  it('a crate resting on it seals it, but only once its brood is gone', () => {
    const w = burrowWorld();
    makePlayer(w, 100, 280).data.inv = 99;
    const b = addBurrow(w, 'r', 800, floor(w), false);
    run(w, 30); // one monster comes out
    const brood = b.data.brood.map((id: number) => w.get(id)!);
    expect(brood.length).toBe(1);
    brood[0].stun = 999; // keep it from shoving the plug off (that's tested below)
    makeCrate(w, 800, 280);
    run(w, 60 * 11);
    expect(b.data.state).toBe('open'); // full timer, but its monster is still around
    for (const m of brood) m.hp = 0;
    run(w, 5);
    expect(b.data.state).toBe('sealed');
  });

  it('its monsters come back to shove the plug off', () => {
    const w = burrowWorld();
    makePlayer(w, 100, 280).data.inv = 99;
    addBurrow(w, 'r', 800, floor(w), false);
    run(w, 30);
    const c = makeCrate(w, 800, 280);
    run(w, 60 * 4);
    expect(Math.abs(c.x - 800)).toBeGreaterThan(20);
  });

  it('throwing its last monster back in stuffs it shut', () => {
    const w = burrowWorld();
    const p = makePlayer(w, 100, 280);
    p.data.inv = 99;
    const b = addBurrow(w, 'r', 800, floor(w), false);
    run(w, 30);
    const m = w.get(b.data.brood[0])!;
    run(w, 60);
    m.x = 760;
    m.y = 200;
    m.vx = 300;
    m.vy = 200;
    m.flying = 1;
    m.thrower = p.id;
    m.throwerT = 2;
    m.stun = 1;
    run(w, 10);
    expect(b.data.state).toBe('sealed');
  });

  it('closing every burrow calms the region and rewards helpers by how much they did', () => {
    expect([0, 1, 2, 3, 7, 8, 14, 15].map(rewardFor)).toEqual(['none', 'sack', 'sack', 0, 0, 1, 1, 2]);
    const w = burrowWorld();
    const p = makePlayer(w, 700, 280);
    p.data.inv = 99;
    const b = addBurrow(w, 'r', 800, floor(w), false);
    run(w, 30);
    const m = w.get(b.data.brood[0])!;
    m.data.hitBy = [p.id];
    m.hp = 0;
    makeCrate(w, 800, 280);
    run(w, 60 * 11);
    expect(b.data.state).toBe('sealed');
    expect(regionOf(w, 'r')!.phase).toBe('calm');
    // 1 kill + 3 for being near the seal = 4: a wooden chest
    const chest = w.ents.find((e) => e.kind === 'chest');
    expect(chest?.data.tier).toBe(0);
    expect(chest?.data.owner).toBe(p.id);
  });

  it('a loot sack spills ingredients its owner can collect', () => {
    const w = burrowWorld();
    const p = makePlayer(w, 300, 280);
    w.add('sack', 300, 200, { hw: 14, h: 26, data: { owner: p.id, t: 0 } });
    run(w, 60);
    expect(w.ents.some((e) => e.kind === 'sack')).toBe(false);
    for (let i = 0; i < 6; i++) {
      for (const q of w.ents.filter((e) => e.kind === 'pickup')) p.x = q.x;
      run(w, 20);
    }
    const ing = p.data.ing as number[];
    expect(ing.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(2);
  });

  it('the full game places burrows and starts a new cycle after a calm spell', () => {
    const { world } = createGame(9, TEST_AREA);
    run(world, 2);
    expect(burrowsIn(world, 'meadow').length).toBeGreaterThanOrEqual(3);
  });
});

import { barrelBehavior, barrelSystem, chestBehavior, CHEST_HP, itemBehavior, keyBehavior, KEY_LIFE, makeBarrel, makeChest, usePrompt } from '../src/game/loot';

function lootWorld() {
  const w = burrowWorld();
  w.setBehavior('chest', chestBehavior);
  w.setBehavior('item', itemBehavior);
  w.setBehavior('barrel', barrelBehavior);
  w.setBehavior('key', keyBehavior);
  return w;
}

describe('barrels and keys', () => {
  it('stocks four barrels, then adds one every 30 seconds up to eight', () => {
    const w = new World(new TileMap('.'.repeat(100) + '\n' + '#'.repeat(100)), 7);
    const p = makePlayer(w, 100, 40);
    const stock = barrelSystem();
    const count = () => w.ents.filter(e => e.kind === 'barrel' && e.data.owner === p.id).length;
    for (let i = 0; i < 4; i++) stock(w, World.DT);
    expect(count()).toBe(4);
    stock(w, 29);
    expect(count()).toBe(4);
    stock(w, 1);
    expect(count()).toBe(5);
    for (let i = 0; i < 6; i++) stock(w, 30);
    expect(count()).toBe(8);
    for (const e of w.ents) if (e.kind === 'barrel') e.gone = true;
    w.step();
    stock(w, 30);
    stock(w, 1);
    expect(count()).toBe(1);
  });

  it('a chop breaks a barrel; its key goes on the ring, and a fourth goes to the bank', () => {
    const w = lootWorld();
    const p = makePlayer(w, 300, 280);
    p.data.inv = 99;
    run(w, 2);
    for (let i = 0; i < 4; i++) {
      makeBarrel(w, p.x + 50, 280, p.id, 1);
      run(w, 15);
      run(w, 1, p.id, press('action'));
      run(w, 10);
      const k = w.ents.find((e) => e.kind === 'key')!;
      expect(k).toBeTruthy();
      p.x = k.x;
      run(w, 3);
      p.x = 300;
    }
    expect(p.data.keys).toEqual([1, 1, 1]);
    expect(p.data.bankKeys).toEqual([0, 1, 0]);
  });

  it('a key you leave vanishes after 15 seconds', () => {
    const w = lootWorld();
    const p = makePlayer(w, 100, 280);
    const b = makeBarrel(w, 600, 280, p.id);
    b.hp = 0;
    run(w, 2);
    expect(w.ents.some((e) => e.kind === 'key')).toBe(true);
    run(w, KEY_LIFE * 60 + 5);
    expect(w.ents.some((e) => e.kind === 'key')).toBe(false);
  });
});

describe('chests', () => {
  function withChest(tier: number) {
    const w = lootWorld();
    const p = makePlayer(w, 300, 280, 'pirate');
    p.data.inv = 99;
    const c = makeChest(w, 330, 280, tier, p.id);
    c.vx = 0;
    run(w, 60);
    return { w, p, c };
  }

  it('F picks your chest up (no class actions, slower) and F sets it down', () => {
    const { w, p, c } = withChest(0);
    run(w, 1, p.id, press('use'));
    expect(p.data.chest).toBe(c.id);
    expect(c.heldBy).toBe(p.id);
    // can't fire the cannon while carrying
    for (let i = 0; i < 30; i++) w.step(new Map([[p.id, { ...emptyInput(), action: true }]]));
    w.step(new Map([[p.id, emptyInput()]]));
    expect(w.ents.some((e) => e.kind === 'ball')).toBe(false);
    for (let i = 0; i < 40; i++) w.step(new Map([[p.id, { ...emptyInput(), ax: 1 }]]));
    expect(Math.abs(p.vx)).toBeLessThan(216 * 0.7);
    run(w, 1, p.id, press('use'));
    expect(p.data.chest).toBe(0);
    run(w, 60);
    expect(c.onGround).toBe(true);
  });

  it("you can't pick up someone else's chest", () => {
    const { w, c } = withChest(0);
    const q = makePlayer(w, 330, 280);
    run(w, 1, q.id, press('use'));
    expect(q.data.chest).toBe(0);
    expect(c.heldBy).toBe(0);
  });

  it('↓+F opens it with a key of its tier or better, using the lowest that fits', () => {
    const { w, p, c } = withChest(1);
    p.data.keys = [0];
    expect(usePrompt(w, p)).toMatch(/needs a silver key/);
    run(w, 1, p.id, { ...press('use'), down: true });
    expect(c.gone).toBe(false);
    p.data.keys = [2, 1, 0];
    run(w, 1, p.id, { ...press('use'), down: true });
    expect(w.ents.includes(c)).toBe(false);
    expect(p.data.keys).toEqual([2, 0]);
    expect(w.ents.filter((e) => e.kind === 'pickup').length).toBeGreaterThan(4);
  });

  it('monsters damage a chest; at zero it drops a tier, and a wooden one smashes', () => {
    const { w, p, c } = withChest(1);
    p.x = 100;
    const z = makeZombie(w, 345, 280, false);
    z.spawn = 0;
    z.data.lungeCd = 99;
    z.data.spd = 0;
    run(w, 60 * 9);
    expect(c.data.tier).toBe(0);
    expect(c.data.hp).toBeLessThan(CHEST_HP);
    run(w, 60 * 9);
    expect(w.ents.includes(c)).toBe(false);
  });

  it('knocked out while carrying, you drop it and have 5 minutes to get it back', () => {
    const { w, p, c } = withChest(2);
    run(w, 1, p.id, press('use'));
    p.data.inv = 0;
    p.hp = 5;
    hurtPlayerFor(w, p);
    expect(p.data.chest).toBe(0);
    expect(c.heldBy).toBe(0);
    expect(c.data.lost).toBeGreaterThan(200);
  });
});

import { hurtPlayer } from '../src/game/player';
const hurtPlayerFor = (w: World, p: ReturnType<typeof makePlayer>) => hurtPlayer(w, p, 10, 1, 100, 100, 0.2);

import { altarBehavior, batBehavior, bossBehavior, makeAltar, makeBat, makeToken, rockBehavior, WAKE_TIME } from '../src/game/altar';

function altarWorld() {
  const w = lootWorld();
  w.setBehavior('token', chestBehavior);
  w.setBehavior('altar', altarBehavior);
  w.setBehavior('boss', bossBehavior);
  w.setBehavior('bat', batBehavior);
  w.setBehavior('rock', rockBehavior);
  return w;
}

describe('altar and the Bat Matriarch', () => {
  function setup() {
    const w = altarWorld();
    const a = makeAltar(w, 600, 280);
    a.data.npcT = 1e9;
    const p = makePlayer(w, 520, 280);
    p.data.inv = 99;
    run(w, 2);
    return { w, a, p };
  }
  function bringToken(w: World, p: ReturnType<typeof makePlayer>, a: ReturnType<typeof makeAltar>) {
    const t = makeToken(w, p.x + 20, 280);
    t.vx = 0;
    run(w, 60);
    run(w, 1, p.id, press('use')); // pick up
    expect(p.data.chest).toBe(t.id);
    p.x = a.x - 30;
    run(w, 2);
    run(w, 1, p.id, press('use')); // place
  }

  it('tokens carry like a chest and three wake the altar, which summons the boss', () => {
    const { w, a, p } = setup();
    for (let i = 0; i < 3; i++) {
      bringToken(w, p, a);
      p.x = 520;
    }
    expect(a.data.state).toBe('waking');
    run(w, WAKE_TIME * 60 + 5);
    expect(a.data.state).toBe('boss');
    expect(w.ents.some((e) => e.kind === 'boss')).toBe(true);
  });

  it('other adventurers add tokens, but never the last one', () => {
    const { w, a } = setup();
    for (let i = 0; i < 6; i++) {
      a.data.npcT = 0;
      run(w, 1);
    }
    expect(a.data.tokens).toBe(a.data.need - 1);
    expect(a.data.state).toBe('idle');
  });

  it('knocks fill her stagger bar; when down she takes a bigger share of damage', () => {
    const { w, a, p } = setup();
    a.data.tokens = 3;
    a.data.state = 'waking';
    a.data.t = 0;
    run(w, 2);
    const boss = w.ents.find((e) => e.kind === 'boss')!;
    boss.spawn = 0;
    const share = () => {
      const hp = boss.hp;
      strike(w, boss, pct(boss, 0.2), 0xffffff, 20, p.id);
      return hp - boss.hp;
    };
    const normal = share();
    for (let i = 0; i < 8; i++) fling(boss, 100, -100, 1, 1);
    run(w, 1);
    expect(boss.data.state).toBe('down');
    expect(share()).toBeGreaterThan(normal * 2);
  });

  it('rewards go by how many times each player hit her, then the altar resets', () => {
    const { w, a, p } = setup();
    a.data.state = 'waking';
    a.data.t = 0;
    a.data.tokens = 3;
    run(w, 2);
    const boss = w.ents.find((e) => e.kind === 'boss')!;
    for (let i = 0; i < 16; i++) strike(w, boss, 1, 0xffffff, 20, p.id);
    boss.hp = 0;
    run(w, 3);
    expect(w.ents.some((e) => e.kind === 'boss')).toBe(false);
    expect(w.ents.find((e) => e.kind === 'chest')?.data.tier).toBe(1); // 16 hits: silver
    expect(a.data.state).toBe('idle');
    expect(a.data.tokens).toBe(0);
  });

  it('bats swoop down at you and hurt', () => {
    const w = altarWorld();
    const p = makePlayer(w, 300, 280);
    p.data.inv = 0;
    makeBat(w, 300, 80);
    run(w, 120);
    expect(p.hp).toBeLessThan(100);
  });

  it('dropped rocks hurt whoever is under them', () => {
    const w = altarWorld();
    const p = makePlayer(w, 300, 280);
    p.data.inv = 0;
    w.add('rock', 300, 40, { hw: 18, h: 36, data: {} });
    run(w, 60);
    expect(p.hp).toBeLessThan(100);
    expect(w.ents.some((e) => e.kind === 'rock')).toBe(false);
  });
});

import { fling, pct, strike } from '../src/game/combat';

import { pointsLeft, skillState, SKILL_TREES } from '../src/game/skills';

describe('skill trees', () => {
  const cmd = (w: World, id: number, ...cmds: string[]) => w.step(new Map([[id, { ...emptyInput(), cmds }]]));

  it('every registered class has exactly two paths', () => {
    expect(Object.keys(SKILL_TREES).sort()).toEqual(Object.keys(CLASSES).sort());
    for (const paths of Object.values(SKILL_TREES)) expect(paths).toHaveLength(2);
  });

  it('earns one point per level, keeps unspent points and rejects foreign skills', () => {
    const w = flatWorld();
    const p = makePlayer(w, 100, 280, 'bee');
    expect(pointsLeft(p)).toBe(1);
    cmd(w, p.id, 'learn:bee.A1', 'learn:roll');
    expect(p.data.skills).toEqual({});
    gainXp(w, p, LEVELS.xpToNext(1) + LEVELS.xpToNext(2));
    expect(pointsLeft(p)).toBe(3);
  });

  it('allows either choice at each tier and protects later skills during refunds', () => {
    for (const cls of ['lucha', 'pirate', 'bee']) for (const path of SKILL_TREES[cls]) {
      for (let route = 0; route < 8; route++) {
        const w = flatWorld();
        const p = makePlayer(w, 100, 280, cls);
        gainXp(w, p, LEVELS.xpToNext(1) + LEVELS.xpToNext(2));
        const picks = [0, 1, 2].map(row => path.skills[2 * row + ((route >> row) & 1)].id);
        cmd(w, p.id, 'learn:' + picks[2]);
        expect(pointsLeft(p)).toBe(3);
        cmd(w, p.id, ...picks.map(id => 'learn:' + id));
        expect(Object.keys(p.data.skills)).toEqual(picks);
        expect(pointsLeft(p)).toBe(0);
        cmd(w, p.id, 'forget:' + picks[1]);
        expect(pointsLeft(p)).toBe(0);
        cmd(w, p.id, 'forget:' + picks[2], 'forget:' + picks[1]);
        expect(pointsLeft(p)).toBe(2);
      }
    }
  });

});

import { createGrapplerTest } from '../src/game/grapplerTest';

it('starts Grappler practice with full heat, the full path and two reachable targets', () => {
  const { world, playerId } = createGrapplerTest();
  const p = world.get(playerId)!;
  run(world, 120);
  expect(p.data.heat).toBe(100);
  for (const s of SKILL_TREES.lucha[0].skills) expect(skillState(p, s.id)).toBe('maxed');
  run(world, 20, playerId, press('action'));
  run(world, 16, playerId, press('action', { action: true }));
  expect(world.ents.filter((e) => e.heldBy === playerId)).toHaveLength(2);
});

describe('Dash Grab', () => {
  function setup() {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    const z = makeZombie(w, 340, 280, false);
    z.spawn = 0;
    z.stun = 1;
    return { w, p, z };
  }

  const dash = () => press('dash', { cmds: ['learn:dashgrab'] });

  it('is the first Grappler skill and picks up an enemy at full dash speed without pressing grab', () => {
    const { w, p, z } = setup();
    expect(SKILL_TREES.lucha[0].skills[0].id).toBe('dashgrab');
    expect(skillState(p, 'dashgrab')).toBe('available');
    run(w, 10, p.id, dash());
    expect(z.heldBy).toBe(p.id);
    expect(p.x).toBeCloseTo(200 + 640 * 10 / 60);
    run(w, 1, p.id, press('action'));
    expect(z.heldBy).toBe(0);
    expect(z.flying).toBeGreaterThan(0);
  });

  it('leaves an unskilled dash unchanged', () => {
    const { w, p, z } = setup();
    run(w, 10, p.id, press('dash'));
    expect(z.heldBy).toBe(0);
    expect(p.x).toBeCloseTo(200 + 640 * 10 / 60);
  });

  it('ignores enemies behind, crates and enemies behind walls', () => {
    const { w, p, z } = setup();
    const behind = makeZombie(w, 170, 280, false);
    behind.spawn = 0;
    behind.stun = 1;
    makeCrate(w, 225, 280);
    w.map.setTiles([[7, 5], [7, 6]], 1);
    z.x = 337;
    run(w, 10, p.id, dash());
    expect(p.data.grab).toBe(0);
  });

  it('respects the heat requirement for an unstunned heavy enemy', () => {
    for (const heat of [39, 40]) {
      const { w, p, z } = setup();
      z.flags.heavy = true;
      z.stun = 0;
      z.x = 250;
      p.data.heat = heat;
      p.data.heatT = 1;
      run(w, 1, p.id, dash());
      expect(z.heldBy).toBe(heat === 40 ? p.id : 0);
    }
  });

  it('grabs only one automatically and lets Double Trouble lift the next', () => {
    const { w, p, z } = setup();
    const next = makeZombie(w, 360, 280, false);
    next.spawn = 0;
    next.stun = 1;
    p.data.level = 6;
    run(w, 10, p.id, press('dash', { cmds: SKILL_TREES.lucha[0].skills.map((s) => 'learn:' + s.id) }));
    expect([z.heldBy, next.heldBy]).toEqual([p.id, 0]);
    run(w, 12, p.id, press('action', { action: true }));
    expect([z.heldBy, next.heldBy]).toEqual([p.id, p.id]);
  });
});

describe('Pogo Pile Drive', () => {
  function setup() {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    const z = makeZombie(w, 220, 280, false);
    z.spawn = 0;
    expect(skillState(p, 'pogo')).toBe('available');
    run(w, 20, p.id, press('action', { cmds: ['learn:pogo'] }));
    expect(skillState(p, 'pogo')).toBe('maxed');
    return { w, p, z };
  }

  it('keeps the shockwave and allows exactly one rebound per grab', () => {
    const { w, p, z } = setup();
    const nearby = makeZombie(w, 300, 280, false);
    nearby.spawn = 0;
    run(w, 15, p.id, press('action', { down: true }));
    expect(nearby.hp).toBeLessThan(nearby.maxHp);
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(z.heldBy).toBe(p.id);
    expect(p.vy).toBeLessThan(0);
    const hp = z.hp;
    run(w, 12, p.id, press('action', { down: true }));
    expect(z.hp).toBeLessThan(hp);
    expect(z.heldBy).toBe(0);
    expect(p.onGround).toBe(true);
    run(w, 12); // Let the second slam finish its usual recovery.
    run(w, 20, p.id, press('action'));
    expect(z.heldBy).toBe(p.id);
    run(w, 1, p.id, press('action', { down: true }));
    expect(p.vy).toBeLessThan(0);
  });

  it('stays grounded on a killing blow', () => {
    const { w, p, z } = setup();
    z.hp = 1;
    run(w, 1, p.id, press('action', { down: true }));
    expect(p.onGround).toBe(true);
    expect(p.data.grab).toBe(0);
  });

  it('lets a low ceiling cut the bounce short without losing the enemy', () => {
    const { w, p, z } = setup();
    w.map.setTiles([[4, 4], [5, 4], [6, 4]], 1);
    run(w, 8, p.id, press('action', { down: true }));
    expect(p.y - p.h).toBeGreaterThanOrEqual(200);
    expect(z.heldBy).toBe(p.id);
    run(w, 10, p.id, press('action', { down: true }));
    expect(p.onGround).toBe(true);
    expect(z.heldBy).toBe(0);
  });
});

describe('Unlimited Slam', () => {
  function setup(heat = 75) {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    p.data.level = 3;
    run(w, 1, p.id, { ...emptyInput(), cmds: ['learn:dashgrab', 'learn:pogo', 'learn:unlimited'] });
    expect(skillState(p, 'unlimited')).toBe('maxed');
    p.data.heat = heat;
    p.data.heatT = 5;
    p.data.inv = 0;
    return { w, p };
  }

  it.each([50, 51])('checks the strict heat cutoff at %i heat', (heat) => {
    const { w, p } = setup(heat);
    run(w, 1, p.id, press('action'));
    expect(w.get(p.data.grab)?.kind).toBe(heat > 50 ? 'slamRock' : undefined);
    expect(p.data.inv).toBe(0);
  });

  it('preserves grabs, chops and airborne actions', () => {
    const { w, p } = setup();
    const z = makeZombie(w, 240, 280, false);
    z.spawn = 0;
    z.flags.grabbable = false;
    run(w, 1, p.id, press('action'));
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(p.data.grab).toBe(0);
    z.flags.grabbable = true;
    run(w, 16);
    run(w, 1, p.id, press('action'));
    expect(p.data.grab).toBe(z.id);
    const other = setup();
    run(other.w, 5, other.p.id, press('jump'));
    run(other.w, 1, other.p.id, press('action'));
    expect(other.p.data.grab).toBe(0);
  });

  it('crumbles in hand after two seconds and frees the player', () => {
    const { w, p } = setup();
    run(w, 115, p.id, press('action'));
    const rock = w.get(p.data.grab)!;
    expect(rock.kind).toBe('slamRock');
    run(w, 8);
    expect(w.get(rock.id)).toBeUndefined();
    expect(p.data.grab).toBe(0);
  });

  it('deals half throw damage and breaks on the first collision', () => {
    const { w, p } = setup();
    run(w, 20, p.id, press('action'));
    const id = p.data.grab;
    const z = makeZombie(w, 300, 280, false);
    z.spawn = 0;
    run(w, 10, p.id, press('action'));
    expect(z.maxHp - z.hp).toBe(Math.round(z.maxHp * 0.2 * 1.25 * 0.5));
    expect(w.get(id)).toBeUndefined();
  });

  it('halves slam damage without a pogo bounce', () => {
    const { w, p } = setup();
    run(w, 20, p.id, press('action'));
    const id = p.data.grab;
    const z = makeZombie(w, 280, 280, false);
    z.spawn = 0;
    run(w, 1, p.id, press('action', { down: true }));
    expect(z.maxHp - z.hp).toBe(Math.round(z.maxHp * 0.12 * 1.25 * 0.5));
    expect(w.get(id)).toBeUndefined();
    expect(p.onGround).toBe(true);
  });

  it('allows a repeat pull but gives no heat for empty slams', () => {
    const { w, p } = setup();
    run(w, 20, p.id, press('action'));
    run(w, 20, p.id, press('action', { down: true }));
    expect(p.data.heat).toBe(75);
    run(w, 1, p.id, press('action'));
    expect(w.get(p.data.grab)?.kind).toBe('slamRock');
  });

  it('finishes a diving slam started just before expiry', () => {
    const { w, p } = setup();
    run(w, 100, p.id, press('action'));
    const id = p.data.grab;
    run(w, 19, p.id, press('jump'));
    run(w, 4, p.id, press('action', { down: true }));
    expect(w.get(id)?.heldBy).toBe(p.id);
    run(w, 12);
    expect(p.onGround).toBe(true);
    expect(w.get(id)).toBeUndefined();
    expect(p.data.heat).toBe(75);
  });
});

describe('En Fuego', () => {
  function setup(heat = 100, learned = true) {
    const w = flatWorld();
    const p = makePlayer(w, 400, 280);
    const z = makeZombie(w, 500, 280, false);
    z.spawn = 0;
    z.stun = 8;
    p.data.level = 4;
    const cmds = learned ? ['learn:dashgrab', 'learn:pogo', 'learn:unlimited', 'learn:fuego'] : [];
    run(w, 1, p.id, { ...emptyInput(), cmds });
    p.data.heat = heat;
    p.data.heatT = 5;
    return { w, p, z };
  }

  it('spends the usual heat and burns nearby enemies six times, starting after half a second', () => {
    const { w, p, z } = setup();
    const far = makeZombie(w, 100, 280, false);
    far.spawn = 0;
    far.stun = 8;
    const ally = makePlayer(w, 380, 280);
    run(w, 1, p.id, press('sig'));
    expect(p.data.heat).toBe(50);
    expect(z.data.burn).toBeUndefined();
    for (let i = 0; i < 60 && p.data.dive; i++) run(w, 1);
    expect(w.events.some((ev) => ev.t === 'ring' && ev.color === COLORS.fire)).toBe(true);
    expect(z.data.burn.by).toBe(p.id);
    expect(ally.data.burn).toBeUndefined();
    expect(far.data.burn).toBeUndefined();
    const hp = z.hp;
    expect(hp).toBe(z.maxHp - Math.round(z.maxHp * 0.3));
    const burnTick = Math.round(z.maxHp * 0.025);
    run(w, 29);
    expect(z.hp).toBe(hp);
    run(w, 1);
    expect(z.hp).toBe(hp - burnTick);
    run(w, 150);
    expect(z.hp).toBe(hp - 6 * burnTick);
    expect(z.data.burn).toBeUndefined();
    run(w, 32);
    expect(z.hp).toBe(hp - 6 * burnTick);
  });

  it.each([[74.99, true], [100, false]] as const)('keeps a normal signature at heat %i with skill learned %s', (heat, learned) => {
    const { w, p, z } = setup(heat, learned);
    run(w, 50, p.id, press('sig'));
    expect(z.hp).toBeLessThan(z.maxHp);
    expect(z.data.burn).toBeUndefined();
    expect(w.events.some((ev) => ev.t === 'ring' && ev.color === COLORS.fire)).toBe(false);
  });

  it('ignites at exactly 75 heat and still spends 50', () => {
    const { w, p, z } = setup(75);
    run(w, 45, p.id, press('sig'));
    expect(p.data.heat).toBe(25);
    expect(z.data.burn.by).toBe(p.id);
  });

  it('refreshes a burn without stacking or multiplying boss hit credit', () => {
    const { w, p, z } = setup();
    z.flags.boss = true;
    run(w, 45, p.id, press('sig'));
    p.data.heat = 100;
    run(w, 45, p.id, press('sig'));
    expect(z.data.burn.left).toBe(6);
    const hp = z.hp;
    run(w, 185);
    expect(z.hp).toBe(hp - 6);
    expect(z.data.hits[p.id]).toBe(2);
  });
});

describe('Ring Out', () => {
  function ready(learn = true) {
    const w = flatWorld();
    const p = makePlayer(w, 600, 280);
    const z = makeZombie(w, 625, 280, false);
    z.spawn = 0;
    z.stun = 3;
    p.data.level = 5;
    const skills = SKILL_TREES.lucha[0].skills.slice(0, learn ? 5 : 4);
    run(w, 20, p.id, press('action', { cmds: skills.map((s) => 'learn:' + s.id) }));
    expect(z.heldBy).toBe(p.id);
    return { w, p, z };
  }

  it.each([-1, 1])('locks the visible ropes on release in direction %i even if the camera moves', (dir) => {
    const { w, p, z } = ready();
    p.face = dir as -1 | 1;
    run(w, 12, p.id, press('action', { action: true }));
    const far = p.data.ropeAim.distance;
    run(w, 24, p.id, { ...emptyInput(), action: true });
    const near = p.data.ropeAim.distance;
    expect(near).toBeLessThan(far);
    expect(near).toBeGreaterThan(80);
    expect(z.heldBy).toBe(p.id);
    const view = { left: 500, right: 700, top: 0, bottom: 320 };
    run(w, 1);
    run(w, 40, p.id, { ...emptyInput(), ax: -dir, view });
    expect(p.data.ropeAim).toBeNull();
    expect(w.events.some((ev) => ev.t === 'ring' && ev.x === 600 + near * dir)).toBe(true);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
  });

  it.each([-1, 1])('loads the cords, then launches toward the player on side %i', (dir) => {
    const { w, p, z } = ready();
    p.face = dir as -1 | 1;
    run(w, 90, p.id, press('action', { action: true }));
    run(w, 1);
    for (let i = 0; i < 12 && !z.data.ringOut?.rope; i++) run(w, 1);
    const anchor = z.data.ringOut.rope.x;
    const impact = z.x;
    run(w, 8);
    expect(dir * (z.x - impact)).toBeGreaterThan(25);
    expect(z.hp).toBe(z.maxHp);
    const peak = z.x;
    // Jump during contact so the return arc must aim above the original launch.
    run(w, 5, p.id, press('jump'));
    expect((peak - z.x) * dir).toBeGreaterThan(20);
    expect(z.data.ropeSnap.x).toBe(anchor);
    expect(z.vx * dir).toBeLessThan(-600);
    expect(z.vy).toBeLessThan(-300);
    run(w, 4);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
    expect(z.data.ringOut).toBeUndefined();
    run(w, 18);
    expect(z.data.ropeSnap).toBeUndefined();
  });

  it('reaches the wide starting ropes even at zero heat', () => {
    const { w, p, z } = ready();
    run(w, 7, p.id, press('action', { action: true }));
    const distance = p.data.ropeAim.distance;
    expect(distance).toBeGreaterThan(390);
    run(w, 65);
    expect(w.events.some((ev) => ev.t === 'ring' && ev.x === 600 + distance)).toBe(true);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
  });

  it('caps a long hold at two tiles and clears aiming on damage', () => {
    const { w, p, z } = ready();
    run(w, 90, p.id, press('action', { action: true }));
    expect(p.data.ropeAim.distance).toBe(80);
    hurtPlayerFor(w, p);
    expect(p.data.ropeAim).toBeNull();
    expect(z.heldBy).toBe(0);
    expect(z.data.ringOut).toBeUndefined();
  });

  it('works from the practice spawn by throwing the closest target left', () => {
    const { world, playerId } = createGrapplerTest();
    run(world, 20, playerId, press('action'));
    const z = world.get(world.get(playerId)!.data.grab)!;
    const view = { left: 640, right: 2560, top: 0, bottom: 800 };
    run(world, 38, playerId, press('action', { ax: -1, view }));
    expect(z.vx).toBeGreaterThan(0);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
  });

  it.each([-1, 1])('rebounds from side %i and only damages on re-entry', (dir) => {
    const { w, p, z } = ready();
    const view = { left: 420, right: 780, top: -200, bottom: 340 };
    run(w, 1, p.id, press('action', { ax: dir, view }));
    for (let i = 0; i < 45 && !z.data.ringOut?.returning; i++) run(w, 1);
    expect(z.data.ringOut.returning).toBe(true);
    expect(z.hp).toBe(z.maxHp);
    expect(z.vx * dir).toBeLessThan(0);
    run(w, 8);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
    expect(z.data.ringOut).toBeUndefined();
    run(w, 50);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
  });

  it('works with a moving full-size camera and a high-heat throw', () => {
    const { w, p, z } = ready();
    p.data.heat = 100;
    p.data.heatT = 2;
    for (let i = 0; i < 65; i++) {
      const view = { left: p.x - 480, right: p.x + 480, top: -220, bottom: 320 };
      run(w, 1, p.id, i ? { ...emptyInput(), ax: -1, view } : press('action', { view }));
    }
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
    expect(z.vx).toBeLessThan(0);
  });

  it('sends an upward toss back down through the top', () => {
    const { w, p, z } = ready();
    const view = { left: 120, right: 1080, top: 40, bottom: 580 };
    run(w, 35, p.id, press('action', { up: true, view }));
    expect(z.vy).toBeGreaterThan(0);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
  });

  it.each([-1, 1])('rebounds at zero heat on a wide screen in direction %i without moving the camera', (dir) => {
    const { w, p, z } = ready();
    const view = { left: -680, right: 1880, top: -600, bottom: 600 };
    run(w, 1, p.id, press('action', { ax: dir, view }));
    for (let i = 0; i < 60 && !z.data.ringOut?.returning; i++) run(w, 1);
    expect(z.data.ringOut.returning).toBe(true);
    expect((z.x - 600) * dir).toBeGreaterThan(240);
    expect(z.hp).toBe(z.maxHp);
    expect(w.events.some((ev) => ev.t === 'ring' && ev.x === 600 + dir * 240)).toBe(true);
    run(w, 10);
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.2));
    expect(z.vx * dir).toBeLessThan(0);
  });

  it('keeps ordinary throws unchanged without the skill', () => {
    const { w, p, z } = ready(false);
    const view = { left: 0, right: 760, top: -220, bottom: 320 };
    run(w, 55, p.id, press('action', { view }));
    expect(z.hp).toBe(z.maxHp);
    expect(z.vx).toBeGreaterThan(0);
  });

  it('leaves short throws alone if terrain stops them inside the ring', () => {
    const { w, p, z } = ready();
    w.map.setTiles([[19, 4], [19, 5], [19, 6]], 1);
    run(w, 55, p.id, press('action'));
    expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.075)); // 15% wall damage at half power with zero heat
    expect(w.events.some((ev) => ev.t === 'ring')).toBe(false);
  });
});

describe('Double Trouble', () => {
  function ready() {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    const a = makeZombie(w, 220, 280, false);
    const b = makeZombie(w, 255, 280, false);
    a.spawn = b.spawn = 0;
    a.stun = b.stun = 3;
    p.data.level = 6;
    run(w, 1, p.id, { ...emptyInput(), cmds: SKILL_TREES.lucha[0].skills.map((s) => 'learn:' + s.id) });
    expect(skillState(p, 'double')).toBe('maxed');
    run(w, 20, p.id, press('action'));
    expect(a.heldBy).toBe(p.id);
    return { w, p, a, b };
  }

  function pair() {
    const state = ready();
    const { w, p, a, b } = state;
    run(w, 16, p.id, press('action', { action: true }));
    expect([a.heldBy, b.heldBy]).toEqual([p.id, p.id]);
    expect(a.x).toBeGreaterThan(b.x);
    return state;
  }

  it('allows releasing after a short second grab or continuing to aim one throw', () => {
    const short = pair();
    run(short.w, 2);
    expect([short.a.heldBy, short.b.heldBy]).toEqual([short.p.id, short.p.id]);
    expect(short.p.data.ropeAim).toBeNull();
    const { w, p, a, b } = pair();
    run(w, 30, p.id, { ...emptyInput(), action: true });
    expect(p.data.ropeAim.distance).toBeGreaterThan(80);
    run(w, 1);
    expect(a.data.ringOut.aimed).toBe(true);
    expect(b.heldBy).toBe(p.id);
  });

  it('throws on quick release with or without a second target', () => {
    const { w, p, a, b } = ready();
    run(w, 4, p.id, press('action', { action: true }));
    expect(a.heldBy).toBe(p.id);
    run(w, 1);
    expect(a.heldBy).toBe(0);
    expect(b.heldBy).toBe(0);
    const other = ready();
    other.b.x = 150;
    run(other.w, 1, other.p.id, press('action', { action: true }));
    expect(other.a.heldBy).toBe(other.p.id);
    run(other.w, 1);
    expect(other.a.heldBy).toBe(0);
  });

  it('keeps the first enemy if the intended second target escapes', () => {
    const { w, p, a, b } = ready();
    run(w, 4, p.id, press('action', { action: true }));
    b.x = 600;
    run(w, 10, p.id, { ...emptyInput(), action: true });
    run(w, 1);
    expect([a.heldBy, b.heldBy]).toEqual([p.id, 0]);
  });

  it('throws one and preserves the remaining hold timer', () => {
    const { w, p, a, b } = pair();
    const elapsed = p.data.holdT2;
    run(w, 1, p.id, press('action', { action: true }));
    run(w, 1);
    expect(a.flying).toBeGreaterThan(0);
    expect(p.data.grab).toBe(b.id);
    expect(p.data.holdT).toBeGreaterThan(elapsed);
  });

  it.each([10, 17, 25, 36])('juggles from a standstill with a keyboard follow-up after %i frames', (delay) => {
    const { w, p, a, b } = ready();
    const toss = press('action', { up: true, action: true, jump: true });
    toss.pressed.jump = true;
    run(w, delay, p.id, toss);
    expect(a.x).toBe(p.x);
    run(w, 72 - delay, p.id, press('action'));
    expect([p.data.grab, p.data.grab2]).toEqual([b.id, a.id]);
  });

  it('juggles without jumping or moving on gamepad', () => {
    const { w, p, a, b } = ready();
    run(w, 18, p.id, press('action', { up: true }));
    run(w, 54, p.id, press('action'));
    expect([p.data.grab, p.data.grab2]).toEqual([b.id, a.id]);
  });

  it('catches a falling upward toss while carrying a different enemy', () => {
    const { w, p, a, b } = ready();
    run(w, 17, p.id, press('action', { up: true, action: true }));
    expect(a.vy).toBeLessThan(0);
    run(w, 17, p.id, press('action'));
    expect(p.data.grab).toBe(b.id);
    run(w, 36, p.id, { ...emptyInput(), ax: 1 });
    expect(p.data.grab2).toBe(a.id);
    expect(a.heldBy).toBe(p.id);
  });

  it.each(['ground', 'dive', 'signature'])('handles both enemies together on a %s slam', (mode) => {
    const { w, p, a, b } = pair();
    if (mode === 'dive') run(w, 12, p.id, press('jump'));
    p.data.heat = 60;
    if (mode === 'signature') run(w, 65, p.id, press('sig'));
    else {
      run(w, 18, p.id, press('action', { down: true }));
      expect([a.heldBy, b.heldBy]).toEqual([p.id, p.id]);
      expect(p.y).toBeLessThan(280);
      const hp = a.hp;
      run(w, 20, p.id, press('action', { down: true }));
      expect(a.hp).toBeLessThan(hp);
      expect(p.onGround).toBe(true);
    }
    expect([p.data.grab, p.data.grab2, a.heldBy, b.heldBy]).toEqual([0, 0, 0, 0]);
    expect(a.hp).toBeLessThan(a.maxHp);
    expect(b.hp).toBe(a.hp);
  });

  it('ignites both held enemies without hitting either twice on impact', () => {
    const { w, p, a, b } = pair();
    p.data.heat = 100;
    p.data.heatT = 5;
    run(w, 45, p.id, press('sig'));
    for (const z of [a, b]) {
      expect(z.hp).toBe(z.maxHp - Math.round(z.maxHp * 0.4));
      expect(z.data.burn.by).toBe(p.id);
    }
  });

  it('bounces with the sole survivor even if the first enemy dies', () => {
    const { w, p, a, b } = pair();
    a.hp = 1;
    run(w, 1, p.id, press('action', { down: true }));
    expect(a.heldBy).toBe(0);
    expect([p.data.grab, p.data.grab2, b.heldBy]).toEqual([b.id, 0, p.id]);
    expect(p.vy).toBeLessThan(0);
  });

  it('tucks both enemies beneath a ceiling and keeps both when a legacy client sends swap', () => {
    const { w, p, a, b } = pair();
    w.map.setTiles([[4, 4], [5, 4], [6, 4]], 1);
    run(w, 1);
    for (const m of [a, b]) expect(m.y - m.h).toBeGreaterThanOrEqual(200);
    run(w, 1, p.id, press('swap'));
    expect([a.heldBy, b.heldBy]).toEqual([p.id, p.id]);
  });

  it('does not reach through a wall or throw into it', () => {
    const { w, p, a, b } = ready();
    p.x = 185;
    b.x = 255;
    w.map.setTiles([[5, 4], [5, 5], [5, 6]], 1);
    run(w, 1, p.id, press('action', { action: true }));
    run(w, 1);
    expect(a.heldBy).toBe(0);
    expect(a.x + a.hw).toBeLessThanOrEqual(200);
  });

  it('releases both enemies on damage', () => {
    const { w, p, a, b } = pair();
    p.data.inv = 0;
    hurtPlayerFor(w, p);
    expect([a.heldBy, b.heldBy, p.data.grab, p.data.grab2]).toEqual([0, 0, 0, 0]);
  });

  it('only releases the second hand when the skill is refunded', () => {
    const { w, p, a, b } = pair();
    run(w, 1, p.id, { ...emptyInput(), cmds: ['forget:double'] });
    expect([a.heldBy, b.heldBy, p.data.grab, p.data.grab2]).toEqual([p.id, 0, a.id, 0]);
  });

  it('does not grab an unstunned heavy enemy at low heat', () => {
    const { w, p, a, b } = ready();
    b.flags.heavy = true;
    b.stun = 0;
    run(w, 1, p.id, press('action', { action: true }));
    run(w, 1);
    expect(a.heldBy).toBe(0);
  });

  it('lets the older hold expire without dropping the other enemy', () => {
    const { w, p, a, b } = pair();
    p.data.holdT = 4;
    run(w, 1);
    expect([a.heldBy, b.heldBy, p.data.grab]).toEqual([0, p.id, b.id]);
  });
});

describe('altar edge cases', () => {
  it('F at the altar picks up a token lying at your feet instead of just looking', () => {
    const w = altarWorld();
    const a = makeAltar(w, 600, 280);
    a.data.npcT = 1e9;
    const p = makePlayer(w, 580, 280);
    const t = makeToken(w, 590, 280);
    t.vx = 0;
    run(w, 60);
    run(w, 1, p.id, press('use'));
    expect(p.data.chest).toBe(t.id);
    run(w, 1, p.id, press('use'));
    expect(a.data.tokens).toBe(1);
  });
});

import { strandedSurfaces } from '../src/game/levelcheck';
import { TEST_AREA, TEST_FIELD } from '../src/content/testField';

describe('level layout', () => {
  it('every spot in the test field can be reached and left on foot, even carrying a chest', () => {
    const map = new TileMap(TEST_FIELD);
    const start = map.markers.find((m) => m.ch === 'P')!;
    const s0 = map.surfaces.find((s) => s.floor && start.x >= s.x && start.x <= s.x + s.w && s.y === start.y)!;
    const { unreachable, trapped } = strandedSurfaces(map, s0);
    const show = (l: typeof unreachable) => l.map((s) => `${s.floor ? 'ground' : 'ledge'} x${s.x / 40}-${(s.x + s.w) / 40 - 1} y${s.y / 40}`);
    expect(show(unreachable)).toEqual([]);
    expect(show(trapped)).toEqual([]);
  });
});

describe('level layout, played', () => {
  function climb(startX: number, dir: 1 | -1, carryChest: boolean, ticks = 60 * 20) {
    const { world: w, playerId } = createGame(4, TEST_AREA);
    for (const e of w.ents) if (e.kind === 'burrow' || e.kind === 'barrel') e.gone = true;
    w.state.regions = [];
    const p = w.get(playerId)!;
    p.x = p.px = startX;
    p.y = p.py = 0;
    p.data.inv = 1e9;
    if (carryChest) {
      const c = makeChest(w, startX, 0, 0, p.id);
      p.data.chest = c.id;
      c.heldBy = p.id;
    }
    for (let i = 0; i < ticks; i++) {
      const jump = i % 20 === 0;
      const inp = { ...emptyInput(), ax: dir, jump: true };
      inp.pressed = { ...inp.pressed, jump };
      w.step(new Map([[p.id, inp]]));
      w.events.length = 0;
    }
    return p;
  }
  it('carrying a chest, you can climb out of the low middle both ways', () => {
    expect(climb(2700, -1, true).x).toBeLessThan(1500);
    expect(climb(2700, 1, true).x).toBeGreaterThan(3500);
  });
});

import { OVERWORLD } from '../src/content/overworld';

describe('the overworld', () => {
  it('every spot can be reached and left on foot, even carrying a chest', () => {
    const map = new TileMap(OVERWORLD.grid, OVERWORLD.ledges);
    const st = OVERWORLD.start!;
    const s0 = map.surfaces.find((s) => s.floor && st.x >= s.x && st.x <= s.x + s.w && s.y === st.y)!;
    expect(s0).toBeTruthy();
    const { unreachable, trapped } = strandedSurfaces(map, s0);
    const show = (l: typeof unreachable) => l.map((s) => `${s.floor ? 'ground' : s.style ?? 'ledge'} x${Math.round(s.x)}-${Math.round(s.x + s.w)} y${s.y}`);
    expect(show(unreachable)).toEqual([]);
    expect(show(trapped)).toEqual([]);
  });
});

import { BANK_SIZE, bankOf } from '../src/game/bank';
import { spikeOut } from '../src/game/spikes';
import { townAt, zones } from '../src/game/towns';

describe('the overworld game', () => {
  const fresh = () => {
    const g = createGame(21);
    run(g.world, 2);
    return { w: g.world, p: g.world.get(g.playerId)! };
  };

  it('builds the whole map from data: towns, regions, banks, adventurers, altar, scenery', () => {
    const { w, p } = fresh();
    expect(zones(w).filter((z) => z.town).map((z) => z.name)).toEqual(['Dewdrop Village', 'Crossroads Camp', 'Lookout Outpost', 'Cave Mouth']);
    expect((w.state.regions as unknown[]).length).toBe(9); // 5 outside, 4 in the cave
    const count = (k: string) => w.ents.filter((e) => e.kind === k).length;
    expect(count('bank')).toBe(3);
    expect(count('npc')).toBe(9);
    expect(count('altar')).toBe(1);
    expect(count('decor')).toBeGreaterThan(20);
    expect(townAt(w, p.x, p.y - 10)?.name).toBe('Dewdrop Village');
  });

  it('runs two minutes of random play across the map without breaking', () => {
    const { world, playerId } = createGame(5);
    const r = new Rng(77);
    let inp = emptyInput();
    for (let i = 0; i < 60 * 120; i++) {
      if (i % 15 === 0) {
        inp = emptyInput();
        inp.ax = r.pick([-1, 1, 1]);
        for (const k of ['jump', 'action', 'sig', 'dash', 'use'] as const) inp.pressed[k] = r.chance(0.3);
        inp.pressed.swap = r.chance(0.02);
        inp.action = r.chance(0.4);
        inp.down = r.chance(0.1);
        world.step(new Map([[playerId, inp]]));
      } else world.step(new Map([[playerId, { ...inp, pressed: emptyInput().pressed }]]));
      world.events.length = 0;
    }
    for (const e of world.ents) for (const v of [e.x, e.y, e.vx, e.vy]) expect(Number.isFinite(v)).toBe(true);
  });

  it("monsters won't walk into a town", () => {
    const { w, p } = fresh();
    p.x = 3000; // out of the way
    const z = makeZombie(w, 1460, 1360, false);
    z.spawn = 0;
    z.data.dir = 1;
    z.face = 1;
    run(w, 60 * 10);
    expect(townAt(w, z.x, z.y - 10)).toBeUndefined();
  });

  it('you respawn at the last town you stood in', () => {
    const { w, p } = fresh();
    p.x = p.px = 4500;
    p.y = p.py = 900;
    run(w, 90);
    expect(townAt(w, p.x, p.y - 10)?.name).toBe('Crossroads Camp');
    p.data.inv = 0;
    p.hp = 1;
    hurtPlayer(w, p, 10, 1, 0, 0, 0);
    run(w, 120);
    expect(townAt(w, p.x, p.y - 10)?.name).toBe('Crossroads Camp');
  });

  it('the bank: carry a chest to a counter to bank it, then take it out or swap keys', () => {
    const { w, p } = fresh();
    const counter = w.ents.find((e) => e.kind === 'bank' && townAt(w, e.x, e.y - 10)?.name === 'Dewdrop Village')!;
    p.x = p.px = counter.x - 20;
    p.y = p.py = counter.y;
    for (const e of w.ents) if (e.kind === 'npc') e.gone = true;
    const c = makeChest(w, p.x, p.y, 2, p.id);
    p.data.chest = c.id;
    c.heldBy = p.id;
    run(w, 2);
    run(w, 1, p.id, press('use'));
    expect(bankOf(p).chests).toEqual([2]);
    expect(w.ents.includes(c)).toBe(false);
    // take it back out
    w.step(new Map([[p.id, { ...emptyInput(), cmds: ['bank:take:0'] }]]));
    expect(bankOf(p).chests).toEqual([]);
    expect(w.ents.some((e) => e.kind === 'chest' && e.data.tier === 2)).toBe(true);
    // keys between ring and bank
    p.data.keys = [0, 1];
    w.step(new Map([[p.id, { ...emptyInput(), cmds: ['bank:keyIn:1'] }]]));
    expect(p.data.keys).toEqual([0]);
    expect(p.data.bankKeys[1]).toBe(1);
    w.step(new Map([[p.id, { ...emptyInput(), cmds: ['bank:keyOut:1'] }]]));
    expect(p.data.keys).toEqual([0, 1]);
  });

  it(`the bank holds ${BANK_SIZE} chests, and the same bank is in every town`, () => {
    const { w, p } = fresh();
    bankOf(p).chests = [0, 0, 0, 0, 0];
    const counters = w.ents.filter((e) => e.kind === 'bank');
    const far = counters.find((e) => townAt(w, e.x, e.y - 10)?.name === 'Lookout Outpost')!;
    p.x = p.px = far.x - 20;
    p.y = p.py = far.y;
    const c = makeChest(w, p.x, p.y, 1, p.id);
    p.data.chest = c.id;
    c.heldBy = p.id;
    run(w, 2);
    run(w, 1, p.id, press('use'));
    expect(bankOf(p).chests.length).toBe(BANK_SIZE);
    expect(p.data.chest).toBe(c.id); // still carrying it
  });

  it("monster types that aren't ported yet fall back to zombies instead of breaking", () => {
    const { w } = fresh();
    const hollow = (w.state.regions as { def: { id: string; types: string[] } }[]).find((r) => r.def.id === 'stone-hollow')!;
    expect(hollow.def.types).toContain('brute');
    const b = w.ents.find((e) => e.kind === 'burrow' && e.data.region === 'stone-hollow');
    if (b) {
      b.data.type = 'brute';
      b.data.state = 'open';
      b.data.spawnT = 0;
      const p = w.ents.find((e) => e.kind === 'player')!;
      p.x = b.x;
      p.y = b.y;
      p.data.inv = 1e9;
      run(w, 5);
      expect(w.ents.some((e) => e.kind === 'zombie' && e.data.burrow === b.id)).toBe(true);
    }
  });

  it('adventurers stay in their town', () => {
    const { w } = fresh();
    run(w, 60 * 30);
    for (const n of w.ents.filter((e) => e.kind === 'npc')) expect(townAt(w, n.x, n.y - 10)?.id ?? '(outside) ' + n.data.name).toBe(n.data.zone);
  });
});

describe('spikes', () => {
  it('thorns come out about half the time, each tile on its own timer', () => {
    let out = 0;
    for (let t = 0; t < 60; t += 0.05) if (spikeOut(3, 5, t) > 0.7) out++;
    expect(out / (60 / 0.05)).toBeGreaterThan(0.4);
    expect(out / (60 / 0.05)).toBeLessThan(0.6);
    expect(spikeOut(3, 5, 2.5)).not.toBe(spikeOut(4, 5, 2.5));
  });

  it('touching an extended spike wall hurts; a monster thrown into one takes extra damage', () => {
    const grid = `
..........
..........
.........^
.........^
##########
`;
    const { world: w, playerId } = createGame(3, { id: 't', name: 't', grid, start: { x: 300, y: 160 } });
    const p = w.get(playerId)!;
    p.data.inv = 0;
    // walk into the wall at a moment the bottom tile's thorns are out (give up after 10 s)
    for (let i = 0; i < 600 && spikeOut(9, 3, w.time) < 0.9; i++) run(w, 1);
    for (let i = 0; i < 40 && p.hp === 100; i++) w.step(new Map([[p.id, { ...emptyInput(), ax: 1 }]]));
    expect(p.hp).toBeLessThan(100);
  });
});

describe('throwing into crowds', () => {
  function throwInto(gap: number) {
    const w = flatWorld();
    const p = makePlayer(w, 200, 280);
    p.data.inv = 99;
    const a = makeZombie(w, 240, 280, false);
    const b = makeZombie(w, 200 + gap, 280, false);
    const c = makeZombie(w, 200 + gap + 45, 280, false);
    for (const z of [a, b, c]) {
      z.spawn = 0;
      z.data.lungeCd = 99;
      z.data.spd = 0;
    }
    run(w, 2);
    run(w, 1, p.id, press('action'));
    run(w, 20);
    run(w, 1, p.id, press('action'));
    run(w, 60);
    return { b, c };
  }
  it('a thrown monster hits an enemy standing right in front of you', () => {
    const { b } = throwInto(60);
    expect(b.hp).toBeLessThan(b.maxHp);
  });
  it('and the enemy it hits flies on into the next one (chains)', () => {
    for (const gap of [60, 110, 200]) {
      const { b, c } = throwInto(gap);
      expect(b.hp).toBeLessThan(b.maxHp);
      expect(c.hp).toBeLessThan(c.maxHp);
    }
  });
});

import { surfaceUnder } from '../src/game/levelcheck';
import { gates, hasFlag, roomAt, rooms, setFlag } from '../src/game/rooms';
import { questDefs, trackerLine } from '../src/game/quests';
import { boost } from '../src/game/gear';
import { JUMP_HEIGHT } from '../src/game/player';

describe('the cave and Elder Drip', () => {
  const fresh = () => {
    const { world: w, playerId } = createGame(31);
    const p = w.get(playerId)!;
    p.data.inv = 1e9; // nothing gets in the way of the walk-through
    return { w, p };
  };
  const at = (p: ReturnType<typeof fresh>['p'], x: number, y: number) => {
    Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0, onGround: false });
  };
  const F = (w: World, p: { id: number }) => run(w, 3, p.id, press('use'));
  const elder = (w: World) => w.ents.find((e) => e.kind === 'giver')!;
  const door = (w: World, id: string) => w.ents.find((e) => e.kind === 'door' && e.data.id === id)!;
  const stage = (w: World, p: { data: any }) => p.data.quests?.[questDefs(w)[0].id]?.stage ?? 0;
  const goTalk = (w: World, p: any) => {
    const e = elder(w);
    at(p, e.x + 40, e.y);
    run(w, 20);
    F(w, p);
  };
  const killBy = (w: World, p: any, m: any) => {
    strike(w, m, m.hp + 1, 0xffffff, 20, p.id);
    run(w, 90);
  };
  /** Carry a relic from its pedestal, out the cave door and up to the Elder. */
  const fetchRelic = (w: World, p: any, relic: string) => {
    run(w, 5);
    const r = w.ents.find((e) => e.kind === 'relic' && e.data.relic === relic && !e.gone)!;
    expect(r).toBeTruthy();
    at(p, r.x + 20, r.y);
    run(w, 30);
    F(w, p);
    expect(p.data.chest).toBe(r.id);
    const d = door(w, 'cave-mouth');
    at(p, d.x, d.y);
    run(w, 20);
    F(w, p);
    expect(roomAt(w, p.x, p.y)?.id).toBe('overworld');
    goTalk(w, p);
    expect(r.gone).toBe(true);
  };

  it('is a second room, joined to Dewdrop by a door that stays sealed until the quest opens it', () => {
    const { w, p } = fresh();
    expect(rooms(w).map((r) => `${r.id}:${r.style}`)).toEqual(['overworld:outdoor', 'cave:cave']);
    const d = door(w, 'dewdrop-cave');
    at(p, d.x, d.y);
    run(w, 20);
    F(w, p);
    expect(roomAt(w, p.x, p.y)?.id).toBe('overworld'); // sealed
    setFlag(w, 'cave-open');
    F(w, p);
    expect(roomAt(w, p.x, p.y)?.id).toBe('cave');
    run(w, 30);
    expect(p.onGround).toBe(true);
  });

  it('lets go of a grabbed monster when you go through a door', () => {
    const { w, p } = fresh();
    setFlag(w, 'cave-open');
    const d = door(w, 'dewdrop-cave');
    at(p, d.x, d.y);
    run(w, 20);
    const z = makeZombie(w, d.x + 30, d.y, false); // A heavy zombie needs heat before it can be grabbed.
    z.spawn = 0;
    run(w, 1, p.id, press('action'));
    run(w, 5);
    expect(p.data.grab).toBe(z.id);
    F(w, p);
    expect(p.data.grab).toBe(0);
    expect(z.heldBy).toBe(0);
  });

  it('opens a gate when its flag is set: the tiles go and the floor around them reshapes', () => {
    const { w } = fresh();
    const g = gates(w).find((q) => q.flag === 'gate-echo')!;
    expect(g.cells.length).toBe(6);
    const [c, r] = g.cells[0];
    const before = surfaceUnder(w.map, c * 40 + 60, r * 40)!;
    expect(before.w).toBeGreaterThan(1000);
    setFlag(w, 'gate-echo');
    run(w, 1);
    expect(g.open).toBe(true);
    expect(w.map.solid(c, r)).toBe(false);
    expect(before.w).toBeLessThan(400); // the floor run now stops at the hole
    expect(w.map.version).toBe(1);
  });

  it('plays the whole quest: bats, three relics, the Matriarch, wings and a gold key', () => {
    const { w, p } = fresh();
    expect(trackerLine(w, p)).toBe('Talk to Elder Drip in Dewdrop Village');

    goTalk(w, p);
    expect(stage(w, p)).toBe(1);
    // Bats count only in Windy Peaks.
    const elsewhere = makeBat(w, p.x, p.y - 200);
    elsewhere.data.region = 'bramble-ridge';
    killBy(w, p, elsewhere);
    expect(trackerLine(w, p)).toBe('Defeat bats in Windy Peaks (0/4)');
    for (let i = 0; i < 4; i++) {
      const b = makeBat(w, p.x, p.y - 200);
      b.data.region = 'windy-peaks';
      killBy(w, p, b);
    }
    expect(trackerLine(w, p)).toBe('Defeat bats in Windy Peaks (4/4)');
    goTalk(w, p);
    expect(stage(w, p)).toBe(2);
    expect(hasFlag(w, 'cave-open')).toBe(true);

    // Down through the door; the Echo Crystal waits on its pedestal.
    const d = door(w, 'dewdrop-cave');
    at(p, d.x, d.y);
    run(w, 20);
    F(w, p);
    expect(roomAt(w, p.x, p.y)?.id).toBe('cave');
    fetchRelic(w, p, 'crystal');
    expect(stage(w, p)).toBe(3);
    expect(hasFlag(w, 'gate-echo')).toBe(true);
    expect(p.data.keys).toEqual([1]);

    fetchRelic(w, p, 'heart');
    fetchRelic(w, p, 'feather');
    expect(stage(w, p)).toBe(5);
    expect(gates(w).every((g) => g.open)).toBe(true);
    expect(p.data.keys).toEqual([1, 1, 1]);

    // A relic lost on a knock-out reforms on its pedestal: covered by the relic tests below.
    // The Matriarch wakes when you walk into her nest.
    expect(w.ents.some((e) => e.kind === 'boss')).toBe(false);
    const nest = (w.state.zones as any[]).find((z) => z.id === 'nest');
    at(p, (nest.x0 + nest.x1) / 2, nest.y1 - 20);
    run(w, 90);
    const boss = w.ents.find((e) => e.kind === 'boss')!;
    expect(boss).toBeTruthy();
    expect(boss.data.type).toBe('matriarch');
    boss.spawn = 0;
    boss.data.hits[p.id] = 12;
    killBy(w, p, boss);
    expect(stage(w, p)).toBe(6);
    expect(trackerLine(w, p)).toBe('Return to Elder Drip');

    // Bat Wings appear in the nest: a capped jump boost.
    const spot = w.state.spots.wings;
    at(p, spot.x, spot.y);
    run(w, 60);
    expect((p.data.bag as { name: string }[]).map((i) => i.name)).toContain('Bat Wings');
    expect(boost(p, 'jump')).toBe(25);
    at(p, p.x, p.y);
    run(w, 30);
    const y0 = p.y;
    run(w, 1, p.id, press('jump'));
    let top = p.y;
    for (let i = 0; i < 60; i++) {
      run(w, 1);
      top = Math.min(top, p.y);
    }
    expect(y0 - top).toBeGreaterThan(JUMP_HEIGHT + 15);

    // Back up and report in.
    const m = door(w, 'cave-mouth');
    at(p, m.x, m.y);
    run(w, 20);
    F(w, p);
    goTalk(w, p);
    expect(stage(w, p)).toBe(7);
    expect(trackerLine(w, p)).toBe('');
    expect(p.data.bankKeys[2]).toBe(1); // the ring was full, so the gold key went to the bank
  });

  it("a relic lost on a knock-out waits 20 s, then reforms on its pedestal", () => {
    const { w, p } = fresh();
    p.data.quests = { [questDefs(w)[0].id]: { stage: 2, n: 0 } };
    run(w, 5);
    const r = w.ents.find((e) => e.kind === 'relic')!;
    at(p, r.x + 20, r.y);
    run(w, 30);
    F(w, p);
    expect(p.data.chest).toBe(r.id);
    at(p, r.data.homeX + 600, r.data.homeY);
    run(w, 30);
    p.data.inv = 0;
    hurtPlayer(w, p, 999, 1, 0, 0, 0.2);
    expect(p.data.chest).toBe(0);
    run(w, 60 * 21);
    expect(r.gone).toBe(true);
    const again = w.ents.find((e) => e.kind === 'relic' && !e.gone)!;
    expect(again).toBeTruthy();
    expect(Math.abs(again.x - r.data.homeX)).toBeLessThan(2);
  });

  it('the Matriarch leaves her nest if everyone walks away, and comes back when you return', () => {
    const { w, p } = fresh();
    p.data.quests = { [questDefs(w)[0].id]: { stage: 5, n: 0 } };
    const nest = (w.state.zones as any[]).find((z) => z.id === 'nest');
    at(p, (nest.x0 + nest.x1) / 2, nest.y1 - 20);
    run(w, 90);
    expect(w.ents.filter((e) => e.kind === 'boss').length).toBe(1);
    const m = door(w, 'cave-mouth');
    at(p, m.x, m.y);
    run(w, 60 * 22);
    expect(w.ents.filter((e) => e.kind === 'boss').length).toBe(0);
    at(p, (nest.x0 + nest.x1) / 2, nest.y1 - 20);
    run(w, 90);
    expect(w.ents.filter((e) => e.kind === 'boss').length).toBe(1);
  });

  it('a brood bat splits into two bats when it dies', () => {
    const { w, p } = fresh();
    const b = makeBat(w, p.x, p.y - 200, 'brood');
    expect(b.maxHp).toBeGreaterThan(80);
    killBy(w, p, b);
    expect(w.ents.filter((e) => e.kind === 'bat' && !e.gone && !e.data.brood).length).toBe(2);
  });

  it('every spot in the cave can be reached and left carrying a relic, once the gates are open', () => {
    const { w, p } = fresh();
    for (const f of ['cave-open', 'gate-echo', 'gate-depths', 'gate-roost']) setFlag(w, f);
    run(w, 1);
    const ds = ['dewdrop-cave', 'cave-mouth'].map((id) => door(w, id));
    const { unreachable, trapped } = strandedSurfaces(w.map, surfaceUnder(w.map, p.x, p.y)!, undefined, undefined, [[{ x: ds[0].x, y: ds[0].y }, { x: ds[1].x, y: ds[1].y }]]);
    const show = (l: typeof unreachable) => l.map((s) => `${s.floor ? 'ground' : s.style ?? 'ledge'} x${Math.round(s.x)}-${Math.round(s.x + s.w)} y${s.y}`);
    expect(show(unreachable)).toEqual([]);
    expect(show(trapped)).toEqual([]);
  });
});

import type { Area } from '../src/content/types';
import { makeBrute } from '../src/game/brute';
import { makeShieldbearer, RIP_HEAT } from '../src/game/shield';
import { golemChestTier, REBUILD, WIND } from '../src/game/golem';

describe('brutes, shieldbearers and golems', () => {
  const ARENA: Area = {
    id: 'arena',
    name: 'Arena',
    grid: '\n' + Array(7).fill('.'.repeat(60)).join('\n') + '\n' + '#'.repeat(60) + '\n' + '#'.repeat(60),
    zones: [{ id: 'arena', name: 'Arena', x0: 0, x1: 2400, y0: 0, y1: 300, calm: true, toughness: 3 }],
    start: { x: 200, y: 280 },
  };
  const arena = (objects: Area['objects'] = []) => {
    const { world: w, playerId } = createGame(12, { ...ARENA, objects });
    const p = w.get(playerId)!;
    p.data.inv = 1e9;
    run(w, 5);
    return { w, p };
  };
  const still = (m: any) => {
    m.spawn = 0;
    m.data.lungeCd = 99;
  };

  it('a brute lifts a smaller monster for a second, then throws it at you', () => {
    const { w, p } = arena();
    const b = makeBrute(w, 700, 280);
    const z = makeZombie(w, 740, 280, false);
    [b, z].forEach(still);
    z.data.spd = 0;
    run(w, 75); // it waits a second before its first grab
    expect(b.data.held).toBe(z.id);
    expect(z.heldBy).toBe(b.id);
    expect(z.y).toBeLessThan(b.y - 60); // overhead
    run(w, 70);
    expect(b.data.held).toBe(0);
    expect(z.heldBy).toBe(0);
    expect(Math.sign(z.vx || p.x - z.x)).toBe(Math.sign(p.x - b.x)); // thrown your way
    // It hurts if it lands on you.
    p.data.inv = 0;
    const hp = p.hp;
    for (let i = 0; i < 120 && p.hp === hp; i++) run(w, 1);
    expect(p.hp).toBeLessThan(hp);
  });

  it('hitting a brute during the lift makes it drop the monster', () => {
    const { w } = arena();
    const b = makeBrute(w, 700, 280);
    const z = makeZombie(w, 740, 280, false);
    [b, z].forEach(still);
    z.data.spd = 0;
    run(w, 75); // it waits a second before its first grab
    expect(b.data.held).toBe(z.id);
    run(w, 15);
    strike(w, b, 5);
    run(w, 2);
    expect(b.data.held).toBe(0);
    expect(z.heldBy).toBe(0);
    expect(z.flying).toBe(0); // dropped, not thrown
  });

  it('a shieldbearer plants its shield when you come near: a wall you can stand on that blows cannot reach past', () => {
    const { w, p } = arena();
    const m = makeShieldbearer(w, 600, 280);
    still(m);
    run(w, 60);
    const s = w.ents.find((e) => e.kind === 'shield')!;
    expect(s.data.mode).toBe('planted');
    expect(Math.sign(s.x - m.x)).toBe(-1); // between it and you
    // Walk into it: you stop at the shield.
    for (let i = 0; i < 120; i++) run(w, 1, p.id, { ...emptyInput(), ax: 1 });
    expect(p.x).toBeLessThan(s.x - s.hw);
    // Chop: the bearer behind it isn't touched.
    const hp = m.hp;
    p.data.cls = 'lucha';
    run(w, 1, p.id, press('action'));
    run(w, 20);
    expect(m.hp).toBe(hp);
    // Stand on it.
    at(p, s.x, s.y - s.h - 4);
    run(w, 30);
    expect(p.onGround).toBe(true);
    expect(p.ground?.ent).toBe(s.id);
  });

  it('go round the back and the bearer picks the shield up and turns', () => {
    const { w, p } = arena();
    const m = makeShieldbearer(w, 600, 280);
    still(m);
    run(w, 60);
    const s = w.ents.find((e) => e.kind === 'shield')!;
    expect(s.data.mode).toBe('planted');
    at(p, m.x + 160, 280);
    run(w, 10);
    expect(s.data.mode).toBe('carried');
    run(w, 80);
    expect(s.data.mode).toBe('planted');
    expect(s.x).toBeGreaterThan(m.x);
  });

  it('thrown monsters bounce off a planted shield; a thrown big one knocks it flat', () => {
    const { w, p } = arena();
    const m = makeShieldbearer(w, 600, 280);
    still(m);
    run(w, 60);
    const s = w.ents.find((e) => e.kind === 'shield')!;
    const z = makeZombie(w, s.x - 80, 260, false);
    still(z);
    fling(z, 500, -60, 1, 1.2);
    run(w, 20);
    expect(z.x).toBeLessThan(s.x);
    expect(z.vx).toBeLessThanOrEqual(0);
    expect(s.data.mode).toBe('planted');
    z.gone = true;
    run(w, 1);
    const big = makeZombie(w, s.x - 80, 260, true);
    still(big);
    fling(big, 600, -60, 1, 1.2);
    run(w, 20);
    expect(s.data.mode).toBe('flat');
    void p;
  });

  it('a luchador can rip a carried shield away and throw it; a planted one needs 50 heat', () => {
    const { w, p } = arena();
    const m = makeShieldbearer(w, 600, 280);
    still(m);
    run(w, 60);
    const s = w.ents.find((e) => e.kind === 'shield')!;
    expect(s.data.mode).toBe('planted');
    at(p, s.x - 40, 280);
    p.data.heat = 0;
    run(w, 5);
    run(w, 1, p.id, press('action'));
    run(w, 5);
    expect(p.data.grab).toBe(0); // not enough heat
    p.data.heat = RIP_HEAT + 10;
    run(w, 30);
    run(w, 1, p.id, press('action'));
    run(w, 20);
    expect(p.data.grab).toBe(s.id);
    expect(p.data.heat).toBeLessThan(RIP_HEAT);
    expect(s.data.mode).toBe('held');
    // Throw it into a zombie.
    const z = makeZombie(w, p.x + 200, 280, false);
    still(z);
    z.data.spd = 0;
    p.face = 1;
    run(w, 1, p.id, press('action'));
    run(w, 60); // Allow the shield to reach the target even after a slower rebound.
    expect(z.hp).toBeLessThan(z.maxHp);
  });

  it('a golem walks its floor, winds up a slam when you come near, and the slam throws you', () => {
    const { w, p } = arena([{ kind: 'golem', zone: 'arena', name: 'Test Golem', x: 0, y: 0 }]);
    const g = w.ents.find((e) => e.kind === 'golem')!;
    expect(g.y).toBe(280);
    expect(g.data.tx).not.toBe(g.x);
    expect(g.maxHp).toBe(Math.round(500 * 1.3));
    p.data.inv = 0;
    at(p, g.x - 200, 280);
    g.data.cool = 0;
    run(w, 2);
    expect(g.data.state).toBe('wind');
    const hp = p.hp;
    run(w, Math.ceil(WIND * 60) + 2);
    expect(p.hp).toBeLessThan(hp);
    expect(p.vy).toBeLessThan(0);
  });

  it('a golem staggers, can be boss-slammed once while down, crumbles into chests and rebuilds itself', () => {
    const { w, p } = arena([{ kind: 'golem', zone: 'arena', x: 0, y: 0 }]);
    const g = w.ents.find((e) => e.kind === 'golem')!;
    g.data.cool = 99;
    at(p, g.x - 90, 280);
    run(w, 5);
    for (let i = 0; i < 8; i++) fling(g, 100, -100, 1, 1);
    run(w, 1);
    expect(g.data.state).toBe('down');
    // Boss slam, once.
    p.face = 1;
    p.data.heat = 50;
    const hp0 = g.hp;
    run(w, 1, p.id, press('action'));
    run(w, 3);
    expect(hp0 - g.hp).toBeGreaterThan(g.maxHp * 0.05);
    expect(g.data.slammed).toBe(true);
    // Finish it off with a few hits of yours.
    for (let i = 0; i < 4; i++) strike(w, g, 1, 0xffffff, 20, p.id);
    strike(w, g, g.hp + 1, 0xffffff, 20, p.id);
    run(w, 2);
    expect(g.gone).toBe(true);
    expect(w.ents.some((e) => e.kind === 'chest' && e.data.owner === p.id)).toBe(true);
    expect(w.ents.some((e) => e.kind === 'rubble')).toBe(true);
    run(w, REBUILD * 60 + 5);
    expect(w.ents.filter((e) => e.kind === 'golem').length).toBe(1);
  });

  it('golem chests get better with region toughness', () => {
    const avg = (t: number) => {
      let s = 0;
      for (let i = 0; i < 100; i++) s += golemChestTier(t, i / 100);
      return s / 100;
    };
    expect(avg(5)).toBeGreaterThan(avg(1));
  });

  it('the overworld has a golem in Stone Hollow and a bigger one in the Old Quarry, and real brutes and shieldbearers', () => {
    const { world: w } = createGame(8);
    const gs = w.ents.filter((e) => e.kind === 'golem').map((g) => `${g.data.name}:${g.size}`);
    expect(gs).toEqual(['Stone Golem:1', 'Quarry Golem:1.2']);
    const m1 = MONSTERS.brute(w, 100, 100);
    const m2 = MONSTERS.shield(w, 100, 100);
    expect([m1.data.label, m2.data.label]).toEqual(['Brute', 'Shieldbearer']);
  });

  function at(p: any, x: number, y: number) {
    Object.assign(p, { x, y, px: x, py: y, vx: 0, vy: 0, onGround: false });
  }
});
import { MONSTERS } from '../src/game/registry';

import { canAfford, craft, recipesFor } from '../src/game/crafting';
import { boost as gearBoost, equipOf, hatOf, makeGear, wear } from '../src/game/gear';
import type { Item } from '../src/game/loot';
import { gainXp, LEVELS, levelGate, levelOf } from '../src/game/levels';
import { chestTier, DROP_CHANCE, dropChestOnKill } from '../src/game/loot';
import { GEAR_TIERS, HAT_IN_CHEST, HAT_LEVELS } from '../src/content/gear';

describe('adventurer level, gear, crafting and chest drops', () => {
  const town = () => {
    const { world: w, playerId } = createGame(14);
    const p = w.get(playerId)!;
    p.data.inv = 1e9;
    return { w, p };
  };

  it('XP builds adventurer levels; kills, bosses, quests and new places all give some', () => {
    const { w, p } = town();
    expect(levelOf(p)).toBe(1);
    expect([1, 2, 10].map(LEVELS.xpToNext)).toEqual([500, 800, 3200]);
    gainXp(w, p, 499);
    expect(levelOf(p)).toBe(1);
    gainXp(w, p, 6);
    expect(levelOf(p)).toBe(2);
    expect(p.data.xp).toBe(5);
    // A kill, by toughness.
    const before = p.data.xp;
    const z = makeZombie(w, p.x + 300, p.y);
    z.data.toughness = 3;
    strike(w, z, 999, 0xffffff, 20, p.id);
    run(w, 3);
    expect(p.data.xp - before).toBe(LEVELS.xp.kill(3));
    // Somewhere new.
    const x0 = p.data.xp;
    Object.assign(p, { x: 600, px: 600, y: 1360, py: 1360 }); // Sunny Meadow
    run(w, 40);
    expect(p.data.xp - x0).toBe(LEVELS.xp.discover);
  });

  it('requires Adventurer level to equip gear and caps the combined boosts', () => {
    const { p } = town();
    const grand = makeGear(2, 'back', 'any');
    expect(grand.level).toBe(GEAR_TIERS[2].level);
    expect(levelGate(p, grand.level).allowed).toBe(false);
    expect(wear(p, grand)).toMatch(/level/);
    expect(wear(p, makeGear(0, 'hat', 'pirate'))).toMatch(/requires/);
    p.data.level = grand.level;
    expect(wear(p, grand)).toBeNull();
    expect(gearBoost(p, 'jump')).toBe(22);
    wear(p, { type: 'hat', cls: 'lucha', slot: 'hat', level: 1, name: 'test hat', boosts: { jump: 30 } });
    expect(gearBoost(p, 'jump')).toBe(40);
    expect(Object.keys(equipOf(p)).sort()).toEqual(['back', 'lucha:hat']);
  });

  it('crafting at a workbench turns ingredients into adventure gear or class gear', () => {
    const { w, p } = town();
    const bench = w.ents.find((e) => e.kind === 'bench')!;
    const r = recipesFor(p);
    expect(r.filter((q) => q.cls === 'any').length).toBe(6); // 2 slots × 3 tiers
    expect(r.filter((q) => q.cls === 'lucha').length).toBe(19); // 5 belt slots × 3 tiers, and hat levels 2 to 5
    p.data.ing = [20, 0, 0];
    expect(craft(w, p, 0, 'ear', 'any')).toBe(false); // not at the bench
    Object.assign(p, { x: bench.x, px: bench.x, y: bench.y, py: bench.y });
    expect(craft(w, p, 0, 'ear', 'any')).toBe(true);
    expect(p.data.ing).toEqual([8, 0, 0]);
    expect(canAfford(p, GEAR_TIERS[0].cost)).toBe(false);
    expect(craft(w, p, 0, 'buckle', 'lucha')).toBe(false); // not enough left
    p.data.ing = [100, 100, 100];
    expect(craft(w, p, 1, 'buckle', 'lucha')).toBe(false);
    expect(p.data.ing).toEqual([100, 100, 100]);
    p.data.level = 5;
    // Through the command, as the menu sends it: a belt attachment for the luchador.
    run(w, 1, p.id, { ...emptyInput(), cmds: ['craft:1:buckle'] });
    const names = (p.data.bag as { name: string; cls: string; slot: string }[]).map((i) => `${i.name}/${i.cls}/${i.slot}`);
    expect(names.slice(1)).toEqual(['Plain earring/any/ear', 'Fine buckle/lucha/buckle']); // after the starter hat
    // And wear it from the bag.
    run(w, 1, p.id, { ...emptyInput(), cmds: ['gear:wear:2'] });
    expect(equipOf(p)['lucha:buckle']?.name).toBe('Fine buckle');
    // Hats: a character starts with their own class hat. The bench makes higher ranks.
    expect(hatOf(p)?.name).toBe('Canvas stripe');
    expect(hatOf(p, 'pirate')).toBeUndefined();
    p.data.level = 15;
    p.data.ing = [200, 100, 100];
    run(w, 1, p.id, { ...emptyInput(), cmds: ['craft:3:hat'] });
    const hat = (p.data.bag as Item[]).at(-1)!;
    expect([hat.name, hat.rank, hat.level, hat.look]).toEqual(['Night jaguar', 4, 15, 'lucha4']);
    expect(p.data.ing).toEqual([200 - 75, 100 - 22, 100 - 6]);
    run(w, 1, p.id, { ...emptyInput(), cmds: [`gear:wear:${(p.data.bag as Item[]).length - 1}`] });
    expect(hatOf(p)).toBe(hat);
    // Chests hold hats above level 1, higher from better chests.
    expect(HAT_IN_CHEST.flat().every((n) => n >= 2 && n <= HAT_LEVELS.length)).toBe(true);
    expect(Math.max(...HAT_IN_CHEST[0])).toBeLessThan(Math.max(...HAT_IN_CHEST[2]));
    // F at the bench opens the crafting menu for this player.
    run(w, 1, p.id, press('use'));
    expect(w.events.some((e) => e.t === 'menu' && e.menu === 'craft' && e.player === p.id)).toBe(true);
  });

  it('defeated monsters sometimes drop a chest for each player who hit them, better from tougher monsters', () => {
    const { w, p } = town();
    let drops = 0;
    for (let i = 0; i < 400; i++) {
      const z = makeZombie(w, p.x + 300, p.y, false);
      z.data.hitBy = [p.id];
      const n = w.ents.filter((e) => e.kind === 'chest').length;
      dropChestOnKill(w, z);
      drops += w.ents.filter((e) => e.kind === 'chest').length - n;
      z.gone = true;
      for (const c of w.ents) if (c.kind === 'chest') c.gone = true;
      run(w, 1);
    }
    expect(drops / 400).toBeGreaterThan(DROP_CHANCE.normal * 0.6);
    expect(drops / 400).toBeLessThan(DROP_CHANCE.normal * 1.5);
    // Nobody hit it: nothing drops.
    const z = makeZombie(w, p.x + 300, p.y, false);
    for (let i = 0; i < 50; i++) dropChestOnKill(w, z);
    expect(w.ents.some((e) => e.kind === 'chest' && !e.gone)).toBe(false);
    const avg = (t: number) => Array.from({ length: 100 }, (_, i) => chestTier(t, i / 100)).reduce((a: number, b) => a + b, 0);
    expect(avg(5)).toBeGreaterThan(avg(1));
  });

  it('every town has a workbench', () => {
    const { w } = town();
    const towns = (w.state.zones as any[]).filter((z) => z.town);
    for (const t of towns) expect(w.ents.some((b) => b.kind === 'bench' && b.x >= t.x0 && b.x < t.x1 && b.y >= t.y0 && b.y <= t.y1 + 40)).toBe(true);
  });
});

import { GUNNER, maxBalls } from '../src/game/pirate';

describe('the pirate Gunner path', () => {
  const DECK: Area = {
    id: 'deck',
    name: 'Deck',
    grid: '\n' + [...Array(3).fill('.'.repeat(60)), '..........==========..............................', ...Array(3).fill('.'.repeat(60)), '#'.repeat(60), '#'.repeat(60)].join('\n'),
    start: { x: 200, y: 280 },
  };
  const setup = (skills: string[] = []) => {
    const { world: w, playerId } = createGame(21, DECK, 'pirate');
    w.state.regions = [];
    const p = w.get(playerId)!;
    p.data.cls = 'pirate';
    p.data.inv = 1e9;
    for (const s of skills) p.data.skills[s] = 1;
    run(w, 5);
    return { w, p };
  };
  const learnAll = ['roll', 'hotshot', 'deck', 'grape', 'through', 'shadow', 'crack'];
  /** Hold the fire button for `ticks`, then let go. */
  const shoot = (w: World, p: any, ticks: number, extra: Partial<Input> = {}) => {
    for (let i = 0; i < ticks; i++) run(w, 1, p.id, { ...emptyInput(), action: true, ...extra });
    run(w, 1, p.id, { ...emptyInput(), ...extra });
  };
  const balls = (w: World) => w.ents.filter((e) => e.kind === 'ball' && !e.gone);

  it('can learn every Gunner skill with six points', () => {
    const { w, p } = setup();
    p.data.skills = {};
    run(w, 1, p.id, { ...emptyInput(), cmds: ['learn:crack'] });
    expect(p.data.skills.crack).toBeUndefined();
    p.data.level = 6;
    for (const id of ['hotshot', 'deck', 'grape', 'through', 'shadow', 'crack']) run(w, 1, p.id, { ...emptyInput(), cmds: [`learn:${id}`] });
    expect(Object.keys(p.data.skills)).toEqual(['hotshot', 'deck', 'grape', 'through', 'shadow', 'crack']);
  });

  it('Hot-Shot: some shots come out red hot and hit harder', () => {
    const { w, p } = setup(['hotshot']);
    const old = GUNNER.hotChance;
    GUNNER.hotChance = 1;
    try {
      const dmg = (hot: boolean) => {
        const { w, p } = setup(hot ? ['hotshot'] : []);
        const z = makeZombie(w, p.x + 260, p.y, false);
        z.spawn = 0;
        z.data.spd = 0;
        z.maxHp = z.hp = 1000;
        shoot(w, p, 60, { down: true }); // a low skimming shot along the ground
        run(w, 90);
        return 1000 - z.hp;
      };
      expect(dmg(true)).toBeGreaterThan(dmg(false));
      shoot(w, p, 10);
      expect(balls(w)[0].data.hot).toBe(true);
    } finally {
      GUNNER.hotChance = old;
    }
  });

  it('Deck Storage: one more ball on the field', () => {
    const plain = setup();
    expect(maxBalls(plain.p)).toBe(3);
    const { w, p } = setup(['deck']);
    expect(maxBalls(p)).toBe(4);
    for (let i = 0; i < 5; i++) {
      shoot(w, p, 40);
      for (const b of balls(w)) b.data.life = 99;
      run(w, 120);
    }
    expect(balls(w).filter((b) => b.data.owner === p.id).length).toBe(4);
  });

  it('Grape Shot: a quick tap fires the real small ball plus a fan of much weaker pellets', () => {
    const { w, p } = setup(['grape']);
    shoot(w, p, 5);
    const all = balls(w);
    const real = all.filter((b) => !b.data.grape);
    const pellets = all.filter((b) => b.data.grape);
    expect(real.length).toBe(1);
    expect(pellets.length).toBe(GUNNER.grapeCount);
    expect(pellets.every((b) => b.data.r < 10 && !b.flags.standable)).toBe(true);
    expect(new Set(pellets.map((b) => Math.round(b.vy))).size).toBe(GUNNER.grapeCount);
    expect(GUNNER.grapeDamage).toBeLessThan(0.2);
    // All the pellets together hit weaker than the one real ball.
    const damage = (pelletsOnly: boolean) => {
      const t = setup(['grape']);
      const z = makeZombie(t.w, t.p.x + 200, t.p.y, false);
      z.spawn = 0;
      z.data.spd = 0;
      z.data.lungeCd = 99;
      z.maxHp = z.hp = 1000;
      shoot(t.w, t.p, 5, { down: true });
      for (const b of balls(t.w)) if (!!b.data.grape !== pelletsOnly) b.gone = true;
      run(t.w, 60);
      return 1000 - z.hp;
    };
    const pelletDamage = damage(true);
    const ballDamage = damage(false);
    expect(ballDamage).toBeGreaterThan(0);
    expect(pelletDamage).toBeLessThan(ballDamage);
    run(w, 200);
    shoot(w, p, 60);
    const b = balls(w).filter((q) => !q.data.grape);
    expect(b.length).toBe(1);
    expect(b[0].data.r).toBeGreaterThan(20);
  });

  it('Through the Deck: ↓ + fire in the air shoots straight down through platforms and launches you up, once per jump', () => {
    const { w, p } = setup(['through', 'crack']);
    Object.assign(p, { x: 600, px: 600, y: 120, py: 120 });
    run(w, 20);
    expect(p.onGround && !p.ground?.floor).toBe(true); // on the plank
    // Standing on the plank, ↓ is still the low shot.
    shoot(w, p, 10, { down: true });
    const skim = balls(w)[0];
    expect(Math.abs(skim.vx)).toBeGreaterThan(300);
    skim.gone = true;
    run(w, 60);
    // Jump, then ↓ + fire in the air.
    run(w, 1, p.id, press('jump'));
    run(w, 8);
    expect(p.onGround).toBe(false);
    shoot(w, p, 6, { down: true });
    const b = balls(w)[0];
    expect(Math.abs(b.vx)).toBeLessThan(1);
    expect(b.vy).toBeGreaterThan(0);
    expect(p.vy).toBeLessThan(-300); // launched upward like a jump
    // A second down shot before landing gives no second launch.
    for (let i = 0; i < 40 && p.vy < 0; i++) run(w, 1);
    shoot(w, p, 6, { down: true });
    expect(p.vy).toBeGreaterThan(-100);
    expect(balls(w).filter((q) => Math.abs(q.vx) < 1).length).toBe(2);
    // The first ball dropped through the plank to the ground.
    run(w, 90);
    expect(b.y).toBe(280);
  });

  it('Shadow Shell: a weaker shadow ball follows every shot', () => {
    const { w, p } = setup(['shadow']);
    shoot(w, p, 30);
    expect(balls(w).length).toBe(1);
    run(w, Math.ceil(GUNNER.shadowDelay * 60) + 1);
    const s = balls(w).find((b) => b.data.shadow)!;
    expect(s).toBeTruthy();
    expect(s.flags.standable).toBe(false);
    expect(maxBalls(p)).toBe(3); // shadows don't count toward the limit
  });

  it('grape pellets are never red hot and get no shadows; the real ball in the middle can be both', () => {
    const old = GUNNER.hotChance;
    GUNNER.hotChance = 1;
    try {
      const { w, p } = setup(['hotshot', 'deck', 'grape', 'through', 'shadow']);
      shoot(w, p, 5);
      run(w, 30);
      const pellets = balls(w).filter((q) => q.data.grape);
      const real = balls(w).filter((q) => !q.data.grape);
      expect(pellets.length).toBe(GUNNER.grapeCount);
      expect(pellets.some((q) => q.data.hot || q.data.shadow)).toBe(false);
      expect(real.some((q) => q.data.hot)).toBe(true);
      expect(real.some((q) => q.data.shadow)).toBe(true);
    } finally {
      GUNNER.hotChance = old;
    }
  });

  it('Crack-Shot: the cannon reloads much faster', () => {
    const plain = setup();
    shoot(plain.w, plain.p, 60);
    const { w, p } = setup(['crack']);
    shoot(w, p, 60);
    expect(p.data.reloadMax).toBeCloseTo(plain.p.data.reloadMax * GUNNER.crackReload, 3);
  });

  it('all six together: a full charge with everything puts a lot on the field', () => {
    const { w, p } = setup(learnAll);
    for (let i = 0; i < 6; i++) {
      shoot(w, p, i % 2 ? 5 : 40);
      run(w, 25);
    }
    expect(balls(w).length).toBeGreaterThan(6);
  });
});

import { BALLS, CANNONEER } from '../src/game/pirate';

describe('the pirate Cannoneer path', () => {
  const FLAT: Area = {
    id: 'flat',
    name: 'Flat',
    grid: '\n' + [...Array(7).fill('.'.repeat(60)), '#'.repeat(60), '#'.repeat(60)].join('\n'),
    start: { x: 200, y: 280 },
  };
  const setup = (skills: string[]) => {
    const { world: w, playerId } = createGame(22, FLAT, 'pirate');
    w.state.regions = [];
    const p = w.get(playerId)!;
    p.data.cls = 'pirate';
    p.data.inv = 1e9;
    p.data.skills = {};
    for (const s of skills) p.data.skills[s] = 1;
    run(w, 5);
    return { w, p };
  };
  const ALL = ['roll', 'sealegs', 'wrought', 'call', 'belly', 'spikes'];
  const upTo = (id: string) => ALL.slice(0, ALL.indexOf(id) + 1);
  const shoot = (w: World, p: any, ticks: number, extra: Partial<Input> = {}) => {
    for (let i = 0; i < ticks; i++) run(w, 1, p.id, { ...emptyInput(), action: true, ...extra });
    run(w, 1, p.id, { ...emptyInput(), ...extra });
  };
  /** Fire a ball and set it resting on the ground at x. */
  const ballAt = (w: World, p: any, x: number) => {
    shoot(w, p, 60, { down: true });
    const b = w.ents.filter((e) => e.kind === 'ball' && !e.gone && !e.data.shadow).pop()!;
    Object.assign(b, { x, px: x, y: 280, py: 280, vx: 0, vy: 0 });
    b.data.life = b.data.max = 99;
    run(w, 3);
    return b;
  };
  const ride = (w: World, p: any, b: any) => {
    Object.assign(p, { x: b.x, px: b.x, y: b.y - 2 * b.data.r - 2, py: b.y - 2 * b.data.r - 2, vx: 0, vy: 0 });
    run(w, 20);
    expect(p.ground?.ent).toBe(b.id);
  };

  it('opens Cannoneer with either first-tier skill', () => {
    const { w, p } = setup([]);
    run(w, 1, p.id, { ...emptyInput(), cmds: ['learn:call'] });
    expect(p.data.skills.call).toBeUndefined();
    p.data.level = 6;
    for (const id of ALL) run(w, 1, p.id, { ...emptyInput(), cmds: [`learn:${id}`] });
    expect(Object.keys(p.data.skills)).toEqual(ALL);
  });

  it('Sea Legs: lean on the ball you ride to push it, and kick it off as you jump', () => {
    const { w, p } = setup(['sealegs']);
    const b = ballAt(w, p, 400);
    ride(w, p, b);
    for (let i = 0; i < 40; i++) run(w, 1, p.id, { ...emptyInput(), ax: 1 });
    expect(b.vx).toBeGreaterThan(200);
    expect(b.vx).toBeLessThanOrEqual(BALLS.rideMax); // ridden balls stay at a speed you can handle
    expect(p.ground?.ent).toBe(b.id); // still on top
    const before = b.vx;
    run(w, 1, p.id, { ...emptyInput(), ax: 1, pressed: { ...emptyInput().pressed, jump: true } });
    run(w, 1, p.id, { ...emptyInput(), ax: 1 });
    expect(b.vx).toBeGreaterThan(before + CANNONEER.seaLegsKick * 0.5);
    // Without the skill, leaning just walks you off.
    const plain = setup(['roll']);
    const b2 = ballAt(plain.w, plain.p, 400);
    ride(plain.w, plain.p, b2);
    for (let i = 0; i < 40; i++) run(plain.w, 1, plain.p.id, { ...emptyInput(), ax: 1 });
    expect(Math.abs(b2.vx)).toBeLessThan(50);
  });

  it('Wrought Iron: balls last longer', () => {
    const plain = setup(['roll']);
    shoot(plain.w, plain.p, 60);
    const life0 = plain.w.ents.find((e) => e.kind === 'ball')!.data.max;
    const { w, p } = setup(upTo('wrought'));
    shoot(w, p, 60);
    expect(w.ents.find((e) => e.kind === 'ball')!.data.max).toBeCloseTo(life0 * CANNONEER.wroughtLife, 3);
  });

  it('Call of Iron: holding ↑ calls rolling balls back', () => {
    const { w, p } = setup(upTo('call'));
    const b = ballAt(w, p, 600);
    b.vx = 300;
    run(w, 1);
    for (let i = 0; i < 50; i++) run(w, 1, p.id, { ...emptyInput(), up: true });
    expect(b.vx).toBeLessThan(0);
    // Holding ↑ without the skill does nothing to it.
    const plain = setup(upTo('wrought'));
    const b2 = ballAt(plain.w, plain.p, 600);
    b2.vx = 300;
    for (let i = 0; i < 50; i++) run(plain.w, 1, plain.p.id, { ...emptyInput(), up: true });
    expect(b2.vx).toBeGreaterThan(0);
  });

  it('Iron Belly: run into a ball and it bounces off the way you hit it', () => {
    const { w, p } = setup(upTo('belly'));
    const b = ballAt(w, p, p.x + 120);
    for (let i = 0; i < 40 && Math.abs(b.vx) < 100; i++) run(w, 1, p.id, { ...emptyInput(), ax: 1 });
    expect(b.vx).toBeGreaterThan(CANNONEER.bellyKick * 0.8);
  });

  it("Davy Jones' Spikes: a rolling ball skewers what it hits and ploughs it into the rest", () => {
    const { w, p } = setup(ALL);
    const b = ballAt(w, p, 300);
    expect(b.data.spikes).toBe(true);
    expect(CANNONEER.skewerCap(b.data.r)).toBe(1);
    const a = makeZombie(w, 420, 280, false);
    const c = makeZombie(w, 620, 280, false);
    const big = makeZombie(w, 900, 280, true);
    for (const z of [a, c, big]) {
      z.spawn = 0;
      z.data.spd = 0;
      z.data.lungeCd = 99;
      z.maxHp = z.hp = 500;
    }
    b.vx = 650;
    b.data.hits = [];
    for (let i = 0; i < 30 && a.heldBy !== b.id; i++) run(w, 1);
    expect(a.heldBy).toBe(b.id); // stuck on the front
    expect(Math.sign(a.x - b.x)).toBe(1);
    // It carries the first one into the second, which gets bowled over (this ball only holds one).
    for (let i = 0; i < 40 && Math.abs(c.vx) < 100; i++) run(w, 1);
    expect(c.heldBy).toBe(0);
    expect(Math.abs(c.vx)).toBeGreaterThan(100);
    expect(a.hp).toBeLessThan(500); // the skewered one takes knocks too
    // Once the ball slows down, it drops off.
    b.vx = 40;
    run(w, 3);
    expect(a.heldBy).toBe(0);
    // Big monsters are knocked away, never skewered.
    const b2 = ballAt(w, p, 760);
    b2.vx = 650;
    for (let i = 0; i < 30 && Math.abs(big.vx) < 50; i++) run(w, 1);
    expect(big.heldBy).toBe(0);
  });
});

describe('cannonballs against golems', () => {
  it('a ball rolling along the ground hits a golem, bounces back off it, and hits it again when called back', () => {
    const area: Area = {
      id: 'g',
      name: 'G',
      grid: '\n' + [...Array(7).fill('.'.repeat(60)), '#'.repeat(60), '#'.repeat(60)].join('\n'),
      zones: [{ id: 'g', name: 'G', x0: 0, x1: 2400, y0: 0, y1: 300, calm: true, toughness: 1 }],
      objects: [{ kind: 'golem', zone: 'g', x: 0, y: 0 }],
      start: { x: 200, y: 280 },
    };
    const { world: w, playerId } = createGame(23, area);
    const p = w.get(playerId)!;
    p.data.cls = 'pirate';
    p.data.inv = 1e9;
    p.data.skills = { roll: 1, sealegs: 1, wrought: 1, call: 1 };
    const g = w.ents.find((e) => e.kind === 'golem')!;
    g.data.cool = 1e9;
    g.data.rest = 1e9;
    g.x = g.data.tx = 1200;
    Object.assign(p, { x: 700, px: 700 });
    run(w, 5);
    // A low skimming shot along the ground, at the golem.
    for (let i = 0; i < 40; i++) run(w, 1, p.id, { ...emptyInput(), action: true, down: true });
    run(w, 1, p.id, { ...emptyInput(), down: true });
    const b = w.ents.find((e) => e.kind === 'ball')!;
    b.data.life = 99;
    const hp0 = g.hp;
    for (let i = 0; i < 120 && b.vx > 0; i++) run(w, 1);
    expect(g.hp).toBeLessThan(hp0); // hit, though the ball was low on the ground
    expect(b.vx).toBeLessThan(0); // and bounced back off it
    expect(b.x).toBeLessThan(g.x);
    // Call it back toward... the pirate is on the other side, so walk round and call it into the golem again.
    const hp1 = g.hp;
    Object.assign(p, { x: 1700, px: 1700 });
    run(w, 5);
    for (let i = 0; i < 180 && g.hp === hp1; i++) run(w, 1, p.id, { ...emptyInput(), up: true });
    expect(g.hp).toBeLessThan(hp1);
    expect(g.x).toBe(1200); // never shoved by a ball
  });

  it('a small ball fired from point blank at a golem bounces back toward you, not through it', () => {
    const area: Area = {
      id: 'g',
      name: 'G',
      grid: '\n' + [...Array(7).fill('.'.repeat(60)), '#'.repeat(60), '#'.repeat(60)].join('\n'),
      zones: [{ id: 'g', name: 'G', x0: 0, x1: 2400, y0: 0, y1: 300, calm: true, toughness: 1 }],
      objects: [{ kind: 'golem', zone: 'g', x: 0, y: 0 }],
      start: { x: 200, y: 280 },
    };
    const { world: w, playerId } = createGame(24, area);
    const p = w.get(playerId)!;
    p.data.cls = 'pirate';
    p.data.inv = 1e9;
    const g = w.ents.find((e) => e.kind === 'golem')!;
    g.data.cool = 1e9;
    g.data.rest = 1e9;
    g.x = g.data.tx = 1200;
    Object.assign(p, { x: 1200 - 30, px: 1200 - 30, face: 1 }); // overlapping it: the muzzle is past its middle
    run(w, 3);
    for (let i = 0; i < 3; i++) run(w, 1, p.id, { ...emptyInput(), action: true, down: true });
    run(w, 1, p.id, { ...emptyInput(), down: true });
    const b = w.ents.find((e) => e.kind === 'ball')!;
    const hp0 = g.hp;
    run(w, 20);
    expect(g.hp).toBeLessThan(hp0);
    expect(b.x).toBeLessThan(g.x);
    expect(b.vx).toBeLessThan(0);
  });
});

describe('burrow bats', () => {
  it('finish coming out of the burrow, fly off and can be hit', () => {
    const { world: w } = createGame(3);
    for (const kind of ['bat', 'swift', 'brood']) {
      // As a burrow releases a monster: an emerging timer, standing on the mound.
      const b = MONSTERS[kind](w, 3000, 1360, { id: 'test', toughness: 1, roosts: [] });
      b.spawn = 0.7;
      const y0 = b.y;
      for (let i = 0; i < 60; i++) w.step(new Map());
      expect(b.spawn, kind).toBe(0);
      expect(b.y, kind).toBeLessThan(y0 - 20); // rising toward its roost, not stuck on the mound
    }
  });
});

import { SLEEP } from '../src/sim/world';

describe('only the part of the world near a player runs', () => {
  it('the spatial grid never misses anything a full scan would find', () => {
    const { world: w, playerId } = createGame(11);
    const rng = new Rng(5);
    for (let i = 0; i < 80; i++) makeZombie(w, rng.range(0, 12000), rng.range(200, 2600), i % 4 === 0);
    for (let s = 0; s < 3; s++) w.step(new Map([[playerId, emptyInput()]]));
    for (let q = 0; q < 300; q++) {
      const x0 = rng.range(-200, 12000);
      const y0 = rng.range(-200, 2600);
      const x1 = x0 + rng.range(0, 600);
      const y1 = y0 + rng.range(0, 400);
      const overlaps = (e: (typeof w.ents)[number]) => {
        const hw = Math.max(e.hw, e.hitHw ?? 0);
        const h = Math.max(e.h, e.hitH ?? 0);
        return e.x + hw >= x0 && e.x - hw <= x1 && e.y >= y0 && e.y - h <= y1;
      };
      const got = new Set(w.near(x0, y0, x1, y1));
      for (const e of w.ents) if (overlaps(e)) expect(got.has(e)).toBe(true);
      // ...and in the world's own order.
      const list = w.near(x0, y0, x1, y1);
      for (let i = 1; i < list.length; i++) expect(w.ents.indexOf(list[i])).toBeGreaterThan(w.ents.indexOf(list[i - 1]));
    }
  });

  it('far from every player things sleep where they are, and carry on when someone comes back', () => {
    const { world: w, playerId } = createGame(3);
    const p = w.get(playerId)!;
    const far = makeZombie(w, p.x + SLEEP.x + 800, p.y - 400, false);
    far.spawn = 0;
    const near = makeZombie(w, p.x + 300, p.y - 400, false);
    near.spawn = 0;
    const inp = new Map([[playerId, emptyInput()]]);
    for (let i = 0; i < 30; i++) w.step(inp);
    // Its own clock stops while it sleeps; the one near you keeps going.
    expect(far.asleep).toBe(true);
    expect(far.age).toBe(0);
    expect(near.asleep).toBe(false);
    expect(near.age).toBeGreaterThan(0.4);
    p.x = p.px = far.x - 200;
    for (let i = 0; i < 30; i++) w.step(inp);
    expect(far.asleep).toBe(false);
    expect(far.age).toBeGreaterThan(0.4);
  });

  it('with no players at all, everything runs', () => {
    const w = flatWorld();
    const z = makeZombie(w, 600, 40, false);
    z.spawn = 0;
    for (let i = 0; i < 10; i++) w.step();
    expect(z.asleep).toBe(false);
    expect(z.age).toBeGreaterThan(0.1);
  });
});
