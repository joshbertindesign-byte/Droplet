import { Container, Graphics, Sprite, type Texture } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { ART, OUTLINE, SC, type Art } from './art';

/** A drawable for one entity. `sync` is called every frame with the smoothed position. */
export interface View {
  root: Container;
  sync(e: Entity, x: number, y: number, time: number): void;
}

/** Josh's droplet body as a sprite, placed in body units (feet at 0,0). */
function dropletSprite(tex: Texture): Sprite {
  const s = new Sprite(tex);
  s.anchor.set(ART.cx / ART.view, ART.bottom / ART.view);
  s.width = s.height = ART.view * ART.unit;
  return s;
}

function limb(g: Graphics, x1: number, y1: number, x2: number, y2: number, col: number) {
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 34, color: OUTLINE, cap: 'round' });
  g.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: 18, color: col, cap: 'round' });
}

// ---------------------------------------------------------------- luchador

export class LuchadorView implements View {
  root = new Container();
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
    this.outer.position.set(x, y);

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

    if (dead) {
      this.outer.alpha = Math.max(0, d.dead - 0.6);
      this.outer.scale.set(SC * p.face * 1.5, SC * 0.35);
      this.inner.rotation = 0;
    } else {
      this.outer.alpha = d.inv > 0 && d.dash <= 0 && !d.dive && Math.floor(d.inv * 16) % 2 ? 0.45 : 1;
      let st = p.onGround ? 1 - d.sq * 1.4 + 0.03 * Math.sin(T * (Math.abs(p.vx) > 20 ? 16 : 4)) : 1 + Math.min(0.16, Math.abs(p.vy) / 4000);
      if (d.dash > 0) st = 0.82;
      this.outer.scale.set((SC * p.face) / st, SC * st);
      this.inner.rotation = Math.max(-0.14, Math.min(0.14, (p.vx * p.face) / 1800));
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
      s.arc(70, -60, 60 + ext * 0.5, -1.1, 1.0).stroke({ width: 12, color: 0xffffff, alpha: (1 - pr) * 0.9, cap: 'round' });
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

export function makeView(e: Entity, art: Art): View {
  if (e.kind === 'player') return new LuchadorView(art);
  if (e.kind === 'zombie') return new ZombieView(art);
  return new CrateView();
}
