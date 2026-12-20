import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { ART, OUTLINE, SC, type Art } from './art';
import { VIEWS, type View } from './views';

/**
 * Views for the world's furniture: scenery, bank counters and other adventurers.
 * Scenery types are a table: add an entry to DECOR to draw a new kind.
 */

const DARK = 0x14182c;
const FONT = 'system-ui, sans-serif';
const label = (text: string, size: number, fill: number) => {
  const t = new Text({ text, style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill, stroke: { color: DARK, width: 3.5, join: 'round' } } });
  t.anchor.set(0.5);
  return t;
};
const hex = (c: unknown, d: number) => (typeof c === 'string' ? parseInt(c.replace('#', ''), 16) : d);

interface DecorLook {
  /** Draw at (0,0) = the decoration's spot. Called once, or every frame if `animated`. */
  draw(g: Graphics, d: Record<string, any>, t: number): void;
  animated?: boolean;
  /** Text to place, relative to the spot. */
  text?: (d: Record<string, any>) => { text: string; x: number; y: number; size: number; color: number }[];
}

export const DECOR: Record<string, DecorLook> = {
  tree: {
    draw(g, d) {
      const s = d.s ?? 1;
      g.rect(-8 * s, -90 * s, 16 * s, 90 * s).fill(0x7a5230).stroke({ width: 3, color: DARK });
      for (const [ox, oy, r] of [[0, -120, 46], [-36, -96, 34], [36, -96, 34], [0, -150, 32]]) g.circle(ox * s, oy * s, r * s).fill(0x4f9d4a).stroke({ width: 3, color: DARK });
      g.circle(-12 * s, -132 * s, 16 * s).fill(0x6cbc5f);
    },
  },
  house: {
    // x is the house's left edge; w its width (the roof is a ledge you can stand on).
    draw(g, d) {
      const w = d.w ?? 200;
      g.rect(12, -92, w - 24, 92).fill(hex(d.col, 0xf6d5c3)).stroke({ width: 3, color: DARK });
      g.moveTo(-6, -94).lineTo(w + 6, -94).lineTo(w - 10, -116).lineTo(10, -116).closePath().fill(hex(d.rc, 0xd9634c)).stroke({ width: 3, color: DARK, join: 'round' });
      g.rect(w / 2 - 15, -50, 30, 50).fill(0x7a5230).stroke({ width: 3, color: DARK });
      for (const wx of [30, w - 58]) g.rect(wx, -80, 28, 22).fill(0xfff6c2).stroke({ width: 3, color: DARK });
    },
  },
  fountain: {
    animated: true,
    draw(g, _d, t) {
      g.ellipse(0, -14, 70, 16).fill(0xb9c2d6).stroke({ width: 3, color: DARK });
      g.rect(-60, -14, 120, 14).fill(0xb9c2d6);
      g.ellipse(0, -16, 56, 9).fill(0x7cc9f7);
      g.rect(-8, -62, 16, 46).fill(0xb9c2d6).stroke({ width: 3, color: DARK });
      for (const s of [-1, 1]) g.moveTo(0, -62).quadraticCurveTo(s * 30, -100 - 6 * Math.sin(t * 6), s * 48, -20);
      g.stroke({ width: 4, color: 0x7cc9f7, alpha: 0.9 });
    },
  },
  lamp: {
    animated: true,
    draw(g, d, t) {
      g.rect(-3, -90, 6, 90).fill(0x3a3f55);
      g.circle(0, -96, 10).fill({ color: 0xffe48c, alpha: 0.75 + 0.2 * Math.sin(t * 3 + (d.x ?? 0)) }).stroke({ width: 3, color: DARK });
    },
  },
  sign: {
    draw(g) {
      g.rect(-4, -70, 8, 70).fill(0x8f643a);
      g.roundRect(-80, -96, 160, 32, 6).fill(0xc99a5e).stroke({ width: 3, color: DARK });
    },
    text: (d) => [{ text: d.txt ?? '', x: 0, y: -80, size: 14, color: 0x3a2a14 }],
  },
  post: {
    draw(g) {
      g.rect(-4, -100, 8, 100).fill(0x8f643a);
      for (const [dy, dir] of [[-96, 1], [-70, 1], [-44, -1]]) {
        if (dir > 0) g.moveTo(0, dy).lineTo(104, dy).lineTo(116, dy + 10).lineTo(104, dy + 20).lineTo(0, dy + 20);
        else g.moveTo(0, dy).lineTo(-80, dy).lineTo(-92, dy + 10).lineTo(-80, dy + 20).lineTo(0, dy + 20);
        g.closePath().fill(0xc99a5e).stroke({ width: 3, color: DARK });
      }
    },
    text: () => [
      { text: 'Windy Peaks', x: 52, y: -86, size: 12, color: 0x3a2a14 },
      { text: 'Stone Hollow', x: 54, y: -60, size: 12, color: 0x3a2a14 },
      { text: 'Village', x: -44, y: -34, size: 12, color: 0x3a2a14 },
    ],
  },
  tent: {
    draw(g, d) {
      g.moveTo(-60, 0).lineTo(0, -80).lineTo(60, 0).closePath().fill(hex(d.col, 0xe07a5f)).stroke({ width: 3, color: DARK, join: 'round' });
      g.moveTo(-14, 0).lineTo(0, -40).lineTo(14, 0).closePath().fill(0x3a2a14);
    },
  },
  fire: {
    animated: true,
    draw(g, _d, t) {
      g.rect(-26, -8, 52, 8).fill(0x7a5230);
      const f = 1 + 0.15 * Math.sin(t * 14);
      g.moveTo(-18, -6).quadraticCurveTo(0, -60 * f, 18, -6).closePath().fill(0xff9a3d);
      g.moveTo(-9, -6).quadraticCurveTo(0, -34 * f, 9, -6).closePath().fill(0xffd84a);
    },
  },
  tower: {
    draw(g) {
      g.rect(-30, -150, 60, 150).fill(0xc99a5e).stroke({ width: 3, color: DARK });
      g.moveTo(-44, -150).lineTo(0, -200).lineTo(44, -150).closePath().fill(0xd9634c).stroke({ width: 3, color: DARK, join: 'round' });
      g.rect(-12, -126, 24, 26).fill(0xfff6c2).stroke({ width: 3, color: DARK });
    },
  },
  flag: {
    animated: true,
    draw(g, _d, t) {
      g.rect(-3, -130, 6, 130).fill(0x3a3f55);
      g.moveTo(3, -128).quadraticCurveTo(30, -120 + 6 * Math.sin(t * 5), 56, -112).lineTo(3, -96).closePath().fill(0xffd84a).stroke({ width: 3, color: DARK });
    },
  },
  rock: {
    draw(g) {
      const pts: number[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI + (i / 16) * Math.PI;
        pts.push(Math.cos(a) * 34, Math.sin(a) * 26);
      }
      g.poly(pts).fill(0x9aa0b4).stroke({ width: 3, color: DARK });
    },
  },
  cavedoor: {
    animated: true,
    draw(g, _d, t) {
      g.moveTo(-40, 0).lineTo(-40, -70).quadraticCurveTo(0, -112, 40, -70).lineTo(40, 0).closePath().fill(0x4a4060).stroke({ width: 3, color: DARK });
      g.moveTo(-26, 0).lineTo(-26, -62).quadraticCurveTo(0, -92, 26, -62).lineTo(26, 0).closePath().fill(0x6d6590).stroke({ width: 3, color: DARK });
      g.circle(0, -44, 9).fill({ color: 0xc58cff, alpha: 0.5 + 0.3 * Math.sin(t * 3) });
    },
    text: () => [{ text: 'SEALED', x: 0, y: -98, size: 11, color: 0xe9ecf7 }],
  },
};

