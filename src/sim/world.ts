import { makeEntity, type Entity, type Kind } from './entity';
import type { SimEvent } from './events';
import { emptyInput, type Input } from './input';
import { Rng } from './math';
import { moveEntity } from './physics';
import { bucketSurfaces, SURFACE_COL, type Surface, type TileMap } from './tiles';

/** Per-kind behaviour (a class, a monster's brain). Runs once per tick per entity. */
export interface Behavior {
  update(w: World, e: Entity, dt: number): void;
}
/** World-wide rules that run after every entity has moved (collisions, deaths, spawning). */
export type System = (w: World, dt: number) => void;

const TIMERS = ['stun', 'flash', 'flying', 'throwerT', 'hitCd', 'dropT'] as const;

/**
 * Only the part of the world near a player runs. Anything further than this from
 * every player (in world pixels, each way) sleeps: it keeps its place and state
 * and carries on when someone comes back. This is wider than any screen, so
 * nothing you can see ever freezes. With no players at all (tests, a server
 * before anyone joins) everything runs.
 */
export const SLEEP = { x: 1800, y: 1400 };

/**
 * The spatial grid behind World.near(): entities bucketed by cell, rebuilt at the
 * start of each step. Queries add MARGIN all round, because things move during
 * the step after the grid is built (nothing moves more than a few pixels a step).
 */
const CELL = 128;
const MARGIN = 96;

export class World {
  static readonly DT = 1 / 60;

  tick = 0;
  time = 0;
  readonly rng: Rng;
  readonly map: TileMap;
  ents: Entity[] = [];
  /** Things for the renderer: drained every frame. */
  events: SimEvent[] = [];
  /** Inputs for this tick, by player entity id. */
  inputs = new Map<number, Input>();
  /** Tops of standable entities, rebuilt each tick. */
  tops: Surface[] = [];
  private topCols = new Map<number, Surface[]>();
  /** World-wide game state that isn't an entity (regions and the like). Plain data. */
  state: Record<string, any> = {};

  private nextId = 1;
  private byId = new Map<number, Entity>();
  private grid = new Map<number, Entity[]>();
  /** Added since the grid was built (queries include them). */
  private fresh: Entity[] = [];
  private gridReady = false;
  private stamp = 0;
  private playerList: Entity[] = [];
  /** Kinds that keep running when no player is near. */
  private alwaysAwake = new Set<Kind>();
  private behaviors: Partial<Record<Kind, Behavior>> = {};
  private systems: System[] = [];
  /** Optional rule for who may stand on which object (e.g. riding a rolling ball takes a skill). */
  standRule: ((stander: Entity, top: Entity) => boolean) | null = null;

  constructor(map: TileMap, seed: number) {
    this.map = map;
    this.rng = new Rng(seed);
  }

  setBehavior(kind: Kind, b: Behavior) {
    this.behaviors[kind] = b;
  }
  addSystem(s: System) {
    this.systems.push(s);
  }
  /** Let a kind keep running even far from every player. */
  keepAwake(kind: Kind) {
    this.alwaysAwake.add(kind);
  }

  /** Every player entity (cached per step; includes players added since). */
  players(): Entity[] {
    return this.playerList;
  }

