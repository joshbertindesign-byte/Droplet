import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { SLAM_R, WIND } from '../game/golem';
import { OUTLINE, type Art } from './art';
import { dropletSprite, VIEWS, ZombieView, type View } from './views';

/** Views for the brute, the shieldbearer and its shield, and golems. */

const DARK = 0x14182c;
const FONT = 'system-ui, sans-serif';
const label = (text: string, size: number, fill: number, weight = '700') => {
  const t = new Text({ text, style: { fontFamily: FONT, fontWeight: weight as '700', fontSize: size, fill, stroke: { color: DARK, width: 3.5, join: 'round' } } });
  t.anchor.set(0.5);
  return t;
};

// ---------------------------------------------------------------- brute and shieldbearer

/** A zombie with a name over its head, a blinking "!" while it's about to act, and lifting arms for the brute. */
class SpecialZombieView implements View {
  root = new Container();
  private base: ZombieView;
  private arms = new Graphics();
  private name: Text;
  private warn = label('!', 22, 0xff6b6b, '900');

  constructor(e: Entity, art: Art) {
    this.base = new ZombieView(art);
    this.name = label(e.data.label, 11, e.data.labelColor ?? 0xffffff);
    this.root.addChild(this.base.root, this.arms, this.name, this.warn);
  }

  sync(m: Entity, x: number, y: number, T: number) {
    this.base.sync(m, x, y);
    const alive = m.hp > 0 && m.corpse <= 0;
    const lifting = !!m.data.held;
    const ty = y - 80 * m.size - (lifting ? 64 : 0);
    this.name.visible = alive;
    this.name.position.set(x, ty);
    this.warn.visible = alive && !!m.data.warn && Math.floor(T * 8) % 2 === 0;
    this.warn.position.set(x, ty - 18);
    const a = this.arms.clear();
    if (lifting && alive) for (const s of [-1, 1]) a.moveTo(x + s * 16, y - 50 * m.size).lineTo(x + s * 10, y - 82 * m.size).stroke({ width: 7, color: 0x9a5f44, cap: 'round' });
  }
}

class ShieldView implements View {
  root = new Container();
  private g = new Graphics();
  constructor() {
    const g = this.g;
    const w = 24;
    const h = 66;
    g.roundRect(-w / 2, -h, w, h, 8).fill(0x7d8aa8).stroke({ width: 3, color: DARK });
    g.roundRect(-w / 2 + 4, -h + 4, w - 8, h - 8, 6).fill(0xaab6d0);
    g.rect(-w / 2, -h * 0.72, w, 4).rect(-w / 2, -h * 0.28, w, 4).fill(0x5f6b88);
    g.circle(0, -h / 2, 6).fill(0xffd84a).stroke({ width: 3, color: DARK });
    this.root.addChild(g);
  }
  sync(s: Entity, x: number, y: number) {
    const st = s.data.mode;
    const g = this.g;
    g.position.set(x, y);
    g.pivot.set(0, 0);
    if (st === 'flat') {
      g.rotation = Math.PI / 2;
      g.position.set(x - 33, y - 12);
    } else if (st === 'thrown' || (st === 'held' && s.flying > 0)) {
      g.pivot.set(0, -33);
      g.position.set(x, y - 33);
      g.rotation = s.age * 14;
    } else if (st === 'carried') {
      g.position.set(x, y - 8);
      g.rotation = -0.25 * (s.face || 1);
    } else g.rotation = 0;
  }
}

// ---------------------------------------------------------------- golems

const GOLEM_COLS = { body: 0x8d93a6, dark: 0x666c82, light: 0xa9afc0, flash: 0xffffff };

class GolemView implements View {
  root = new Container();
  private plan = new Graphics();
  private planText = label('', 12, 0xffb86b);
  private tele = new Graphics();
  private outer = new Container();
  private back = new Graphics();
  private front = new Graphics();
  private stars = new Graphics();
  private body;

  constructor(private art: Art) {
    this.body = dropletSprite(art.tints.stone ?? art.hero);
    this.outer.addChild(this.back, this.body, this.front);
    this.root.addChild(this.plan, this.planText, this.tele, this.outer, this.stars);
  }

