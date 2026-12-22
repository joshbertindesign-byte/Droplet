import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';
import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { arenaBorders } from '../src/game/regions';
import { ArenaFlags, flagPlacements } from '../src/render3d/arenaFlags';

it('anchors the inward-facing pennants to their arena floors and clears cliff faces', () => {
  const { world } = createGame();
  const borders = arenaBorders(world);
  const placements = flagPlacements(world);
  expect(placements).toHaveLength(18);
  expect(placements.find(p => p.x === 1520)?.dir).toBe(-1);
  expect(placements.find(p => p.x === 2720)?.dir).toBe(1);
  expect(placements.find(p => p.name === 'Echo Cavern' && p.dir < 0)?.x).toBe(11942);
  for (const [i, p] of placements.entries()) {
    expect(p.y).toBe(borders[i].y);
    expect([0, 18]).toContain(Math.abs(p.x - borders[i].x));
  }
});

it('shares the pennant mesh and atlas while animating the cloth independently', () => {
  const { world } = createGame();
  const g = new BufferGeometry();
  g.morphAttributes.position = [0, 1].map(() => new Float32BufferAttribute([0, 0, 0], 3));
  const source = new Mesh(g);
  const flags = new ArenaFlags(world, source);
  const posts = flags.group.children as Mesh[];
  flags.update(.3);
  const before = posts[0].morphTargetInfluences!.slice();
  flags.update(1.5);
  expect(posts[0].morphTargetInfluences).not.toEqual(before);
  expect(posts[0].morphTargetInfluences).not.toEqual(posts[1].morphTargetInfluences);
  for (const [i, marker] of flagPlacements(world).entries()) {
    const post = posts[i];
    expect(post.geometry).toBe(source.geometry);
    expect(post.material).toBe(source.material);
    expect(post.position.toArray()).toEqual([marker.x, -marker.y, -12]);
    expect(post.scale.x).toBe(marker.dir);
  }
});
