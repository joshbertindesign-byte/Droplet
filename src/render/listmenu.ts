import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { icon } from './enamel';
import { Deck } from './uiart';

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
  count?: number;
  worn?: boolean;
  model?: string;
  shelf?: number;
  slot?: string;
  tier?: number;
  /** A second, dimmer line of detail under the label. */
  detail?: string;
  /** Show the label greyed out (e.g. can't afford it). */
  dim?: boolean;
  /** A small warning shown before the action (e.g. "Lv 5"). */
  warn?: string;
  /** What A does here, shown on the right. Empty means nothing to do. */
  action?: string;
  /** Sends this command to the simulation when chosen. */
  cmd?: string;
}
export interface MenuSpec {
  title: string;
  grid?: boolean;
  shelves?: (p: Entity) => string[];
  status?: (p: Entity) => string;
  note?: string;
  /** Panel art from the UI handoff ('bank', 'gear', 'craft'); a menu without its own uses 'dialog'. */
  art?: string;
  rows: (p: Entity) => MenuRow[];
}

const COLS = 6;
const DARK = 0x14182c;
const FONT = 'system-ui, sans-serif';

export class ListMenu {
  root = new Container();
  open = false;
  private spec: MenuSpec | null = null;
  private dim = new Graphics();
  private under = new Deck();
  private g = new Graphics();
  private over = new Deck();
  private texts: Text[] = [];
  private used = 0;
  private sel = 0;
  private top = 0;
  send: (cmd: string) => void = () => {};

  constructor() {
    this.root.addChild(this.dim, this.under.root, this.g, this.over.root);
    this.root.visible = false;
  }

  show(spec: MenuSpec) {
    this.spec = spec;
    this.open = true;
    this.sel = 0;
    this.top = 0;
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
    if (this.spec.shelves) {
      if (k === 'left') at = Math.max(0, at - 1);
      if (k === 'right') at = Math.min(rows.length - 1, at + 1);
      if (k === 'up' || k === 'down') {
        const shelves = [...new Set(rows.map((row) => row.shelf))];
        const shelf = rows[at].shelf;
        const next = shelves[shelves.indexOf(shelf) + (k === 'up' ? -1 : 1)];
        if (next !== undefined) {
          const col = at - rows.findIndex((r) => r.shelf === shelf);
          at = rows.findIndex((r) => r.shelf === next) + Math.min(col, rows.filter((r) => r.shelf === next).length - 1);
        }
      }
    } else if (this.spec.grid) {
      if (k === 'left') at = Math.max(0, at - 1);
      if (k === 'right') at = Math.min(rows.length - 1, at + 1);
      if (k === 'up' && at >= COLS) at -= COLS;
      if (k === 'down' && Math.floor(at / COLS) < Math.floor((rows.length - 1) / COLS)) at = Math.min(rows.length - 1, at + COLS);
    } else if (k === 'up') at = Math.max(0, at - 1);
    else if (k === 'down') at = Math.min(pickable.length - 1, at + 1);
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
    t.scale.set(1);
    t.visible = true;
    t.text = str;
    t.style.fontSize = size;
    t.style.fill = color;
    t.style.fontWeight = bold ? '700' : '400';
    t.anchor.set(anchorX, 0.5);
    t.position.set(x, y);
  }

