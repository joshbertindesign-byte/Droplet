import type { Surface } from './tiles';

/**
 * Every object on the field is one of these: players, monsters, crates, and later
 * bees, cannonballs, chests and shields. What an object can do is set by its flags,
 * not by its kind, so a new object gets grabbed, thrown, stood on and hit by
 * flying things without any class or monster knowing about it.
 */
export interface Flags {
  /** Can be picked up and carried (the luchador grabs these). */
  grabbable?: boolean;
  /** Takes damage from blows, flying objects and blasts. */
  hittable?: boolean;
  /** Others can stand on its top edge. */
  standable?: boolean;
  /** Feels heavy: thrown slower, pushed less. */
  heavy?: boolean;
  /** Ignores gravity and tile collision (held objects, ghosts). Set by the engine. */
  noPhysics?: boolean;
  /** Not shoved by blasts or flying objects (it moves itself, like a bee). */
  noPush?: boolean;
  /** Blocks blows from the side: a chop can't reach past it (a planted shield). */
  cover?: boolean;
  /** Plugs a burrow when it rests on one (crates, big cannonballs, still bees, chests). */
  plug?: boolean;
  /** A boss: knockback fills a stagger bar instead of moving it, and share-based damage is scaled down. */
  boss?: boolean;
}

/**
 * What an entity is ('player', 'zombie', 'crate', ...). Any string: a new kind just
 * needs a behaviour and a view registered for it (see game/registry.ts).
 */
export type Kind = string;

export interface Entity {
  id: number;
  kind: Kind;
  flags: Flags;

  // Body: (x, y) is the middle of the feet. The box is x ± hw, y - h .. y.
  x: number;
  y: number;
  vx: number;
  vy: number;
  hw: number;
  h: number;
  /** Half-width used to find ground under it (defaults to hw). A ball uses a small one so it rolls off edges. */
  foot?: number;
  /**
   * Size used when things bump into each other (defaults to hw / h). Droplets move
   * with a slim body but are drawn bigger; this matches contact to what you see.
   */
  hitHw?: number;
  hitH?: number;
  /** Half-width of the top others can stand on, if standable (defaults to hw). */
  topHalf?: number;
  mass: number;
  /** Horizontal deceleration while resting on a surface, in px/s². */
  groundFriction?: number;
  /** Fraction of speed kept when bouncing off a wall. */
  bounce: number;
  face: 1 | -1;

  // Contact state, refreshed by the physics step.
  onGround: boolean;
  ground: Surface | null;
  /** Speed at which it hit a wall this step (0 if none), and the wall's tile type. */
  wallHit: number;
  wallTile: number;
  /** Downward speed at which it landed this step (0 if none). */
  impact: number;
  /** Time left during which one-way ledges are ignored (drop-through). */
  dropT: number;
  dropFrom: Surface | null;

  // Previous position, for smooth drawing between ticks.
  px: number;
  py: number;

  // Health and status.
  hp: number;
  maxHp: number;
  size: number;
  stun: number;
  flash: number;
  /** > 0 while thrown or knocked flying: it hurts what it hits. */
  flying: number;
  /** Who sent it flying (for credit and heat), and how long that credit lasts. */
  thrower: number;
  throwerT: number;
  /** Short cooldown between body-to-body hits. */
  hitCd: number;
  /** Id of the entity carrying it, 0 if none. */
  heldBy: number;
  /** Set when the entity should be removed at the end of the step. */
  gone: boolean;
  /** > 0 while it is a limp body still flying after death. */
  corpse: number;
  /** Seconds since it appeared (also drives idle animation). */
  age: number;
  /** Seconds of the "growing out of the ground" spawn animation left. */
  spawn: number;
  /** Too far from every player to matter this step: it waits, frozen (see World.SLEEP). */
  asleep: boolean;
  /** World bookkeeping for the spatial grid: list position and last query stamp. */
  slot: number;
  mark: number;

  /** Per-kind state. Kept as plain data so it can be sent over a network later. */
  data: Record<string, any>;
}

export function makeEntity(id: number, kind: Kind, x: number, y: number, init: Partial<Entity> = {}): Entity {
  return {
    id,
    kind,
    flags: {},
    x,
    y,
    vx: 0,
    vy: 0,
    hw: 14,
    h: 40,
    mass: 1,
    bounce: 0,
    face: 1,
    onGround: false,
    ground: null,
    wallHit: 0,
    wallTile: 0,
    impact: 0,
    dropT: 0,
    dropFrom: null,
    px: x,
    py: y,
    hp: 1,
    maxHp: 1,
    size: 1,
    stun: 0,
    flash: 0,
    flying: 0,
    thrower: 0,
    throwerT: 0,
    hitCd: 0,
    heldBy: 0,
    gone: false,
    corpse: 0,
    age: 0,
    spawn: 0,
    asleep: false,
    slot: 0,
    mark: 0,
    data: {},
    ...init,
  };
}