  sync(g: Entity, x: number, y: number, T: number) {
    const d = g.data;
    const k = g.size;

    // Where it's going next, and when.
    const pl = this.plan.clear();
    this.planText.visible = d.state === 'idle';
    if (d.state === 'idle') {
      const a = Math.min(x, d.tx);
      const b = Math.max(x, d.tx);
      for (let sx = a; sx < b; sx += 14) pl.moveTo(sx, y - 6).lineTo(Math.min(b, sx + 5), y - 6);
      pl.stroke({ width: 3, color: 0xff9a3d, alpha: 0.75 });
      pl.roundRect(d.tx - 58 * k, y - 160 * k, 116 * k, 160 * k, 18).fill({ color: 0xff9a3d, alpha: 0.12 }).stroke({ width: 2.5, color: 0xff9a3d, alpha: 0.8 });
      const secs = (d.rest > 0 ? d.rest : 0) + Math.abs(d.tx - x) / 15;
      this.planText.text = d.rest > 0 ? `golem moves in ${Math.ceil(d.rest)} s` : `golem arrives in ${Math.ceil(secs)} s`;
      this.planText.position.set(d.tx, y - 170 * k);
    }

    // The slam's reach, growing while it winds up.
    const te = this.tele.clear();
    const R = SLAM_R * k;
    if (d.state === 'wind') {
      const f = 1 - d.t / WIND;
      te.circle(x, y - 60, R).fill({ color: 0xff5a3c, alpha: 0.08 + 0.14 * f }).stroke({ width: 3, color: 0xff6b4a });
      te.circle(x, y - 60, R * f).stroke({ width: 3, color: 0xff6b4a, alpha: 0.6 });
    } else if (d.state === 'slam') {
      const f = 1 - d.t / 0.45;
      te.circle(x, y - 60, R * (0.3 + 0.7 * f)).stroke({ width: 20 * (1 - f) + 2, color: 0xffdca0, alpha: 1 - f });
    }

    // Body: fists rise during the wind-up and crash down on the slam.
    let fy = -40;
    let st = 1;
    let glow = 0.35;
    let jx = 0;
    if (d.state === 'wind') {
      const f = 1 - d.t / WIND;
      fy = -40 - 170 * Math.min(1, f * 1.6);
      st = 1 + 0.08 * f;
      glow = 0.35 + 0.65 * f;
      jx = Math.sin(T * 90) * 3 * f;
    } else if (d.state === 'slam') {
      fy = -8;
      st = 0.88;
      glow = 1;
    } else if (d.state === 'down') {
      fy = -12;
      st = 0.86;
      glow = 0.05;
    }
    const walking = d.state === 'idle' && d.rest <= 0 && Math.abs(d.tx - x) > 2;
    const hop = d.hop > 0 ? Math.sin((d.hop / 0.5) * Math.PI) * 70 : 0;
    this.outer.position.set(x + jx, y - hop - (walking ? Math.abs(Math.sin(d.step * 4)) * 5 : 0));
    this.outer.scale.set((0.85 * k * g.face) / st, 0.85 * k * st);
    const flash = g.flash > 0;
    this.body.texture = flash ? this.art.white : this.art.tints.stone ?? this.art.hero;
    const C = flash ? { body: 0xffffff, dark: 0xffffff, light: 0xffffff } : GOLEM_COLS;
    this.back.clear().circle(-80, fy, 34).fill(C.dark).stroke({ width: 10, color: OUTLINE });
    const f = this.front.clear();
    f.moveTo(-20, -150).lineTo(-6, -128).lineTo(-18, -112).moveTo(-58, -60).lineTo(-40, -48).lineTo(-46, -30).moveTo(52, -16).lineTo(40, -8).stroke({ width: 5, color: 0x4a4f63, cap: 'round' });
    f.ellipse(-44, -96, 16, 7).ellipse(-20, -6, 20, 6).fill(0x7fbf6a);
    f.poly([18, -80, 48, -68, 46, -54, 22, -58]).fill({ color: 0xff9632, alpha: Math.min(1, glow + 0.4) }).stroke({ width: 5, color: OUTLINE });
    f.poly([56, -66, 72, -76, 72, -58, 58, -54]).fill({ color: 0xff9632, alpha: Math.min(1, glow + 0.4) }).stroke({ width: 5, color: OUTLINE });
    f.moveTo(36, -38).lineTo(64, -41).stroke({ width: 7, color: OUTLINE });
    f.poly([4, -40, 18, -24, 4, -8, -10, -24]).fill({ color: 0xff9632, alpha: glow }).stroke({ width: 5, color: OUTLINE });
    f.circle(106, fy, 37).fill(C.body).stroke({ width: 10, color: OUTLINE });
    f.moveTo(92, fy - 6).lineTo(120, fy - 2).moveTo(94, fy + 10).lineTo(118, fy + 13).stroke({ width: 5, color: 0x4a4f63 });

    // Dizzy stars while it's down.
    const s = this.stars.clear();
    if (d.state === 'down')
      for (let i = 0; i < 3; i++) {
        const a = T * 5 + i * 2.1;
        s.circle(x + (Math.cos(a) * 46 - 10) * k, y - 176 * k + Math.sin(a) * 10, 6).fill(0xffd84a).stroke({ width: 2, color: OUTLINE });
      }
  }
}

/** What's left of a golem while it rebuilds itself. */
class RubbleView implements View {
  root = new Container();
  private g = new Graphics();
  constructor() {
    for (const [ox, oy, rx, ry] of [[-44, -14, 26, 16], [30, -12, 30, 14], [-6, -26, 28, 20], [0, -8, 22, 10]]) this.g.ellipse(ox, oy, rx, ry).fill(GOLEM_COLS.body).stroke({ width: 3, color: OUTLINE });
    this.root.addChild(this.g);
  }
  sync(r: Entity, x: number, y: number, T: number) {
    this.g.position.set(x, y);
    this.g.alpha = r.data.t < 1.5 ? 0.5 + 0.5 * Math.sin(T * 20) : 1;
  }
}

const plainZombie = VIEWS.zombie;
VIEWS.zombie = (e, c) => (e.data.label ? new SpecialZombieView(e, c.art) : plainZombie(e, c));
VIEWS.shield = () => new ShieldView();
VIEWS.golem = (_e, c) => new GolemView(c.art);
VIEWS.rubble = () => new RubbleView();
