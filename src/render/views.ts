import { nestBar } from './arena';
import { SHOWSTOPPER, isBigStar } from '../game/showstopper';
import { Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import type { Entity } from '../sim/entity';
import type { TileMap } from '../sim/tiles';
import type { World } from '../sim/world';
import { rockLanding } from '../game/altar';
import { beesOf, HIVE_LEAVE, HIVE_RX, HIVE_RY, hiveOf, inRing, keeperTarget, ringScale, ringX, ringY, setSpot } from '../game/beekeeper';
import { aimAngle, ballSpec, CHARGE_MAX, predictBall, shotMode } from '../game/pirate';
import { ART, OUTLINE, SC, type Art } from './art';

/** A drawable for one entity. `sync` is called every frame with the smoothed position. */
export interface View {
  root: Container;
  /** For players: the class this view draws. A class switch gets a fresh view. */
  cls?: string;
  sync(e: Entity, x: number, y: number, time: number): void;
}

/** Josh's droplet body as a sprite, placed in body units (feet at 0,0). */
export function dropletSprite(tex: Texture): Sprite {
  const s = new Sprite(tex);
  s.anchor.set(ART.cx / ART.view, ART.bottom / ART.view);
  s.width = s.height = ART.view * ART.unit;
  return s;
}

function limb(g: Graphics, x1: number, y1: number, x2: number, y2: number, col: number) {
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 34, color: OUTLINE, cap: 'round' });
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 18, color: col, cap: 'round' });
}

/** Squash, stretch, lean, blink and the flattened splash when knocked out. Shared by every class. */
function syncDroplet(outer: Container, inner: Container, p: Entity, x: number, y: number, T: number) {
  const d = p.data;
  outer.position.set(x, y);
  if (d.dead > 0) {
    outer.alpha = Math.max(0, d.dead - 0.6);
    outer.scale.set(SC * p.face * 1.5, SC * 0.35);
    inner.rotation = 0;
    return;
  }
  outer.alpha = d.inv > 0 && d.dash <= 0 && !d.dive && Math.floor(d.inv * 16) % 2 ? 0.45 : 1;
  let st = p.onGround ? 1 - d.sq * 1.4 + 0.03 * Math.sin(T * (Math.abs(p.vx) > 20 ? 16 : 4)) : 1 + Math.min(0.16, Math.abs(p.vy) / 4000);
  if (d.dash > 0) st = 0.82;
  const scale = SC * (isBigStar(p) ? SHOWSTOPPER.bigScale : 1);
  outer.scale.set((scale * p.face) / st, scale * st);
  inner.rotation = Math.max(-0.14, Math.min(0.14, (p.vx * p.face) / 1800));
}

// ---------------------------------------------------------------- luchador

export class LuchadorView implements View {
  root = new Container();
  cls = 'lucha';
  private outer = new Container();
  private inner = new Container();
  private flames = new Graphics();
  private swoosh = new Graphics();
  private trail = new Graphics();
  private flaming = false;
  private swinging = false;
  private trailing = false;

  constructor(art: Art) {
    this.inner.addChild(this.flames, dropletSprite(art.hero), dropletSprite(art.face), this.swoosh);
    this.outer.addChild(this.inner);
    this.root.addChild(this.trail, this.outer);
  }

  sync(p: Entity, x: number, y: number, T: number) {
    const d = p.data;
    const dead = d.dead > 0;
    syncDroplet(this.outer, this.inner, p, x, y, T);

    // Dash and dive streaks, in world space.
    const trailing = !dead && (d.dash > 0 || !!d.dive);
    const tr = this.trail;
    if (trailing || this.trailing) tr.clear();
    this.trailing = trailing;
    if (trailing) {
      if (d.dive) for (const o of [-18, 0, 18]) tr.moveTo(x + o, y - 70).lineTo(x + o, y - 120);
      else for (const o of [-48, -30, -12]) tr.moveTo(x - d.dashDir * 20, y + o).lineTo(x - d.dashDir * 70, y + o);
      tr.stroke({ width: 5, color: d.dive ? 0xffd84a : 0xc9ecff, alpha: 0.5, cap: 'round' });
    }

    // Heat flames behind the body.
    const h = d.heat / 100;
    const flaming = h > 0.08 && !dead;
    const f = this.flames;
    if (flaming || this.flaming) f.clear();
    this.flaming = flaming;
    if (flaming) {
      const F = [[-78, -96], [-56, -138], [-34, -186], [-8, -160], [18, -134]];
      for (let i = 0; i < F.length; i++) {
        const len = (26 + 90 * h) * (0.75 + 0.25 * Math.sin(T * 14 + i * 1.7));
        const [fx, fy] = F[i];
        f.moveTo(fx - 14, fy)
          .quadraticCurveTo(fx - 10, fy - len * 0.6, fx - 6 + 6 * Math.sin(T * 9 + i), fy - len)
          .quadraticCurveTo(fx + 12, fy - len * 0.5, fx + 14, fy)
          .fill(h > 0.6 ? 0xff7a2e : 0xffab4a);
        f.moveTo(fx - 6, fy)
          .quadraticCurveTo(fx - 3, fy - len * 0.35, fx, fy - len * 0.55)
          .quadraticCurveTo(fx + 5, fy - len * 0.3, fx + 6, fy)
          .fill(0xffe07a);
      }
    }

    // The white swoosh of a chop.
    const swinging = d.swing >= 0 && !dead;
    const s = this.swoosh;
    if (swinging || this.swinging) s.clear();
    this.swinging = swinging;
    if (swinging) {
      const pr = Math.min(1, Math.max(0, d.swing));
      const ext = Math.sin(pr * Math.PI) * 90;
      const rr = 60 + ext * 0.5;
      s.moveTo(70 + rr * Math.cos(-1.1), -60 + rr * Math.sin(-1.1)).arc(70, -60, rr, -1.1, 1.0).stroke({ width: 12, color: 0xffffff, alpha: (1 - pr) * 0.9, cap: 'round' });
    }
  }
}

// ---------------------------------------------------------------- zombie

const ZCOL = {
  normal: [0x9cc26b, 0x6d9a4c],
  big: [0xc9c25a, 0x9a9440],
  corpse: [0xaab4a0, 0x808a78],
  flash: [0xffffff, 0xffffff],
};

