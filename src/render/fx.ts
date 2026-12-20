import { Container, Graphics, Text } from 'pixi.js';
import type { SimEvent } from '../sim/events';
import { OUTLINE } from './art';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  col: number;
  r: number;
}
interface Ring {
  x: number;
  y: number;
  r: number;
  t: number;
  col: number;
}
interface Puddle {
  x: number;
  y: number;
  t: number;
}
interface Float {
  text: Text;
  x: number;
  y: number;
  t: number;
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Splashes, rings, puddles and pop-up numbers. Purely cosmetic, so Math.random is fine here. */
export class Fx {
  under = new Graphics(); // puddles, below entities
  over = new Container(); // particles, rings, text, above entities
  private g = new Graphics();
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private puddles: Puddle[] = [];
  private floats: Float[] = [];
  private pool: Text[] = [];
  shake = 0;

  constructor() {
    this.over.addChild(this.g);
  }

  add(ev: SimEvent) {
    switch (ev.t) {
      case 'splat':
        for (let i = 0; i < ev.n; i++)
          this.parts.push({ x: ev.x, y: ev.y, vx: rnd(-220, 220), vy: rnd(-380, -60), t: 0, col: ev.color, r: rnd(3, 7) });
        break;
      case 'ring':
        this.rings.push({ x: ev.x, y: ev.y, r: ev.r, t: 0, col: ev.color });
        break;
      case 'puddle':
        this.puddles.push({ x: ev.x, y: ev.y, t: 0 });
        break;
      case 'shake':
        this.shake = Math.max(this.shake, ev.s);
        break;
      case 'float': {
        const text =
          this.pool.pop() ??
          new Text({
            text: '',
            style: {
              fontFamily: 'system-ui, sans-serif',
              fontWeight: '900',
              fill: 0xffffff,
              stroke: { color: OUTLINE, width: 4, join: 'round' },
            },
          });
        text.text = ev.text;
        text.style.fill = ev.color;
        text.style.fontSize = ev.size;
        text.anchor.set(0.5);
        text.alpha = 1;
        this.over.addChild(text);
        this.floats.push({ text, x: ev.x, y: ev.y, t: 0 });
        break;
      }
    }
  }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt);
    for (const q of this.parts) {
      q.t += dt;
      q.vy += 1080 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
    this.parts = this.parts.filter((q) => q.t < 0.7);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.35);
    for (const u of this.puddles) u.t += dt;
    this.puddles = this.puddles.filter((u) => u.t < 6);
    for (const f of this.floats) {
      f.t += dt;
      f.y -= 46 * dt;
      f.text.position.set(f.x, f.y);
      f.text.alpha = f.t < 0.6 ? 1 : 1 - (f.t - 0.6) / 0.3;
    }
    this.floats = this.floats.filter((f) => {
      if (f.t < 0.9) return true;
      this.over.removeChild(f.text);
      this.pool.push(f.text);
      return false;
    });

    const u = this.under.clear();
    for (const p of this.puddles)
      u.ellipse(p.x, p.y + 2, 26 * Math.min(1, p.t * 4), 4).fill({ color: 0x378a6d, alpha: Math.min(0.8, (6 - p.t) / 2) });

    const g = this.g.clear();
    for (const q of this.parts) {
      const r = q.r * (1 - q.t / 0.7) + 1;
      g.circle(q.x, q.y, r).fill(q.col);
      g.ellipse(q.x - r * 0.25, q.y - r * 0.35, r * 0.36, r * 0.18).fill({ color: 0xffffff, alpha: 0.74 });
    }
    for (const r of this.rings)
      g.circle(r.x, r.y, r.r * (0.3 + (0.7 * r.t) / 0.35)).stroke({ width: 6, color: r.col, alpha: 1 - r.t / 0.35 });
  }
}
