import { Graphics } from 'pixi.js';
import { SPIKE, TILE_BY_ID, TS, type TileMap } from '../sim/tiles';
import { spikeOut, spikeWarning } from '../game/spikes';

const EDGE = 0x14182c;

/** Thorns on spike tiles, animated, only for the tiles on screen. */
export class Spikes {
  g = new Graphics();
  private tiles: { c: number; r: number; thorn: boolean }[] = [];

  constructor(private map: TileMap) {
    for (let r = 0; r < map.rows; r++)
      for (let c = 0; c < map.cols; c++)
        if (map.tile(c, r) === SPIKE) {
          // Garden thorns on dirt, steel spikes on stone: look at what the spikes stand on.
          let rr = r + 1;
          while (map.tile(c, rr) === SPIKE) rr++;
          const look = TILE_BY_ID[map.tile(c, rr)]?.name ?? 'dirt';
          this.tiles.push({ c, r, thorn: look !== 'stone' });
        }
  }

  draw(x0: number, x1: number, y0: number, y1: number, t: number) {
    const g = this.g.clear();
    for (const s of this.tiles) {
      const x = s.c * TS;
      const y = s.r * TS;
      if (x < x0 - 60 || x > x1 + 60 || y < y0 - 60 || y > y1 + 60) continue;
      const e = spikeOut(s.c, s.r, t);
      const len = 3 + 17 * e;
      const col = s.thorn ? (e > 0.7 ? 0xff6253 : 0x407454) : e > 0.7 ? 0x66ebfa : 0x747ab8;
      for (const side of [-1, 1]) {
        if (this.map.solid(s.c + side, s.r)) continue;
        const fx = side < 0 ? x : x + TS;
        for (let yy = y + 2; yy < y + TS - 2; yy += 18)
          g.moveTo(fx, yy)
            .quadraticCurveTo(fx + side * 4, yy + 7, fx + side * len, yy + 5)
            .lineTo(fx, yy + 18)
            .closePath();
      }
      g.fill(col).stroke({ width: 2, color: EDGE });
      if (spikeWarning(s.c, s.r, t)) g.rect(x - 4, y, TS + 8, TS).fill({ color: 0xff6b6b, alpha: 0.35 + 0.35 * Math.sin(t * 24) });
    }
  }
}