export class ZombieView implements View {
  root = new Container();
  private outer = new Container();
  private inner = new Container();
  private back = new Graphics();
  private body: Sprite;
  private face = new Graphics();
  private front = new Graphics();
  private bar = new Graphics();
  private key = '';
  private barShown = false;

  constructor(private art: Art) {
    this.body = dropletSprite(art.zombie);
    this.inner.addChild(this.back, this.body, this.face, this.front);
    this.outer.addChild(this.inner);
    this.root.addChild(this.outer, this.bar);
  }

  sync(m: Entity, x: number, y: number) {
    const t = m.age;
    const big = !!m.flags.heavy;
    const corpse = m.corpse > 0 || m.hp <= 0;
    const wind = m.data.state === 'wind' && m.stun <= 0;
    const grow = m.spawn > 0 ? Math.max(0.05, 1 - m.spawn) : 1;
    let sy = 1 + 0.04 * Math.sin(t * 8) + (big ? 0.04 * Math.sin(t * 3) : 0);
    if (wind) sy = 0.78 + 0.1 * Math.sin(t * 40);
    const s = SC * m.size;
    this.outer.position.set(x, y);
    this.outer.scale.set((s * m.face) / (wind ? 0.9 : 1), s * grow * sy);
    this.inner.rotation = m.heldBy ? Math.sin(t * 30) * 0.2 : corpse ? t * 12 : m.onGround ? 0.1 + 0.08 * Math.sin(t * 4) : m.flying > 0 ? t * 9 : 0.3;
    this.outer.alpha = corpse ? 0.7 : 1;

    const flash = m.flash > 0;
    const col = flash ? ZCOL.flash : corpse ? ZCOL.corpse : big ? ZCOL.big : ZCOL.normal;
    this.body.texture = flash ? this.art.white : corpse ? this.art.corpse : big ? this.art.bigZombie : this.art.zombie;

    // The face and arms only change with colour state, so redraw them only then.
    const key = `${flash}${corpse}${big}${wind}`;
    if (key !== this.key) {
      this.key = key;
      limb(this.back.clear(), 40, -30, 100, -36, col[1]);
      const g = this.face.clear();
      g.circle(-30, -44, 9).circle(-8, -22, 6).circle(-46, -74, 5).fill(big ? 0x8a8436 : 0x5c8540);
      g.moveTo(-22, -118).lineTo(8, -112).moveTo(-14, -126).lineTo(-17, -108).moveTo(-2, -124).lineTo(-5, -106).stroke({ width: 5, color: OUTLINE, cap: 'round' });
      g.circle(32, -68, 15).fill(wind ? 0xff6b4a : 0xf4f7e8).stroke({ width: 6, color: OUTLINE });
      g.circle(36, -64, 4).fill(OUTLINE);
      g.moveTo(55, -76).lineTo(69, -60).moveTo(69, -76).lineTo(55, -60).stroke({ width: 7, color: OUTLINE, cap: 'round' });
      g.moveTo(30, -40).lineTo(38, -33).lineTo(46, -41).lineTo(54, -33).lineTo(62, -41).stroke({ width: 7, color: OUTLINE, cap: 'round', join: 'round' });
      limb(this.front.clear(), 52, -50, 116, -60, col[0]);
    }

    // Health bar once it's been hurt.
    const showBar = m.spawn <= 0 && m.hp > 0 && m.hp < m.maxHp && !m.heldBy;
    if (!showBar && !this.barShown) return;
    this.barShown = showBar;
    const b = this.bar.clear();
    if (showBar) {
      const w = 44 * m.size;
      const bx = x - w / 2;
      const by = y - 80 * m.size;
      b.rect(bx - 2, by - 2, w + 4, 9).fill(OUTLINE);
      b.rect(bx, by, w, 5).fill(0x4a2630);
      b.rect(bx, by, w * Math.max(0, m.hp / m.maxHp), 5).fill(0xff6b6b);
    }
  }
}

// ---------------------------------------------------------------- crate

export class CrateView implements View {
  root = new Container();
  private box = new Graphics();

  constructor() {
    const g = this.box;
    g.roundRect(-20, -20, 40, 40, 4).fill(0xc4904f).stroke({ width: 3, color: OUTLINE });
    g.moveTo(-20, -6).lineTo(20, -6).moveTo(-20, 7).lineTo(20, 7).stroke({ width: 2, color: 0x8a5a2b, alpha: 0.8 });
    g.moveTo(-15, -15).lineTo(15, 15).stroke({ width: 5, color: 0x9a6a38 });
    g.rect(-20, -20, 40, 40).stroke({ width: 3, color: OUTLINE });
    this.root.addChild(this.box);
  }

  sync(c: Entity, x: number, y: number) {
    this.box.position.set(x, y - 20);
    if (c.onGround || c.heldBy) this.box.rotation *= 0.6;
    else if (c.flying > 0) this.box.rotation += c.vx / 6000;
  }
}

/** What a view factory gets: the entity, the art, and the world (for views that look things up). */
export interface ViewContext {
  art: Art;
  w: World;
  /** The player this screen belongs to. */
  me: number;
}
export type ViewFactory = (e: Entity, ctx: ViewContext) => View;

/**
 * How each kind of entity is drawn, by kind. A new kind of thing registers its view
 * here (see render/worldviews.ts for scenery, banks and adventurers).
 */
export const VIEWS: Record<string, ViewFactory> = {
  shadowThrow: () => ({ root: new Container(), sync() {} }),
  powerStar: () => ({ root: new Container(), sync() {} }),
  zombie: (_e, c) => new ZombieView(c.art),
  crate: () => new CrateView(),
  ball: () => new BallView(),
  bee: () => new BeeView(),
  swarmBee: () => new BeeView(),
  hive: (_e, c) => new HiveView(c.w),
  burrow: (_e, c) => new BurrowView(c.w, c.me),
  sack: () => new SackView(),
  pickup: (e) => new PickupView(e.data.k),
  chest: () => new ChestView(),
  barrel: () => new BarrelView(),
  key: (e) => new KeyView(e.data.tier),
  item: (e) => new ItemView(e.data.item?.type),
  altar: () => new AltarView(),
  token: () => new TokenView(),
  boss: () => new BossView(),
  bat: () => new BatView(),
  rock: (_e, c) => new RockView(c.w),
  slamRock: (_e, c) => new RockView(c.w),
};
/** Players are drawn by class. */
export const PLAYER_VIEWS: Record<string, ViewFactory> = {
  lucha: (_e, c) => new LuchadorView(c.art),
  pirate: (_e, c) => new PirateView(c.art, c.w.map),
  bee: (_e, c) => new KeeperView(c.art, c.w),
};
/** Kinds drawn behind everything else (big flat things you walk in front of). */
export const BACK_KINDS = new Set(['hive', 'burrow', 'altar', 'decor', 'bank', 'door', 'rubble']);

