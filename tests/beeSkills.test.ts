import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { beeBehavior, beesOf, HIVE_RX, inRing } from '../src/game/beekeeper';
import { honeySpeed, hurtBee, sting } from '../src/game/beeSkills';
import { hurtPlayer } from '../src/game/player';
import { SKILL_TREES } from '../src/game/skills';
import { makeZombie } from '../src/game/zombie';
import { emptyInput, type Input } from '../src/sim/input';
import { World } from '../src/sim/world';

function field() {
  const { world: w, playerId } = createGame(7, {
    id: 'field', name: 'Field', start: { x: 600, y: 400 },
    grid: [...Array(10).fill('.'.repeat(80)), '#'.repeat(80)].join('\n'),
  }, 'bee');
  const p = w.get(playerId)!;
  p.data.level = 12;
  const tick = (pressed: Partial<Input['pressed']> = {}, extra: Partial<Input> = {}) =>
    w.step(new Map([[p.id, { ...emptyInput(), ...extra, pressed: { ...emptyInput().pressed, ...pressed } }]]));
  const wait = (n: number) => { for (let i = 0; i < n; i++) tick(); };
  const learn = (path: number) => tick({}, { cmds: SKILL_TREES.bee[path].skills.map(s => 'learn:' + s.id) });
  wait(3);
  tick({ action: true });
  const hive = w.get(p.data.hive)!;
  const take = () => { tick({ action: true }); return w.get(p.data.carry)!; };
  return { w, p, hive, tick, wait, learn, take };
}

it('keeps the ring anchored, can move the hive in the air, recall, pack, and anchor again', () => {
  const { w, p, hive, tick, learn, take } = field();
  learn(0);
  const b = take();
  tick({ action: true }, { down: true });
  const start = hive.x;
  p.x += HIVE_RX + 35; p.y -= 80;
  tick({ sig: true });
  expect(hive.x).toBe(p.x);
  expect(hive.y).toBeLessThan(400);
  expect(b.data.mode).toBe('plat');
  expect(inRing(hive, start + HIVE_RX * 1.34, 400)).toBe(true);
  expect(inRing(hive, hive.x + 150, 400)).toBe(false);
  tick({ sig: true }, { down: true });
  expect(b.data.mode).toBe('home');
  tick({ sig: true });
  expect(w.get(hive.id)).toBeUndefined();
  for (let i = 0; i < 90 && !p.onGround; i++) tick();
  tick({ action: true });
  expect(w.get(p.data.hive)?.data.anchorX).toBeCloseTo(p.x);
});

it('a fourth bee takes a real slot and refunding Growing the Hive stows it safely', () => {
  const { w, p, learn, tick, take } = field();
  learn(0);
  for (let i = 0; i < 3; i++) { take(); tick({ action: true }); }
  const fourth = take();
  expect(fourth.data.slot).toBe(3);
  hurtBee(w, fourth, 45);
  tick({}, { cmds: ['forget:growinghive'] });
  expect(beesOf(w, p)).toHaveLength(3);
  expect(p.data.carry).toBe(0);
  expect(p.data.slots).toHaveLength(3);
  tick({}, { cmds: ['learn:growinghive'] });
  expect(p.data.slots[3].hp).toBeCloseTo(55, 0);
});

it('Bee Lift raises the jump and limits descent only while carrying the bee', () => {
  const { p, learn, take, tick, wait } = field();
  learn(0); take();
  tick({ jump: true });
  expect(p.vy).toBeLessThan(-775);
  wait(44);
  expect(p.vy).toBeGreaterThan(0);
  expect(p.vy).toBeLessThanOrEqual(140);
  tick({ action: true }, { up: true });
  wait(4);
  expect(p.data.carry).toBe(0);
  expect(p.vy).toBeGreaterThan(200);
});

it('a guard absorbs a monster hit, returns to its post, and spends its jelly only once per deployment', () => {
  const { w, p, tick, wait, learn, take } = field();
  learn(0); learn(1);
  const b = take(); tick({ action: true }, { down: true });
  const post = b.x;
  p.data.inv = 0;
  hurtPlayer(w, p, 15, 1, 0, 0, 0); // A hazard has no monster attack to intercept.
  expect(p.hp).toBe(85);
  p.data.inv = 0;
  hurtPlayer(w, p, 35, 1, 0, 0, 0, true);
  expect(p.hp).toBe(85);
  expect(b.data.hp).toBe(65);
  wait(8);
  expect(b.x).toBeLessThan(post - 20);
  wait(15);
  expect(b.x).toBeCloseTo(post);
  expect(b.data.mode).toBe('plat');
  wait(180);
  hurtBee(w, b, 5);
  wait(235);
  expect(b.data.hp).toBe(60);
  wait(10);
  expect(b.data.hp).toBe(90);
  hurtBee(w, b, 15); wait(250);
  expect(b.data.hp).toBe(75);
});

