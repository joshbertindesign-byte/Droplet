import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { OUTLINE } from './art';

/** The in-game HUD: health and heat. Kept small; everything else lives on the field. */
export class Hud {
  root = new Container();
  private g = new Graphics();
  private ready: Text;

  constructor() {
    this.ready = new Text({
      text: 'SIGNATURE READY',
      style: { fontFamily: 'system-ui, sans-serif', fontWeight: '900', fontSize: 11, fill: 0xffd84a, stroke: { color: OUTLINE, width: 3, join: 'round' }, letterSpacing: 1 },
    });
    this.ready.position.set(232, 27);
    this.root.addChild(this.g, this.ready);
  }

  draw(p: Entity | undefined, uiScale: number, T: number) {
    this.root.scale.set(uiScale);
    const g = this.g.clear();
    if (!p) return;
    const hp = Math.max(0, p.hp / p.maxHp);
    const heat = p.data.heat / 100;
    g.roundRect(16, 14, 208, 14, 7).fill({ color: OUTLINE, alpha: 0.75 });
    g.roundRect(18, 16, 204 * hp, 10, 5).fill(hp < 0.3 ? 0xff6b6b : 0x3fa3f0);
    g.roundRect(16, 32, 208, 10, 5).fill({ color: OUTLINE, alpha: 0.75 });
    if (heat > 0) g.roundRect(18, 34, 204 * heat, 6, 3).fill(heat >= 0.5 ? 0xff7a2e : 0xffab4a);
    g.rect(16 + 104, 32, 2, 10).fill({ color: 0xffffff, alpha: 0.5 });
    this.ready.visible = heat >= 0.5;
    this.ready.alpha = 0.75 + 0.25 * Math.sin(T * 6);
  }
}
