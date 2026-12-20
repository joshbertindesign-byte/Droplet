import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { TS, type TileMap } from '../sim/tiles';

const EDGE = 0x14182c;

/** Sky, sun, clouds and two bands of rolling hills, drawn in screen space with parallax. */
export class Sky {
  root = new Container();
  private grad: Sprite;
  private sun = new Graphics();
  private clouds = new Graphics();
  private hills = new Graphics();
  private cloudList = Array.from({ length: 7 }, (_, i) => ({ x: i * 260 + ((i * 97) % 120), y: 50 + ((i * 53) % 110), s: 0.7 + ((i * 37) % 50) / 100 }));

  constructor() {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const gr = ctx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#5fb0e8');
    gr.addColorStop(1, '#d6f0ff');
    ctx.fillStyle = gr;
    ctx.fillRect(0, 0, 2, 256);
    this.grad = new Sprite(Texture.from(c));
    this.root.addChild(this.grad, this.sun, this.clouds, this.hills);
  }

  /** viewW/viewH in world pixels, k = world→screen scale. */
  draw(camX: number, camY: number, viewW: number, viewH: number, k: number, mapH: number, T: number) {
    this.root.scale.set(k);
    this.grad.width = viewW;
    this.grad.height = viewH;

    this.sun.clear().circle(viewW - 150, 90 + camY * 0.02, 64).fill({ color: 0xfffadc, alpha: 0.35 }).circle(viewW - 150, 90 + camY * 0.02, 44).fill({ color: 0xfff0aa, alpha: 0.9 });

    const cg = this.clouds.clear();
    const wrap = viewW + 500;
    for (const c of this.cloudList) {
      const x = ((((c.x - camX * 0.12 + T * 6) % wrap) + wrap) % wrap) - 250;
      const y = c.y - camY * 0.04;
      for (const [ox, oy, r] of [[0, 0, 26], [28, -10, 32], [60, 0, 24], [30, 8, 26]]) cg.circle(x + ox * c.s, y + oy * c.s, r * c.s);
    }
    cg.fill({ color: 0xffffff, alpha: 0.88 });

    const hg = this.hills.clear();
    const lift = mapH - viewH - camY;
    for (const [col, base, par, amp] of [[0xc6e8c0, 330, 0.18, 46], [0xa9dba2, 400, 0.35, 34]] as const) {
      const yb = base * (viewH / 540) + lift * par * 0.9;
      hg.moveTo(-20, viewH + 20);
      for (let x = -20; x <= viewW + 20; x += 20) {
        const u = x + camX * par;
        hg.lineTo(x, yb - amp * Math.sin(u * 0.005) - amp * 0.6 * Math.sin(u * 0.013 + 1));
      }
      hg.lineTo(viewW + 20, viewH + 20).closePath().fill(col);
    }
  }
}

/** The ground and ledges. The map doesn't change, so this is drawn once. */
export function drawTerrain(map: TileMap): Graphics {
  const g = new Graphics();
  for (let r = 0; r < map.rows; r++)
    for (let c = 0; c < map.cols; c++) {
      if (!map.solid(c, r)) continue;
      g.rect(c * TS, r * TS, TS, TS).fill((c + r) % 2 ? 0x8b6a45 : 0x86663f);
    }
  for (let r = 0; r < map.rows; r++)
    for (let c = 0; c < map.cols; c++) {
      if (!map.solid(c, r)) continue;
      const x = c * TS;
      const y = r * TS;
      if (!map.solid(c, r - 1)) {
        g.rect(x, y, TS, 10).fill(0x5fbf55);
        g.rect(x + ((c * 13) % 26), y - 4, 6, 6).rect(x + ((c * 7) % 30), y - 3, 5, 5).fill(0x86dc6f);
      }
      if (r + 1 < map.rows && !map.solid(c, r + 1)) g.rect(x, y + TS - 3, TS, 3).fill({ color: EDGE, alpha: 0.55 });
      if (c > 0 && !map.solid(c - 1, r)) g.rect(x, y, 3, TS).fill({ color: EDGE, alpha: 0.55 });
      if (c + 1 < map.cols && !map.solid(c + 1, r)) g.rect(x + TS - 3, y, 3, TS).fill({ color: EDGE, alpha: 0.55 });
    }
  for (const p of map.ledges) {
    g.roundRect(p.x, p.y, p.w, 14, 4).fill(0xc4904f).stroke({ width: 3, color: EDGE });
    for (let x = p.x + 40; x < p.x + p.w; x += 40) g.moveTo(x, p.y + 2).lineTo(x, p.y + 12);
    g.stroke({ width: 2, color: 0x5a3c1e, alpha: 0.6 });
  }
  return g;
}
