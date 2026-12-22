import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { decodeCharacter, encodeCharacter, restoreCharacter } from '../src/game/character';
import { makeHat, wear } from '../src/game/gear';
import { pointsLeft } from '../src/game/skills';
import { makeChest } from '../src/game/loot';
import { emptyInput } from '../src/sim/input';

it('restores permanent progression, checkpoint, pending gear and equipped bag identity', () => {
  const game = createGame(22, undefined, 'pirate');
  const p = game.world.get(game.playerId)!;
  const hat = makeHat('pirate', 2);
  const chest = makeChest(game.world, p.x, p.y, 1, p.id);
  chest.heldBy = p.id;
  Object.assign(p.data, { level: 5, xp: 87, skills: { deck: 1, through: 1, crack: 1 }, bank: { chests: [2] },
    bankKeys: [2, 0, 1], keys: [1], ing: [12, 6, 1], seen: { meadow: true }, quests: { elder: { stage: 2, n: 1 } },
    chest: chest.id, spawnX: p.x + 10 });
  game.world.add('item', p.x, p.y, { data: { owner: p.id, item: hat } });
  game.world.state.flags = { 'gate-roost': true };
  p.data.bag.push(hat);
  wear(p, hat);
  const raw = encodeCharacter(game, 22);
  const next = createGame(22, undefined, 'pirate');
  restoreCharacter(next, decodeCharacter(raw));
  const q = next.world.get(next.playerId)!;
  expect(encodeCharacter(next, 22)).toEqual(raw);
  expect(pointsLeft(q)).toBe(2);
  expect(q.x).toBe(p.data.spawnX);
  expect(q.data.equip['pirate:hat']).toBe(q.data.bag[1]);
  expect(next.world.get(q.data.chest)?.heldBy).toBe(q.id);
  expect(() => decodeCharacter(raw.replace('"version":1', '"version":2'))).toThrow();
});

it.each(['pirate', 'bee', 'lucha'])('%s hat timer bonus applies only while worn', cls => {
  const { world, playerId } = createGame(8, undefined, cls);
  const p = world.get(playerId)!;
  p.data.level = 20;
  const timer = () => cls === 'pirate' ? p.data.reload : cls === 'bee' ? p.data.slots[0].down : p.data.heatT;
  p.data.reload = p.data.heatT = p.data.slots[0].down = 1.6;
  const hat = makeHat(cls, 5);
  p.data.bag.push(hat);
  const tick = (cmd: string) => world.step(new Map([[p.id, { ...emptyInput(), cmds: [cmd] }]]));
  tick('gear:wear:1');
  const boosted = timer();
  expect(1.6 - boosted).toBeCloseTo((cls === 'lucha' ? 1.6 / 2.6 : 1.2) / 60, 7);
  tick('gear:off:' + cls + ':hat');
  expect(boosted - timer()).toBeCloseTo(1 / 60, 7);
});
