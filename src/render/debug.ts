import { Container, Graphics, Text } from 'pixi.js';
import type { World } from '../sim/world';

const KEY = 'droplet.debug';

/** The testing overlay: numbers, hitboxes and surfaces. Hidden unless toggled with ` (backtick). */
export class DebugOverlay {
  world = new Graphics(); // drawn in world space
  screen = new Container();
  private text: Text;
  private frames = 0;
  private acc = 0;
  private fps = 0;
  visible = false;

  constructor() {
    this.text = new Text({ text: '', style: { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12, fill: 0xffffff, lineHeight: 16 } });
    const bg = new Graphics();
    this.screen.addChild(bg, this.text);
    this.text.position.set(10, 8);
    try {
      this.visible = localStorage.getItem(KEY) === '1';
    } catch {}
    this.apply();
  }

  toggle() {
    this.visible = !this.visible;
    try {
      localStorage.setItem(KEY, this.visible ? '1' : '0');
    } catch {}
    this.apply();
  }

  private apply() {
    this.world.visible = this.screen.visible = this.visible;
  }

  draw(w: World, playerId: number, dt: number, simMs: number, screenW: number) {
    this.frames++;
    this.acc += dt;
    if (this.acc >= 0.5) {
      this.fps = this.frames / this.acc;
      this.frames = 0;
      this.acc = 0;
    }
    if (!this.visible) return;

    const g = this.world.clear();
    for (const s of w.map.surfaces) g.moveTo(s.x, s.y).lineTo(s.x + s.w, s.y);
    g.stroke({ width: 2, color: 0x00ffaa, alpha: 0.7 });
    for (const s of w.tops) g.moveTo(s.x, s.y).lineTo(s.x + s.w, s.y);
    g.stroke({ width: 2, color: 0xff00ff, alpha: 0.9 });
    for (const e of w.ents) g.rect(e.x - e.hw, e.y - e.h, e.hw * 2, e.h).stroke({ width: 1.5, color: e.flying > 0 ? 0xff4444 : e.heldBy ? 0xffff00 : 0xffffff, alpha: 0.9 });

    const p = w.get(playerId);
    const d = p?.data;
    const lines = [
      `fps ${this.fps.toFixed(0)}   sim ${simMs.toFixed(2)} ms/tick   tick ${w.tick}`,
      `entities ${w.ents.length}   zombies ${w.ents.filter((e) => e.kind === 'zombie').length}`,
      p ? `player ${p.x.toFixed(0)}, ${p.y.toFixed(0)}  v ${p.vx.toFixed(0)}, ${p.vy.toFixed(0)}  ${p.onGround ? 'ground' : 'air'}` : '',
      d ? `hp ${p!.hp.toFixed(0)}  heat ${d.heat.toFixed(0)}  grab ${d.grab || '-'}  dive ${d.dive ?? '-'}  inv ${d.inv.toFixed(2)}` : '',
      '',
      ...(d?.cls === 'bee'
        ? ['A place hive / take / pick up / release (hint shows what)', '→+A throw  ↑+A toss  ↓+A still  ↓+→+A swoop',
          d.skills.mobilehive ? 'S move hive / pack nearby    ↓+S recall' : 'S recall / pack nearby']
        : d?.cls === 'pirate'
        ? ['←→ move  ↑/Space jump  hold A charge, release fire  D dash', '↑ held: lob   ↓ held: skim   ↓+jump drop    ` hide']
        : ['←→ move  ↑/Space jump  A grab/throw  S signature  D dash', '↑+A toss up   ↓+A slam   ↓+jump drop    ` hide']),
      d ? `class ${d.cls}   skills ${Object.entries(d.skills as Record<string, number>).map(([k, v]) => `${k}:${v}`).join(', ') || '-'}` : '',
    ];
    this.text.text = lines.join('\n');
    const bg = this.screen.children[0] as Graphics;
    bg.clear().roundRect(0, 0, Math.max(this.text.width + 20, 200), this.text.height + 16, 8).fill({ color: 0x000000, alpha: 0.55 });
    this.screen.position.set(screenW - Math.max(this.text.width + 20, 200) - 12, 12);
  }
}