/** Plain text with no outline (for writing on signs and buildings). */
const paint = (text: string, size: number, fill: number) => {
  const t = new Text({ text, style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill } });
  t.anchor.set(0.5);
  return t;
};

export class DecorView implements View {
  root = new Container();
  private spot = new Container();
  private g = new Graphics();
  private look: DecorLook | undefined;
  private drawn = false;

  constructor(e: Entity) {
    this.look = DECOR[e.data.t];
    this.spot.addChild(this.g);
    for (const t of this.look?.text?.(e.data) ?? []) {
      const l = paint(t.text, t.size, t.color);
      l.position.set(t.x, t.y);
      this.spot.addChild(l);
    }
    this.root.addChild(this.spot);
  }

  sync(e: Entity, x: number, y: number, T: number) {
    this.spot.position.set(x, y);
    if (!this.look || (this.drawn && !this.look.animated)) return;
    this.g.clear();
    this.look.draw(this.g, e.data, T);
    this.drawn = true;
  }
}

/** The bank counter in each town. */
export class BankView implements View {
  root = new Container();
  private spot = new Container();
  constructor(e: Entity) {
    const g = new Graphics();
    g.rect(-34, -60, 68, 60).fill(0x6b4f8a).stroke({ width: 3, color: DARK });
    g.moveTo(-42, -60).lineTo(0, -84).lineTo(42, -60).closePath().fill(0xffd84a).stroke({ width: 3, color: DARK, join: 'round' });
    g.rect(-40, -26, 80, 10).fill(0xc08a4a).stroke({ width: 3, color: DARK });
    g.rect(-12, -16, 24, 16).fill(0x3a2a14);
    const t = paint(e.data.label ?? 'BANK', 12, 0x3a2a14);
    t.position.set(0, -67);
    this.spot.addChild(g, t);
    this.root.addChild(this.spot);
  }
  sync(_e: Entity, x: number, y: number) {
    this.spot.position.set(x, y);
  }
}

