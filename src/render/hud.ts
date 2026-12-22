import { nestCompass, nestProgress } from './arena';
import { pearl, icon } from './enamel';
import { Deck } from './uiart';
import { Container, Graphics, Text } from 'pixi.js';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { EN_FUEGO } from '../game/combat';
import { hasSkill } from '../game/player';
import { countsAsBall, maxBalls } from '../game/pirate';
import { beesOf } from '../game/beekeeper';
import { burrowsIn, regions } from '../game/regions';
import { zoneAt } from '../game/towns';
import { KEY_RING, TIER_COLORS, usePrompt } from '../game/loot';
import { OUTLINE } from './art';
import { trackerLine } from '../game/quests';
import { LEVELS, levelOf } from '../game/levels';

const DIALOG_TIME = 10;
const DIALOG_RANGE = 240;

/** The in-game HUD: health, plus the class's own resource. Kept small; everything else lives on the field. */
export class Hud {
  root = new Container();
  /** UI art under and over the live drawing (bars, pearls). */
  private under = new Deck();
  private over = new Deck();
  private g = new Graphics();
  private ready: Text;
  private region: Text;
  private objective = new Text({ text: 'Destroy all nests for a reward', style: {
    fontFamily: 'system-ui', fontSize: 11, fontWeight: '700', fill: 0xfff3d6,
  }});
  private ing: Text;
  private prompt: Text;
  private bossName: Text;
  private quest: Text;
  private level: Text;
  private dialogBg = new Graphics();
  private dialogWho: Text;
  private dialogText: Text;
  private dialog: { t: number; x: number; y: number } | null = null;

