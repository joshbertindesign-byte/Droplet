import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { MAX_BALLS } from '../game/pirate';
import { beesOf } from '../game/beekeeper';
import { burrowsIn, regions } from '../game/regions';
import { OUTLINE } from './art';

/** The in-game HUD: health, plus the class's own resource. Kept small; everything else lives on the field. */
export class Hud {
  root = new Container();
  private g = new Graphics();
  private ready: Text;
  private region: Text;
  private ing: Text;

  constructor() {
    this.ready = new Text({
      text: 'SIGNATURE READY',
      style: { fontFamily: 'system-ui, sans-serif', fontWeight: '900', fontSize: 11, fill: 0xffd84a, stroke: { color: OUTLINE, width: 3, join: 'round' }, letterSpacing: 1 },
    });
    this.ready.position.set(232, 27);
    this.region = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 13, fill: 0xffffff, stroke: { color: OUTLINE, width: 4, join: 'round' } } });
    this.region.anchor.set(0.5, 0);
    this.ing = new Text({ text: '', style: { fontFamily: 'system-ui, sans-serif', fontWeight: '700', fontSize: 12, fill: 0xffffff, stroke: { color: OUTLINE, width: 3, join: 'round' } } });
    this.ing.position.set(18, 54);
    this.root.addChild(this.g, this.ready, this.region, this.ing);
  }

  draw(w: World, p: Entity | undefined, uiScale: number, T: number, screenW: number) {
    this.root.scale.set(uiScale);
    const g = this.g.clear();
    this.ready.visible = false;
    this.region.visible = this.ing.visible = false;
    if (!p) return;

    // Which region you're in and how many burrows are still open.
    const st = regions(w).find((r) => p.x >= r.def.x0 && p.x < r.def.x1 && p.y >= r.def.y0 && p.y <= r.def.y1);
    if (st) {
      const open = burrowsIn(w, st.def.id).filter((b) => b.data.state !== 'sealed').length;
      this.region.visible = true;
      this.region.text = st.phase === 'calm' ? `${st.def.name} is calm · ${Math.ceil(st.calmT)} s` : `${st.def.name} · ${open} burrow${open === 1 ? '' : 's'} left`;
      this.region.style.fill = st.phase === 'calm' ? 0x5fd08a : 0xffffff;
      this.region.position.set(screenW / uiScale / 2, 12);
    }
    const ing = p.data.ing as number[];
    if (ing.some((n) => n > 0)) {
      this.ing.visible = true;
      this.ing.text = `ingredients  ${ing[0]} common · ${ing[1]} uncommon · ${ing[2]} rare`;
    }
    const hp = Math.max(0, p.hp / p.maxHp);
    g.roundRect(16, 14, 208, 14, 7).fill({ color: OUTLINE, alpha: 0.75 });
    g.roundRect(18, 16, 204 * hp, 10, 5).fill(hp < 0.3 ? 0xff6b6b : 0x3fa3f0);

    if (p.data.cls === 'pirate') {
      // Reload bar, then one pip per ball you can fire before the oldest is retired.
      const d = p.data;
      const ready = d.reload > 0 ? 1 - d.reload / d.reloadMax : 1;
      g.roundRect(16, 32, 208, 10, 5).fill({ color: OUTLINE, alpha: 0.75 });
      g.roundRect(18, 34, 204 * ready, 6, 3).fill(ready >= 1 ? 0xe9ecf7 : 0x8a93b3);
      const out = w.ents.filter((e) => e.kind === 'ball' && e.data.owner === p.id && !e.gone).length;
      for (let i = 0; i < MAX_BALLS; i++) {
        const x = 236 + i * 18;
        if (i < MAX_BALLS - out) g.circle(x, 37, 6).fill(0x2f3448).stroke({ width: 2, color: OUTLINE });
        else g.circle(x, 37, 6).fill({ color: OUTLINE, alpha: 0.3 }).stroke({ width: 2, color: OUTLINE });
      }
      return;
    }

    if (p.data.cls === 'bee') {
      // One pip per bee: full in the hive, hollow when out, red while it recovers.
      const out = new Set(beesOf(w, p).map((b) => b.data.slot));
      (p.data.slots as { hp: number; down: number }[]).forEach((s, i) => {
        const x = 26 + i * 22;
        if (s.down > 0) g.circle(x, 40, 7).fill(0xff6b6b).stroke({ width: 2, color: OUTLINE });
        else if (out.has(i)) g.circle(x, 40, 7).fill({ color: OUTLINE, alpha: 0.3 }).stroke({ width: 2, color: 0xffd84a });
        else g.circle(x, 40, 7).fill(0xffd84a).stroke({ width: 2, color: OUTLINE });
      });
      return;
    }

    const heat = p.data.heat / 100;
    g.roundRect(16, 32, 208, 10, 5).fill({ color: OUTLINE, alpha: 0.75 });
    if (heat > 0) g.roundRect(18, 34, 204 * heat, 6, 3).fill(heat >= 0.5 ? 0xff7a2e : 0xffab4a);
    g.rect(16 + 104, 32, 2, 10).fill({ color: 0xffffff, alpha: 0.5 });
    this.ready.visible = heat >= 0.5;
    this.ready.alpha = 0.75 + 0.25 * Math.sin(T * 6);
  }
}