  /**
   * Entities whose box may overlap this rectangle (world pixels), in the same
   * order as \`ents\`. Callers still do their own exact test: this only skips
   * the far-away ones. Before the first step it simply returns every entity.
   */
  near(x0: number, y0: number, x1: number, y1: number): Entity[] {
    if (!this.gridReady) return this.ents;
    const out: Entity[] = [];
    const s = ++this.stamp;
    const c0 = Math.floor((x0 - MARGIN) / CELL);
    const c1 = Math.floor((x1 + MARGIN) / CELL);
    const r0 = Math.floor((y0 - MARGIN) / CELL);
    const r1 = Math.floor((y1 + MARGIN) / CELL);
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const cell = this.grid.get(r * 65536 + c);
        if (cell)
          for (const e of cell)
            if (e.mark !== s) {
              e.mark = s;
              out.push(e);
            }
      }
    // Keep the world's own order. A big result (a crowd in one spot) is cheaper
    // to read back off the main list than to sort.
    if (out.length > 48 && out.length * 6 > this.ents.length) {
      out.length = 0;
      for (const e of this.ents) if (e.mark === s) out.push(e);
    } else out.sort((a, b) => a.slot - b.slot);
    for (const e of this.fresh)
      if (e.mark !== s && e.x >= x0 - MARGIN && e.x <= x1 + MARGIN && e.y >= y0 - MARGIN && e.y <= y1 + MARGIN * 2) {
        e.mark = s;
        out.push(e);
      }
    return out;
  }

  private buildGrid() {
    this.grid.clear();
    this.fresh = [];
    for (let i = 0; i < this.ents.length; i++) {
      const e = this.ents[i];
      e.slot = i;
      const hw = Math.max(e.hw, e.hitHw ?? 0);
      const h = Math.max(e.h, e.hitH ?? 0);
      const c0 = Math.floor((e.x - hw) / CELL);
      const c1 = Math.floor((e.x + hw) / CELL);
      const r0 = Math.floor((e.y - h) / CELL);
      const r1 = Math.floor(e.y / CELL);
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) {
          const k = r * 65536 + c;
          let cell = this.grid.get(k);
          if (!cell) this.grid.set(k, (cell = []));
          cell.push(e);
        }
    }
    this.gridReady = true;
  }

  add(kind: Kind, x: number, y: number, init: Partial<Entity> = {}): Entity {
    const e = makeEntity(this.nextId++, kind, x, y, init);
    e.slot = this.ents.length;
    this.ents.push(e);
    this.byId.set(e.id, e);
    if (this.gridReady) this.fresh.push(e);
    if (kind === 'player') this.playerList.push(e);
    return e;
  }
  get(id: number): Entity | undefined {
    return id ? this.byId.get(id) : undefined;
  }
  input(id: number): Input {
    return this.inputs.get(id) ?? emptyInput();
  }
  emit(ev: SimEvent) {
    this.events.push(ev);
  }
  /** Run the shared physics on an entity. Behaviours call this; held things skip it. */
  move(e: Entity, gravityScale = 1) {
    if (e.heldBy) return;
    const rule = this.standRule;
    // Only the tops near it (bucketed by column each step).
    const near = this.topCols.get(Math.floor(e.x / SURFACE_COL)) ?? [];
    const tops = rule ? near.filter((s) => { const t = this.get(s.ent!); return !t || rule(e, t); }) : near;
    moveEntity(e, this.map, tops, World.DT, 1800 * gravityScale);
  }

  step(inputs?: Map<number, Input>) {
    const dt = World.DT;
    if (inputs) this.inputs = inputs;

    // Who's near a player this step (everything, if there are no players).
    const players = (this.playerList = this.ents.filter((e) => e.kind === 'player'));
    for (const e of this.ents) {
      e.px = e.x;
      e.py = e.y;
      const holder = e.heldBy ? this.byId.get(e.heldBy) : undefined;
      const at = holder ?? e;
      e.asleep =
        players.length > 0 &&
        e.kind !== 'player' &&
        !this.alwaysAwake.has(e.kind) &&
        !players.some((p) => Math.abs(p.x - at.x) <= SLEEP.x && Math.abs(p.y - at.y) <= SLEEP.y);
      if (e.asleep) continue;
      e.age += dt;
      for (const k of TIMERS) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
      if (e.throwerT <= 0) e.thrower = 0;
      if (e.heldBy && !this.byId.has(e.heldBy)) e.heldBy = 0;
    }

    this.buildGrid();

    this.tops = [];
    for (const e of this.ents)
      if (e.flags.standable && !e.heldBy && !e.gone && e.spawn <= 0 && !e.asleep)
        this.tops.push({ id: -e.id, x: e.x - (e.topHalf ?? e.hw), y: e.y - e.h, w: (e.topHalf ?? e.hw) * 2, floor: false, ent: e.id });
    this.topCols = bucketSurfaces(this.tops);

    for (const e of this.ents.slice()) {
      if (e.gone || e.asleep) continue;
      const b = this.behaviors[e.kind];
      if (b) b.update(this, e, dt);
      else if (!e.heldBy) this.move(e);
    }

    // Ride along on whatever you're standing on.
    for (const e of this.ents) {
      if (e.asleep) continue;
      const under = e.onGround && e.ground?.ent ? this.get(e.ground.ent) : undefined;
      if (under && under !== e) e.x += under.x - under.px;
    }

    for (const s of this.systems) s(this, dt);

    if (this.ents.some((e) => e.gone)) {
      this.ents = this.ents.filter((e) => {
        if (e.gone) this.byId.delete(e.id);
        return !e.gone;
      });
      this.playerList = this.playerList.filter((e) => !e.gone);
    }
    this.tick++;
    this.time += dt;
  }

  /** A cheap fingerprint of the whole state, used to check two runs stay identical. */
  hash(): number {
    let h = 2166136261 ^ this.rng.state;
    const mix = (v: number) => {
      h = Math.imul(h ^ Math.round(v * 100), 16777619);
    };
    for (const e of this.ents) {
      mix(e.id);
      mix(e.x);
      mix(e.y);
      mix(e.vx);
      mix(e.vy);
      mix(e.hp);
    }
    return h >>> 0;
  }
}
