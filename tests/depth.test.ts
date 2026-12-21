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
  it('is haze below the far edge, clear at the top, and eases across steps', async () => {
    const { horizonCurtain, DEPTH } = await import('../src/render3d/depth');
    const m = horizonCurtain(
      [
        { x0: 0, x1: 1000, top: 900 },
        { x0: 1000, x1: 2000, top: 1200 },
      ],
      1650,
      2400,
    );
    const pos = m.geometry.getAttribute('position');
    const col = m.geometry.getAttribute('color');
    const { alpha, height, ramp } = DEPTH.horizon;
    const xs = new Set<number>();
    for (let i = 0; i < pos.count; i++) {
      xs.add(pos.getX(i));
      expect(pos.getZ(i)).toBe(-1648);
      if (pos.getY(i) === -2400) expect(col.getW(i)).toBeCloseTo(alpha);
    }
    // Level along each piece, a ramp either side of the step, no vertical seam.
    expect([...xs].sort((a, b) => a - b)).toEqual([0, 1000 - ramp, 1000 + ramp, 2000]);
    let top = -Infinity;
    for (let i = 0; i < pos.count; i++) if (pos.getX(i) === 0) top = Math.max(top, pos.getY(i));
    expect(top).toBeCloseTo(-900 + height);
  });
});

describe('far ground level', () => {
  it('follows the ground rising from the floor, ignores islands, and smooths pillars', async () => {
    const { backland } = await import('../src/render3d/depth');
    const { TileMap } = await import('../src/sim/tiles');
    // 20 columns, 10 rows: ground at row 7, a 1-column pillar up to row 5, a
    // raised block (cols 12-16) up to row 4, and a floating island over cols 2-5.
    const rows = Array.from({ length: 10 }, () => Array(20).fill('.'));
    for (let c = 0; c < 20; c++) for (let r = 7; r < 10; r++) rows[r][c] = '#';
    for (let r = 5; r < 7; r++) rows[r][8] = '%';
    for (let c = 12; c < 17; c++) for (let r = 4; r < 7; r++) rows[r][c] = '#';
    for (let c = 2; c < 6; c++) rows[2][c] = '%';
    const map = new TileMap(rows.map((r) => r.join('')).join('\n'));
    const p = backland({ x0: 0, x1: 20 * TS, y0: 0, y1: 10 * TS }, map, 2 * TS);
    expect(p.map((q) => [q.x0 / TS, q.x1 / TS, q.top / TS])).toEqual([
      [0, 12, 7],
      [12, 17, 4],
      [17, 20, 7],
    ]);
    // No gaps or overlaps across the room.
    for (let i = 1; i < p.length; i++) expect(p[i].x0).toBe(p[i - 1].x1);
  });
});