const CLASS_COLORS: Record<string, number> = { pirate: 0xff9a8a, lucha: 0xffd27a, bee: 0xfff1a0 };

/** Another adventurer: a tinted droplet with a name tag and the odd chat bubble. */
export class NpcView implements View {
  root = new Container();
  private outer = new Container();
  private name: Text;
  private bubble = new Container();
  private bubbleBg = new Graphics();
  private bubbleText: Text;

  constructor(e: Entity, art: Art) {
    for (const tex of [art.tints[e.data.tint] ?? art.hero, art.face]) {
      const s = new Sprite(tex);
      s.anchor.set(ART.cx / ART.view, ART.bottom / ART.view);
      s.width = s.height = ART.view * ART.unit;
      this.outer.addChild(s);
    }
    this.name = label(e.data.name ?? '', 11, CLASS_COLORS[e.data.cls] ?? 0xffffff);
    this.bubbleText = new Text({ text: '', style: { fontFamily: FONT, fontSize: 11, fill: 0x14182c } });
    this.bubbleText.anchor.set(0.5);
    this.bubble.addChild(this.bubbleBg, this.bubbleText);
    this.root.addChild(this.outer, this.name, this.bubble);
  }

  sync(e: Entity, x: number, y: number, T: number) {
    const d = e.data;
    const st = e.onGround ? 1 + 0.03 * Math.sin(T * (Math.abs(e.vx) > 20 ? 16 : 4)) : 1 + Math.min(0.16, Math.abs(e.vy) / 4000);
    this.outer.position.set(x, y);
    this.outer.scale.set((SC * e.face) / st, SC * st);
    this.name.position.set(x, y - 80);
    this.bubble.visible = d.sayT > 0;
    if (this.bubble.visible) {
      if (this.bubbleText.text !== d.say) {
        this.bubbleText.text = d.say;
        const w = this.bubbleText.width + 16;
        this.bubbleBg.clear().roundRect(-w / 2, -12, w, 24, 10).fill({ color: 0xffffff, alpha: 0.92 }).stroke({ width: 2, color: OUTLINE });
        this.bubbleBg.moveTo(-6, 12).lineTo(0, 20).lineTo(6, 12).closePath().fill(0xffffff);
      }
      this.bubble.position.set(x, y - 108);
    }
  }
}

VIEWS.decor = (e) => new DecorView(e);
VIEWS.bank = (e) => new BankView(e);
VIEWS.npc = (e, c) => new NpcView(e, c.art);
