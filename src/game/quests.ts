import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { COLORS } from './combat';
import { chestBehavior, giveKey, type Item } from './loot';
import { BOSSES, spawn, type Feature } from './registry';
import { setFlag } from './rooms';
import { gainXp, LEVELS } from './levels';
import { zoneAt, zones } from './towns';

/**
 * Quests, as data. A quest belongs to a giver (an NPC placed with
 * { kind: 'giver', id, name }) and is a list of stages. Each stage has a goal; when
 * it's met, the stage's outcome happens (the giver says something, world flags
 * open gates and doors, keys or items are handed out) and the next stage starts.
 *
 * Goals:
 *   talk                         talk to the giver
 *   kill  { kind, n, zone? }     defeat n of a kind (bats, or a boss by its type),
 *                                in a zone if given; with turnIn, then talk to the giver
 *   deliver { relic }            carry a relic to the giver
 *   end                          the quest is over
 *
 * A stage can also keep a relic lying at its spot while someone is on it (it
 * reforms there if it's lost), and summon a boss when someone on it walks into
 * its lair. Progress is per player; flags are world-wide.
 *
 * Quests come with the world (WorldDef.quests); see content/quests.ts.
 */
export interface QuestDef {
  id: string;
  name: string;
  /** Id of the giver who hands it out. */
  giver: string;
  /** Relics carried during the quest, by id: { name, color }. Each needs a relicspot in some area. */
  relics?: Record<string, { name: string; color: number }>;
  stages: QuestStage[];
}
export interface QuestStage {
  /** The quest tracker's line for this stage. */
  track: string;
  goal: QuestGoal;
  /** What the giver says if you talk before the goal is met. */
  nag?: string;
  /** A relic kept lying at its spot while anyone is on this stage. */
  relic?: string;
  /** A boss that appears when someone on this stage enters its lair (a zone id). */
  summon?: { boss: string; zone: string };
  /** What happens when the goal is met. */
  done?: QuestOutcome;
}
export type QuestGoal =
  | { type: 'talk' }
  | { type: 'kill'; kind: string; n: number; zone?: string; turnIn?: boolean; label?: string }
  | { type: 'deliver'; relic: string }
  | { type: 'end' };
export interface QuestOutcome {
  /** The giver says this (when the stage ends by talking to them). */
  say?: string;
  /** World flags to set (gates and doors listen for these). */
  flags?: string[];
  /** Keys to hand over, by tier (0 wooden, 1 silver, 2 gold). */
  keys?: number[];
  /** Adventurer XP (default LEVELS.xp.quest). */
  xp?: number;
  /** An item that appears for the player, at a named spot (or at their feet). */
  item?: Item;
  at?: string;
}

interface Progress {
  stage: number;
  n: number;
}

export const questDefs = (w: World): QuestDef[] => (w.state.questDefs ??= []);
const progressOf = (p: Entity, q: QuestDef): Progress => ((p.data.quests ??= {})[q.id] ??= { stage: 0, n: 0 });
export const stageOf = (p: Entity, q: QuestDef): QuestStage | undefined => q.stages[progressOf(p, q).stage];

/** Named places in the world (relic spots, where rewards appear). */
export const spots = (w: World): Record<string, { x: number; y: number }> => (w.state.spots ??= {});

const players = (w: World) => w.players();

// ---------------------------------------------------------------- progress

/** The quest tracker line for a player: their first unfinished quest. */
export function trackerLine(w: World, p: Entity): string {
  for (const q of questDefs(w)) {
    const st = stageOf(p, q);
    if (!st || st.goal.type === 'end') continue;
    const g = st.goal;
    return g.type === 'kill' && g.n > 1 ? `${st.track} (${Math.min(g.n, progressOf(p, q).n)}/${g.n})` : st.track;
  }
  return '';
}