/** Something to show for a kind nobody registered a view for: a box with its name. */
class MissingView implements View {
  root = new Container();
  private g = new Graphics();
  private t: Text;
  constructor(kind: string) {
    this.t = new Text({ text: kind, style: { fontFamily: 'system-ui, sans-serif', fontSize: 11, fill: 0xffffff } });
    this.t.anchor.set(0.5, 1);
    this.root.addChild(this.g, this.t);
  }
  sync(e: Entity, x: number, y: number) {
    this.g.clear().rect(x - e.hw, y - e.h, e.hw * 2, e.h).stroke({ width: 2, color: 0xff00ff });
    this.t.position.set(x, y - e.h - 4);
  }
}

export function makeView(e: Entity, art: Art, w: World, me = 0): View {
  const ctx = { art, w, me };
  if (e.kind === 'player') return (PLAYER_VIEWS[e.data.cls] ?? PLAYER_VIEWS.lucha)(e, ctx);
  return (VIEWS[e.kind] ?? (() => new MissingView(e.kind)))(e, ctx);
}

// ---------------------------------------------------------------- pirate

const DARK = 0x14182c;

export class PirateView implements View {
  root = new Container();
  cls = 'pirate';
  private arc = new Graphics(); // aiming arc, world space
  private cannon = new Graphics(); // barrel, local to its own transform
  private wheel = new Graphics();
  private outer = new Container();
  private inner = new Container();
  private meter = new Graphics();
  private label: Text;
  private lastBarrel = '';

  constructor(art: Art, private map: TileMap) {
    this.inner.addChild(dropletSprite(art.hero), dropletSprite(art.face));
    this.outer.addChild(this.inner);
    this.wheel.circle(0, 0, 9).fill(0x7a5230).stroke({ width: 3, color: DARK });
    this.label = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 12, fill: 0xffd84a, stroke: { color: DARK, width: 3.5, join: 'round' } } });
    this.label.anchor.set(0.5, 1);
    this.root.addChild(this.arc, this.cannon, this.wheel, this.outer, this.meter, this.label);
  }

  sync(p: Entity, x: number, y: number, T: number) {
    const d = p.data;
    const dead = d.dead > 0;
    syncDroplet(this.outer, this.inner, p, x, y, T);
    this.cannon.visible = this.wheel.visible = !dead;
    const k = d.charging ? Math.min(1, d.ch / CHARGE_MAX) : 0;

    // The cannon sits behind the pirate so his face stays clear.
    const L = 54 + 10 * k;
    const R = 12 + 5 * k;
    const flash = d.charging && k >= 1 && Math.floor(T * 10) % 2 === 1;
    const key = `${L.toFixed(1)}${flash}`;
    if (key !== this.lastBarrel) {
      this.lastBarrel = key;
      const g = this.cannon.clear();
      g.moveTo(-18, -R).lineTo(L, -R * 0.8).lineTo(L, R * 0.8).lineTo(-18, R).quadraticCurveTo(-30, 0, -18, -R).closePath()
        .fill(flash ? 0x5a4a6a : 0x3a3f55).stroke({ width: 3, color: DARK, join: 'round' });
      g.ellipse(L, 0, 4, R * 0.8).fill(DARK);
      g.moveTo(8, -R * 0.95).lineTo(8, R * 0.95).moveTo(L - 8, -R * 0.8).lineTo(L - 8, R * 0.8).stroke({ width: 3, color: 0xc9a24a });
    }
    this.cannon.position.set(x + p.face * (16 - d.kick * 18), y - 18);
    this.cannon.scale.set(p.face, 1);
    this.cannon.rotation = -d.aim * p.face;
    this.wheel.position.set(x + p.face * 10, y - 8);

    // While charging: the arc to where the ball lands, and a ring showing the charge.
    const a = this.arc.clear();
    const m = this.meter.clear();
    this.label.visible = d.charging && !dead;
    if (!d.charging || dead) return;
    const spec = ballSpec(p, d.ch, d.aim);
    const mode = shotMode(p);
    if (mode === 'down') {
      // Straight down, through the platforms.
      for (let yy = y + 20; yy < y + 360; yy += 16) a.circle(x, yy, 3);
      a.fill({ color: 0xffffff, alpha: 0.85 });
    } else {
      const path = predictBall(this.map, spec);
      for (const pt of path.pts) a.circle(pt.x, pt.y, 3);
      a.fill({ color: 0xffffff, alpha: 0.85 });
      if (path.end && mode === 'ball') a.circle(path.end.x, path.end.y, spec.r).stroke({ width: 2, color: 0xffffff, alpha: 0.9 });
    }
    const cy = y - 110;
    m.circle(x, cy, 15).stroke({ width: 8, color: DARK });
    m.moveTo(x, cy - 15).arc(x, cy, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).stroke({ width: 5, color: k >= 1 ? 0xff9a3d : 0xffd84a });
    const lob = d.aim === aimAngle(true, false) ? 'high' : d.aim === aimAngle(false, true) ? 'low' : 'mid';
    this.label.text = mode === 'down' ? 'down through the deck' : mode === 'grape' ? `grape shot · ${lob}` : `${lob} · ${Math.round(2 + 4 * k)} s`;
    this.label.position.set(x, cy - 20);
  }
}

// ---------------------------------------------------------------- cannonball

export class BallView implements View {
  root = new Container();
  private shadow = new Graphics();
  private glow = new Graphics();
  private ball = new Graphics();
  private bar = new Graphics();
  private r = 0;
  private spiked = false;

  constructor() {
    this.root.addChild(this.shadow, this.glow, this.ball, this.bar);
  }

