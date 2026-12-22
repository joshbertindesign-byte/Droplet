import { expect, it } from 'vitest';
import { Texture } from 'three';
import { paintedLog } from '../src/basin/paintedLog.js';
import { createGame } from '../src/game';
import { zones } from '../src/game/towns';
import { fling } from '../src/game/combat';
import { makeCrate } from '../src/game/props';
import { moveEntity, REBOUND } from '../src/sim/physics';
import { TILE_TYPES, TS } from '../src/sim/tiles';
import { World } from '../src/sim/world';

it('puts supported log steps in every combat area and keeps towns clear', () => {
  const { world } = createGame(12);
  const { map } = world;
  const log = TILE_TYPES['|'].id;
  for (const zone of zones(world)) {
    let count = 0;
    for (let r = Math.ceil(zone.y0 / TS); r < zone.y1 / TS; r++) {
      for (let c = Math.ceil(zone.x0 / TS); c < zone.x1 / TS; c++) {
        if (map.tile(c, r) !== log || map.tile(c, r + 1) === log) continue;
        const start = c;
        while (map.tile(c, r) === log) {
          const supported = map.solid(c, r + 1) || map.ledges.some(l =>
            l.y === (r + 1) * TS && l.x <= c * TS && l.x + l.w >= (c + 1) * TS);
          expect(supported, zone.name).toBe(true);
          c++;
        }
        checkWall(world, start * TS, (r + 1) * TS, c - start);
        count++;
      }
    }
    expect(count > 0, zone.name).toBe(!zone.town);
  }
});

function checkWall(world: World, left: number, base: number, width: number) {
  const { map } = world;
  const log = TILE_TYPES['|'].id;
  let previous = base;
  for (let c = left / TS; c < left / TS + width; c++) {
    let r = base / TS;
    while (map.tile(c, r - 1) === log) r--;
    expect(r * TS).toBeLessThan(base);
    expect(map.groundSurface(c, r)?.y).toBe(r * TS);
    expect(Math.abs(r * TS - previous)).toBeLessThanOrEqual(80);
    previous = r * TS;
  }
  expect(base - previous).toBeLessThanOrEqual(80);
  for (const dir of [1, -1]) {
    const face = dir === 1 ? left : left + width * TS;
    const crate = makeCrate(world, face - dir * 21, base - 10);
    fling(crate, dir * 600, 0, 1, 1);
    moveEntity(crate, map, [], World.DT);
    expect(crate.wallTile).toBe(log);
    expect(crate.vx).toBeCloseTo(-dir * 600 * REBOUND.hard);
  }
}

it.each([1, 2, 3, 4, 5])('has one flat cut face on a %i-tile painted log', tiles => {
  const bark = new Texture();
  const post = paintedLog(tiles * TS, tiles % 3, bark);
  const { geometry, material } = post;
  expect(material[0].map).toBe(bark);
  const pos = geometry.attributes.position;
  const indices = geometry.index!;
  let area = 0;
  for (let i = 0; i < indices.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map(j => indices.getX(j));
    if ([a, b, c].some(j => pos.getY(j) !== 0)) continue;
    const abX = pos.getX(b) - pos.getX(a), abZ = pos.getZ(b) - pos.getZ(a);
    const acX = pos.getX(c) - pos.getX(a), acZ = pos.getZ(c) - pos.getZ(a);
    area += Math.abs(abX * acZ - abZ * acX) / 2;
  }
  // One full-width twelve-sided disk. The bevel is paint.
  expect(geometry.parameters.radialSegments).toBe(12);
  expect(geometry.parameters.heightSegments).toBe(1);
  expect(indices.count / 3).toBe(48);
  // One open wrap and two flat sprigs share a single cutout material.
  expect(post.children).toHaveLength(1);
  const trim = post.children[0] as import('three').Mesh;
  expect(trim.geometry.index!.count / 3).toBe(28);
  expect(trim.geometry.attributes.uv.count).toBe(trim.geometry.attributes.position.count);
  expect(area).toBeCloseTo(6 * (TS / 2) ** 2 * Math.sin(Math.PI / 6), 2);
});
