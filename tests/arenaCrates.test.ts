import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { fling } from '../src/game/combat';
import { zoneAt, zones } from '../src/game/towns';
import { emptyInput } from '../src/sim/input';

it('puts supported crates in every combat zone and none in towns', () => {
  const { world: w } = createGame();
  const crates = w.ents.filter(e => e.kind === 'crate');
  expect(crates).toHaveLength(28);
  for (const c of crates) {
    const home = zoneAt(w, c.x, c.y - c.h / 2);
    expect(home).toBeDefined();
    expect(home?.town).toBeFalsy();
    expect(c.data.home.zone).toBe(home);
    const { x, y } = c;
    w.move(c);
    expect([c.x, c.y, c.onGround], home?.name).toEqual([x, y, true]);
  }
  for (const zone of zones(w).filter(z => !z.town))
    expect(crates.some(c => c.data.home.zone === zone), zone.name).toBe(true);
});

it('breaks a carried crate on entering town and replaces it once even while away', () => {
  const { world: w, playerId } = createGame();
  const p = w.get(playerId)!;
  const c = w.ents.find(e => e.kind === 'crate' && e.x === 1340)!;
  const { x, y } = c;
  Object.assign(p, { x: x - 45, y, face: 1 });
  const input = emptyInput();
  input.pressed.action = true;
  w.step(new Map([[p.id, input]]));
  expect(p.data.grab).toBe(c.id);
  p.x = 1530;
  w.step(new Map());
  expect(w.get(c.id)).toBeUndefined();
  expect(p.data.grab).toBe(0);
  const atHome = () => w.ents.filter(e => e.kind === 'crate' && e.x === x && e.y === y);
  p.x = 6000;
  for (let i = 0; i < 179; i++) w.step();
  expect(atHome()).toHaveLength(0);
  w.step();
  expect(atHome()).toHaveLength(1);
  expect(atHome()[0].heldBy).toBe(0);
  expect(atHome()[0].data.home.zone.id).toBe('sunny-meadow');
  for (let i = 0; i < 185; i++) w.step();
  expect(atHome()).toHaveLength(1);
});

it('breaks on crossing directly into a neighboring combat zone or falling out of the peaks', () => {
  const { world: w, playerId } = createGame();
  const p = w.get(playerId)!;
  const crate = w.ents.find(e => e.kind === 'crate' && e.x === 6840)!;
  const high = w.ents.find(e => e.kind === 'crate' && e.x === 6120)!;
  Object.assign(p, { x: 6700, y: 1520 });
  crate.x = 7038;
  fling(crate, 500, 0, 1, 1);
  high.y = 779;
  fling(high, 0, 300, 1, 1);
  w.step();
  expect(w.get(crate.id)).toBeUndefined();
  expect(w.get(high.id)).toBeUndefined();
});
