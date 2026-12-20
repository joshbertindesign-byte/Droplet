import { makeEntity, type Entity, type Kind } from './entity';
import type { SimEvent } from './events';
import { emptyInput, type Input } from './input';
import { Rng } from './math';
import { moveEntity } from './physics';
import type { Surface, TileMap } from './tiles';

/** Per-kind behaviour (a class, a monster's brain). Runs once per tick per entity. */
export interface Behavior {
  update(w: World, e: Entity, dt: number): void;
}
/** World-wide rules that run after every entity has moved (collisions, deaths, spawning). */
export type System = (w: World, dt: number) => void;

const TIMERS = ['stun', 'flash', 'flying', 'throwerT', 'hitCd', 'dropT'] as const;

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
  /** World-wide game state that isn't an entity (regions and the like). Plain data. */
  state: Record<string, any> = {};

  private nextId = 1;
  private byId = new Map<number, Entity>();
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

  add(kind: Kind, x: number, y: number, init: Partial<Entity> = {}): Entity {
    const e = makeEntity(this.nextId++, kind, x, y, init);
    this.ents.push(e);
    this.byId.set(e.id, e);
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
    const tops = rule ? this.tops.filter((s) => { const t = this.get(s.ent!); return !t || rule(e, t); }) : this.tops;
    moveEntity(e, this.map, tops, World.DT, 1800 * gravityScale);
  }

  step(inputs?: Map<number, Input>) {
    const dt = World.DT;
    if (inputs) this.inputs = inputs;

    for (const e of this.ents) {
      e.px = e.x;
      e.py = e.y;
      e.age += dt;
      for (const k of TIMERS) if (e[k] > 0) e[k] = Math.max(0, e[k] - dt);
      if (e.throwerT <= 0) e.thrower = 0;
      if (e.heldBy && !this.byId.has(e.heldBy)) e.heldBy = 0;
    }

    this.tops = [];
    for (const e of this.ents)
      if (e.flags.standable && !e.heldBy && !e.gone && e.spawn <= 0)
        this.tops.push({ id: -e.id, x: e.x - (e.topHalf ?? e.hw), y: e.y - e.h, w: (e.topHalf ?? e.hw) * 2, floor: false, ent: e.id });

    for (const e of this.ents.slice()) {
      if (e.gone) continue;
      const b = this.behaviors[e.kind];
      if (b) b.update(this, e, dt);
      else if (!e.heldBy) this.move(e);
    }

    // Ride along on whatever you're standing on.
    for (const e of this.ents) {
      const under = e.onGround && e.ground?.ent ? this.get(e.ground.ent) : undefined;
      if (under && under !== e) e.x += under.x - under.px;
    }

    for (const s of this.systems) s(this, dt);

    if (this.ents.some((e) => e.gone)) {
      this.ents = this.ents.filter((e) => {
        if (e.gone) this.byId.delete(e.id);
        return !e.gone;
      });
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
