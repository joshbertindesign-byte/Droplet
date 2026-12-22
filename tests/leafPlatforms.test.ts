import { expect, it } from 'vitest';
import { createGame } from '../src/game';
import { leafGeometry, stemRoot } from '../src/render3d/leafPlatforms';
import { TileMap } from '../src/sim/tiles';

it('grows every non-island platform from solid terrain behind the player', () => {
  const { world: { map } } = createGame();
  for (const l of map.ledges) {
    const { blades, stems } = leafGeometry(map, [l]);
    if (l.style === 'island') {
      expect(stems.attributes.position.count).toBe(0);
      if (!l.vine) expect(blades.attributes.position.count).toBe(0);
      else {
        // Vines share the painted blade batch but have no supporting stalk.
        blades.computeBoundingBox();
        const box = blades.boundingBox!;
        const pos = blades.attributes.position;
        // Even the rear strand must clear the deepest Reach island face.
        for (let i = 0; i < pos.count; i++) {
          if (pos.getY(i) >= -l.y - 47) expect(pos.getZ(i)).toBeGreaterThan(31);
        }
        expect(box.max.y).toBeGreaterThanOrEqual(-l.y);
        expect(box.max.y).toBeLessThan(-l.y + 5);
        expect(box.min.y).toBeLessThanOrEqual(-l.y - l.vine);
        expect(box.min.x).toBeLessThan(l.x + l.w/2);
        expect(box.max.x).toBeGreaterThan(l.x + l.w/2);
        expect(blades.attributes.uv.array.every(v => v > 0 && v < 1)).toBe(true);
      }
      continue;
    }
    const root = stemRoot(map, l)!;
    expect(root.z).toBeLessThan(0);
    expect(-root.y).toBeGreaterThan(l.y);
    for (const g of [blades, stems]) {
      expect(g.attributes.position.array.every(Number.isFinite)).toBe(true);
      expect(g.attributes.normal.array.every(Number.isFinite)).toBe(true);
      expect(g.attributes.uv.count).toBe(g.attributes.position.count);
      expect(g.attributes.uv.array.every(v => v > 0 && v < 1)).toBe(true);
      g.computeBoundingBox();
    }
    expect(blades.boundingBox!.min.x).toBe(l.x);
    expect(blades.boundingBox!.max.x).toBe(l.x + l.w);
    expect(stems.boundingBox!.min.y).toBe(root.y);
  }
});

it('ignores lower platforms and sets taller stems farther back', () => {
  const map = new TileMap('....\n....\n....\n....\n####', [{x:10,y:20,w:120},{x:10,y:110,w:120}]);
  const [high, low] = map.ledges.map(l => stemRoot(map,l)!);
  expect(high.y).toBe(-160);
  expect(high.y).toBe(low.y);
  expect(high.z).toBeLessThan(low.z);
});

it('triggers once on landing and keeps the collision surface fixed', () => {
  const { world, playerId } = createGame();
  const player = world.get(playerId)!;
  const leaf = world.map.ledges.find(l => l.x === 1240)!;
  Object.assign(player, { x: leaf.x + leaf.w/2, y: leaf.y - 55, onGround: false });
  const hits = [];
  for (let i = 0; i < 50; i++) {
    world.events.length = 0;
    world.step();
    hits.push(...world.events.filter(e => e.t === 'leaf'));
  }
  expect(hits).toHaveLength(1);
  expect(hits[0].surface).toBe(leaf.id);
  expect(player.y).toBe(leaf.y);
});

it('flexes only the touched leaf, sprays four beads and returns to rest', () => {
  const map = new TileMap('....\n....\n....\n....\n####', [{x:10,y:20,w:120},{x:10,y:110,w:120}]);
  const [a,b] = map.ledges;
  const motion = leafGeometry(map, map.ledges);
  const rest = motion.blades.attributes.position.array.slice();
  const stems = motion.stems.attributes.position.array.slice();
  motion.land(a.id, 600, 0);
  motion.update(.05);
  expect(motion.offset(a.id)).toBeGreaterThan(4);
  expect(motion.offset(b.id)).toBe(0);
  expect(motion.stems.attributes.position.getY(0)).toBe(-160);
  const drops: number[] = [];
  motion.update(.16, x => drops.push(x));
  expect(motion.offset(a.id)).toBeLessThan(0);
  expect(drops).toHaveLength(4);
  expect(drops.filter(x => x < a.x + a.w/2)).toHaveLength(2);
  motion.update(.7);
  expect(motion.offset(a.id)).toBe(0);
  expect(motion.blades.attributes.position.array).toEqual(rest);
  expect(motion.stems.attributes.position.array).toEqual(stems);
});

it('draws only nearby leaf indices and keeps offscreen landings animated', () => {
  const map = new TileMap('....\n....\n....\n....\n####', [{x:10,y:20,w:120}]);
  const leaf = map.ledges[0];
  const far = { ...leaf, x: 900, id: 100 };
  const motion = leafGeometry(map, [far, leaf]);
  const count = motion.blades.index!.count / 2;
  motion.frameX(0, 200, 0, .06);
  expect(motion.blades.drawRange).toEqual({ start: 0, count });
  expect(motion.stems.drawRange.count).toBeGreaterThan(0);
  motion.frameX(400, 200, 0, .06);
  expect(motion.blades.drawRange.count).toBe(0);
  expect(motion.stems.drawRange.count).toBe(0);
  motion.land(far.id, 600, 0);
  motion.update(.05);
  motion.frameX(850, 200, 0, .06);
  expect(motion.blades.drawRange).toEqual({ start: count, count });
  expect(motion.offset(far.id)).toBeGreaterThan(4);
  motion.frameX(0, 700, 1100, 1);
  expect(motion.blades.drawRange.count).toBe(2 * count);
});
