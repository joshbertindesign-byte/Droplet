import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { makePlayer } from '../src/game/player';
import { makeCrate } from '../src/game/props';
import { makeZombie } from '../src/game/zombie';
import { useDoor } from '../src/game/rooms';
import { planting, borders, seatBorder, borderDepth, type Plant } from '../src/render3d/underleaf';
import { CAMERA, VIEW } from '../src/render3d/camera';
import { backland, backOf, DEPTH, solidRects } from '../src/render3d/depth';
import { below, poolBounds } from '../src/render3d/runoff';
import { TileMap } from '../src/sim/tiles';

describe('Underleaf village', () => {
  const houses = [[1640, 200], [1960, 180], [2300, 210]];
  for (const [left, width] of houses) {
    for (const x of [left, left + width / 2, left + width]) {
      it(`lands on the path after crossing the old roof at x=${x}`, () => {
        const { world, playerId } = createGame();
        const actors = [world.get(playerId)!, world.ents.find(e => e.kind === 'npc')!,
          makeZombie(world, x, 1360), makeCrate(world, x, 1360)];
        for (const actor of actors) {
          Object.assign(actor, { x, y: 1360, vx: 0, vy: -720, onGround: false, ground: null });
          let apex = actor.y;
          for (let tick = 0; tick < 90 && !actor.onGround; tick++) {
            world.move(actor);
            apex = Math.min(apex, actor.y);
          }
          expect(apex, actor.kind).toBeLessThan(1244);
          expect(actor.ground?.floor, actor.kind).toBe(true);
          expect(actor.y).toBe(1360);
        }
      });
    }
  }
  it('keeps both players on terrain and preserves the quest lock', () => {
    const { world, playerId } = createGame();
    const first = world.get(playerId)!;
    Object.assign(first, { x: 1740, y: 1200, onGround: false });
    const second = makePlayer(world, 2405, 1200);
    for (let i = 0; i < 60; i++) world.step();
    expect([first.y, second.y]).toEqual([1360,1360]);
    const door = world.ents.find(e => e.kind === 'door' && e.x === 2575)!;
    expect(door.data.needs).toBe('cave-open');
    first.x = door.x;
    useDoor(world, first, door);
    expect(first.x).toBe(2575);
  });
  it('uses the original three ground pivots and keeps the fourth house behind them', () => {
    const { world } = createGame();
    const homes = world.ents.filter(e => e.kind === 'decor' && e.data.t === 'house');
    expect(homes.map(planting)).toEqual([
      { key: 'loft', x: 1740, y: 1360, scale: .86, yaw: .18, layer: 'scenery' },
      { key: 'burrow', x: 2050, y: 1360, scale: .87, yaw: .065, layer: 'scenery' },
      { key: 'fallen', x: 2405, y: 1360, scale: .72, yaw: -.15, layer: 'scenery' },
    ]);
    expect(borders(false, () => 1360)).toContainEqual({ key: 'acorn', x: 1883, y: 1360, scale: .64, yaw: -.17, layer: 'back', tilt: 0 });
    expect(world.map.ledges.some(l => l.style === 'roof')).toBe(false);
  });
  it('stops drops on intervening platforms and clips pools to the ground', () => {
    const map = new TileMap('.....\n.....\n.###.', [{ x: 40, y: 45, w: 60 }]);
    expect(below(map, 72, 10)?.y).toBe(45);
    expect(below(map, 72, 46)?.y).toBe(80);
    const decks = solidRects({ x0: 0, x1: map.width, y0: 0, y1: map.height }, map);
    expect(poolBounds(map, decks, 72, 10, -150, 240, 80)).toBeUndefined();
    expect(poolBounds(map, decks, 72, 10, -15, 240, 80)).toEqual({ x: 100, y: 80, w: 110, z: -30, d: 50 });
  });
});


it('keeps scenery on the valley floor, its rear terrace and the elevated lookout deck', () => {
  const { world } = createGame();
  const room = world.state.rooms.find((r: { id: string }) => r.id === 'overworld');
  const decks = solidRects(room, world.map);
  const land = backland(room, world.map);
  const plants = borders(false, (x, y) => below(world.map, x, y, true)!.y);
  const at = (x: number): Plant => {
    const p = plants.find(plant => plant.x === x)!;
    expect(seatBorder(p, decks, land)).toBe(true);
    return p;
  };
  const daisy = at(5300);
  const reeds = at(5875 + 256);
  const lookout = at(7400 + 256);
  expect([daisy.y, reeds.y, lookout.y]).toEqual([1520, 1520 + DEPTH.farRow.drop, 720]);
  const spread = CAMERA.spread, distance = VIEW.D;
  try {
    VIEW.D = 1400;
    for (const value of [0, 1.2, 3]) {
      CAMERA.spread = value;
      for (const p of [daisy, lookout]) expect(-borderDepth(p.layer, p.bed)).toBeLessThan(backOf('stone'));
      const rearDepth = -borderDepth(reeds.layer, reeds.bed);
      expect(rearDepth).toBeGreaterThan(backOf('stone'));
      expect(rearDepth).toBeLessThan(1650);
    }
  } finally {
    CAMERA.spread = spread;
    VIEW.D = distance;
  }
});