  private drawGrid(rows: MenuRow[], w: number, h: number, p: Entity) {
    const x = (w - 708) / 2,
      y = (h - 512) / 2;
    const g = this.g.clear();
    this.dim.clear().rect(0, 0, w, h).fill({ color: 0x23151c, alpha: 0.52 });
    this.under.begin();
    this.over.begin();
    const shelves = this.spec?.shelves?.(p);
    const craft = this.spec?.art === 'craft';
    this.under.image(shelves ? 'box-vault' : craft ? 'box-workbench' : 'box-box', x + 354, y + 256);
    const cream = 0xffedc5;
    this.text(this.spec!.title, x + 70, y + 44, 22, cream);
    if (craft) {
      for (let i = 0; i < 3; i++) {
        const left = x + 247 + i * 91;
        this.over.image('box-pickup' + i, left, y + 44, 30);
        this.text(String(p.data.ing[i]), left + 20, y + 44, 15, cream);
      }
    } else if (shelves) {
      this.text('Shared across towns', x + 354, y + 44, 14, cream, 0.5);
      shelves.forEach((label, i) => {
        const cy = y + 118 + i * 100;
        this.text(label, x + 50, cy, 14, cream);
        const items = rows.filter((r) => r.shelf === i);
        if (!items.length) this.text(i ? 'No carried keys' : 'Carry a chest here and press F', x + 196, cy, 14, cream, 0, false);
        items.forEach((item, j) => {
          const cx = x + 225 + j * 96;
          const active = item === rows[this.sel];
          g.roundRect(cx - 43, cy - 41, 86, 82, 12)
            .fill(active ? 0x316f5a : 0x162f2c)
            .stroke({ width: active ? 3 : 1, color: active ? 0xffd258 : 0xab874d });
          this.over.image('box-' + item.model, cx, cy - 8, 60);
          this.text(item.label, cx, cy + 28, 12, cream, 0.5);
          if (item.count !== undefined) this.text(String(item.count), cx + 37, cy - 29, 13, cream, 1);
        });
      });
    } else this.text(this.spec?.status?.(p) ?? '', x + 354, y + 44, 15, cream, 0.5);
    if (rows.length) this.text(this.sel + 1 + ' / ' + rows.length, x + 634, y + 44, 15, cream, 1);
    else {
      this.over.image('box-chest0', x + 354, y + 189, 110);
      this.text('Your bag is empty', x + 354, y + 263, 19, cream, 0.5);
    }
    const line = Math.floor(this.sel / COLS);
    this.top = Math.max(0, Math.min(line, Math.max(this.top, line - 2)));
    const start = this.top * COLS;
    if (!shelves)
      rows.slice(start, start + 3 * COLS).forEach((r, j) => {
        const cx = x + 99 + (j % COLS) * 102,
          cy = y + 121 + Math.floor(j / COLS) * 98;
        this.under.image(start + j === this.sel ? 'box-focus' : 'box-pocket', cx, cy);
        this.over.image('box-' + r.model, cx, cy - 12, craft ? 53 : 62);
        if (craft && r.slot && r.tier !== undefined) {
          // The world has one drop model per category. Add the slot mark and tier.
          this.over.icon(r.slot, cx - 32, cy + 4, 21);
          for (let i = 0; i <= r.tier; i++) {
            g.circle(cx + 34, cy - 31 + i * 10, 4)
              .fill([0xf6aa69, 0xdef3ff, 0xffda45][r.tier])
              .stroke({ width: 1, color: 0x633718 });
          }
        }
        if (r.count || r.worn) {
          const width = r.worn ? 40 : Math.max(20, String(r.count).length * 9 + 8);
          g.roundRect(cx + 46 - width, cy - 45, width, 19, 8).fill(r.worn ? 0x245b47 : 0x50231a);
          this.text(r.worn ? 'Worn' : String(r.count), cx + 46 - width / 2, cy - 36, 12, cream, 0.5);
        }
        this.text(r.label, cx, cy + 28, 13, r.dim ? 0xe6c1a9 : cream, 0.5);
        const label = this.texts[this.used - 1];
        if (label.width > 82) label.scale.set(82 / label.width);
      });
    const r = rows[this.sel];
    if (r) {
      this.text(r.label, x + 54, y + 396, 18, cream);
      this.text(r.detail ?? '', x + 54, y + 420, 14, cream, 0, false);
      const detail = this.texts[this.used - 1];
      if (detail.width > 435) detail.scale.set(435 / detail.width);
      if (r.action) this.text((r.cmd ? 'A · ' : '') + r.action, x + 579, y + 396, 16, 0xffdf77, 1);
      if (r.warn) this.text(r.warn, x + 579, y + 420, 12, 0xffda92, 1);
    }
    this.text('← ↑ ↓ →  Move     ·     K  Close', x + 354, y + 449, 13, cream, 0.5);
    this.under.end();
    this.over.end();
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].visible = false;
  }

  draw(p: Entity | undefined, screenW: number, screenH: number) {
    if (!this.open || !this.spec || !p) return;
    this.used = 0;
    const rows = this.spec.rows(p);
    if (rows[this.sel]?.heading || this.sel >= rows.length) this.sel = rows.findIndex((r) => !r.heading);
    const k = Math.max(0.25, Math.min(2.2, Math.min(screenW / 900, screenH / 580)));
    this.root.scale.set(k);
    const W = screenW / k;
    const H = screenH / k;
    if (this.spec.grid || this.spec.shelves) {
      this.drawGrid(rows, W, H, p);
      return;
    }
    // Long lists scroll to keep the selected row in view.
    const RH = 30;
    const fit = Math.max(4, Math.floor((H - 130) / RH));
    if (this.sel < this.top + 1) this.top = Math.max(0, this.sel - 1);
    if (this.sel > this.top + fit - 2) this.top = Math.min(Math.max(0, rows.length - fit), this.sel - fit + 2);
    this.top = Math.max(0, Math.min(this.top, Math.max(0, rows.length - fit)));
    const shown = rows.slice(this.top, this.top + fit);
    const pw = 620;
    const ph = 96 + shown.length * RH;
    const ox = (W - pw) / 2;
    const oy = Math.max(10, (H - ph) / 2);
    const g = this.g.clear();
    this.dim.clear().rect(0, 0, W, H).fill({ color: DARK, alpha: 0.5 });
    this.under.begin();
    this.over.begin();
    // The panel art carries its own header rule.
    this.under.panel(this.spec.art ?? 'dialog', ox, oy, pw, ph);
    if (!this.spec.art) g.roundRect(ox + 20, oy + 58, pw - 40, 2, 1).fill(0x28667b);
    this.text(this.spec.title, ox + 22, oy + 26, 20, 0xffffff);
    if (this.spec.note) this.text(this.spec.note, ox + 22, oy + 48, 11, 0xabc9cf, 0, false);
    shown.forEach((r, j) => {
      const i = this.top + j;
      const y = oy + 80 + j * RH;
      if (r.heading) {
        this.text(r.label, ox + 22, y, 12, 0x70e7ce);
        return;
      }
      if (i === this.sel) this.under.panel('selected', ox + 14, y - 14, pw - 28, 28, 8);
      if (!this.over.icon(r.label, ox + 33, y)) icon(g, r.label, ox + 33, y);
      const ly = r.detail ? y - 5 : y;
      this.text(r.label, ox + 53, ly, 13, r.dim ? 0xabc9cf : 0xffffff, 0, false);
      if (r.detail) this.text(r.detail, ox + 53, y + 8, 10, 0xabc9cf, 0, false);
      if (r.action) this.text(r.action, ox + pw - 26, y, 12, r.cmd ? 0xffd84a : 0x799aaa, 1);
      if (r.warn) this.text(r.warn, ox + pw - 120, y, 11, 0xff9a8a, 1);
    });
    if (this.top > 0) this.text('▲ more', ox + pw / 2, oy + 62, 10, 0xabc9cf, 0.5, false);
    if (this.top + fit < rows.length) this.text('▼ more', ox + pw / 2, oy + ph - 30, 10, 0xabc9cf, 0.5, false);
    this.text('↑↓ move · A choose · K close', ox + pw - 22, oy + ph - 14, 11, 0xabc9cf, 1, false);
    this.under.end();
    this.over.end();
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].visible = false;
  }
}
