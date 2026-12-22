import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { CLASSES } from '../game/player';
import { findSkill, gateOf, pointsLeft, rankOf, SKILL_TREES, skillState, type Skill, type SkillPath } from '../game/skills';
import { icon } from './enamel';
import { Hits } from './hits';
import { Deck } from './uiart';

const DARK = 0x261a16;
const FONT = 'system-ui, sans-serif';

/**
 * The skill tree screen. K (or the gamepad Start button) opens it. Arrows / D-pad
 * move, A (X on a pad) learns a rank, S (Y) takes one back, K / Esc (B) closes.
 * A mouse or a finger works too (hits.ts): press a skill, Learn, Take back or ✕.
 * It only sends commands; the simulation decides what's allowed.
 */
export class SkillPanel {
  root = new Container();
  open = false;
  private dim = new Graphics();
  private under = new Deck();
  private g = new Graphics();
  private over = new Deck();
  private texts: Text[] = [];
  private used = 0;
  private sel = { path: 0, row: 0, col: 0 };
  private hits = new Hits();
  /** Set by main.ts: queues a command for the next tick. */
  send: (cmd: string) => void = () => {};

  constructor() {
    this.root.addChild(this.dim, this.under.root, this.g, this.over.root);
    this.root.visible = false;
  }

  toggle() {
    this.open = !this.open;
    this.root.visible = this.open;
  }

  /** The pointer, in screen units. `kind`: 'move' (a mouse moving) or 'down' (a press). A press outside the frame closes. */
  pointer(x: number, y: number, kind: 'move' | 'down', touch: boolean) {
    if (!this.open) return;
    const k = this.root.scale.x || 1;
    if (this.hits.pointer(x / k, y / k, kind, touch) === 'close') this.toggle();
  }
  /** The mouse wheel: up and down the path. */
  wheel(p: Entity, dy: number) {
    this.key(p, dy > 0 ? 'down' : 'up');
  }
  /** A pressable button with a word on it. */
  private button(label: string, cx: number, cy: number, w: number, on: boolean, press: () => void) {
    this.g
      .roundRect(cx - w / 2, cy - 13, w, 26, 9)
      .fill(on ? 0x316f5a : 0x4a3a30)
      .stroke({ width: 2, color: on ? 0xffd258 : 0x8a7560 });
    this.text(label, cx, cy, 12, on ? 0xffdf77 : 0xbfa98f);
    this.hits.add(cx, cy, w + 8, 36, press);
  }

  private paths(p: Entity): SkillPath[] {
    return SKILL_TREES[p.data.cls] ?? [];
  }

  private selected(p: Entity): Skill | undefined {
    const path = this.paths(p)[this.sel.path];
    if (!path) return undefined;
    const row = path.skills.filter((s) => s.row === this.sel.row);
    return row.find((s) => s.col === this.sel.col) ?? row[0];
  }

  /** A menu button press: 'left' 'right' 'up' 'down' 'learn' 'forget' 'close'. */
  key(p: Entity, k: string) {
    const paths = this.paths(p);
    const rows = Math.max(...paths[this.sel.path].skills.map((s) => s.row));
    const rowSkills = () => paths[this.sel.path].skills.filter((s) => s.row === this.sel.row).sort((a, b) => a.col - b.col);
    if (k === 'close') return this.toggle();
    if (k === 'up') this.sel.row = Math.max(0, this.sel.row - 1);
    if (k === 'down') this.sel.row = Math.min(rows, this.sel.row + 1);
    if (k === 'left' || k === 'right') {
      const row = rowSkills();
      const i = row.findIndex((s) => s.col === this.sel.col);
      const j = i + (k === 'left' ? -1 : 1);
      if (j >= 0 && j < row.length) this.sel.col = row[j].col;
      else {
        // Move to the next path over.
        this.sel.path = (this.sel.path + (k === 'left' ? paths.length - 1 : 1)) % paths.length;
        const next = rowSkills();
        this.sel.col = k === 'left' ? next[next.length - 1].col : next[0].col;
        return;
      }
    }
    if (k === 'up' || k === 'down') {
      const row = rowSkills();
      if (!row.some((s) => s.col === this.sel.col)) this.sel.col = row[0].col;
    }
    const s = this.selected(p);
    if (s && k === 'learn') this.send(`learn:${s.id}`);
    if (s && k === 'forget') this.send(`forget:${s.id}`);
  }

