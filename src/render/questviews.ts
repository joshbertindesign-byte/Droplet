import { Container, Graphics, Sprite, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { giverWants } from '../game/quests';
import { hasFlag } from '../game/rooms';
import { ART, OUTLINE, SC, type Art } from './art';
import { VIEWS, type View } from './views';
import { DECOR } from './worldviews';

/** Views for doors, quest givers, relics and cave scenery. */

const DARK = 0x14182c;
const FONT = 'system-ui, sans-serif';
const label = (text: string, size: number, fill: number) => {
  const t = new Text({ text, style: { fontFamily: FONT, fontWeight: '700', fontSize: size, fill, stroke: { color: DARK, width: 3.5, join: 'round' } } });
  t.anchor.set(0.5);
  return t;
};

// ---------------------------------------------------------------- doors

class DoorView implements View {
  root = new Container();
  private g = new Graphics();
  private glow = new Graphics();
  private sealed = label('SEALED', 11, 0xe9ecf7);
  constructor(private w: World) {
    const g = this.g;
    g.moveTo(-40, 0).lineTo(-40, -70).quadraticCurveTo(0, -112, 40, -70).lineTo(40, 0).closePath().fill(0x4a4060).stroke({ width: 3, color: DARK });
    g.moveTo(-26, 0).lineTo(-26, -62).quadraticCurveTo(0, -92, 26, -62).lineTo(26, 0).closePath().fill(0x1c1830).stroke({ width: 3, color: DARK });
    this.root.addChild(this.g, this.glow, this.sealed);
  }
  sync(d: Entity, x: number, y: number, T: number) {
    const open = hasFlag(this.w, d.data.needs);
    this.g.position.set(x, y);
    this.sealed.visible = !open;
    this.sealed.position.set(x, y - 98);
    const gl = this.glow.clear();
    if (open) gl.moveTo(x - 26, y).lineTo(x - 26, y - 62).quadraticCurveTo(x, y - 92, x + 26, y - 62).lineTo(x + 26, y).closePath().fill({ color: 0x6d6590, alpha: 0.25 + 0.1 * Math.sin(T * 2) });
    else gl.moveTo(x - 26, y).lineTo(x - 26, y - 62).quadraticCurveTo(x, y - 92, x + 26, y - 62).lineTo(x + 26, y).closePath().fill(0x6d6590).stroke({ width: 3, color: DARK }).circle(x, y - 44, 9).fill({ color: 0xc58cff, alpha: 0.5 + 0.3 * Math.sin(T * 3) });
  }
}

// ---------------------------------------------------------------- quest givers

/** Extra bits drawn on a giver, in body units (facing right; the view mirrors it). */
const GIVER_LOOKS: Record<string, { tint: string; draw?: (g: Graphics) => void; staff?: boolean }> = {
  elder: {
    tint: 'elder',
    staff: true,
    draw(g) {
      g.moveTo(8, -40).quadraticCurveTo(40, 30, 70, -40).closePath().fill(0xffffff).stroke({ width: 6, color: OUTLINE });
      g.circle(30, -68, 14).stroke({ width: 6, color: OUTLINE });
      g.circle(64, -68, 10).stroke({ width: 6, color: OUTLINE });
      g.moveTo(44, -68).lineTo(54, -68).stroke({ width: 6, color: OUTLINE });
      g.circle(32, -68, 5).circle(64, -68, 4).fill(OUTLINE);
    },
  },
};

class GiverView implements View {
  root = new Container();
  private outer = new Container();
  private staff = new Graphics();
  private name: Text;
  private mark = label('!', 24, 0xffd84a);
  private look: (typeof GIVER_LOOKS)[string];

  constructor(e: Entity, art: Art, private w: World, private me: number) {
    this.look = GIVER_LOOKS[e.data.look] ?? { tint: 'purple' };
    for (const tex of [art.tints[this.look.tint] ?? art.hero, art.face]) {
      const s = new Sprite(tex);
      s.anchor.set(ART.cx / ART.view, ART.bottom / ART.view);
      s.width = s.height = ART.view * ART.unit;
      this.outer.addChild(s);
    }
    if (this.look.draw) {
      const extra = new Graphics();
      this.look.draw(extra);
      this.outer.addChild(extra);
    }
    this.name = label(e.data.name ?? '', 12, 0xffe9a8);
    this.root.addChild(this.outer, this.staff, this.name, this.mark);
  }

  sync(e: Entity, x: number, y: number, T: number) {
    const s = SC * 0.95;
    this.outer.position.set(x, y);
    this.outer.scale.set(s * e.face, s * (1 + 0.02 * Math.sin(T * 2)));
    const sx = x - e.face * 26;
    const g = this.staff.clear();
    if (this.look.staff) g.moveTo(sx, y - 6).lineTo(sx, y - 60).stroke({ width: 3, color: DARK }).circle(sx, y - 66, 7).fill(0xffd84a).stroke({ width: 2, color: DARK });
    this.name.position.set(x, y - 76);
    const p = this.w.get(this.me);
    this.mark.visible = !!p && giverWants(this.w, p, e);
    this.mark.position.set(x, y - 98 + Math.sin(T * 4) * 3);
  }
}

// ---------------------------------------------------------------- relics

const RELIC_LOOKS: Record<string, (g: Graphics, c: number) => void> = {
  crystal(g, c) {
    g.moveTo(0, -22).lineTo(12, -6).lineTo(6, 16).lineTo(-6, 16).lineTo(-12, -6).closePath().fill(c).stroke({ width: 3, color: DARK });
    g.moveTo(0, -22).lineTo(0, 16).moveTo(-12, -6).lineTo(12, -6).stroke({ width: 1.5, color: 0xffffff, alpha: 0.6 });
  },
  heart(g, c) {
    g.moveTo(0, 16).bezierCurveTo(-24, 0, -16, -22, 0, -10).bezierCurveTo(16, -22, 24, 0, 0, 16).closePath().fill(c).stroke({ width: 3, color: DARK });
    g.circle(-6, -6, 3).fill({ color: 0xffffff, alpha: 0.7 });
  },
  feather(g, c) {
    g.moveTo(-2, 18).quadraticCurveTo(-16, -2, 4, -24).quadraticCurveTo(14, 0, -2, 18).closePath().fill(c).stroke({ width: 3, color: DARK });
    g.moveTo(-2, 18).quadraticCurveTo(0, -2, 4, -22).stroke({ width: 2, color: DARK });
  },
};

class RelicView implements View {
  root = new Container();
  private glow = new Graphics();
  private g = new Graphics();
  private color: number;
  constructor(e: Entity) {
    this.color = e.data.color ?? 0xffffff;
    (RELIC_LOOKS[e.data.relic] ?? RELIC_LOOKS.crystal)(this.g, this.color);
    this.root.addChild(this.glow, this.g);
  }
  sync(e: Entity, x: number, y: number, T: number) {
    this.glow.clear().circle(x, y - 18, 30).fill({ color: this.color, alpha: 0.22 + 0.12 * Math.sin(T * 5) });
    // Still where it formed: shown resting on its pedestal.
    const home = !e.heldBy && Math.abs(e.x - e.data.homeX) < 1 && Math.abs(e.y - e.data.homeY) < 2 ? 40 : 0;
    this.glow.position.set(0, -home);
    this.g.position.set(x, y - 18 - home + (e.heldBy ? 0 : Math.sin(T * 3) * 2));
    this.g.rotation = Math.sin(T * 2) * 0.12;
    this.root.alpha = e.data.lost > 0 && Math.floor(T * 3) % 2 ? 0.55 : 1;
  }
}

// ---------------------------------------------------------------- cave scenery

DECOR.stal = {
  // Hangs from the ceiling: the spot is where it meets the rock.
  draw(g, d) {
    const s = d.s ?? 1;
    g.moveTo(-18 * s, 0).lineTo(0, 70 * s).lineTo(18 * s, 0).closePath().fill(0x5a5470).stroke({ width: 3, color: DARK, join: 'round' });
    g.moveTo(10 * s, 0).lineTo(22 * s, 34 * s).lineTo(30 * s, 0).closePath().fill(0x5a5470).stroke({ width: 3, color: DARK, join: 'round' });
  },
};
DECOR.cryst = {
  animated: true,
  draw(g, d, t) {
    const s = d.s ?? 1;
    const a = 0.75 + 0.2 * Math.sin(t * 2 + (d.x ?? 0));
    for (const [ox, h, w, r] of [[-14, 40, 10, -0.3], [0, 58, 12, 0], [14, 34, 9, 0.35]] as const) {
      const cx = ox * s;
      const tip = { x: cx + Math.sin(r) * h * s, y: -h * s };
      g.moveTo(cx - w * s, 0).lineTo(tip.x, tip.y).lineTo(cx + w * s, 0).closePath().fill({ color: 0x7fe0ff, alpha: a }).stroke({ width: 3, color: DARK, join: 'round' });
    }
  },
};
DECOR.pedestal = {
  draw(g) {
    g.rect(-24, -10, 48, 10).fill(0x857caa).stroke({ width: 3, color: DARK });
    g.rect(-16, -34, 32, 24).fill(0x6d6590).stroke({ width: 3, color: DARK });
    g.rect(-22, -40, 44, 8).fill(0x857caa).stroke({ width: 3, color: DARK });
  },
};

/** A town workbench: where crafting happens. */
class BenchView implements View {
  root = new Container();
  private g = new Graphics();
  private name = label('Workbench', 11, 0xffd84a);
  constructor() {
    const g = this.g;
    g.rect(-40, -34, 80, 10).fill(0xa0723c).stroke({ width: 3, color: DARK });
    g.rect(-34, -24, 8, 24).rect(26, -24, 8, 24).fill(0x7a5230).stroke({ width: 3, color: DARK });
    // A little anvil and a hammer on top.
    g.moveTo(-22, -34).lineTo(-22, -44).lineTo(-4, -44).lineTo(2, -50).lineTo(-26, -50).lineTo(-26, -44).closePath().fill(0x5f6b88).stroke({ width: 2.5, color: DARK });
    g.rect(10, -40, 22, 4).fill(0x8f643a).stroke({ width: 2, color: DARK });
    g.rect(26, -46, 8, 12).fill(0x8a93b3).stroke({ width: 2, color: DARK });
    this.root.addChild(g, this.name);
  }
  sync(_b: Entity, x: number, y: number) {
    this.g.position.set(x, y);
    this.name.position.set(x, y - 62);
  }
}

VIEWS.bench = () => new BenchView();
VIEWS.door = (_e, c) => new DoorView(c.w);
VIEWS.giver = (e, c) => new GiverView(e, c.art, c.w, c.me);
VIEWS.relic = (e) => new RelicView(e);
