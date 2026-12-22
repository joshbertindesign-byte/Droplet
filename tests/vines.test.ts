import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { hurtPlayer, makePlayer, playerBehavior } from '../src/game/player';
import { emptyInput, type Input } from '../src/sim/input';
import { World } from '../src/sim/world';

// Use the real stitched terrain and player movement without nearby AI or combat.
function route(cls = 'lucha', index = 1) {
  const w = new World(createGame().world.map, 1);
  w.setBehavior('player', playerBehavior);
  const ledge = w.map.ledges.filter(l => l.vine)[index];
  const x = ledge.x + ledge.w / 2;
  const p = makePlayer(w, x + 9, ledge.y + ledge.vine! + 22, cls);
  const step = (input: Partial<Input> = {}) => w.step(new Map([[p.id, { ...emptyInput(), ...input }]]));
  step();
  expect(p.onGround).toBe(true);
  return { w, p, step, ledge, x };
}

const up = { up: true, jump: true, pressed: { ...emptyInput().pressed, jump: true } };

it.each(['lucha', 'pirate', 'bee'])('%s can climb every vine, hang and resume onto the island', cls => {
  const count = createGame().world.map.ledges.filter(l => l.vine).length;
  for (let i=0; i<count; i++) {
    const { p, step, ledge, x } = route(cls, i);
    step(up);
    expect(p.data.vine).toBe(ledge.id);
    for (let t=0; t<20; t++) step({ up: true });
    const y = p.y;
    for (let t=0; t<12; t++) step();
    expect(p.y).toBe(y);
    expect(p.x).toBe(x);
    step(up);
    for (let t=0; t<125; t++) step({ up: true });
    expect(p.data.vine).toBeFalsy();
    expect(p.ground).toBe(ledge);
    expect(p.y).toBe(ledge.y);
  }
});

it('lets go on down or sideways input and allows a jump off', () => {
  for (const input of [{ down: true }, { ax: 1 }, { ...up, up: false }]) {
    const { p, step } = route();
    for (let i=0; i<30; i++) step({ up: true });
    step();
    step(input);
    expect(p.data.vine).toBeFalsy();
    expect('jump' in input ? p.vy < 0 : p.vy > 0).toBe(true);
  }
});

it('releases on damage and leaves Up as jump outside reach', () => {
  const { w, p, step } = route();
  p.x += 35;
  step(up);
  expect(p.data.vine).toBeFalsy();
  expect(p.vy).toBeLessThan(-200);
  p.x -= 35;
  step({ up: true });
  expect(p.data.vine).toBeTruthy();
  p.data.inv = 0;
  hurtPlayer(w,p,1,1,100,100,.2);
  step({ up: true });
  expect(p.data.vine).toBeFalsy();
  expect(p.vx).toBeGreaterThan(0);
});