  private text(str: string, x: number, y: number, size: number, color: number, anchorX = 0.5, weight: '700' | '900' | '400' = '700') {
    let t = this.texts[this.used];
    if (!t) {
      t = new Text({
        text: '',
        style: { fontFamily: FONT, fontSize: 12, fill: 0xffffff, stroke: { color: DARK, width: 3, join: 'round' } },
      });
      this.texts.push(t);
      this.root.addChild(t);
    }
    this.used++;
    t.scale.set(1);
    t.visible = true;
    t.text = str;
    t.style.fontSize = size;
    t.style.fill = color;
    t.style.fontWeight = weight;
    t.anchor.set(anchorX, 0.5);
    t.position.set(x, y);
    return t;
  }

  draw(p: Entity | undefined, screenW: number, screenH: number) {
    if (!this.open || !p) return;
    this.used = 0;
    this.hits.begin();
    const g = this.g.clear();
    const k = Math.max(0.25, Math.min(2.2, Math.min(screenW / 976, screenH / 600)));
    this.root.scale.set(k);
    const W = screenW / k;
    const H = screenH / k;
    this.dim.clear().rect(0, 0, W, H).fill({ color: DARK, alpha: 0.6 });
    const pw = 750;
    const ph = 526;
    const ox = (W - pw) / 2;
    const oy = (H - ph) / 2;
    this.hits.frame = { x: ox - 60, y: oy - 10, w: pw + 120, h: ph + 30 };
    this.under.begin();
    this.over.begin();
    const garden = this.under.image('box-garden', W / 2, H / 2);
    if (garden) {
      garden.width = 960;
      garden.height = 580;
    }

    const clsName = CLASSES[p.data.cls]?.name ?? p.data.cls;
    this.text(`${clsName} skills`, ox + 42, oy + 46, 20, 0xffffff, 0, '900');
    this.text(`${pointsLeft(p)} points to spend (test points)`, ox + pw - 38, oy + 46, 13, 0xffd84a, 1);
    const paths = this.paths(p);
    if (paths.some((pa) => pa.skills.some((s) => !s.real)))
      this.text('Green dots mark playable skills. Others are previews.', ox + 42, oy + 76, 11, 0xead2ae, 0);
    const colW = pw / paths.length;
    const top = oy + 96;
    const nodeW = 110;
    const nodeH = 44;
    // Rows share the space between the path names and the description box.
    const maxRow = Math.max(1, ...paths.flatMap((pa) => pa.skills.map((s) => s.row)));
    const rowH = Math.min(76, (oy + ph - 96 - 8 - nodeH / 2 - 8 - (top + 42)) / maxRow);
    const pos = (pi: number, s: Skill) => ({ x: ox + colW * pi + colW / 2 + (s.col - 0.5) * (nodeW + 10), y: top + 42 + s.row * rowH });

    paths.forEach((path, pi) => {
      const cx = ox + colW * pi + colW / 2;
      this.text(path.name, cx, top, 14, 0xe1f7a6, 0.5, '900');
      // Row gates.
      const gate = gateOf(path);
      if (gate)
        for (let r = 1; r <= Math.max(...path.skills.map((s) => s.row)); r++)
          this.text(`${r * gate} pts`, ox + colW * pi + colW / 2, top + 42 + r * rowH - rowH / 2, 9, 0xffd9a4, 0.5);
      // Links to prerequisites.
      for (const s of path.skills)
        for (const q of s.requires ?? []) {
          const a = pos(pi, s);
          const f = findSkill(q);
          if (!f) continue;
          const b = pos(pi, f.skill);
          g.moveTo(b.x, b.y + nodeH / 2)
            .lineTo(a.x, a.y - nodeH / 2)
            .stroke({ width: 3, color: rankOf(p, q) > 0 ? 0xffd84a : 0x9ab864 });
        }
      for (const s of path.skills) {
        const { x, y } = pos(pi, s);
        const st = skillState(p, s.id);
        const r = rankOf(p, s.id);
        const isSel = pi === this.sel.path && this.selected(p) === s;
        // A mouse over a skill selects it and a click learns it; a finger's first tap selects, the second learns.
        const pick = () => (this.sel = { path: pi, row: s.row, col: s.col });
        this.hits.add(
          x,
          y,
          nodeW + 8,
          nodeH + 8,
          (touch) => {
            const was = isSel;
            pick();
            if (!touch || was) this.send(`learn:${s.id}`);
          },
          pick,
        );
        if (isSel) g.roundRect(x - nodeW / 2 - 5, y - nodeH / 2 - 5, nodeW + 10, nodeH + 10, 10).stroke({ width: 3, color: 0xffc456 });
        this.under.image(r > 0 ? 'box-bloom' : st === 'available' ? 'box-bud' : 'box-seed', x, y);
        this.text(s.name, x, y - 8, 12, st === 'locked' && r === 0 ? 0xead2ae : 0xffffff);
        this.text(`${r} / ${s.ranks}`, x, y + 11, 11, r > 0 ? 0xffd84a : 0xead2ae, 0.5, '400');
        if (s.real && !this.over.icon(s.id, x - 38, y + 9, 18)) icon(g, s.id, x - 36, y + 9);
        if (s.real) g.circle(x + nodeW / 2 - 8, y + 10, 4).fill(0x5fd08a);
      }
    });

    // Description of the selected skill.
    const s = this.selected(p);
    const by = oy + ph - 77;
    if (s) {
      const st = skillState(p, s.id);
      const path = findSkill(s.id)?.path;
      const need = path ? s.row * gateOf(path) : 0;
      const why =
        st === 'locked'
          ? rankOf(p, s.id)
            ? ''
            : need
              ? ` · needs ${need} points above it in this path${s.requires?.length ? ' and the skill above' : ''}`
              : ' · needs the skill above'
          : '';
      const title = this.text(`${s.name}${s.real ? '  (real)' : ''}  ·  rank ${rankOf(p, s.id)} of ${s.ranks}${why}`, ox + 10, by - 4, 13, 0xffffff, 0);
      if (title.width > 520) title.scale.set(520 / title.width);
      // Learn and Take back as buttons (A and S on the keys).
      const r = rankOf(p, s.id);
      this.button('Learn', ox + pw - 150, by - 4, 70, st === 'available' && r < s.ranks, () => this.send(`learn:${s.id}`));
      this.button('Take back', ox + pw - 62, by - 4, 90, r > 0, () => this.send(`forget:${s.id}`));
      const description = this.text(s.desc, ox + 10, by + 15, 12, 0xe1f7a6, 0, '400');
      description.scale.set(1);
      if (description.width > 655) description.scale.set(655 / description.width);
    }
    this.text('arrows move · A learn · S take back · K close · or click / tap', ox + pw - 42, oy + ph - 48, 11, 0xead2ae, 1, '400');
    // Close, by the points.
    g.circle(ox + pw - 14, oy + 46, 13).fill(0x50231a).stroke({ width: 2, color: 0xffd258 });
    this.text('✕', ox + pw - 14, oy + 46, 13, 0xffedc5);
    this.hits.add(ox + pw - 14, oy + 46, 38, 38, () => this.toggle());
    this.under.end();
    this.over.end();
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].visible = false;
  }
}