  sync(b: Entity, x: number, y: number, T: number) {
    const d = b.data;
    if (d.r !== this.r || !!d.spikes !== this.spiked) {
      this.r = d.r;
      this.spiked = !!d.spikes;
      const r = d.r;
      // Red hot, shadow and plain balls.
      const fill = d.hot ? 0xb8402a : d.shadow ? 0x3b2758 : 0x2f3448;
      this.ball.clear().circle(0, 0, r).fill(fill).stroke({ width: r < 10 ? 2 : 3, color: DARK });
      this.ball.circle(-r * 0.35, -r * 0.35, r * 0.35).fill({ color: 0xffffff, alpha: 0.22 });
      this.ball.moveTo(r * 0.6, 0).arc(0, 0, r * 0.6, 0, 2).stroke({ width: 2, color: 0xffffff, alpha: 0.18 });
      if (d.spikes) {
        // Davy Jones' Spikes: iron spikes all round (they turn with the ball).
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          this.ball.poly([c * r - s * 4, s * r + c * 4, c * (r + 9), s * (r + 9), c * r + s * 4, s * r - c * 4]).fill(0x8a93b3).stroke({ width: 2, color: DARK });
        }
      }
      this.shadow.clear().ellipse(0, r - 2, r * 0.9, 4).fill({ color: DARK, alpha: 0.18 });
    }
    const cy = y - d.r;
    this.root.alpha = Math.min(1, d.life / 0.6) * (d.shadow ? 0.55 : 1);
    this.ball.position.set(x, cy);
    this.ball.rotation = d.spin;
    this.shadow.position.set(x, cy);
    const gl = this.glow.clear();
    if (d.ridden) gl.circle(x, cy, d.r + 8).fill({ color: 0xff9a3d, alpha: 0.25 + 0.15 * Math.sin(T * 20) });
    if (d.hot) gl.circle(x, cy, d.r + 6).fill({ color: 0xff6b3d, alpha: 0.3 + 0.15 * Math.sin(T * 30) });
    if (d.called > 0) gl.circle(x, cy, d.r + 10).stroke({ width: 3, color: 0x8fe9ff, alpha: 0.6 + 0.3 * Math.sin(T * 20) });
    const bar = this.bar.clear();
    if (d.life < d.max && d.max > 3) {
      const w = d.r * 1.4;
      bar.rect(x - w / 2, y - 2 * d.r - 12, w, 4).fill({ color: DARK, alpha: 0.6 });
      bar.rect(x - w / 2, y - 2 * d.r - 12, (w * Math.max(0, d.life)) / d.max, 4).fill(0xe9ecf7);
    }
  }
}

// ---------------------------------------------------------------- beekeeper

const YELLOW = 0xffd84a;
const BAD = 0xff6b6b;

/** A dashed ellipse (Pixi has no dashed lines). */
function dashedEllipse(g: Graphics, x: number, y: number, rx: number, ry: number, dash: number) {
  const n = Math.max(12, Math.round((Math.PI * (rx + ry)) / dash));
  for (let i = 0; i < n; i += 2) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    g.moveTo(x + Math.cos(a0) * rx, y + Math.sin(a0) * ry).lineTo(x + Math.cos(a1) * rx, y + Math.sin(a1) * ry);
  }
}

/** A short arrow. dir is a unit vector. */
function arrow(g: Graphics, x: number, y: number, dx: number, dy: number, len: number, color: number) {
  const L = Math.hypot(dx, dy) || 1;
  dx /= L;
  dy /= L;
  const ex = x + dx * len;
  const ey = y + dy * len;
  g.moveTo(x, y).lineTo(ex, ey).stroke({ width: 4, color, cap: 'round' });
  g.moveTo(ex, ey)
    .lineTo(ex - dx * 10 - dy * 7, ey - dy * 10 + dx * 7)
    .lineTo(ex - dx * 10 + dy * 7, ey - dy * 10 - dx * 7)
    .closePath()
    .fill(color);
}

/** A bee, drawn at its feet (x, y), facing d. */
function drawBee(g: Graphics, flash: boolean) {
  g.clear();
  g.moveTo(-30, -4).lineTo(-46, 1).lineTo(-30, 6).closePath().fill(DARK);
  g.ellipse(0, 0, 33, 21).fill(flash ? 0xffffff : YELLOW);
  if (!flash) for (const sx of [-22, -8]) g.rect(sx, -19, 8, 38).fill(0x2b2f4a);
  g.ellipse(0, 0, 33, 21).stroke({ width: 3, color: DARK });
  g.ellipse(18, -5, 5, 6.5).fill(DARK);
  g.circle(19.5, -7, 2).fill(0xffffff);
  g.moveTo(14, 7).quadraticCurveTo(19, 11, 25, 6).stroke({ width: 2.5, color: DARK, cap: 'round' });
  g.moveTo(22, -17).quadraticCurveTo(28, -32, 36, -30).stroke({ width: 2.5, color: DARK, cap: 'round' });
  g.circle(36, -30, 3).fill(DARK);
}

export class BeeView implements View {
  root = new Container();
  private body = new Container();
  private wings = new Graphics();
  private g = new Graphics();
  private bar = new Graphics();
  private flashing: boolean | null = null;

  constructor() {
    this.body.addChild(this.wings, this.g);
    this.root.addChild(this.body, this.bar);
  }

  sync(b: Entity, x: number, y: number) {
    const d = b.data;
    const flash = d.flash > 0;
    if (flash !== this.flashing) {
      this.flashing = flash;
      drawBee(this.g, flash);
    }
    const bob = d.mode === 'air' ? Math.sin(d.t * 6) * 2 : d.mode === 'held' ? Math.sin(d.t * 8) * 2 : 0;
    this.body.position.set(x, y - 22 + bob);
    this.body.scale.set(d.dir || 1, 1);
    this.root.alpha = d.mode === 'home' ? 0.55 : 1;
    const f = 8 + 12 * Math.abs(Math.sin(d.t * 34));
    const wg = this.wings.clear();
    wg.ellipse(-8, -24, 20, f).fill({ color: 0xe9f0ff, alpha: 0.8 }).stroke({ width: 2, color: DARK });
    wg.ellipse(10, -24, 17, f * 0.85).fill({ color: 0xe9f0ff, alpha: 0.8 }).stroke({ width: 2, color: DARK });
    const bar = this.bar.clear();
    if (d.jellyReady) bar.circle(x + 29, y - 65, 4).fill(0xffc345).stroke({ width: 1, color: DARK });
    if (b.kind !== 'swarmBee' && d.mode !== 'home' && !b.heldBy) {
      bar.rect(x - 26, y - 64, 52, 7).fill(DARK);
      bar.rect(x - 24, y - 62, 48 * Math.max(0, d.hp / 100), 3).fill(d.hp > 35 ? YELLOW : BAD);
    }
  }
}

