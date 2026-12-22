import { Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import type { SimEvent } from '../sim/events';
import { fireFrames } from './uiart';
import { OUTLINE } from './art';

import sheet from '../assets/impacts.webp';
import { COLORS } from '../game/combat';

const frames: Texture[] = [];
export async function loadEffects() {
  const atlas = await Assets.load<Texture>(sheet);
  for (let i = 0; i < 6; i++) {
    frames[i] = new Texture({
      source: atlas.source,
      frame: new Rectangle((i % 3) * 512, Math.floor(i / 3) * 512, 512, 512),
    });
  }
}

enum Art { Hit, Wave, Water, Chip, Spark, Pearl }

// Splat events carry a material color. Keep custom colors on the neutral pearl.
function material(color: number) {
  switch (color) {
    case COLORS.water: case COLORS.cyan: case 0x58b6f0: return Art.Water;
    case COLORS.stone: case COLORS.wood: case 0x8d93a6: case 0x8a7f9e: return Art.Chip;
    case COLORS.gold: case 0xfff1a0: case 0xffd27a: return Art.Spark;
    default: return Art.Pearl;
  }
}

interface Particle {
  art: Art;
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
  private effects = new Container();
  private used = 0;

  private draw(art: Art | Texture, x: number, y: number, size: number, angle: number, alpha: number, tint = 0xffffff) {
    const sprite = (this.effects.children[this.used++] as Sprite | undefined) ?? this.effects.addChild(new Sprite());
    sprite.visible = true;
    sprite.texture = typeof art === 'number' ? frames[art] : art;
    if (art === Art.Hit) sprite.anchor.set(0.30, 0.63);
    else if (typeof art !== 'number') sprite.anchor.set(0.5, 0.85);
    else sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.scale.set(size / sprite.texture.width);
    sprite.rotation = angle;
    sprite.alpha = alpha;
    sprite.tint = tint;
  }
  private parts: Particle[] = [];
  private rings: Ring[] = [];
  private puddles: Puddle[] = [];
  private floats: Float[] = [];
  private pool: Text[] = [];
  shake = 0;

  constructor() {
    this.over.addChild(this.effects);
  }

  // Offset the painted animation for each wisp. The front of the face stays
  // clear while the flames climb the sides and stream behind a flying enemy.
  private flame(x: number, y: number, size: number, angle: number, phase: number, alpha: number) {
    this.draw(fireFrames[Math.floor(phase * 11) % 4], x, y, size, angle, alpha);
  }

  burning(x: number, y: number, width: number, height: number, vx: number, t: number, remaining: number) {
    const fade = Math.min(1, remaining * 3);
    const lean = Math.max(-0.9, Math.min(0.9, -vx / 650));
    const size = Math.min(54, Math.max(24, width * 2));
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const age = (t * 1.85 + i * 0.173) % 1;
      const rise = age * Math.min(80, height * 1.1);
      const cx = x + side * width * (0.82 + 0.24 * Math.sin(7 * age)) + lean * rise;
      const cy = y - rise;
      const alpha = fade * Math.sin(age * Math.PI);
      this.flame(cx, cy, size * (1.22 - age * 0.65), lean + side * 0.23, t + i * 0.27, alpha);
      this.draw(Art.Spark, cx + side * 4, cy - rise * 0.6, 10 - age * 5, t + i, alpha);
    }
  }

  add(ev: SimEvent) {
    switch (ev.t) {
      case 'splat':
        for (let i = 0; i < ev.n; i++)
          this.parts.push({ art: material(ev.color), x: ev.x, y: ev.y, vx: rnd(-220, 220), vy: rnd(-380, -60), t: 0, col: ev.color, r: rnd(3, 7) });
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

    this.used = 0;
    for (const q of this.parts) {
      const age = q.t / 0.7;
      const size = (q.r * (1 - age) + 1) * 3.4;
      const spin = q.art === Art.Chip || q.art === Art.Spark;
      const angle = spin ? q.vx * q.t * 0.05 : Math.atan2(q.vy, q.vx) + Math.PI / 4;
      const tint = q.art === Art.Pearl || q.col === COLORS.wood ? q.col : 0xffffff;
      this.draw(q.art, q.x, q.y, size, angle, Math.min(1, 5 * (1 - age)), tint);
    }
    for (const r of this.rings) {
      const age = r.t / 0.35;
      const radius = r.r * (0.3 + 0.7 * age);
      this.draw(Art.Wave, r.x, r.y, radius * 2.38, age * 0.5, 1 - age, r.col);
      if (r.col === COLORS.fire) {
        for (let i = 0; i < 48; i++) {
          const a = i * Math.PI / 24;
          const h = 48 + 13 * Math.sin(i * 7 + age * 15);
          this.flame(r.x + radius * Math.cos(a), r.y + radius * Math.sin(a), h, a + Math.PI / 2, i * 0.31 + r.t, 1 - age * age);
        }
      }
      if (age < 0.45) this.draw(Art.Hit, r.x, r.y, Math.min(120, r.r) * (0.8 + age), 0, 1 - age / 0.45);
    }
    for (let i = this.used; i < this.effects.children.length; i++) this.effects.children[i].visible = false;
  }
}