  constructor() {
    this.ready = new Text({
      text: 'SIGNATURE READY',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '900',
        fontSize: 9,
        fill: 0xffd84a,
        stroke: { color: OUTLINE, width: 3, join: 'round' },
        letterSpacing: 1,
      },
    });
    this.ready.position.set(232, 32);
    this.region = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '700',
        fontSize: 13,
        fill: 0xffffff,
        stroke: { color: OUTLINE, width: 4, join: 'round' },
      },
    });
    this.region.anchor.set(0.5, 0);
    this.ing = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '700',
        fontSize: 12,
        fill: 0xffffff,
        stroke: { color: OUTLINE, width: 3, join: 'round' },
      },
    });
    this.ing.position.set(18, 54);
    this.prompt = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '700',
        fontSize: 14,
        fill: 0xffd84a,
        stroke: { color: OUTLINE, width: 4, join: 'round' },
      },
    });
    this.prompt.anchor.set(0.5, 1);
    this.bossName = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '900',
        fontSize: 14,
        fill: 0xc58cff,
        stroke: { color: OUTLINE, width: 4, join: 'round' },
      },
    });
    this.bossName.anchor.set(0.5, 0);
    this.quest = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '700',
        fontSize: 13,
        fill: 0xffe9a8,
        stroke: { color: OUTLINE, width: 4, join: 'round' },
      },
    });
    this.quest.anchor.set(1, 0);
    this.level = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '900',
        fontSize: 12,
        fill: 0x8fe9ff,
        stroke: { color: OUTLINE, width: 3.5, join: 'round' },
      },
    });
    this.level.position.set(310, 12);
    this.dialogWho = new Text({
      text: '',
      style: { fontFamily: 'system-ui, sans-serif', fontWeight: '900', fontSize: 13, fill: 0xffd84a },
    });
    this.dialogText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontWeight: '600',
        fontSize: 14,
        fill: 0xffffff,
        wordWrap: true,
        wordWrapWidth: 520,
        lineHeight: 19,
      },
    });
    this.root.addChild(
      this.under.root,
      this.g,
      this.over.root,
      this.ready,
      this.region,
      this.objective,
      this.ing,
      this.prompt,
      this.bossName,
      this.quest,
      this.level,
      this.dialogBg,
      this.dialogWho,
      this.dialogText,
    );
  }

  /** Someone said something to this player: show it in the dialog box. */
  say(who: string, text: string, x: number, y: number) {
    this.dialogWho.text = who;
    this.dialogText.text = text;
    this.dialog = { t: DIALOG_TIME, x, y };
  }

  draw(w: World, p: Entity | undefined, uiScale: number, T: number, screenW: number, screenH: number, dt = 0) {
    this.root.scale.set(uiScale);
    const g = this.g.clear();
    this.objective.visible = false;
    this.ready.visible = false;
    this.region.visible = this.ing.visible = this.prompt.visible = this.bossName.visible = this.quest.visible = false;
    this.dialogBg.clear();
    this.dialogWho.visible = this.dialogText.visible = false;
    this.under.begin();
    this.over.begin();
    if (!p) {
      this.under.end();
      this.over.end();
      return;
    }
    const vw = screenW / uiScale;
    const vh = screenH / uiScale;
    // The HUD plate: troughs for the two bars and three key slots are part of the art.
    this.under.image('hud', 3, 2, undefined, 2, 0, 0);



    // Adventurer level, with a thin bar to the next one.
    const lv = levelOf(p);
    this.level.text = `Lv ${lv}`;
    g.roundRect(310, 30, 44, 5, 2.5).fill(0x36657a);
    g.roundRect(310, 30, 44 * Math.min(1, (p.data.xp ?? 0) / LEVELS.xpToNext(lv)), 5, 2.5).fill(0x8fe9ff);

    // The current quest, top right.
    const ql = trackerLine(w, p);
    if (ql) {
      this.quest.visible = true;
      this.quest.text = ql;
      const qw = this.quest.width;
      g.roundRect(vw - qw - 52, 7, qw + 46, 25, 12).fill({ color: 0x102d44, alpha: 0.9 });
      if (!this.over.icon('ear', vw - qw - 33, 19)) icon(g, 'ear', vw - qw - 33, 19);
      this.quest.position.set(vw - 16, 12);
    }

    // What someone just said, until you walk off or it times out.
    const dl = this.dialog;
    if (dl) {
      dl.t -= dt;
      if (dl.t <= 0 || Math.hypot(p.x - dl.x, p.y - dl.y) > DIALOG_RANGE) this.dialog = null;
      else {
        const bw = 560;
        const bh = this.dialogText.height + 44;
        const bx = vw / 2 - bw / 2;
        const by = vh - 40 - bh;
        this.dialogBg
          .roundRect(bx, by, bw, bh, 10)
          .fill({ color: 0x14182c, alpha: 0.88 })
          .stroke({ width: 2, color: 0xffd84a, alpha: 0.7 });
        this.dialogWho.visible = this.dialogText.visible = true;
        this.dialogWho.position.set(bx + 20, by + 10);
        this.dialogText.position.set(bx + 20, by + 30);
      }
    }

    // A flying boss belongs to the floor of its lair, even during a high dive.
    const town = zoneAt(w, p.x, p.y - 10);
    const boss = w.ents.find(e => e.flags.boss && !e.gone &&
      Math.abs(e.x - p.x) < 1400 && Math.abs(e.y - p.y) < 800 &&
      zoneAt(w, e.x, (e.data.arena?.fy ?? e.y) - 10) === town);
    if (boss) {
      const cx = screenW / uiScale / 2;
      const bw = 360;
      this.bossName.visible = true;
      this.bossName.text = boss.data.state === 'down' ? `${boss.data.name} · DOWN` : boss.data.name;
      this.bossName.position.set(cx, 34);
      g.roundRect(cx - bw / 2 - 2, 54, bw + 4, 14, 7).fill({ color: OUTLINE, alpha: 0.8 });
      g.roundRect(cx - bw / 2, 56, bw * Math.max(0, boss.hp / boss.maxHp), 10, 5).fill(0xc58cff);
      g.roundRect(cx - bw / 2, 70, bw * Math.min(1, (boss.data.stag ?? 0) / 100), 4, 2).fill(0xffd84a);
    }

    // What F would do here.
    const pr = usePrompt(w, p);
    if (pr) {
      this.prompt.visible = true;
      this.prompt.text = pr;
      g.roundRect(vw / 2 - this.prompt.width / 2 - 14, vh - 39, this.prompt.width + 28, 29, 14).fill({ color: 0x102d44, alpha: 0.94 });
      this.prompt.position.set(screenW / uiScale / 2, screenH / uiScale - 16);
    }
    // Key ring, top right of the bars.
    const keys = p.data.keys as number[];
    for (let i = 0; i < KEY_RING; i++) {
      const x = 240 + i * 20;
      if (i < keys.length) pearl(g, x, 20, 7, TIER_COLORS[keys[i]]);
    }

    // Which region you're in and how many burrows are still open.
    const st = regions(w).find((r) => p.x >= r.def.x0 && p.x < r.def.x1 && p.y >= r.def.y0 && p.y <= r.def.y1);
    this.region.scale.set(1);
    if (!st?.def.nests) g.roundRect(vw / 2 - 105, 7, 210, 24, 12).fill({ color: 0x102d44, alpha: 0.83 });
    if (st?.def.nests) {
      const targets = burrowsIn(w, st.def.id).filter(b => b.data.state === 'open');
      const total = st.def.nests.length;
      const done = total - targets.length;
      const y = boss ? 82 : vw < 980 || (ql && this.quest.width + 186 > vw / 2) ? 56 : 7;
      nestProgress(g, vw / 2, y, total, done);
      this.objective.visible = true;
      this.objective.text = st.phase === 'calm' ? 'Nests return after the countdown' : 'Destroy all nests for a reward';
      this.objective.anchor.set(0.5);
      this.objective.position.set(vw / 2 + 27, y + 32);
      nestCompass(g, targets, w.input(p.id).view, vw, vh);
      this.region.visible = true;
      this.region.style.fill = st.phase === 'calm' ? 0x7ef1af : 0xffedb5;
      this.region.text = st.phase === 'calm'
        ? `${st.def.name} cleared · ${Math.ceil(st.calmT)}s`
        : `${st.def.name} · ${done}/${total} nests destroyed`;
      this.region.scale.set(Math.min(1, 234 / this.region.width));
      this.region.position.set(vw / 2, y + 5);
    } else if (town?.town) {
      this.region.visible = true;
      this.region.text = `${town.name} · safe`;
      this.region.style.fill = 0x5fd08a;
      this.region.position.set(screenW / uiScale / 2, 12);
    } else if (st) {
      const open = burrowsIn(w, st.def.id).filter((b) => b.data.state !== 'sealed').length;
      this.region.visible = true;
      this.region.text =
        st.phase === 'calm'
          ? `${st.def.name} is calm · ${Math.ceil(st.calmT)} s`
          : `${st.def.name} · ${open} burrow${open === 1 ? '' : 's'} left`;
      this.region.style.fill = st.phase === 'calm' ? 0x5fd08a : 0xffffff;
      this.region.position.set(screenW / uiScale / 2, 12);
    } else if (town) {
      this.region.visible = true;
      this.region.text = town.name;
      this.region.style.fill = 0xffffff;
      this.region.position.set(screenW / uiScale / 2, 12);
    }
    const ing = p.data.ing as number[];
    const bag = (p.data.bag as unknown[]).length;
    const bank = (p.data.bankKeys as number[]).reduce((a, b) => a + b, 0);
    const parts: string[] = [];
    if (ing.some((n) => n > 0)) parts.push(`ingredients ${ing[0]} common · ${ing[1]} uncommon · ${ing[2]} rare`);
    if (bag) parts.push(`bag ${bag} item${bag === 1 ? '' : 's'}`);
    if (bank) parts.push(`${bank} key${bank === 1 ? '' : 's'} in the bank`);
    if (parts.length) {
      this.ing.visible = true;
      this.ing.text = parts.join('   ');
    }
    const hp = Math.max(0, p.hp / p.maxHp);
    // Health: the bar art, turning red when low.
    if (hp < 0.3) g.roundRect(18, 16, 204 * hp, 10, 5).fill(0xff6b6b);
    else this.under.panel('health', 18, 16, 204 * hp, 10, 5);
    // The luchador's heat bar (the class panels below return early, so all art is placed here).
    const cls = p.data.cls;
    if (cls !== 'pirate' && cls !== 'bee' && p.data.heat > 0) this.under.panel('heat', 18, 34, (204 * p.data.heat) / 100, 8, 4);
    this.under.end();
    this.over.end();

    if (p.data.cls === 'pirate') {
      // Reload bar, then one pip per ball you can fire before the oldest is retired.
      const d = p.data;
      const ready = d.reload > 0 ? 1 - d.reload / d.reloadMax : 1;
      g.roundRect(18, 35, 204 * ready, 6, 3).fill(ready >= 1 ? 0xe9ecf7 : 0x8a93b3);
      const out = w.ents.filter((e) => countsAsBall(e) && e.data.owner === p.id).length;
      const max = maxBalls(p);
      for (let i = 0; i < max; i++) {
        const x = 236 + i * 18;
        if (i < max - out) pearl(g, x, 37, 6, 0x7f89b4);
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
        else {
          pearl(g, x, 38, 8, 0xffc334);
          g.roundRect(x - 2, 32, 4, 12, 2).fill(OUTLINE);
        }
      });
      return;
    }

    const heat = p.data.heat / 100;
    g.rect(16 + 104, 33, 2, 10).fill({ color: 0xffffff, alpha: 0.5 });
    const fuego = hasSkill(p, 'fuego');
    if (fuego) g.rect(18 + 204 * EN_FUEGO.heat / 100, 32, 2, 12).fill(0xffeda6);
    this.ready.text = fuego && p.data.heat >= EN_FUEGO.heat ? 'EN FUEGO READY' : 'SIGNATURE READY';
    this.ready.visible = heat >= 0.5;
    this.ready.alpha = 0.75 + 0.25 * Math.sin(T * 6);
  }
}