export class HiveView implements View {
  root = new Container();
  private ring = new Graphics();
  private hive = new Graphics();
  private pips = new Graphics();
  private warn = new Graphics();
  private label: Text;
  private placed = false;

  constructor(private w: World) {
    this.label = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 13, fill: 0xff9a8a, stroke: { color: DARK, width: 3.5, join: 'round' } } });
    this.label.anchor.set(0.5, 1);
    this.root.addChild(this.ring, this.hive, this.pips, this.warn, this.label);
  }

  sync(h: Entity, x: number, y: number, T: number) {
    if (!this.placed) {
      this.placed = true;
      const g = this.hive;
      for (let i = 0; i < 4; i++) g.ellipse(0, -8 - i * 13, 30 - i * 5, 9).fill(i % 2 ? 0xd9a441 : 0xe8b955).stroke({ width: 3, color: DARK });
      g.moveTo(-9, -56).arc(0, -56, 9, Math.PI, 0).closePath().fill(0xe8b955).stroke({ width: 3, color: DARK });
      g.ellipse(0, -10, 7, 6).fill(0x3a2a14);
    }
    this.hive.position.set(x, y);
    const away = h.data.away as number;
    const r = this.ring.clear();
    const rx = HIVE_RX * (h.data.range ?? 1), ry = HIVE_RY * (h.data.range ?? 1);
    r.ellipse(ringX(h), ringY(h), rx, ry).fill({ color: YELLOW, alpha: 0.05 });
    dashedEllipse(r, ringX(h), ringY(h), rx, ry, 8);
    r.stroke({ width: 2, color: YELLOW, alpha: away > 0 ? 0.55 + 0.35 * Math.sin(T * 14) : 0.28 });

    const p = this.w.get(h.data.owner);
    for (const net of (h.data.nets ?? []) as import('../game/beeSkills').HoneyNet[]) {
      const { platform, left, right } = net;
      const y = platform.y - 24;
      r.moveTo(platform.x, platform.y - 2).lineTo(platform.x + platform.w, platform.y - 2)
        .stroke({ width: 4, color: 0xffab32, alpha: 0.72 });
      for (const offset of [0, 7]) {
        r.moveTo(left, y + offset).quadraticCurveTo((left + right) / 2, y + 20 - offset, right, y + offset)
          .stroke({ width: 2.5, color: 0xffc44c, alpha: 0.85 });
      }
    }
    const pg = this.pips.clear();
    if (p) {
      const out = new Set(beesOf(this.w, p).map((b) => b.data.slot));
      (p.data.slots as { down: number }[]).forEach((s, i) => {
        pg.circle(x + (i - (p.data.slots.length - 1) / 2) * 12, y - 72, 4).fill(!out.has(i) && s.down <= 0 ? YELLOW : 0x5a5f78).stroke({ width: 1.5, color: DARK });
      });
    }
    const wg = this.warn.clear();
    this.label.visible = away > 0;
    if (away > 0) {
      const k = away / HIVE_LEAVE;
      wg.moveTo(x, y - 74).arc(x, y - 34, 40, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2).stroke({ width: 5, color: BAD });
      this.label.text = `packing up in ${Math.max(0, HIVE_LEAVE - away).toFixed(1)} s`;
      this.label.position.set(x, y - 84);
    }
  }
}

export class KeeperView implements View {
  root = new Container();
  cls = 'bee';
  private ghost = new Graphics();
  private outer = new Container();
  private inner = new Container();
  private trail = new Graphics();
  private label: Text;

  constructor(art: Art, private w: World) {
    this.inner.addChild(dropletSprite(art.hero), dropletSprite(art.face));
    this.outer.addChild(this.inner);
    this.label = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 12, fill: YELLOW, stroke: { color: DARK, width: 3.5, join: 'round' } } });
    this.label.anchor.set(0.5, 1);
    this.root.addChild(this.trail, this.ghost, this.outer, this.label);
  }

  sync(p: Entity, x: number, y: number, T: number) {
    const d = p.data;
    syncDroplet(this.outer, this.inner, p, x, y, T);
    const tr = this.trail.clear();
    if (d.dead <= 0 && d.dash > 0) {
      for (const o of [-48, -30, -12]) tr.moveTo(x - d.dashDir * 20, y + o).lineTo(x - d.dashDir * 70, y + o);
      tr.stroke({ width: 5, color: 0xc9ecff, alpha: 0.5, cap: 'round' });
    }

    // Show what A would do right now.
    const g = this.ghost.clear();
    this.label.visible = false;
    if (d.dead > 0) return;
    const t = keeperTarget(this.w, p);
    const hive = hiveOf(this.w, p);
    if (t.act === 'hive' && p.ground) {
      dashedEllipse(g, t.hiveX, p.ground.y, HIVE_RX * ringScale(p), HIVE_RY * ringScale(p), 5);
      g.stroke({ width: 2, color: YELLOW, alpha: 0.45 });
    }
    if (t.act === 'grab') {
      const b = this.w.get(t.bee!);
      if (b) {
        dashedEllipse(g, b.x, b.y - 22, 42, 30, 5);
        g.stroke({ width: 2.5, color: YELLOW });
      }
    }
    if (t.act === 'set' || t.act === 'still' || t.act === 'fly') {
      const s = setSpot(p);
      const col = inRing(hive, s.x, s.y - 22) ? YELLOW : BAD;
      dashedEllipse(g, s.x, s.y - 22, 33, 21, 5);
      g.stroke({ width: 2, color: col, alpha: 0.9 });
      if (t.act === 'still') g.rect(s.x - 8, s.y - 30, 6, 16).rect(s.x + 2, s.y - 30, 6, 16).fill(col).stroke({ width: 2, color: DARK });
      else arrow(g, s.x + p.face * 40, s.y - 22, p.face, 0, 18, col);
    }
    if (t.act === 'swoop') {
      const dir = Math.sign(d.inAx) || p.face;
      arrow(g, x + dir * 30, y - 30, dir, 1, 30, inRing(hive, x + dir * 200, y) ? YELLOW : BAD);
    }
    if (t.act === 'throw' || t.act === 'toss') {
      const dir = Math.sign(p.vx) || p.face;
      if (t.act === 'toss') arrow(g, x, y - 100, 0, -1, 20, inRing(hive, x, y - 190) ? YELLOW : BAD);
      else arrow(g, x + dir * 60, y - 40, dir, 0, 20, inRing(hive, x + dir * 120, y - 40) ? YELLOW : BAD);
    }
    if (t.label) {
      this.label.visible = true;
      this.label.text = 'A: ' + t.label;
      this.label.style.fill = t.act === 'none' ? 0xc9d1e8 : YELLOW;
      this.label.position.set(x, y - (d.carry ? 118 : 86));
    }
  }
}


