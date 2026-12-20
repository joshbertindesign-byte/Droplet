import { expect, it } from 'vitest';
import { WORLD } from '../src/content/world';
import { village, town } from '../src/basin/village';
import { build, goods, beasts } from '../src/basin/creatures';
import { tile, ledge } from '../src/basin/ground';

it('covers decorative spawners, including quest-generated pedestals', () => {
  const placed = WORLD.areas
    .flatMap(({ area }) => area.objects ?? [])
    .filter((o) => o.kind === 'decor')
    .map((o) => o.t);
  expect(town).toEqual(expect.arrayContaining([...placed, 'pedestal']));
});
it('builds finite geometry for all prop, enemy, terrain and pickup variants', () => {
  const models = [...town.map(village), ...[...goods, ...beasts].map(build), ledge(160, false), ledge(200, true)];
  for (const name of ['dirt', 'stone', 'rock', 'gate']) {
    for (let depth = 0; depth < 4; depth++) for (let seed = 0; seed < 12; seed++) models.push(tile(name, depth === 0, seed, depth));
  }
  for (const model of models) {
    let count = 0;
    model.traverse((part: { geometry?: { attributes: { position: { array: Float32Array } } } }) => {
      const values = part.geometry?.attributes.position.array;
      if (values) {
        count += values.length;
        expect(values.every(Number.isFinite)).toBe(true);
      }
    });
    expect(count).toBeGreaterThan(0);
  }
});
