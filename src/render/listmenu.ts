import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { OUTLINE } from './art';

/**
 * A simple list menu for anything that needs one (the bank now; shops, quest logs
 * and the like later). A menu is a function that builds its rows from the player's
 * current state each frame, so it always shows the truth from the simulation.
 * Up/down move, A does the selected row, K / Esc / B closes.
 */
export interface MenuRow {
  /** A heading row: not selectable. */
  heading?: boolean;
  label: string;
  /** What A does here, shown on the right. Empty means nothing to do. */
  action?: string;
  /** Sends this command to the simulation when chosen. */
  cmd?: string;
}
export interface MenuSpec {
  title: string;
  note?: string;
  rows: (p: Entity) => MenuRow[];
}

const DARK = 0x14182c;
const FONT = 'system-ui, sans-serif';

export class ListMenu {
  root = new Container();
  open = false;
  private spec: MenuSpec | null = null;
  private g = new Graphics();
  private texts: Text[] = [];
  private used = 0;
  private sel = 0;
  send: (cmd: string) => void = () => {};

  constructor() {
    this.root.addChild(this.g);
    this.root.visible = false;
  }

  show(spec: MenuSpec) {
    this.spec = spec;
    this.open = true;
    this.sel = 0;
    this.root.visible = true;
  }
  close() {
    this.open = false;
    this.root.visible = false;
  }

  key(p: Entity, k: string) {
    if (!this.spec) return;
    if (k === 'close') return this.close();
    const rows = this.spec.rows(p);
    const pickable = rows.map((r, i) => (r.heading ? -1 : i)).filter((i) => i >= 0);
    if (!pickable.length) return;
    let at = pickable.indexOf(this.sel);
    if (at < 0) at = 0;
    if (k === 'up') at = Math.max(0, at - 1);
    if (k === 'down') at = Math.min(pickable.length - 1, at + 1);
    this.sel = pickable[at];
    if (k === 'learn') {
      const row = rows[this.sel];
      if (row?.cmd) this.send(row.cmd);
    }
  }

  private text(str: string, x: number, y: number, size: number, color: number, anchorX = 0, bold = true) {
    let t = this.texts[this.used];
    if (!t) {
      t = new Text({ text: '', style: { fontFamily: FONT, fontSize: 12, fill: 0xffffff } });
      this.texts.push(t);
      this.root.addChild(t);
    }
    this.used++;
    t.visible = true;
    t.text = str;
    t.style.fontSize = size;
    t.style.fill = color;
    t.style.fontWeight = bold ? '700' : '400';
    t.anchor.set(anchorX, 0.5);
    t.position.set(x, y);
  }

  draw(p: Entity | undefined, screenW: number, screenH: number) {
    if (!this.open || !this.spec || !p) return;
    this.used = 0;
    const rows = this.spec.rows(p);
    if (rows[this.sel]?.heading || this.sel >= rows.length) this.sel = rows.findIndex((r) => !r.heading);
    const k = Math.max(1, Math.min(2.2, Math.min(screenW / 900, screenH / 560)));
    this.root.scale.set(k);
    const W = screenW / k;
    const H = screenH / k;
    const pw = 460;
    const ph = 90 + rows.length * 28;
    const ox = (W - pw) / 2;
    const oy = Math.max(10, (H - ph) / 2);
    const g = this.g.clear();
    g.rect(0, 0, W, H).fill({ color: DARK, alpha: 0.5 });
    g.roundRect(ox, oy, pw, ph, 14).fill({ color: 0x1f2440, alpha: 0.96 }).stroke({ width: 3, color: OUTLINE });
    this.text(this.spec.title, ox + 22, oy + 26, 20, 0xffffff);
    if (this.spec.note) this.text(this.spec.note, ox + 22, oy + 48, 11, 0x8a93b3, 0, false);
    rows.forEach((r, i) => {
      const y = oy + 78 + i * 28;
      if (r.heading) {
        this.text(r.label, ox + 22, y, 12, 0xc9d1e8);
        return;
      }
      if (i === this.sel) g.roundRect(ox + 14, y - 12, pw - 28, 24, 6).fill({ color: 0x2c3356 }).stroke({ width: 2, color: 0x7cc9f7 });
      this.text(r.label, ox + 32, y, 13, 0xffffff, 0, false);
      if (r.action) this.text(r.action, ox + pw - 26, y, 12, r.cmd ? 0xffd84a : 0x5a5f78, 1);
    });
    this.text('↑↓ move · A choose · K close', ox + pw - 22, oy + ph - 14, 11, 0x8a93b3, 1, false);
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].visible = false;
  }
}
