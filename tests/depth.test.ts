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

describe('horizon curtain', () => {
  it('is haze at the bottom and clear at the top and past both ends', async () => {
    const { horizonCurtain, DEPTH } = await import('../src/render3d/depth');
    const m = horizonCurtain([{ x: 1000, w: 800, y: 900, z: 1650 }]);
    const pos = m.geometry.getAttribute('position');
    const col = m.geometry.getAttribute('color');
    const { alpha, height, ends } = DEPTH.horizon;
    let top = -Infinity;
    for (let i = 0; i < pos.count; i++) top = Math.max(top, pos.getY(i));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const a = col.getW(i);
      expect(pos.getZ(i)).toBe(-1648);
      if (x === 1000 - ends || x === 1800 + ends || y === top) expect(a).toBe(0);
      else if (y <= -900) expect(a).toBeCloseTo(alpha);
    }
    expect(top).toBeCloseTo(-900 + height);
  });
});
