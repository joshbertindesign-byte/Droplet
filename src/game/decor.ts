import type { Feature } from './registry';

/**
 * Scenery: trees, houses, lamps, signs, tents, the fountain... Placed from level
 * data as { kind: 'decor', t: 'tree', x, y, ...look }. They don't move or collide;
 * how each one looks is in render/decor.ts, so a new kind of scenery is a new
 * entry there and a line of level data.
 */
export const decorFeature: Feature = {
  name: 'decor',
  spawners: {
    decor: (w, s) => {
      const { kind: _k, x, y, ...look } = s;
      return w.add('decor', x, y, { flags: { noPush: true }, data: look });
    },
  },
  behaviors: { decor: { update() {} } },
};
