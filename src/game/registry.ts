import type { Entity } from '../sim/entity';
import type { Behavior, System, World } from '../sim/world';
import type { PlayerClass } from './player';

/**
 * How new content plugs into the game. Each part of the game (a class, a kind of
 * monster, burrows, chests, the altar, towns...) is a Feature: one object that says
 * what it adds. Adding something new means writing a Feature and listing it in
 * game/features.ts; nothing else needs to change.
 *
 * Everything a Feature adds is looked up by name at run time, so features can
 * refer to each other's kinds without importing each other.
 */

/** Places an object described by level data: { kind, x, y, ...anything else }. */
export type Spawner = (w: World, spec: ObjectSpec) => Entity | void;
export interface ObjectSpec {
  kind: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/** Makes a monster at a spot, for burrows and spawners. `region` is the region it belongs to, if any. */
export type MonsterMaker = (w: World, x: number, y: number, region?: RegionInfo) => Entity;
export interface RegionInfo {
  id: string;
  toughness: number;
  roosts: { x: number; y: number }[];
}

/**
 * A special monster's own brain, run in place of a zombie's walk while it's on its
 * feet. Return true if it decided what to do this tick (false: walk as usual).
 * A zombie uses one when its data.ai names it.
 */
export type MonsterAI = (w: World, m: Entity, dt: number) => boolean;

/** Summons a boss over a floor at height `floorY`, free to fly between x0 and x1. */
export type BossMaker = (w: World, x: number, floorY: number, arena: { x0: number; x1: number }) => Entity;

export interface Feature {
  name: string;
  /** Per-kind behaviour (runs every tick for each entity of that kind). */
  behaviors?: Record<string, Behavior>;
  /**
   * Kinds that keep running when no player is near (most of the world sleeps
   * then): things with a clock the rules promise, like a relic reforming after
   * 20 s or a lost chest waiting 5 minutes.
   */
  awake?: string[];
  /** World-wide rules, made fresh for each world (they may keep their own timers). */
  systems?: (() => System)[];
  /** Objects this feature can place from level data, by kind. */
  spawners?: Record<string, Spawner>;
  /** Level-grid characters that place one of the spawners above, e.g. { c: 'crate' }. */
  markers?: Record<string, string>;
  /** Player classes, in the order the switch key cycles through them. */
  classes?: Record<string, PlayerClass>;
  /** Monster types, for regions and burrows. */
  monsters?: Record<string, MonsterMaker>;
  /** What happens when a kind of thing is destroyed. */
  onDestroy?: Record<string, (w: World, e: Entity) => void>;
  /** Called when any burrow seals. */
  onSeal?: ((w: World, burrow: Entity) => void)[];
  /** "F" actions near things this feature owns. Return true if handled. Checked in order of priority (higher first). */
  use?: { priority: number; act: (w: World, p: Entity, down: boolean) => boolean; prompt: (w: World, p: Entity) => string };
  /** Menu commands sent by a client, by verb: "bank:take:2" calls commands.bank(w, p, ['take', '2']). */
  commands?: Record<string, (w: World, p: Entity, args: string[]) => void>;
  /** Called when anything with health is destroyed (quests count kills here). */
  onKill?: ((w: World, e: Entity) => void)[];
  /** Called just before a player goes through a door (let go of things that can't come along). */
  onTravel?: ((w: World, p: Entity) => void)[];
  /** Monster brains by name (see MonsterAI): the brute's grab-and-throw, the shieldbearer's shield. */
  ai?: Record<string, MonsterAI>;
  /** Bosses that can be summoned by name (by an altar, or a quest in a boss's lair). */
  bosses?: Record<string, BossMaker>;
  /** Anything else to set up on a new world. */
  install?: (w: World) => void;
}

export const FEATURES: Feature[] = [];
export const SPAWNERS: Record<string, Spawner> = {};
export const MARKERS: Record<string, string> = {};
export const MONSTERS: Record<string, MonsterMaker> = {};
export const CLASSES: Record<string, PlayerClass> = {};
export const ON_DESTROY: Record<string, (w: World, e: Entity) => void> = {};
export const ON_SEAL: ((w: World, burrow: Entity) => void)[] = [];
export const USE_ACTIONS: NonNullable<Feature['use']>[] = [];
export const COMMANDS: Record<string, (w: World, p: Entity, args: string[]) => void> = {};
export const ON_KILL: ((w: World, e: Entity) => void)[] = [];
export const ON_TRAVEL: ((w: World, p: Entity) => void)[] = [];
export const BOSSES: Record<string, BossMaker> = {};
export const MONSTER_AI: Record<string, MonsterAI> = {};

/** Run a menu command for a player (inside the simulation, so it works the same online). */
export function runCommand(w: World, p: Entity, cmd: string) {
  const [verb, ...args] = cmd.split(':');
  COMMANDS[verb]?.(w, p, args);
}

export function register(f: Feature) {
  if (FEATURES.includes(f)) return;
  FEATURES.push(f);
  Object.assign(SPAWNERS, f.spawners);
  Object.assign(MARKERS, f.markers);
  Object.assign(MONSTERS, f.monsters);
  if (f.use) {
    USE_ACTIONS.push(f.use);
    USE_ACTIONS.sort((a, b) => b.priority - a.priority);
  }
  Object.assign(CLASSES, f.classes);
  Object.assign(COMMANDS, f.commands);
  Object.assign(ON_DESTROY, f.onDestroy);
  ON_SEAL.push(...(f.onSeal ?? []));
  ON_KILL.push(...(f.onKill ?? []));
  ON_TRAVEL.push(...(f.onTravel ?? []));
  Object.assign(BOSSES, f.bosses);
  Object.assign(MONSTER_AI, f.ai);
}

/** Put every registered feature's behaviours and systems into a world. */
export function installFeatures(w: World) {
  for (const f of FEATURES) {
    for (const [kind, b] of Object.entries(f.behaviors ?? {})) w.setBehavior(kind, b);
    for (const kind of f.awake ?? []) w.keepAwake(kind);
    for (const make of f.systems ?? []) w.addSystem(make());
    f.install?.(w);
  }
}

/** Place an object from level data. Unknown kinds are skipped with a warning. */
export function spawn(w: World, spec: ObjectSpec): Entity | void {
  const s = SPAWNERS[spec.kind];
  if (!s) {
    if (typeof console !== 'undefined') console.warn(`no spawner for "${spec.kind}"`);
    return;
  }
  return s(w, spec);
}
