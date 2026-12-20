import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { makePlayer } from '../src/game/player';
import { makeCrate } from '../src/game/props';
import { makeZombie } from '../src/game/zombie';
import { emptyInput, type Input } from '../src/sim/input';
import { Rng } from '../src/sim/math';
import { TileMap } from '../src/sim/tiles';
import { World } from '../src/sim/world';
import { collisions } from '../src/game/combat';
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
    const { world, playerId } = createGame(seed);
    const r = new Rng(seed * 31);
    let inp = emptyInput();
    for (let i = 0; i < ticks; i++) {
      if (i % 15 === 0) {
        inp = emptyInput();
        inp.ax = r.pick([-1, 0, 1]);
        inp.up = r.chance(0.15);
        inp.down = r.chance(0.15);
        for (const k of ['jump', 'action', 'sig', 'dash'] as const) inp.pressed[k] = r.chance(0.35);
        inp.jump = inp.pressed.jump;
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
    const { world } = createGame(5);
    const t0 = performance.now();
    for (let i = 0; i < 3000; i++) {
      world.step();
      world.events.length = 0;
    }
    const msPerTick = (performance.now() - t0) / 3000;
    expect(msPerTick).toBeLessThan(1);
  });
});
