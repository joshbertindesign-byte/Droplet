import { Container, Sprite, Texture, Rectangle, Graphics } from 'pixi.js';
import air from './air.webp';
import cloud from './cloud.webp';
import valley from './valley.webp';
import cave from './cave.webp';
let layers;
export async function loadSky() {
  const [a, b, v, c] = await Promise.all(
    [air, cloud, valley, cave].map(async (src) => {
      const i = new Image();
      i.src = src;
      await i.decode();
      return Texture.from(i);
    }),
  );
  const band = (y, h) => new Texture({ source: v.source, frame: new Rectangle(2, y, 1532, h) });
  layers = [a, b, band(0, 398), band(456, 515), c];
}
export class Sky {
  root = new Container();
  sprites = layers.map((tex) => Array.from({ length: 3 }, () => this.root.addChild(new Sprite(tex))));
  mist = this.root.addChild(new Graphics());
  draw(x, y, w, h, k, rh, t, style) {
    this.root.scale.set(k);
    const depth = Math.min(1, Math.max(0, y / Math.max(1, rh - h)));
    const W = Math.max(w * 1.13, h * 2.12);
    const underground = style === 'cave';
    const heights = [1, 0.54, 0.49, 0.6, 1.15],
      tops = [0, 0.015, 0.18 + 0.07 * (1 - depth), 0.42 + 0.065 * (1 - depth), -0.14 * depth];
    const speeds = [0.012, 0.047, 0.109, 0.235, 0.094];
    this.sprites.forEach((row, i) => {
      const offset = x * speeds[i] + (i === 1 ? t * 3.2 : 0) + 0.06 * W,
        n = Math.floor(offset / W);
      row.forEach((s, j) => {
        s.visible = underground === (i === 4);
        const flip = (n + j) % 2 !== 0;
        s.anchor.set(flip ? 1 : 0, 0);
        s.position.set((n + j) * W - offset, h * tops[i]);
        s.scale.set(((flip ? -1 : 1) * (W + 1)) / s.texture.width, (h * heights[i]) / s.texture.height);
        s.alpha = i === 2 ? 0.84 : 1;
      });
    });
    const g = this.mist.clear();
    g.rect(0, 0, w, h).fill({ color: underground ? 0x110d40 : 0xfff7d7, alpha: underground ? 0.18 : 0.13 });
    for (let i = 0; i < 30; i++) {
      const u = (((i * 331 - x * 0.32 + t * 5) % w) + w) % w,
        v = (((i * 93 - y * 0.15 - t * 7) % h) + h) % h;
      g.circle(u + Math.sin(t + i) * 5, v, (i % 3) + 0.7).fill({ color: underground ? 0x61fdff : 0xfff7bb, alpha: 0.45 });
    }
  }
}