// ---------------------------------------------------------------- burrows and loot

export class BurrowView implements View {
  root = new Container();
  private threads = new Graphics();
  private mound = new Graphics();
  private ring = new Graphics();
  private label: Text;
  private drawn = '';

  constructor(private w: World, private me: number) {
    this.label = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 11, fill: 0xff9a8a, stroke: { color: DARK, width: 3, join: 'round' } } });
    this.label.anchor.set(0.5, 1);
    this.root.addChild(this.threads, this.mound, this.ring, this.label);
  }

  sync(b: Entity, x: number, y: number, T: number) {
    const d = b.data;
    const g = this.mound;
    const key = `${d.state}${d.rare}`;
    if (key !== this.drawn) {
      this.drawn = key;
      g.clear();
      if (d.state === 'sealed') {
        g.ellipse(0, -3, 30, 6).fill(0x7a5a38);
        g.rect(-2, -14, 4, 10).fill(0x6cbc5f);
        g.ellipse(-5, -14, 5, 3).ellipse(5, -15, 5, 3).fill(0x6cbc5f);
      } else {
        const s = d.rare ? 1.35 : 1;
        g.moveTo(-34 * s, 0).quadraticCurveTo(-26 * s, -26 * s, 0, -28 * s).quadraticCurveTo(26 * s, -26 * s, 34 * s, 0).closePath()
          .fill(d.rare ? 0x4a3f6b : 0x8b6a45).stroke({ width: 3, color: DARK, join: 'round' });
        if (d.state === 'open') g.ellipse(0, -14 * s, 14 * s, 9 * s).fill(0x1a1424).stroke({ width: 3, color: DARK });
        if (d.rare) g.moveTo(-27, -11).lineTo(-13, -24).lineTo(-19, -32).moveTo(24, -8).lineTo(13, -22).stroke({ width: 2, color: 0xc58cff, alpha: 0.8 });
      }
    }
    const shaking = d.state === 'rumble' || (d.state === 'open' && d.spawnT < 0.6);
    g.position.set(x + (shaking ? Math.sin(T * 50) * 2 : 0), y);
    this.root.alpha = d.state === 'sealed' ? Math.max(0, 1 - d.fade / 20) : 1;

    if (d.destructible) {
      this.label.visible = false;
      this.ring.clear();
      if (d.state === 'open') nestBar(this.ring, b, x, y, this.w.input(this.me).view);
      return;
    }
    // Threads to the monsters it released.
    const th = this.threads.clear();
    if (d.state === 'open') {
      for (const id of d.brood as number[]) {
        const m = this.w.get(id);
        if (!m) continue;
        const L = Math.hypot(m.x - x, m.y - 20 * m.size - (y - 14));
        const n = Math.floor(L / 9);
        for (let i = 0; i < n; i += 2) {
          const a = i / n;
          const c = (i + 1) / n;
          th.moveTo(x + (m.x - x) * a, y - 14 + (m.y - 20 * m.size - y + 14) * a).lineTo(x + (m.x - x) * c, y - 14 + (m.y - 20 * m.size - y + 14) * c);
        }
      }
      th.stroke({ width: 1.5, color: d.rare ? 0xc58cff : 0x8b6a45, alpha: d.rare ? 0.3 : 0.35 });
    }

    // Seal progress while plugged.
    const r = this.ring.clear();
    this.label.visible = false;
    if (d.state === 'open' && (d.plugId || d.plugT > 0)) {
      const k = d.plugT / d.seal;
      r.circle(x, y - 60, 13).stroke({ width: 7, color: DARK });
      r.moveTo(x, y - 73).arc(x, y - 60, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k).stroke({ width: 4, color: d.brood.length && k >= 1 ? 0xff9a8a : 0x5fd08a });
      if (d.brood.length) {
        this.label.visible = true;
        this.label.text = `${d.brood.length} of its brood left`;
        this.label.position.set(x, y - 78);
      }
    }
  }
}

export class SackView implements View {
  root = new Container();
  private g = new Graphics();
  constructor() {
    this.g.moveTo(-14, 0).quadraticCurveTo(-18, -22, -4, -24).lineTo(4, -24).quadraticCurveTo(18, -22, 14, 0).closePath().fill(0xc9a46a).stroke({ width: 3, color: DARK });
    this.g.rect(-6, -28, 12, 5).fill(0x8f643a);
    this.root.addChild(this.g);
  }
  sync(_s: Entity, x: number, y: number) {
    this.g.position.set(x, y);
  }
}

const ING_COLORS = [0xc9d1e8, 0x7cc9f7, 0xc58cff];

export class PickupView implements View {
  root = new Container();
  private g = new Graphics();
  constructor(k: number) {
    this.g.circle(0, -6, 6).fill(ING_COLORS[k]).stroke({ width: 2, color: DARK });
    this.root.addChild(this.g);
  }
  sync(q: Entity, x: number, y: number, T: number) {
    this.g.position.set(x, y);
    this.g.visible = !(q.data.t > 22 && Math.floor(T * 8) % 2);
  }
}

const CHEST_COLORS = [
  [0xb07a43, 0x7a5230],
  [0xc9d1e8, 0x8a93b3],
  [0xffd84a, 0xc9a24a],
];

