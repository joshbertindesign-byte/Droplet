import { describe, expect, it } from 'vitest';
import { TileMap, TS } from '../src/sim/tiles';
import { solidRects } from '../src/render3d/depth';

// The painted perspective ground is built from these rectangles: every solid
// tile must be covered exactly once (gates excepted: they keep their own art),
// and spike tiles must come in rectangles of their own (their ground steps back).
describe('painted ground rectangles', () => {
  const grid = `
..........
.....^....
.....^###.
.###.####.
.###+####.
%%%%%%%%%%`;
  const map = new TileMap(grid);
  const rects = solidRects({ x0: 0, y0: 0, x1: map.width, y1: map.height }, map);

  it('cover every solid tile but gates, once', () => {
    for (let r = 0; r < map.rows; r++)
      for (let c = 0; c < map.cols; c++) {
        const x = c * TS + TS / 2;
        const y = r * TS + TS / 2;
        const n = rects.filter((q) => x > q.x0 && x < q.x1 && y > q.top && y < q.bottom).length;
        const gate = map.tile(c, r) === 5;
        expect(n, `tile ${c},${r}`).toBe(map.solid(c, r) && !gate ? 1 : 0);
      }
  });

  it('keep spike runs apart, with the ground under them as their kind', () => {
    const spikes = rects.filter((q) => q.spike);
    expect(spikes.length).toBe(1);
    expect(spikes[0]).toMatchObject({ x0: 5 * TS, x1: 6 * TS, top: 1 * TS, bottom: 3 * TS, kind: 'dirt' });
  });

  it('take their kind from their top tile', () => {
    const stone = rects.filter((q) => q.kind === 'stone');
    expect(stone.length).toBeGreaterThan(0);
    for (const q of stone) expect(q.top).toBe(5 * TS);
  });
});
