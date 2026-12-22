import { createPhysicsTest } from '../src/game/physicsTest';
import { emptyInput } from '../src/sim/input';

import { expect, it } from 'vitest';
import { collisions, fling } from '../src/game/combat';
import { makePlayer } from '../src/game/player';
import { makeCrate } from '../src/game/props';
import { TileMap } from '../src/sim/tiles';
import { World } from '../src/sim/world';

function arena() {
  const w = new World(new TileMap('##########\n..........\n..........\n..........\n##########'), 1);
  w.addSystem(collisions);
  return w;
}

function target(w: World, x: number, y = 160) {
  return w.add('zombie', x, y, { hw: 20, h: 40, hp: 100, maxHp: 100, flags: { hittable: true } });
}

it('passes a shot down a line and lets the wall send it straight back', () => {
  const w = arena();
  const a = target(w, 280), b = target(w, 320), c = target(w, 360);
  fling(a, 600, 0, 1, 1);
  w.step();
  expect(c.vx).toBeGreaterThan(450);
  expect(b.hp).toBe(60);
  for (let i = 0; i < 12; i++) w.step();
  expect(a.vx).toBeLessThan(-200);
  expect(a.hp).toBe(60);
});

it('deflects a glancing shot and conserves momentum along both axes', () => {
  const w = arena();
  const a = target(w, 100, 110), b = target(w, 135, 130);
  fling(a, 600, 0, 1, 1);
  collisions(w, World.DT);
  expect(a.vy).toBeLessThan(0);
  expect(b.vy).toBeGreaterThan(0);
  expect(a.vx + b.vx).toBeCloseTo(600);
  expect(a.vy + b.vy).toBeCloseTo(0);
});

it('a heavier crate sends a light body back without creating energy', () => {
  const w = arena();
  const a = target(w, 100), b = makeCrate(w, 140, 160);
  fling(a, 600, 0, 1, 1);
  collisions(w, World.DT);
  expect(a.vx).toBeLessThan(0);
  expect(b.vx).toBeGreaterThan(0);
  expect(a.vx ** 2 + b.mass * b.vx ** 2).toBeLessThan(600 ** 2);
});

it('ignores overlap when separating or travelling together', () => {
  const w = arena();
  const a = target(w, 100), b = target(w, 135);
  fling(a, 600, 0, 1, 1);
  for (const vx of [700, 550]) {
    b.vx = vx;
    collisions(w, World.DT);
    expect(b.hp).toBe(100);
  }
});

it('banks off a ceiling, skips off the floor and settles', () => {
  const w = arena();
  const a = target(w, 150, 82);
  fling(a, 0, -800, 2, 2);
  w.step();
  expect(a.vy).toBeGreaterThan(500);
  while (!a.impact && w.tick < 30) w.step();
  expect(a.hp).toBe(85);
  expect(a.vy).toBeLessThan(-300);
  expect(a.onGround).toBe(false);
  for (let i = 0; i < 90; i++) w.step();
  expect(a.onGround).toBe(true);
  expect(a.vy).toBe(0);
});

it('opens the practice room with a playable chain throw and stable crate stacks', () => {
  const { world, playerId } = createPhysicsTest();
  const pressA = () => {
    const input = emptyInput();
    input.pressed.action = true;
    world.step(new Map([[playerId, input]]));
  };
  const wait = (ticks: number) => {
    for (let i = 0; i < ticks; i++) world.step(new Map());
  };
  wait(90);
  expect(world.ents.filter(e => e.kind === 'crate' && e.y === 560 && e.onGround)).toHaveLength(2);
  const last = world.ents.find(e => e.kind === 'zombie' && e.x === 970)!;
  pressA();
  wait(20);
  pressA();
  wait(45);
  expect(last.hp).toBeLessThan(last.maxHp);
});

it('a throw leaves safely but hurts its owner on the return trip', () => {
  const w = arena();
  const p = makePlayer(w, 300, 160);
  p.data.inv = 0;
  const z = target(w, 320);
  z.thrower = p.id;
  z.throwerT = 2;
  fling(z, 600, 0, 1, 1);
  w.step();
  expect(p.hp).toBe(100);
  for (let i = 0; i < 18 && p.hp === 100; i++) w.step();
  expect(p.hp).toBe(86);
  expect(p.vx).toBeLessThan(0);
  expect(p.data.inv).toBeGreaterThan(0);
});

it('protects against slow contacts and repeat hits during recovery', () => {
  const w = arena();
  const p = makePlayer(w, 200, 160);
  p.data.inv = 0;
  const bat = w.add('bat', 175, 160, { hw: 16, h: 40 });
  fling(bat, 120, 0, 1, 1);
  collisions(w, World.DT);
  expect(p.hp).toBe(100);
  bat.vx = 600;
  collisions(w, World.DT);
  expect(p.hp).toBe(86);
  bat.vx = 900;
  collisions(w, World.DT);
  expect(p.hp).toBe(86);
});

it('allows flying enemies to hurt the player in the Ricochet room after spawn protection', () => {
  const { world, playerId } = createPhysicsTest();
  const p = world.get(playerId)!;
  for (let i = 0; i < 70; i++) world.step();
  const z = world.ents.find(e => e.kind === 'zombie' && e.x === 770)!;
  fling(z, -600, 0, 1, 1);
  for (let i = 0; i < 3; i++) world.step();
  expect(p.hp).toBe(86);
});

it.each([-1, 1])('a grounded crate slides less than a tile and stays put (direction %i)', dir => {
  const w = arena();
  const crate = makeCrate(w, 200, 160);
  fling(crate, dir * 400, 0, 1, 1);
  for (let i = 0; i < 12; i++) w.step();
  const distance = dir * (crate.x - 200);
  expect(distance).toBeGreaterThan(0);
  expect(distance).toBeLessThan(40);
  expect(crate.vx).toBe(0);
  const stopped = crate.x;
  for (let i = 0; i < 60; i++) w.step();
  expect(crate.x).toBe(stopped);
});

it('keeps horizontal speed through a crate throw and its first floor bounce', () => {
  const w = arena();
  const crate = makeCrate(w, 100, 140);
  fling(crate, 400, 300, 1, 1);
  for (let i = 0; i < 6; i++) w.step();
  expect(crate.vy).toBeLessThan(0);
  expect(crate.vx).toBe(400);
});
