import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { SPIKE, TILE_BY_ID, TS, type Surface, type TileMap } from '../sim/tiles';
import { spikeOut, spikeWarning } from '../game/spikes';

const EDGE = 0x14182c;

const gradient = (top: string, bottom: string) => {
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const gr = ctx.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top);
  gr.addColorStop(1, bottom);
  ctx.fillStyle = gr;
  ctx.fillRect(0, 0, 2, 256);
  return new Sprite(Texture.from(c));
};

/**
 * The backdrop, by room style: 'outdoor' is sky, sun, clouds and two bands of
 * rolling hills; 'cave' is dark rock with drifting motes. Drawn in screen space
 * with parallax. Camera positions are relative to the room.
 */
export class Sky {
  root = new Container();
  private grad: Sprite;
  private caveGrad = gradient('#14111f', '#2a2440');
  private motes = new Graphics();
  private sun = new Graphics();
  private clouds = new Graphics();
  private hills = new Graphics();
  private cloudList = Array.from({ length: 7 }, (_, i) => ({ x: i * 260 + ((i * 97) % 120), y: 50 + ((i * 53) % 110), s: 0.7 + ((i * 37) % 50) / 100 }));

  constructor() {
    this.grad = gradient('#5fb0e8', '#d6f0ff');
    this.root.addChild(this.grad, this.caveGrad, this.motes, this.sun, this.clouds, this.hills);
  }

