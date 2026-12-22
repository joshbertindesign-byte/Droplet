import { expect, it } from 'vitest';
import { createGame } from '../src/game/index';
import { makeGear } from '../src/game/gear';
import { MENUS } from '../src/render/menus';
import '../src/render/gearmenus';

function player() {
  const { world, playerId } = createGame();
  const p = world.get(playerId)!;
  Object.assign(p.data, { cls: 'pirate', keys: [], bankKeys: [0, 0, 0], bag: [], ing: [0, 0, 0] });
  return p;
}

it('stacks only carried items and keeps bag indices independent of stack count', () => {
  const p = player();
  expect(MENUS.gear.rows(p)).toEqual([]);
  p.data.keys = [2, 2];
  p.data.bankKeys = [1, 0, 0];
  p.data.ing = [0, 5, 0];
  const hat = makeGear(0, 'hat', 'pirate');
  p.data.bag = [hat];
  const rows = MENUS.gear.rows(p);
  expect(rows.map((r) => r.model)).toEqual(['key2', 'pickup1', 'pirate1']); // a hat shows itself
  expect(rows[0].count).toBe(2);
  expect(rows[2].cmd).toBe('gear:wear:0');
  p.data.equip = { 'pirate:hat': hat };
  expect(MENUS.gear.rows(p)[2].cmd).toBe('gear:off:pirate:hat');
});

it('enables workbench commands only for affordable recipes', () => {
  const p = player();
  expect(MENUS.craft.rows(p).some((r) => r.cmd)).toBe(false);
  p.data.ing = [12, 0, 0];
  let rows = MENUS.craft.rows(p);
  expect(rows.find((r) => r.slot === 'back')?.cmd).toBe('craft:0:back:any');
  expect(rows.filter((r) => r.tier === 1).some((r) => r.cmd)).toBe(false);
  // Hats are on their own ladder: the bench makes levels 2 to 5 (everyone starts with level 1).
  expect(rows.filter((r) => r.slot === 'hat').map((r) => r.tier)).toEqual([1, 2, 3, 4]);
  expect(rows.find((r) => r.slot === 'hat')?.cmd).toBeUndefined();
  p.data.ing = [20, 4, 0];
  expect(MENUS.craft.rows(p).find(r => r.slot === 'hat')?.cmd).toBeUndefined();
  p.data.level = 5;
  rows = MENUS.craft.rows(p);
  expect(rows.find((r) => r.slot === 'hat')?.cmd).toBe('craft:1:hat');
  expect(rows.filter((r) => r.slot === 'hat').map((r) => r.model)).toEqual(['pirate2', 'pirate3', 'pirate4', 'pirate5']);
});

it('keeps bank shelf actions tied to chest and key positions', () => {
  const p = player();
  p.data.bank = { chests: [2, 0] };
  p.data.keys = [1, 1];
  p.data.bankKeys = [0, 0, 1];
  expect(MENUS.bank.rows(p).map((r) => r.cmd)).toEqual([
    'bank:take:0',
    'bank:take:1',
    'bank:keyIn:0',
    'bank:keyIn:1',
    undefined,
    undefined,
    'bank:keyOut:2',
  ]);
  p.data.keys.push(0);
  expect(MENUS.bank.rows(p).at(-1)?.cmd).toBeUndefined();
});