/** The current stage's goal is met; apply its outcome and move on. */
function complete(w: World, p: Entity, q: QuestDef, giver?: Entity) {
  const pr = progressOf(p, q);
  const st = q.stages[pr.stage];
  const out = st.done ?? {};
  if (out.say && giver) w.emit({ t: 'say', player: p.id, who: giver.data.name, text: out.say, x: giver.x, y: giver.y });
  for (const f of out.flags ?? []) setFlag(w, f);
  for (const k of out.keys ?? []) giveKey(w, p, k);
  gainXp(w, p, out.xp ?? LEVELS.xp.quest);
  if (out.item) {
    const at = (out.at && spots(w)[out.at]) || { x: p.x, y: p.y };
    w.add('item', at.x, at.y - 30, { vy: -200, hw: 6, h: 12, bounce: 0.4, data: { owner: p.id, t: 0, item: out.item } });
  }
  pr.stage++;
  pr.n = 0;
  const next = q.stages[pr.stage];
  if (next && !giver) w.emit({ t: 'float', x: p.x, y: p.y - 140, text: next.track, color: COLORS.gold, size: 20 });
}

/** Does this giver have something for the player (for the "!" over their head)? */
export function giverWants(w: World, p: Entity, giver: Entity): boolean {
  for (const q of questDefs(w)) {
    if (q.giver !== giver.data.id) continue;
    const st = stageOf(p, q);
    if (!st) continue;
    const g = st.goal;
    if (g.type === 'talk') return true;
    if (g.type === 'kill' && g.turnIn && progressOf(p, q).n >= g.n) return true;
    if (g.type === 'deliver' && carriedRelic(w, p) === g.relic) return true;
  }
  return false;
}

const carriedRelic = (w: World, p: Entity): string | undefined => {
  const c = w.get(p.data.chest);
  return c?.kind === 'relic' ? c.data.relic : undefined;
};

/** F at a giver. */
export function talk(w: World, p: Entity, giver: Entity) {
  const say = (text: string) => w.emit({ t: 'say', player: p.id, who: giver.data.name, text, x: giver.x, y: giver.y });
  const mine = questDefs(w).filter((q) => q.giver === giver.data.id);
  // Hand over a relic first, if it's the one wanted.
  const relic = carriedRelic(w, p);
  for (const q of mine) {
    const st = stageOf(p, q);
    if (relic && st?.goal.type === 'deliver' && st.goal.relic === relic) {
      const c = w.get(p.data.chest)!;
      c.gone = true;
      p.data.chest = 0;
      w.emit({ t: 'splat', x: giver.x, y: giver.y - 40, color: q.relics?.[relic]?.color ?? COLORS.gold, n: 14 });
      return complete(w, p, q, giver);
    }
  }
  for (const q of mine) {
    const st = stageOf(p, q);
    if (!st) continue;
    const g = st.goal;
    if (g.type === 'talk' || (g.type === 'kill' && g.turnIn && progressOf(p, q).n >= g.n)) return complete(w, p, q, giver);
    if (g.type === 'end') continue;
    return say(st.nag ?? st.track);
  }
  say(giver.data.idle ?? 'Hello, little drop.');
}

/** Counts a kill for every player who hit it. */
function countKill(w: World, e: Entity) {
  const kind = e.data.type ?? e.kind;
  const ids = new Set<number>([...((e.data.hitBy as number[] | undefined) ?? []), ...Object.keys(e.data.hits ?? {}).map(Number)]);
  if (!ids.size) return;
  const where = e.data.region ?? zoneAt(w, e.x, e.y)?.id;
  for (const id of ids) {
    const p = w.get(id);
    if (!p || p.kind !== 'player') continue;
    for (const q of questDefs(w)) {
      const st = stageOf(p, q);
      const g = st?.goal;
      if (g?.type !== 'kill' || g.kind !== kind || (g.zone && g.zone !== where)) continue;
      const pr = progressOf(p, q);
      if (pr.n >= g.n) continue;
      pr.n++;
      if (g.n > 1) w.emit({ t: 'float', x: p.x, y: p.y - 130, text: `${g.label ?? st!.track}: ${pr.n}/${g.n}`, color: 0xc58cff, size: 16 });
      if (pr.n >= g.n && !g.turnIn) complete(w, p, q);
    }
  }
}

// ---------------------------------------------------------------- relics and lairs

