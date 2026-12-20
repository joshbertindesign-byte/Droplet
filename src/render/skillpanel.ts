import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import { CLASSES } from '../game/player';
import { findSkill, gateOf, pointsLeft, rankOf, SKILL_TREES, skillState, type Skill, type SkillPath } from '../game/skills';
import { OUTLINE } from './art';

const DARK = 0x14182c;
const COL = { maxed: 0xffd84a, learned: 0xffb84a, available: 0xffffff, locked: 0x5a5f78 };
const FONT = 'system-ui, sans-serif';

/**
 * The skill tree screen. K (or the gamepad Start button) opens it. Arrows / D-pad
 * move, A (X on a pad) learns a rank, S (Y) takes one back, K / Esc (B) closes.
 * It only sends commands; the simulation decides what's allowed.
 */
export class SkillPanel {
  root = new Container();
  open = false;
  private g = new Graphics();
  private texts: Text[] = [];
  private used = 0;
  private sel = { path: 0, row: 0, col: 0 };
  /** Set by main.ts: queues a command for the next tick. */
  send: (cmd: string) => void = () => {};

  constructor() {
    this.root.addChild(this.g);
    this.root.visible = false;
  }

  toggle() {
    this.open = !this.open;
    this.root.visible = this.open;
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
      t = new Text({ text: '', style: { fontFamily: FONT, fontSize: 12, fill: 0xffffff, stroke: { color: DARK, width: 3, join: 'round' } } });
      this.texts.push(t);
      this.root.addChild(t);
    }
    this.used++;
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
    const g = this.g.clear();
    const k = Math.max(1, Math.min(2.2, Math.min(screenW / 900, screenH / 560)));
    this.root.scale.set(k);
    const W = screenW / k;
    const H = screenH / k;
    g.rect(0, 0, W, H).fill({ color: DARK, alpha: 0.6 });
    const pw = 820;
    const ph = 556;
    const ox = (W - pw) / 2;
    const oy = (H - ph) / 2;
    g.roundRect(ox, oy, pw, ph, 14).fill({ color: 0x1f2440, alpha: 0.96 }).stroke({ width: 3, color: OUTLINE });

    const clsName = CLASSES[p.data.cls]?.name ?? p.data.cls;
    this.text(`${clsName} skills`, ox + 24, oy + 26, 20, 0xffffff, 0, '900');
    this.text(`${pointsLeft(p)} points to spend (test points)`, ox + pw - 24, oy + 26, 13, 0xffd84a, 1);
    const paths = this.paths(p);
    if (paths.some((pa) => pa.skills.some((s) => !s.real))) this.text('Skills marked green are real; the rest are placeholders', ox + 24, oy + 48, 11, 0x8a93b3, 0);
    const colW = pw / 3;
    const top = oy + 90;
    const nodeW = 112;
    const nodeH = 44;
    // Rows share the space between the path names and the description box.
    const maxRow = Math.max(1, ...paths.flatMap((pa) => pa.skills.map((s) => s.row)));
    const rowH = Math.min(76, (oy + ph - 58 - 8 - nodeH / 2 - 8 - (top + 42)) / maxRow);
    const pos = (pi: number, s: Skill) => ({ x: ox + colW * pi + colW / 2 + (s.col - 0.5) * (nodeW + 14), y: top + 42 + s.row * rowH });

    paths.forEach((path, pi) => {
      const cx = ox + colW * pi + colW / 2;
      this.text(path.name, cx, top, 14, 0xc9d1e8, 0.5, '900');
      if (pi > 0) g.moveTo(ox + colW * pi, top - 12).lineTo(ox + colW * pi, oy + ph - 70).stroke({ width: 1, color: 0x3a4060 });
      // Row gates.
      const gate = gateOf(path);
      if (gate) for (let r = 1; r <= Math.max(...path.skills.map((s) => s.row)); r++) this.text(`${r * gate} pts`, ox + colW * pi + 10, top + 42 + r * rowH - rowH / 2 + 4, 9, 0x5a5f78, 0);
      // Links to prerequisites.
      for (const s of path.skills)
        for (const q of s.requires ?? []) {
          const a = pos(pi, s);
          const f = findSkill(q);
          if (!f) continue;
          const b = pos(pi, f.skill);
          g.moveTo(b.x, b.y + nodeH / 2).lineTo(a.x, a.y - nodeH / 2).stroke({ width: 3, color: rankOf(p, q) > 0 ? 0xffd84a : 0x3a4060 });
        }
      for (const s of path.skills) {
        const { x, y } = pos(pi, s);
        const st = skillState(p, s.id);
        const r = rankOf(p, s.id);
        const isSel = pi === this.sel.path && this.selected(p) === s;
        if (isSel) g.roundRect(x - nodeW / 2 - 5, y - nodeH / 2 - 5, nodeW + 10, nodeH + 10, 10).stroke({ width: 3, color: 0x7cc9f7 });
        g.roundRect(x - nodeW / 2, y - nodeH / 2, nodeW, nodeH, 8)
          .fill(r > 0 ? 0x3b3420 : st === 'available' ? 0x2c3356 : 0x23273d)
          .stroke({ width: 2.5, color: COL[st === 'available' && r > 0 ? 'learned' : st] });
        this.text(s.name, x, y - 8, 12, st === 'locked' && r === 0 ? 0x8a93b3 : 0xffffff);
        this.text(`${r} / ${s.ranks}`, x, y + 11, 11, r > 0 ? 0xffd84a : 0x8a93b3, 0.5, '400');
        if (s.real) g.circle(x + nodeW / 2 - 8, y - nodeH / 2 + 8, 4).fill(0x5fd08a);
      }
    });

    // Description of the selected skill.
    const s = this.selected(p);
    const by = oy + ph - 58;
    g.moveTo(ox + 16, by - 8).lineTo(ox + pw - 16, by - 8).stroke({ width: 1, color: 0x3a4060 });
    if (s) {
      const st = skillState(p, s.id);
      const path = findSkill(s.id)?.path;
      const need = path ? s.row * gateOf(path) : 0;
      const why = st === 'locked' ? (rankOf(p, s.id) ? '' : need ? ` · needs ${need} points above it in this path${s.requires?.length ? ' and the skill above' : ''}` : ' · needs the skill above') : '';
      this.text(`${s.name}${s.real ? '  (real)' : ''}  ·  rank ${rankOf(p, s.id)} of ${s.ranks}${why}`, ox + 24, by + 8, 13, 0xffffff, 0);
      this.text(s.desc, ox + 24, by + 28, 12, 0xc9d1e8, 0, '400');
    }
    this.text('arrows move · A learn · S take back · K close', ox + pw - 24, oy + ph - 14, 11, 0x8a93b3, 1, '400');
    for (let i = this.used; i < this.texts.length; i++) this.texts[i].visible = false;
  }
}