it('two moving bees net their whole platform, including monsters outside the hive, until a bee leaves', () => {
  const { w, p, hive, learn, take, tick } = field();
  learn(0);
  const a = take(); tick({ action: true });
  const b = take(); tick({ action: true });
  const m = makeZombie(w, hive.x + 1050, 400, true);
  m.spawn = 0;
  tick(); tick();
  expect(inRing(hive, m.x, m.y)).toBe(false);
  expect(hive.data.nets[0].platform.w).toBeGreaterThan(2500);
  expect(honeySpeed(w, m)).toBe(0.5);
  m.x = a.x; m.y = 240; m.onGround = false;
  expect(honeySpeed(w, m)).toBe(1);
  p.x = b.x + 1; tick({ action: true }); tick();
  expect(hive.data.nets).toHaveLength(0);
});

it('venom refreshes without stacking or postponing the next tick', () => {
  const { w, p, learn, wait } = field();
  learn(1);
  const m = makeZombie(w, 930, 400, false); m.spawn = 0; m.stun = 10;
  sting(w, m, 1, p); wait(30); sting(w, m, 1, p); wait(30);
  expect(m.hp).toBe(m.maxHp - 4);
  wait(190);
  expect(m.hp).toBe(m.maxHp - 8);
  expect(m.data.venom).toBeUndefined();
});

it('a real throw splits on the first monster hit and the flankers rejoin without using slots', () => {
  const { w, p, learn, take, tick, wait } = field();
  learn(1);
  const b = take();
  const m = makeZombie(w, p.x + 100, 400, false);
  m.spawn = 0; m.stun = 5;
  p.vx = 180; tick({ action: true }, { ax: 1 });
  for (let i = 0; i < 30 && !w.ents.some(e => e.kind === 'swarmBee'); i++) tick();
  const flankers = w.ents.filter(e => e.kind === 'swarmBee');
  expect(flankers).toHaveLength(2);
  expect(b.data.swarmReady).toBe(false);
  expect(beesOf(w, p)).toEqual([b]);
  wait(9);
  expect(Math.abs(flankers[0].x - flankers[1].x)).toBeGreaterThan(35);
  wait(35);
  expect(w.ents.filter(e => e.kind === 'swarmBee')).toHaveLength(0);
  expect(p.data.slots).toHaveLength(3);
});

it('Dive Bomb strikes adjacent enemies when the swoop touches down', () => {
  const { w, p, learn, take, tick } = field();
  learn(1); const b = take();
  p.y = 320;
  tick({ action: true }, { down: true, ax: 1 });
  expect(b.data.mode).toBe('swoop');
  const target = makeZombie(w, b.x + (400 - b.y) + 72, 400, false);
  target.spawn = 0; target.stun = 5;
  for (let i = 0; i < 45 && !b.data.platId; i++) tick();
  expect(target.hp).toBeLessThan(target.maxHp);
  expect(target.vy).toBeLessThan(0);
  expect(w.events.some(e => e.t === 'ring' && e.r === 95)).toBe(true);
  expect(w.ents.filter(e => e.kind === 'swarmBee')).toHaveLength(0);
});

it('a swoop splits on direct contact and a second direct hit on the same launch cannot split again', () => {
  const { w, p, learn, take, tick } = field();
  learn(1);
  const b = take();
  p.y = 280;
  const first = makeZombie(w, p.x + 68, p.y + 6, false);
  first.spawn = 0;
  first.stun = 5;
  tick({ action: true }, { down: true, ax: 1 });
  for (let i = 0; i < 10 && b.data.swarmReady; i++) tick();
  expect(b.data.mode).toBe('thrown');
  const flankers = w.ents.filter(e => e.kind === 'swarmBee').map(e => e.id);
  expect(flankers).toHaveLength(2);
  const hpAfterFirstHit = b.data.hp;
  // Set up a second approaching monster on the rebound trajectory.
  const other = makeZombie(w, b.x - 44, b.y + 5, true);
  other.spawn = 0;
  other.stun = 5;
  other.vx = 550;
  tick();
  expect(b.data.hp).toBeLessThan(hpAfterFirstHit);
  expect(w.ents.filter(e => e.kind === 'swarmBee').map(e => e.id)).toEqual(flankers);
});

it('manual recall hits each crossed monster once, and a dying bee stings only the closest monster', () => {
  const { w, p, hive, learn, take, tick, wait } = field();
  learn(1);
  const b = take(); tick({ action: true }, { down: true });
  b.x = hive.x + 260; p.x = hive.x + 150;
  const m = makeZombie(w, hive.x + 130, 400, false);
  m.spawn = 0; m.stun = 5;
  tick({ sig: true }); wait(60);
  expect(b.gone).toBe(true);
  expect(b.data.returnHits).toEqual([m.id]);
  expect(m.hp).toBe(m.maxHp - Math.round(m.maxHp * 0.12));
  p.x = hive.x;
  const next = take();
  next.x = m.x; next.y = m.y; next.data.hp = 0;
  const other = makeZombie(w, m.x + 88, 400, false); other.spawn = 0;
  const before = m.hp;
  beeBehavior.update(w, next, World.DT);
  expect(next.gone).toBe(true);
  expect(m.hp).toBe(before - Math.round(m.maxHp * 0.35));
  expect(other.hp).toBe(other.maxHp);
  expect(p.data.slots[next.data.slot].down).toBe(8);
});
