import { expect, it, vi } from 'vitest';
import { createGrapplerTest } from '../src/game/grapplerTest';
import { credit, hurtPlayer, power } from '../src/game/player';
import { makeCrate } from '../src/game/props';
import { isBigStar, starBurst } from '../src/game/showstopper';
import { emptyInput } from '../src/sim/input';

function practice() {
  const { world: w, playerId } = createGrapplerTest('showstopper');
  const p = w.get(playerId)!;
  const wait = (n: number) => {
    for (let i = 0; i < n; i++) w.step(new Map([[p.id, emptyInput()]]));
  };
  const action = (down = false) => {
    const input = emptyInput();
    input.pressed.action = true;
    input.down = down;
    w.step(new Map([[p.id, input]]));
  };
  wait(2);
  const monsters = w.ents.filter(e => e.kind === 'zombie');
  return { w, p, wait, action, monsters };
}

it('holds full heat for four seconds and scales damage only above half heat', () => {
  const { p, wait } = practice();
  p.data.heat = 50;
  expect(isBigStar(p)).toBe(false);
  expect(power(p)).toBe(1);
  credit(p, 50);
  expect(power(p)).toBeCloseTo(1.68);
  wait(235);
  expect(p.data.heat).toBe(100);
  wait(10);
  expect(p.data.heat).toBeLessThan(100);
});

it.each(['crate', 'monster'])('grabs a distant %s without Grappler', kind => {
  const { w, p, action, monsters } = practice();
  p.x = 1335;
  const m = kind === 'crate' ? makeCrate(w, 1460, 640) : monsters.find(e => e.x === 1468)!;
  expect(p.data.skills.dashgrab).toBeFalsy();
  action();
  expect(m.heldBy).toBe(p.id);
});

it('launches a delayed echo', () => {
  const { w, p, wait, action } = practice();
  action();
  wait(20);
  const m = w.get(p.data.grab)!;
  vi.spyOn(w.rng, 'chance').mockReturnValue(true);
  action();
  const echo = w.ents.find(e => e.kind === 'shadowThrow')!;
  expect(echo.data.source).toBe(m.id);
  expect(echo.data.launched).toBeFalsy();
  const x = echo.x;
  wait(12);
  expect(echo.x).toBeGreaterThan(x);
  wait(360);
  expect(w.ents.some(e => e.kind === 'shadowThrow')).toBe(false);
});

it('Turn Heel redirects a full hit without knockback or dropping the monster', () => {
  const { w, p, action, wait } = practice();
  action();
  wait(20);
  const m = w.get(p.data.grab)!;
  const hp = m.hp;
  p.data.inv = 0;
  hurtPlayer(w, p, 9, 1, 300, 350, 0.3);
  hurtPlayer(w, p, 9, 1, 300, 350, 0.3);
  expect(m.hp).toBe(hp - 9);
  expect(p.hp).toBe(p.maxHp);
  expect(p.vx).toBe(0);
  expect(p.data.grab).toBe(m.id);
  expect(m.data.hitBy).toContain(p.id);
});

it('a fatal shield hit leaves the second monster in hand with its timer intact', () => {
  const { w, p, monsters: [front, back] } = practice();
  Object.assign(p.data, { grab: front.id, grab2: back.id, holdT2: 1, inv: 0, skills: { heel: 1, double: 1 } });
  front.heldBy = back.heldBy = p.id;
  front.hp = 2;
  hurtPlayer(w, p, 10, 1, 300, 350, 0.3);
  expect(p.hp).toBe(p.maxHp);
  expect(front.heldBy).toBe(0);
  expect(p.data.grab).toBe(back.id);
  expect(p.data.holdT).toBe(1);
  expect(back.hp).toBe(back.maxHp);
});

it.each(['crate', 'unlearned'])('preserves normal damage and drop behavior for %s', kind => {
  const { w, p, monsters } = practice();
  const m = kind === 'crate' ? makeCrate(w, p.x, p.y) : monsters[0];
  if (kind === 'unlearned') delete p.data.skills.heel;
  p.data.grab = m.id;
  m.heldBy = p.id;
  p.data.inv = 0;
  hurtPlayer(w, p, 8, 1, 300, 350, 0.3);
  expect(p.hp).toBe(p.maxHp - 8);
  expect(m.heldBy).toBe(0);
});

it('scatters ten stars on slam', () => {
  const { w, wait, action } = practice();
  action();
  wait(20);
  action(true);
  expect(w.ents.filter(e => e.kind === 'powerStar')).toHaveLength(10);
});

it('bursts once per throw even when Shadow Box misses', () => {
  const { w, wait, action } = practice();
  action();
  wait(20);
  vi.spyOn(w.rng, 'chance').mockReturnValue(false);
  const add = vi.spyOn(w, 'add');
  action();
  wait(100);
  expect(add.mock.calls.filter(([kind]) => kind === 'powerStar')).toHaveLength(10);
  expect(add.mock.calls.some(([kind]) => kind === 'shadowThrow')).toBe(false);
});

it('a single star deals one point and disappears', () => {
  const { w, p, wait, monsters: [source, target] } = practice();
  target.x = source.x + 95;
  starBurst(w, source, p.id);
  wait(30);
  expect(target.hp).toBe(target.maxHp - 1);
  expect(w.ents.some(e => e.kind === 'powerStar')).toBe(false);
});