function makeRelic(w: World, q: QuestDef, id: string) {
  const at = spots(w)[`relic:${id}`];
  const def = q.relics?.[id];
  if (!at || !def) return;
  w.add('relic', at.x, at.y - 40, {
    hw: 16,
    h: 34,
    bounce: 0.2,
    data: { relic: id, homeX: at.x, homeY: at.y, carriable: true, label: `the ${def.name}`, hint: `carrying the ${def.name}`, color: def.color, lostTime: 20, lost: 0, flash: 0 },
  });
  w.emit({ t: 'ring', x: at.x, y: at.y - 30, r: 60, color: def.color });
}

/** The lowest floor in a zone, for a boss to stand over. */
function lairFloor(w: World, zoneId: string) {
  const z = zones(w).find((q) => q.id === zoneId);
  if (!z) return;
  const fl = w.map.surfaces.filter((s) => s.floor && s.w > 0 && s.x < z.x1 && s.x + s.w > z.x0 && s.y >= z.y0 && s.y <= z.y1 + 40);
  const y = Math.max(...fl.map((s) => s.y));
  return { z, y };
}

function questSystem(w: World) {
  const ps = players(w);
  for (const q of questDefs(w))
    q.stages.forEach((st, i) => {
      const on = ps.filter((p) => progressOf(p, q).stage === i);
      if (!on.length) return;
      // Relics reform at their spot if nobody has one.
      if (st.relic && !w.ents.some((e) => e.kind === 'relic' && e.data.relic === st.relic && !e.gone)) makeRelic(w, q, st.relic);
      // Bosses wake when someone on this stage enters the lair.
      if (st.summon) {
        const key = `${q.id}:${i}`;
        if (w.ents.some((e) => e.data.lair === key && !e.gone)) return;
        const lair = lairFloor(w, st.summon.zone);
        const make = BOSSES[st.summon.boss];
        if (!lair || !make) return;
        if (!on.some((p) => p.data.dead <= 0 && zoneAt(w, p.x, p.y - 10)?.id === st.summon!.zone)) return;
        const b = make(w, (lair.z.x0 + lair.z.x1) / 2, lair.y, { x0: lair.z.x0, x1: lair.z.x1 });
        b.data.lair = key;
      }
    });
}

// ---------------------------------------------------------------- givers

const GIVER_REACH = { x: 90, y: 60 };
export const nearGiver = (w: World, p: Entity) => w.ents.find((g) => g.kind === 'giver' && Math.abs(p.x - g.x) < GIVER_REACH.x && Math.abs(p.y - g.y) < GIVER_REACH.y);

/** You can talk with empty hands, or while carrying a relic (to hand it over). */
const canTalk = (w: World, p: Entity) => {
  const c = w.get(p.data.chest);
  return !c || c.kind === 'relic';
};

export const questsFeature: Feature = {
  // A lost relic reforms on its pedestal after 20 s, wherever everyone is.
  awake: ['relic'],
  name: 'quests',
  spawners: {
    giver: (w, s) => w.add('giver', s.x, s.y, { flags: { noPush: true }, face: (s.face as 1 | -1) ?? -1, data: { id: s.id, name: s.name, look: s.look ?? s.id, idle: s.idle } }),
    relicspot: (w, s) => {
      spots(w)[`relic:${s.relic}`] = { x: s.x, y: s.y };
      spawn(w, { kind: 'decor', t: 'pedestal', x: s.x, y: s.y });
    },
    spot: (w, s) => {
      spots(w)[String(s.id)] = { x: s.x, y: s.y };
    },
  },
  behaviors: {
    giver: { update: (w, g) => w.move(g) },
    relic: chestBehavior,
  },
  systems: [() => questSystem],
  onKill: [countKill],
  use: {
    priority: 80,
    act: (w, p) => {
      const g = nearGiver(w, p);
      if (!g || !canTalk(w, p)) return false;
      talk(w, p, g);
      return true;
    },
    prompt: (w, p) => {
      const g = nearGiver(w, p);
      if (!g || !canTalk(w, p)) return '';
      return w.get(p.data.chest) ? `F give it to ${g.data.name}` : `F talk to ${g.data.name}`;
    },
  },
};