export class ChestView implements View {
  root = new Container();
  private g = new Graphics();
  private key = '';
  constructor() {
    this.root.addChild(this.g);
  }
  sync(c: Entity, x: number, y: number, T: number) {
    const flash = c.data.flash > 0;
    const key = `${c.data.tier}${flash}`;
    if (key !== this.key) {
      this.key = key;
      const [body, trim] = flash ? [0xffffff, 0xffffff] : (CHEST_COLORS[c.data.tier] ?? CHEST_COLORS[0]);
      const g = this.g.clear();
      g.roundRect(-22, -30, 44, 30, 4).fill(body).stroke({ width: 3, color: DARK });
      g.moveTo(-22, -18).lineTo(22, -18).stroke({ width: 3, color: DARK });
      g.rect(-24, -32, 6, 32).rect(18, -32, 6, 32).fill(trim).stroke({ width: 2, color: DARK });
      g.roundRect(-5, -22, 10, 9, 2).fill(0x3a3f55).stroke({ width: 2, color: DARK });
    }
    this.g.position.set(x, y);
    // A dropped chest blinks while its 5 minutes run out.
    this.g.alpha = c.data.lost > 0 && Math.floor(T * 3) % 2 ? 0.55 : 1;
  }
}

export class BarrelView implements View {
  root = new Container();
  private g = new Graphics();
  constructor() {
    const g = this.g;
    g.moveTo(-14, -40).quadraticCurveTo(-20, -20, -14, 0).lineTo(14, 0).quadraticCurveTo(20, -20, 14, -40).closePath().fill(0xa0723c).stroke({ width: 3, color: DARK });
    g.rect(-18, -31, 36, 4).rect(-18, -11, 36, 4).fill(0x3a3f55);
    g.moveTo(-5, -39).lineTo(-6, -1).moveTo(5, -39).lineTo(6, -1).stroke({ width: 2, color: 0x6b4420 });
    this.root.addChild(g);
  }
  sync(_b: Entity, x: number, y: number) {
    this.g.position.set(x, y);
  }
}

export class KeyView implements View {
  root = new Container();
  private g = new Graphics();
  constructor(tier: number) {
    const col = [0xb07a43, 0xc9d1e8, 0xffd84a][tier] ?? 0xb07a43;
    const g = this.g;
    g.circle(0, -8, 7).stroke({ width: 5, color: DARK }).circle(0, -8, 7).stroke({ width: 3, color: col });
    g.rect(-2, -1, 4, 16).fill(col).stroke({ width: 1.5, color: DARK });
    g.rect(2, 8, 6, 3).rect(2, 13, 4, 3).fill(col);
    this.root.addChild(g);
  }
  sync(k: Entity, x: number, y: number, T: number) {
    this.g.position.set(x, y - 10 + Math.sin(T * 4) * 3);
    this.g.rotation = Math.sin(T * 2) * 0.2;
    this.g.visible = !(k.data.t < 4 && Math.floor(T * 8) % 2);
  }
}

const ITEM_COLORS: Record<string, number> = { attachment: 0xff9a3d, hat: 0xc58cff, equipment: 0x5fd08a };

export class ItemView implements View {
  root = new Container();
  private g = new Graphics();
  constructor(type: string) {
    const g = this.g;
    g.roundRect(-9, -18, 18, 18, 4).fill(ITEM_COLORS[type] ?? 0xffffff).stroke({ width: 2.5, color: DARK });
    g.circle(0, -9, 3).fill(0xffffff);
    this.root.addChild(g);
  }
  sync(_q: Entity, x: number, y: number, T: number) {
    this.g.position.set(x, y);
    this.g.scale.set(1 + 0.08 * Math.sin(T * 6));
  }
}

// ---------------------------------------------------------------- altar, tokens, boss, bats, rocks

const PURPLE = 0xc58cff;

export class AltarView implements View {
  root = new Container();
  private glow = new Graphics();
  private stone = new Graphics();
  private gems = new Graphics();
  private label: Text;
  private gemKey = '';

  constructor() {
    const g = this.stone;
    g.moveTo(-54, 0).lineTo(-44, -40).lineTo(44, -40).lineTo(54, 0).closePath().fill(0x6d6590).stroke({ width: 3, color: DARK, join: 'round' });
    g.rect(-50, -52, 100, 12).fill(0x857caa).stroke({ width: 3, color: DARK });
    this.label = new Text({ text: 'Altar of the Matriarch', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 12, fill: PURPLE, stroke: { color: DARK, width: 3.5, join: 'round' } } });
    this.label.anchor.set(0.5, 0);
    this.root.addChild(this.glow, this.stone, this.gems, this.label);
  }

  sync(a: Entity, x: number, y: number, T: number) {
    const d = a.data;
    const sh = d.state === 'waking' ? Math.sin(T * 40) * 2 : 0;
    this.stone.position.set(x + sh, y);
    this.gems.position.set(x + sh, y);
    this.label.position.set(x, y + 8);
    const gl = this.glow.clear();
    if (d.state !== 'idle') gl.circle(x, y - 50, 90).fill({ color: PURPLE, alpha: 0.2 + 0.15 * Math.sin(T * 8) });
    const key = `${d.tokens}/${d.need}`;
    if (key !== this.gemKey) {
      this.gemKey = key;
      const g = this.gems.clear();
      for (let i = 0; i < d.need; i++) {
        const gx = -30 + i * 30;
        g.moveTo(gx, -74).lineTo(gx + 9, -62).lineTo(gx, -52).lineTo(gx - 9, -62).closePath().fill(i < d.tokens ? PURPLE : 0x2a2342).stroke({ width: 3, color: DARK });
      }
    }
  }
}

export class TokenView implements View {
  root = new Container();
  private glow = new Graphics();
  private gem = new Graphics();
  constructor() {
    this.gem.moveTo(0, -20).lineTo(16, 0).lineTo(0, 18).lineTo(-16, 0).closePath().fill(0x4a3f6b).stroke({ width: 3, color: DARK });
    this.gem.circle(0, 0, 6).fill(PURPLE);
    this.root.addChild(this.glow, this.gem);
  }
  sync(t: Entity, x: number, y: number, T: number) {
    this.glow.clear().circle(x, y - 18, 30).fill({ color: PURPLE, alpha: 0.25 + 0.15 * Math.sin(T * 6) });
    this.gem.position.set(x, y - 18);
    this.gem.rotation = Math.sin(T * 2) * 0.15;
    this.root.alpha = t.data.lost > 0 && Math.floor(T * 3) % 2 ? 0.55 : 1;
  }
}