  /** viewW/viewH in world pixels, k = world→screen scale, roomH the room's height. */
  draw(camX: number, camY: number, viewW: number, viewH: number, k: number, roomH: number, T: number, style = 'outdoor') {
    this.root.scale.set(k);
    const cave = style === 'cave';
    this.caveGrad.visible = this.motes.visible = cave;
    this.grad.visible = this.sun.visible = this.clouds.visible = this.hills.visible = !cave;
    if (cave) {
      this.caveGrad.width = viewW;
      this.caveGrad.height = viewH;
      const mg = this.motes.clear();
      for (let i = 0; i < 40; i++) {
        const px = ((((i * 211) % 997) * 3 - camX * 0.3 + Math.sin(T * 0.3 + i) * 20) % (viewW + 40) + viewW + 40) % (viewW + 40) - 20;
        const py = ((((i * 137) % 613) * 2 - camY * 0.3 - T * 6) % (viewH + 40) + viewH + 40) % (viewH + 40) - 20;
        mg.circle(px, py, 1.5 + (i % 3)).fill({ color: 0x9a8cd0, alpha: 0.15 + 0.1 * Math.sin(T + i) });
      }
      return;
    }
    const mapH = roomH;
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

// ---------------------------------------------------------------- terrain

/** How each tile type looks: two checker colours, a top strip, and whether grass grows on it. */
export const TILE_LOOKS: Record<string, { a: number; b: number; top: number; topH: number; grass: boolean; bars?: boolean }> = {
  dirt: { a: 0x8b6a45, b: 0x86663f, top: 0x5fbf55, topH: 10, grass: true },
  stone: { a: 0x8d93a6, b: 0x868ca0, top: 0xb4bacb, topH: 6, grass: false },
  rock: { a: 0x4a4560, b: 0x453f5a, top: 0x6d6788, topH: 6, grass: false },
  gate: { a: 0x7a5230, b: 0x6e4a2a, top: 0xc9a24a, topH: 6, grass: false, bars: true },
};
const CHUNK = 16; // columns per terrain chunk

/**
 * The ground and ledges, drawn once in chunks a few hundred pixels wide; only
 * chunks on screen are shown. When tiles change (a gate opens), just the chunks
 * around them are redrawn.
 */
export class Terrain {
  root = new Container();
  private chunks: { g: Graphics; x0: number; x1: number; c0: number; c1: number }[] = [];
  private seen = 0;

  constructor(private map: TileMap) {
    for (let c0 = 0; c0 < map.cols; c0 += CHUNK) {
      const g = new Graphics();
      this.drawTiles(g, c0, Math.min(map.cols, c0 + CHUNK));
      this.chunks.push({ g, x0: c0 * TS, x1: Math.min(map.cols, c0 + CHUNK) * TS, c0, c1: Math.min(map.cols, c0 + CHUNK) });
      this.root.addChild(g);
    }
    // Ledges go on top, in their own chunks by position.
    const lg = new Graphics();
    for (const p of map.ledges) this.drawLedge(lg, p);
    this.root.addChild(lg);
  }

  /** Spike tiles take the look of the ground around them. */
  private lookAt(c: number, r: number) {
    const t = TILE_BY_ID[this.map.tile(c, r)]?.name ?? 'dirt';
    if (t !== 'spike') return TILE_LOOKS[t] ?? TILE_LOOKS.dirt;
    for (const [dc, dr] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      const n = TILE_BY_ID[this.map.tile(c + dc, r + dr)]?.name;
      if (n && n !== 'spike' && TILE_LOOKS[n]) return TILE_LOOKS[n];
    }
    return TILE_LOOKS.stone;
  }

  private drawTiles(g: Graphics, c0: number, c1: number) {
    const map = this.map;
    for (let r = 0; r < map.rows; r++)
      for (let c = c0; c < c1; c++) {
        if (!map.solid(c, r)) continue;
        const L = this.lookAt(c, r);
        g.rect(c * TS, r * TS, TS, TS).fill((c + r) % 2 ? L.a : L.b);
      }
    for (let r = 0; r < map.rows; r++)
      for (let c = c0; c < c1; c++) {
        if (!map.solid(c, r)) continue;
        const L = this.lookAt(c, r);
        const x = c * TS;
        const y = r * TS;
        if (L.bars) g.rect(x + 8, y, 5, TS).rect(x + 27, y, 5, TS).fill({ color: EDGE, alpha: 0.6 });
        if (!map.solid(c, r - 1)) {
          g.rect(x, y, TS, L.topH).fill(L.top);
          if (L.grass) g.rect(x + ((c * 13) % 26), y - 4, 6, 6).rect(x + ((c * 7) % 30), y - 3, 5, 5).fill(0x86dc6f);
        }
        if (r + 1 < map.rows && !map.solid(c, r + 1)) g.rect(x, y + TS - 3, TS, 3).fill({ color: EDGE, alpha: 0.55 });
        if (c > 0 && !map.solid(c - 1, r)) g.rect(x, y, 3, TS).fill({ color: EDGE, alpha: 0.55 });
        if (c + 1 < map.cols && !map.solid(c + 1, r)) g.rect(x + TS - 3, y, 3, TS).fill({ color: EDGE, alpha: 0.55 });
      }
  }

  private drawLedge(g: Graphics, p: Surface) {
    if (p.style === 'roof') return; // drawn as part of the house
    if (p.style === 'island') {
      g.moveTo(p.x, p.y).lineTo(p.x + p.w, p.y).quadraticCurveTo(p.x + p.w - 10, p.y + 40, p.x + p.w / 2, p.y + 48).quadraticCurveTo(p.x + 10, p.y + 40, p.x, p.y).closePath()
        .fill(0x8b6a45).stroke({ width: 3, color: EDGE });
      g.roundRect(p.x - 4, p.y - 2, p.w + 8, 12, 6).fill(0x5fbf55).stroke({ width: 3, color: EDGE });
      return;
    }
    g.roundRect(p.x, p.y, p.w, 14, 4).fill(0xc4904f).stroke({ width: 3, color: EDGE });
    for (let x = p.x + 40; x < p.x + p.w; x += 40) g.moveTo(x, p.y + 2).lineTo(x, p.y + 12);
    g.stroke({ width: 2, color: 0x5a3c1e, alpha: 0.6 });
  }

  /** Redraw chunks whose tiles changed since last time. */
  refresh() {
    if (this.map.version === this.seen) return;
    for (const ch of this.map.changes) {
      if (ch.v <= this.seen) continue;
      for (const k of this.chunks)
        if (k.c1 > ch.c0 - 1 && k.c0 <= ch.c1 + 1) {
          k.g.clear();
          this.drawTiles(k.g, k.c0, k.c1);
        }
    }
    this.seen = this.map.version;
  }

  /** Show only the chunks in view. */
  cull(x0: number, x1: number) {
    for (const ch of this.chunks) ch.g.visible = ch.x1 > x0 - 80 && ch.x0 < x1 + 80;
  }
}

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
      const col = s.thorn ? (e > 0.7 ? 0xc9f0a0 : 0x6c9a4c) : e > 0.7 ? 0xe3e7f2 : 0x8a93b3;
      for (const side of [-1, 1]) {
        if (this.map.solid(s.c + side, s.r)) continue;
        const fx = side < 0 ? x : x + TS;
        for (let yy = y + 2; yy < y + TS - 2; yy += 18) g.moveTo(fx, yy).lineTo(fx + side * len, yy + 9).lineTo(fx, yy + 18).closePath();
      }
      g.fill(col).stroke({ width: 2, color: EDGE });
      if (spikeWarning(s.c, s.r, t)) g.rect(x - 4, y, TS + 8, TS).fill({ color: 0xff6b6b, alpha: 0.35 + 0.35 * Math.sin(t * 24) });
    }
  }
}