export class BossView implements View {
  root = new Container();
  private tele = new Graphics();
  private body = new Graphics();

  constructor() {
    this.root.addChild(this.tele, this.body);
  }

  sync(m: Entity, x: number, y: number, T: number) {
    const d = m.data;
    const down = d.state === 'down';
    const grow = m.spawn > 0 ? Math.max(0.1, 1 - m.spawn) : 1;
    const g = this.body.clear();
    g.position.set(x, y - 56);
    g.scale.set(grow);
    const f = down ? 0.2 : Math.sin(m.age * (d.state === 'swoop' ? 26 : 10));
    const c = m.flash > 0 ? 0xffffff : d.state === 'wind' && Math.floor(T * 12) % 2 ? 0x8a2f5a : 0x3b2758;
    for (const s of [-1, 1])
      g.moveTo(s * 14, -6).quadraticCurveTo(s * 60, -60 * f - 30, s * 120, -26 * f - 10).lineTo(s * 96, 16).lineTo(s * 72, 6).lineTo(s * 52, 22).lineTo(s * 30, 10).closePath().fill(c).stroke({ width: 4, color: DARK, join: 'round' });
    g.ellipse(0, 0, 34, 46).fill(c).stroke({ width: 4, color: DARK });
    g.moveTo(-20, -40).lineTo(-12, -66).lineTo(-2, -44).lineTo(8, -70).lineTo(14, -44).lineTo(24, -62).lineTo(22, -38).closePath().fill(PURPLE).stroke({ width: 4, color: DARK, join: 'round' });
    g.circle(-12, -6, 6).circle(12, -6, 6).fill(down ? 0xc9d1e8 : 0xff5a6a);
    g.moveTo(-8, 16).lineTo(-4, 26).lineTo(0, 16).closePath().moveTo(4, 16).lineTo(8, 26).lineTo(12, 16).closePath().fill(0xffffff);
    if (d.state === 'carry') g.circle(0, 62, 20).fill(0x8a7f9e).stroke({ width: 4, color: DARK });
    if (down) for (let i = 0; i < 3; i++) {
      const a = T * 4 + i * 2.1;
      g.circle(Math.cos(a) * 40, -60 + Math.sin(a) * 10, 5).fill(0xffd84a);
    }
    // Telegraph: the line she's about to swoop along.
    const t = this.tele.clear();
    if (d.state === 'wind') {
      const L = Math.hypot(d.tx - x, d.ty - (y - 50));
      const n = Math.floor(L / 18);
      for (let i = 0; i < n; i += 2) {
        const a = i / n;
        const b = (i + 1) / n;
        t.moveTo(x + (d.tx - x) * a, y - 50 + (d.ty - y + 50) * a).lineTo(x + (d.tx - x) * b, y - 50 + (d.ty - y + 50) * b);
      }
      t.stroke({ width: 4, color: 0xff5a6a, alpha: 0.7 });
    }
  }
}

export class BatView implements View {
  root = new Container();
  private g = new Graphics();
  private bar = new Graphics();
  constructor() {
    this.root.addChild(this.g, this.bar);
  }
  sync(m: Entity, x: number, y: number) {
    const d = m.data;
    const hang = d.state === 'hang' && m.stun <= 0 && m.flying <= 0 && !m.heldBy && m.hp > 0;
    const c = m.flash > 0 ? 0xffffff : m.hp <= 0 ? 0x8a8496 : d.swift ? 0xa3324f : d.brood ? 0x3b2758 : 0x5b3f7a;
    const g = this.g.clear();
    g.position.set(x, y);
    g.scale.set(m.size / 0.8);
    g.rotation = m.heldBy || m.flying > 0 ? m.age * 10 : 0;
    if (hang) {
      g.moveTo(-3, -22).lineTo(-3, -11).moveTo(3, -22).lineTo(3, -11).stroke({ width: 2, color: DARK });
      g.ellipse(0, 0, 10, 14).fill(c).stroke({ width: 2, color: DARK });
      g.circle(-3.5, 5, 2).circle(3.5, 5, 2).fill(0xffd84a);
    } else {
      const f = Math.sin(m.age * (d.state === 'swoop' ? 32 : 20));
      for (const s of [-1, 1]) g.moveTo(s * 4, -2).quadraticCurveTo(s * 16, -16 * f - 6, s * 30, -6 * f - 2).lineTo(s * 22, 4).lineTo(s * 14, 0).lineTo(s * 8, 5).closePath().fill(c).stroke({ width: 2, color: DARK });
      g.ellipse(0, 0, 9, 11).fill(c).stroke({ width: 2, color: DARK });
      g.moveTo(-6, -8).lineTo(-8, -17).lineTo(-2, -10).closePath().moveTo(6, -8).lineTo(8, -17).lineTo(2, -10).closePath().fill(c).stroke({ width: 2, color: DARK });
      g.circle(-3.5, -3, 2.2).circle(3.5, -3, 2.2).fill(d.state === 'swoop' ? 0xff6b6b : 0xffd84a);
    }
    const b = this.bar.clear();
    if (m.hp > 0 && m.hp < m.maxHp) {
      const bx = x - 15;
      const by = y - (hang ? -22 : 26);
      b.rect(bx - 2, by - 2, 34, 8).fill(OUTLINE);
      b.rect(bx, by, 30, 4).fill(0x4a2630);
      b.rect(bx, by, (30 * m.hp) / m.maxHp, 4).fill(0xff6b6b);
    }
  }
}

export class RockView implements View {
  root = new Container();
  private mark = new Graphics();
  private rock = new Graphics();
  constructor(private w: World) {
    this.rock.circle(0, -18, 18).fill(0x8a7f9e).stroke({ width: 3, color: DARK });
    this.root.addChild(this.mark, this.rock);
  }
  sync(r: Entity, x: number, y: number) {
    this.rock.position.set(x, y);
    if (r.kind === 'slamRock') return;
    const gy = rockLanding(this.w, r);
    dashedEllipse(this.mark.clear(), x, gy - 2, 22, 6, 4);
    this.mark.stroke({ width: 2, color: 0xff5a6a, alpha: 0.8 });
  }
}
