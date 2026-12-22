import { SHOWSTOPPER, isBigStar } from '../game/showstopper';
import { Box3, type Camera, CircleGeometry, ExtrudeGeometry, Shape, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector3 } from 'three';
import type { Entity } from '../sim/entity';
import type { World } from '../sim/world';
import { build } from '../basin/creatures.js';
import { village, town } from '../basin/village.js';
import { LEAF_FILES, planting, PlantView, projectedSize } from './underleaf';
import { Campfire } from './campfire';
import { Rig } from './rig';
import { hasSkill } from '../game/player';
import { findNode, isModelFile, MODELS, request } from './models';
import { CAMERA, perspectiveOn, VIEW } from './camera';
import { chooseLevel, ESTUARY_DETAIL, GROVE_DETAIL } from './lod';
import { groveFile, groveLoaded, groveTree, groveWind, speciesFor, type Species, wantGrove } from './grove';
import { depthOf, inQuarry, QUARRY_FILE } from './depth';
import { follow } from '../kits/hollow/drive.js';
import { adventureArt, PendantSwing } from '../render/adventure';
import type { Item } from '../game/loot';
import { equipmentFiles, hatId, takeOff, wear, wornBy } from './equipment';
import { LAYERS, type LayerName, layerOf } from './layers';

/**
 * 3D views of entities, by kind (an open table: a new kind registers its view
 * here). Each frame the 2D Pixi view syncs first (it still draws names, health
 * bars, warnings and aiming guides on the overlay), then the 3D view syncs: it
 * places its model and picks its animation from the simulation state.
 *
 * Coordinates: Three x = world x, Three y = -world y (world y grows downward).
 * Depth (z) only orders things front to back; the camera is orthographic, so
 * everything lines up exactly with the simulation.
 */
export interface View3D {
  obj: Object3D;
  sync(e: Entity, v2d: any, x: number, y: number, T: number, dt: number): void;
  /**
   * Called when the entity left for a reason ('defeat', 'opened'). Return true to
   * keep the view a while (a Defeat or Open clip); `update` then runs until it returns false.
   */
  leave?(why: string): boolean;
  /** Just before drawing, with the camera (trees turn their leaves to face it). */
  beforeRender?(camera: Camera, T: number): void;
  update?(dt: number): boolean;
  /** Where a named point of the model (a socket such as 'keyring') is now, in world pixels. */
  anchor?(name: string): { x: number; y: number } | undefined;
  /** The layer it stands on (layers.ts); the play plane if not set. The scene places it and its overlay by this. */
  layer?: LayerName;
  dispose(): void;
}
export interface View3DContext {
  w: World;
  me: number;
}
export type View3DFactory = (e: Entity, ctx: View3DContext) => View3D | undefined;
export const VIEWS3D: Record<string, View3DFactory> = {};
/**
 * The model files a kind's 3D view needs. Models load on demand: the view isn't
 * made until these have arrived, and things
 * coming into range get theirs fetched ahead of time.
 */
export const NEEDS3D: Record<string, (e: Entity) => string[]> = {};

/** Hide parts of the 2D view that a model now draws (text, bars and telegraphs stay). */
const hide = (...parts: any[]) => {
  for (const a of parts) if (a) a.renderable = false;
};
// Run before checking model readiness, including on the very first frame.
// Leave Pixi transforms, health bars, range rings and attack warnings intact.
export function hideModelArt(kind: string, v: any) {
  switch (kind) {
    case 'player': return hide(...v.inner.children.filter((o: any) => o.texture), v.wheel, v.cannon);
    case 'npc':
    case 'giver': return hide(v.outer, v.staff);
    case 'zombie': return hide((v.base ?? v).inner, v.arms);
    case 'golem': return hide(v.outer);
    case 'boss':
    case 'swarmBee':
    case 'bee': return hide(v.body);
    case 'bank': return hide(v.spot?.children?.[0]);
    case 'door': return hide(v.g, v.glow);
    case 'altar': return hide(v.stone);
    case 'burrow': return hide(v.mound);
    case 'crate': return hide(v.box);
    case 'token': return hide(v.gem);
    case 'hive': return hide(v.hive);
    case 'slamRock':
    case 'rock': return hide(v.rock);
    case 'ball': return hide(v.ball);
    default: return hide(v.g);
  }
}

const flashing = (e: Entity) => e.flash > 0 || (e.data.flash ?? 0) > 0;

// ---------------------------------------------------------------- rigged base

/** A rigged model in a wrapper: outer is placed and mirrored, inner holds the model's own orientation and scale. */
class RigView implements View3D {
  obj = new Group();
  inner = new Group();
  rig: Rig;
  private leaving = 0;
  constructor(model: string, opts: { scale?: number; turn?: number } = {}) {
    this.rig = new Rig(model);
    this.inner.add(this.rig.root);
    this.inner.scale.setScalar(opts.scale ?? 1);
    this.inner.rotation.y = opts.turn ?? 0;
    this.obj.add(this.inner);
  }
  sync(_e: Entity, _v: any, _x: number, _y: number, _T: number, dt: number) {
    this.rig.update(dt);
  }
  leave(why: string) {
    if (why !== 'defeat' || !this.rig.has('Defeat')) return false;
    this.rig.play('Defeat', { fade: 0.05 });
    this.dying = true;
    this.leaving = this.rig.duration('Defeat') + 0.15;
    return true;
  }
  update(dt: number) {
    this.rig.update(dt);
    this.leaving -= dt;
    // Defeated: the standard corpse look as it goes.
    if (this.dying) this.rig.corpse(this.rig.corpseAmount + CORPSE_FADE * dt);
    this.rig.opacity(Math.min(1, Math.max(0, this.leaving / 0.3)));
    return this.leaving > 0;
  }
  private dying = false;
  dispose() {
    this.rig.dispose();
    this.obj.removeFromParent();
  }
}

// ---------------------------------------------------------------- droplets: players, adventurers, Elder Drip

/**
 * Every droplet is the same body (assets/Tarn/player.glb: one rig, all 30
 * moves) wearing its class's costume (equipment.ts): the luchador's mask, the
 * pirate's captain hat, the beekeeper's sunflower hat, Elder Drip's glasses,
 * moustache and staff.
 */
const BODY = 'player';
/**
 * What a droplet has on: a player wears the hat in their class's hat slot (the
 * gear screen; bare-headed if they took it off), everyone else their costume.
 */
function wornOn(e: Entity): string[] {
  const cls = e.data.cls as string;
  if (e.kind !== 'player') return wornBy(cls);
  const gear = e.data.equip as Record<string, Item> | undefined;
  const hat = gear?.[`${cls}:hat`];
  const extra: string[] = [];
  const id = hatId(hat?.look);
  if (id) extra.push(id);
  for (const slot of ['back', 'ear']) {
    const item = gear?.[slot];
    const art = item && adventureArt(item);
    if (art) extra.push(art);
  }
  return wornBy(cls, extra, hat ? [] : ['hat']);
}
const HUE: Record<string, number> = { pink: 0.35, teal: -0.09, green: -0.24, purple: 0.19, orange: -0.48 };
const PX_PER_UNIT = 25;
const SIDE_TURN = 0.49;

/** Remembered from the last frame, to catch the moment something happens (a throw, a shot, a landing). */
interface Memory {
  ground: boolean;
  grab: number;
  carry: number;
  hive: number;
  kick: number;
  lock: number;
  dive: string | null;
  swing: number;
  calling: boolean;
  recalled: number;
  greetT: number;
}

export class DropletView extends RigView {
  private cls: string;
  private mem: Memory = { ground: true, grab: 0, carry: 0, hive: 0, kick: 0, lock: 0, dive: null, swing: -1, calling: false, recalled: 0, greetT: 0 };
  private once = '';
  private shade = new Mesh(new CircleGeometry(1, 24), new MeshBasicMaterial({ color: 0x271734, transparent: true, opacity: 0.31, depthWrite: false }));
  private cannon?: Object3D;
  private socket?: Object3D;
  private hands: (Object3D | undefined)[];
  private climbTurn = 0;
  private at = new Vector3();
  constructor(cls: string, tint: string | undefined, private ctx: View3DContext) {
    super(BODY, { scale: PX_PER_UNIT, turn: SIDE_TURN });
    this.cls = cls;
    if (tint && HUE[tint]) this.rig.hue(HUE[tint]);
    // Dressed on its first sync (wornOn), and again whenever what it wears changes.
    this.shade.scale.set(27, 4, 1);
    this.obj.add(this.shade);
    this.socket = findNode(this.rig.root, 'KeyringSocket');
    this.hands = ['HandL', 'HandR'].map(name => findNode(this.rig.root, name));
    if (cls === 'pirate') {
      this.cannon = prop('cannon');
      this.obj.add(this.cannon);
    }
  }

  /** What it has on (equipment IDs), and the pieces on the body. */
  private worn = '';
  private bagSeen = 0;
  private pendant?: { node: Object3D; swing: PendantSwing };
  private pieces: Object3D[] = [];
  /**
   * Put on exactly these (a player changing hats): only once every model is
   * here, so the old hat stays on until the new one can replace it.
   */
  private dress(ids: string[]) {
    const want = ids.join(',');
    if (want === this.worn) return;
    const files = equipmentFiles(ids);
    if (!files.every((f) => MODELS[f])) {
      for (const f of files) request(f);
      return;
    }
    takeOff(this.rig, this.pieces);
    this.pieces = ids.flatMap((id) => wear(this.rig, id));
    const node = this.rig.root.getObjectByName('DewPendant');
    this.pendant = node ? { node, swing: new PendantSwing() } : undefined;
    this.worn = want;
  }

  /** Play a one-shot clip that the next frames let finish (unless something more important comes). */
  private shot(clip: string) {
    if (!this.rig.has(clip)) return;
    this.rig.play(clip, { restart: true, fade: 0.06 });
    this.once = clip;
  }

  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const d = e.data;
    const isPlayer = e.kind === 'player';
    this.dress(wornOn(e));
    // The wearables in a player's bag load as they arrive, so putting one on is instant.
    const bag = isPlayer ? (d.bag as Item[] | undefined) : undefined;
    if (bag && bag.length !== this.bagSeen) {
      this.bagSeen = bag.length;
      for (const it of bag) {
        const id = it.type === 'equipment' ? adventureArt(it) : hatId(it.look);
        if (id) request(id);
      }
    }
    this.obj.position.set(x, -y, isPlayer ? 340 : 0);
    const scale = isPlayer && isBigStar(e) ? SHOWSTOPPER.bigScale : 1;
    this.obj.scale.set((e.face || 1) * scale, scale, scale);
    this.obj.visible = !(d.dead > 0) || (v.outer?.alpha ?? 1) > 0.1;
    const z = this.obj.position.z;
    this.shade.visible = e.onGround;
    if (perspectiveOn()) {
      // With perspective, the shadow lies on the ground's top surface.
      this.shade.rotation.x = -Math.PI / 2;
      this.shade.scale.set(27, 9, 1);
      this.shade.position.set(0, 1, 0);
    } else {
      this.shade.rotation.x = 0;
      this.shade.scale.set(27, 4, 1);
      this.shade.position.set(0, 1, -48 - z);
    }
    if (this.cannon) {
      // The 2D view works out where the cannon sits (aim, recoil); match it. The
      // wrapper is mirrored when facing left, so undo that for the cannon's own turn.
      const c = v.cannon;
      const f = e.face || 1;
      this.cannon.visible = isPlayer && !d.vine && !(d.dead > 0) && !!c;
      if (c) {
        this.cannon.position.set((c.x - x) * f, -(c.y - y), perspectiveOn() ? -6 : 220 - z);
        this.cannon.rotation.z = -c.rotation * f;
        this.cannon.scale.set(1 + (d.charging ? 0.15 : 0), 1, 1);
      }
    }
    this.animate(e, T);
    this.rig.glow(isPlayer && d.inv > 0 && d.dead <= 0 && d.lock > 0 && Math.sin(T * 40) > 0 ? 0x553333 : 0);
    super.sync(e, v, x, y, T, dt);
    // The Idle clip writes both hand positions every frame. Pose over it after
    // the mixer, with alternating reaches tied to distance so a pause holds.
    this.climbTurn += Math.max(-dt * 6, Math.min(dt * 6, (d.vine ? 1 : 0) - this.climbTurn));
    const turn = this.climbTurn;
    const phase = y * Math.PI / 24;
    // Stay on the camera side of the island lip until the feet clear it.
    this.inner.position.z = perspectiveOn() ? 32 * turn : 0;
    this.inner.rotation.y = SIDE_TURN + (Math.PI - SIDE_TURN) * turn;
    this.inner.rotation.z = turn * .075 * Math.sin(phase);
    if (d.vine) this.hands.forEach((hand, i) => {
      if (!hand) return;
      const side = i ? -1 : 1;
      const lift = side * Math.sin(phase);
      hand.position.set(side * (1.16 - lift * .09), 1.16 + .51 * lift, .54);
    });
    if (this.pendant) {
      const { node, swing } = this.pendant;
      const crest = node.parent?.parent;
      const tilt = (crest?.rotation.z ?? 0) + (crest?.parent?.rotation.z ?? 0);
      node.rotation.z = swing.update(dt, e.vx, e.face || 1, tilt);
    }
  }

  private animate(e: Entity, T: number) {
    const d = e.data;
    const m = this.mem;
    const r = this.rig;
    const ground = e.onGround;
    const speed = Math.abs(e.vx);
    const remember = () => {
      Object.assign(m, { ground, grab: d.grab ?? 0, carry: d.carry ?? 0, hive: d.hive ?? 0, kick: d.kick ?? 0, lock: d.lock ?? 0, dive: d.dive ?? null, swing: d.swing ?? -1, calling: !!d.calling, recalled: d.recalled ?? 0 });
    };

    if (d.vine) {
      r.play('Idle');
      return remember();
    }
    // Knocked out, then hurt: these interrupt anything.
    if (d.dead > 0) {
      if (r.current !== 'Knockout') r.play('Knockout', { fade: 0.05 });
      return remember();
    }
    if ((d.lock ?? 0) > m.lock + 0.05) this.shot('Hurt');

    // Moments: throws, shots, landings, chops...
    if (this.cls === 'lucha') {
      if (d.dive === 'sig' && m.dive !== 'sig') this.shot('Signature');
      if (m.dive === 'slam' && !d.dive) this.shot('Slam');
      if (m.grab && m.grab !== d.grab && !d.dive) {
        const held = this.ctx.w.get(m.grab);
        if (held) this.shot(held.vy < -600 ? 'TossUp' : 'Throw');
      }
      if ((d.swing ?? -1) >= 0 && m.swing < 0) this.shot('Chop');
    } else if (this.cls === 'pirate') {
      if ((d.kick ?? 0) > m.kick + 0.05) {
        // Aims are 1.2 (up), 0.7 (level) or 0.2 (down); down in the air is Through the Deck.
        const aim = d.aim ?? 0.7;
        this.shot(!ground && aim < 0.3 && hasSkill(e, 'through') ? 'FireDown' : aim > 1 ? 'Lob' : aim < 0.3 ? 'Skim' : 'Fire');
      }
    } else if (this.cls === 'bee') {
      if ((d.recalled ?? 0) > m.recalled) this.shot('BeeRecall');
      if (d.hive && d.hive !== m.hive) this.shot('PlaceHive');
      if (!d.hive && m.hive) this.shot('LiftHive');
      if (d.carry && !m.carry) this.shot('Grab');
      if (!d.carry && m.carry) {
        const b = this.ctx.w.get(m.carry);
        const mode = b?.data.mode;
        this.shot(mode === 'swoop' ? 'SendDown' : mode === 'thrown' ? (b?.data.toss ? 'TossUp' : 'Throw') : ground ? 'SetBee' : 'Release');
      }
    }
    // A hard landing, unless the hands are full: Land is a whole-body clip that drops the arms,
    // so anyone holding something (a monster, a bee, a chest or relic) keeps their holding pose.
    const holding = !!(d.grab || d.carry || d.chest);
    if (ground && !m.ground && e.impact > 200 && !this.once && !holding) this.shot('Land');
    // A one-shot keeps playing until it ends.
    if (this.once && r.current === this.once && !r.finished()) return remember();
    this.once = '';

    // Holding poses.
    if (this.cls === 'lucha' && d.dive === 'slam') r.play('Dive');
    else if (this.cls === 'lucha' && d.grab) r.play(d.grabT > 0 ? 'Grab' : 'Carry');
    else if (this.cls === 'bee' && d.carry) r.play('Carry');
    else if (d.chest && r.has('Carry')) r.play('Carry');
    else if (this.cls === 'pirate' && d.charging) r.hold('Charge', Math.min(2.4, d.ch ?? 0));
    else if (this.cls === 'pirate' && d.calling) {
      if (r.current !== 'Recall') r.play('Recall');
    } else if (this.cls === 'pirate' && ground && e.ground?.ent && this.ctx.w.get(e.ground.ent)?.kind === 'ball') r.play('Ride');
    else if (d.dash > 0) r.play('Dash', { fade: 0.04 });
    else if (!ground) r.play(e.vy < 0 ? 'Jump' : 'Fall', { fade: 0.1 });
    else if (speed > 20) r.play('Run', { speed: Math.max(0.5, Math.min(1.6, speed / 216)) });
    else if (this.cls === 'elder' && this.greet(e, T)) r.play('Greet');
    else r.play('Idle');
    remember();
  }

  /** The keyring socket on the body, projected to world pixels (the camera is orthographic, so depth drops out). */
  anchor(name: string) {
    if (name !== 'keyring' || this.climbTurn > .35 || !this.socket || !this.obj.visible) return undefined;
    this.socket.updateWorldMatrix(true, false);
    this.socket.getWorldPosition(this.at);
    return { x: this.at.x, y: -this.at.y };
  }

  /** Elder Drip waves when you walk up to him (now and then, not constantly). */
  private greet(e: Entity, T: number) {
    const p = this.ctx.w.get(this.ctx.me);
    const near = !!p && Math.abs(p.x - e.x) < 110 && Math.abs(p.y - e.y) < 60;
    if (near && T > this.mem.greetT) this.mem.greetT = T + 8;
    return near && T < this.mem.greetT - 6.7;
  }
}

VIEWS3D.player = (e, ctx) => new DropletView(e.data.cls, undefined, ctx);
VIEWS3D.npc = (e, ctx) => new DropletView(e.data.cls, e.data.tint, ctx);
VIEWS3D.giver = (_e, ctx) => new DropletView('elder', undefined, ctx);

// ---------------------------------------------------------------- zombies, brutes, shieldbearers

const zombieModel = (e: Entity) => (e.data.ai === 'shield' ? 'shieldbearer' : e.data.ai === 'brute' ? 'brute' : e.flags.heavy ? 'big' : 'zombie');
/** A monster that has become a corpse (it can still be grabbed and thrown). */
const isCorpse = (e: Entity) => e.hp <= 0 || e.corpse > 0;
/** How fast the corpse look comes on (per second). */
const CORPSE_FADE = 4;

/**
 * How the rigid ground monsters stand (per the models guide): turned `yaw`
 * toward their side (mirrored when facing left), at a fixed scale or the
 * entity's size, with no procedural squash. Parts marked billboard are turned
 * back to face the camera (the current models have none: the skull wisp is
 * a fixed double-sided sheet). Models not listed follow the 2D view's
 * size, squash and lean.
 *
 * Corpses: every monster keeps its own model when it dies, with one standard
 * change (Rig.corpse): its colours drain to grey, it hangs limp in a
 * luchador's hands (Held), tumbles through the air (Thrown) and lies where it
 * lands (its Defeat clip, held at the end).
 */
const GROUND_LOOK: Record<string, { yaw: number; scale?: number }> = {
  zombie: { yaw: 0.49 },
  big: { yaw: 0.49 },
  shieldbearer: { yaw: 0.49 },
  brute: { yaw: 0.67, scale: 1.5 },
};
/** How long a monster takes to rise out of a burrow (zombie spawn time). */
const RISE = 0.7;

class ZombieView3D extends RigView {
  private prevHeld = 0;
  private prevFlash = false;
  private look?: { yaw: number; scale?: number };
  private billboards: Object3D[] = [];
  constructor(public model: string, private ctx: View3DContext) {
    super(model, { turn: GROUND_LOOK[model]?.yaw ?? 0 });
    this.look = GROUND_LOOK[model];
    this.rig.root.traverse((o) => {
      if (o.userData?.billboard) this.billboards.push(o);
    });
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const a = v.base ?? v;
    const d = e.data;
    const f = e.face || 1;
    this.obj.position.set(x, -y, e.heldBy ? 450 : 40);
    if (this.look) {
      // Rising out of a burrow, it grows from the ground.
      const k = (this.look.scale ?? e.size) * (e.spawn > 0 ? Math.max(0.05, 1 - e.spawn / RISE) : 1);
      this.obj.rotation.z = 0;
      this.obj.scale.set(f * k, k, k);
    } else {
      // The 2D view already works out size, squash, spawning and lean; follow it.
      const scale = Math.abs(a.outer.scale.x) / 0.32;
      this.obj.rotation.z = -a.inner.rotation * f;
      this.obj.scale.set(f * scale, a.outer.scale.y / 0.32, scale);
    }
    const r = this.rig;
    const hit = flashing(e) && !this.prevFlash;
    this.prevFlash = flashing(e);
    const dead = isCorpse(e);
    r.corpse(r.corpseAmount + (dead ? 1 : -1) * CORPSE_FADE * dt);
    if (dead) r.play(e.heldBy ? 'Held' : e.flying > 0 || !e.onGround ? 'Thrown' : 'Defeat');
    else if (e.heldBy) r.play('Held');
    else if (e.flying > 0) r.play('Thrown');
    else if (d.ai === 'brute' && d.held) r.play('Lift');
    else if (d.ai === 'brute' && this.prevHeld && !d.held) r.play('Hurl', { restart: true });
    else if (d.state === 'wind') r.play('WindUp');
    else if (d.state === 'lunge' || (!e.onGround && d.state === 'rec')) r.play('Lunge');
    else if (d.state === 'rec') r.play('Recover');
    else if (r.current === 'Hurl' && !r.finished()) {
      /* let the throw finish */
    } else if (hit || (e.stun > 0 && r.current === 'Hit' && !r.finished())) r.play('Hit', { restart: hit });
    else if (d.ai === 'shield' && this.shieldPose(e)) {
      /* chosen inside */
    } else if (Math.abs(e.vx) > 6) r.play('Walk', { speed: Math.max(0.4, Math.min(2, Math.abs(e.vx) / Math.max(20, d.spd ?? 50))) });
    else r.play('Idle');
    this.prevHeld = d.held ?? 0;
    r.glow(flashing(e) ? 0xffffff : d.state === 'wind' && Math.sin(T * 30) > 0 ? 0xb01719 : 0);
    super.sync(e, v, x, y, T, dt);
    // After the clip has posed it: billboard parts face the camera.
    for (const b of this.billboards) b.rotation.y = -(this.look?.yaw ?? 0);
  }
  private shieldPose(e: Entity) {
    const s = this.ctx.w.get(e.data.shield);
    const r = this.rig;
    if (!s || s.data.owner !== e.id) return false;
    if (s.data.mode === 'planted') r.play('Guard');
    // Plant fills the warning before the shield goes down (0.35 s, or 0.9 s when turning round).
    else if (s.data.mode === 'carried' && e.data.warn) r.play('Plant', { speed: r.duration('Plant') / (s.data.turn ? 0.9 : 0.35) });
    else if (s.data.mode === 'flat' && Math.abs(s.x - e.x) < 30) r.play('Retrieve');
    else return false;
    return true;
  }
}

class ZombieSwitcher implements View3D {
  obj = new Group();
  private view: ZombieView3D;
  constructor(e: Entity, private ctx: View3DContext) {
    this.view = new ZombieView3D(zombieModel(e), ctx);
    this.obj.add(this.view.obj);
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const want = zombieModel(e);
    if (want !== this.view.model) {
      this.view.dispose();
      this.view = new ZombieView3D(want, this.ctx);
      this.obj.add(this.view.obj);
    }
    this.view.sync(e, v, x, y, T, dt);
    // The scene places this wrapper (its depth for the perspective camera), so it carries the depth.
    this.obj.position.z = this.view.obj.position.z;
    this.view.obj.position.z = 0;
  }
  leave(why: string) {
    return this.view.leave(why);
  }
  update(dt: number) {
    return this.view.update(dt);
  }
  dispose() {
    this.view.dispose();
    this.obj.removeFromParent();
  }
}
VIEWS3D.zombie = (e, ctx) => new ZombieSwitcher(e, ctx);

// ---------------------------------------------------------------- golems

class GolemView3D extends RigView {
  constructor(e: Entity) {
    super(e.size > 1 ? 'quarry' : 'golem');
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const d = e.data;
    this.obj.position.set(x, -y, 30);
    this.obj.scale.set((e.face || 1) * e.size, e.size, e.size);
    const r = this.rig;
    const walking = d.state === 'idle' && d.rest <= 0 && Math.abs(d.tx - e.x) > 2;
    if ((d.hop ?? 0) > 0) r.play('Hop');
    else if (d.state === 'down') r.play('Down');
    else if (d.state === 'wind') r.play('WindUp');
    else if (d.state === 'slam') r.play('Slam');
    else r.play(walking ? 'Walk' : 'Idle');
    r.glow(flashing(e) ? 0xffffff : d.state === 'wind' && Math.sin(T * 30) > 0 ? 0xb01719 : 0);
    super.sync(e, v, x, y, T, dt);
  }
}
VIEWS3D.golem = (e) => new GolemView3D(e);

// ---------------------------------------------------------------- bats and the Matriarch

class BatView3D extends RigView {
  private prev = '';
  constructor(e: Entity) {
    super(e.data.swift ? 'swift' : e.data.brood ? 'brood' : 'bat');
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    this.obj.visible = v.g.visible;
    const d = e.data;
    const s = e.size / 0.8;
    this.obj.position.set(x, -y, e.heldBy ? 450 : 60);
    this.obj.scale.set((e.face || 1) * s, s, s);
    const r = this.rig;
    r.corpse(r.corpseAmount + (e.hp <= 0 ? 1 : -1) * CORPSE_FADE * dt);
    if (e.heldBy) r.play('Held');
    else if (e.flying > 0 || e.stun > 0 || e.hp <= 0) r.play('Thrown');
    else if (d.state === 'hang') r.play('Hang', { fade: 0.2 });
    else if (d.state === 'swoop') {
      if (this.prev === 'hang') r.play('Unfold', { restart: true });
      else if (r.current !== 'Unfold' || r.finished()) r.play('Swoop');
    } else r.play(Math.hypot(e.vx, e.vy) > 120 ? 'Rise' : 'Hover');
    this.prev = d.state;
    r.glow(flashing(e) ? 0xffffff : 0);
    super.sync(e, v, x, y, T, dt);
  }
}
VIEWS3D.bat = (e) => new BatView3D(e);

// One beveled mesh shared by all bursts.
const starOutline = new Shape();
for (let i = 0; i < 10; i++) {
  const angle = Math.PI / 2 + i * Math.PI / 5;
  const radius = i % 2 ? 4.5 : 10;
  starOutline[i ? 'lineTo' : 'moveTo'](radius * Math.cos(angle), radius * Math.sin(angle));
}
starOutline.closePath();
const starGeometry = new ExtrudeGeometry(starOutline, { depth: 2, bevelSize: 1, bevelThickness: 1, bevelSegments: 2 });
const starGold = new MeshStandardMaterial({ color: 0xffcf35, emissive: 0x994400, roughness: 0.32 });
VIEWS3D.powerStar = () => {
  const obj = new Mesh(starGeometry, starGold);
  return {
    obj,
    sync(e, _v, x, y) {
      obj.position.set(x, -y, 355);
      obj.rotation.set(0.28, 0.5 * Math.sin(e.age * 19), e.age * 11);
      obj.scale.setScalar(Math.min(1, (SHOWSTOPPER.starLife - e.age) * 10));
    },
    dispose() {}, // Geometry and material live for the lifetime of the game.
  };
};

const echoModel = (e: Entity) => e.data.kind === 'bat'
  ? e.data.swift ? 'swift' : e.data.brood ? 'brood' : 'bat'
  : zombieModel(e);

class ShadowThrowView extends RigView {
  constructor(e: Entity) {
    const model = echoModel(e);
    super(model, { turn: GROUND_LOOK[model]?.yaw ?? 0 });
    const k = e.data.kind === 'bat' ? e.size / 0.8 : GROUND_LOOK[model]?.scale ?? e.size;
    this.obj.scale.set(e.face * k, k, k);
    this.rig.play('Thrown');
    this.rig.corpse(0.85);
    this.rig.glow(0x380965);
    this.rig.opacity(0.62);
  }
  sync(e: Entity, v: any, x: number, y: number, t: number, dt: number) {
    this.obj.visible = !!e.data.launched;
    this.obj.position.set(x, -y, 65);
    super.sync(e, v, x, y, t, dt);
  }
}
VIEWS3D.shadowThrow = (e) => new ShadowThrowView(e);

class BossView3D extends RigView {
  private prev = '';
  private rock: Object3D;
  constructor() {
    super('boss');
    this.rock = prop('boulder');
    this.rock.visible = false;
    this.obj.add(this.rock);
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const d = e.data;
    const k = 4 * Math.abs(v.body.scale.x);
    this.obj.position.set(x, -(y - 56), 160);
    this.obj.scale.set((e.face || 1) * k, k, k);
    const r = this.rig;
    if (d.state === 'down') r.play('Down');
    else if (d.state === 'summon') r.play('Summon');
    else if (d.state === 'wind') r.play('WindUp');
    else if (d.state === 'swoop') r.play('Swoop');
    else if (d.state === 'carry') r.play('CarryRock');
    else if (this.prev === 'carry') r.play('DropRock', { restart: true });
    else if (r.current !== 'DropRock' || r.finished()) r.play('Hover');
    this.prev = d.state;
    // The rock she carries hangs under her (in her own scale: 1/4).
    this.rock.visible = d.state === 'carry';
    this.rock.position.set(0, -62 / 4, 10);
    this.rock.scale.setScalar(1 / 4);
    r.glow(flashing(e) ? 0xffffff : d.state === 'wind' && Math.sin(T * 30) > 0 ? 0xb01719 : 0);
    super.sync(e, v, x, y, T, dt);
  }
}
VIEWS3D.boss = () => new BossView3D();

// ---------------------------------------------------------------- the beekeeper's bees

/** How far an attacking bee turns from facing you to side-on (radians). */
const BEE_REST = 0.99;
const BEE_PROFILE = 1.28;

class BeeView3D extends RigView {
  private hits = 0;
  private angle = 0;
  constructor() {
    super('bee');
    this.inner.rotation.y = BEE_REST;
  }
  sync(e: Entity, v: any, x: number, y: number, T: number, dt: number) {
    const d = e.data;
    this.obj.visible = d.mode !== 'home' || !!d.returnHits;
    this.obj.position.set(x, -v.body.y, e.heldBy ? 450 : 70);
    const r = this.rig;
    const moving = Math.hypot(e.vx, e.vy) > 30;
    // Thrown, tossed or swooping, a bee is an attacker: it turns side-on (face
    // first, stinger behind), points along its flight, holds its dive pose and
    // jabs (Sting) each time it hits something. It never tumbles like a thrown
    // body. Settled again, it returns to a three-quarter view.
    const attacking = !e.heldBy && (d.mode === 'thrown' || d.mode === 'swoop' || d.mode === 'guard' || (d.mode === 'home' && !!d.returnHits));
    let face = d.dir || e.face || 1;
    let target = 0;
    if (attacking) {
      face = Math.sign(e.vx) || d.tdir || face;
      target = Math.max(-1.2, Math.min(1.2, Math.atan2(-e.vy * face, Math.abs(e.vx) + 1)));
    }
    const hits = d.hit?.length ?? 0;
    if (e.heldBy || d.mode === 'held') r.play('Held');
    else if (attacking) {
      if (hits > this.hits) r.play('Sting', { restart: true, fade: 0.03 });
      else if (r.current !== 'Sting' || r.finished()) r.play('Swoop', { fade: 0.05 });
    } else if (d.mode === 'plat') r.play(moving ? 'Patrol' : 'Still');
    else r.play(moving ? 'Patrol' : 'Hover');
    this.hits = hits;
    // Turn smoothly toward the flight path (and back to level after).
    const ease = Math.min(1, dt * 18);
    this.angle += (target - this.angle) * ease;
    this.inner.rotation.y += ((attacking ? BEE_PROFILE : BEE_REST) - this.inner.rotation.y) * ease;
    const scale = e.kind === 'swarmBee' ? 0.72 : 1;
    this.obj.scale.set(face * scale, scale, scale);
    this.obj.rotation.z = this.angle;
    r.glow(flashing(e) ? 0xffffff : 0);
    super.sync(e, v, x, y, T, dt);
  }
}
VIEWS3D.swarmBee = VIEWS3D.bee = () => new BeeView3D();

// ---------------------------------------------------------------- props and still models

const fixtureLibrary = new Map([
  ['quarryBank', QUARRY_FILE],
  ['quarryStack', QUARRY_FILE],
  ['tower', 'Reed.lookout'],
  ['flag', 'Reed.lookout'],
  ['lamp', 'Sprig.sprig'],
  ['sign', 'Sprig.sprig'],
  ['post', 'Sprig.sprig'],
]);
const protos = new Map<string, Object3D>();
/** A copy of a prop GLB (cannon, ball, hive, shield, boulder) or a Watershed model by name. */
export function prop(name: string): Object3D {
  let p = protos.get(name);
  if (!p) {
    // A model file that hasn't arrived: the view should have waited (NEEDS3D).
    if (!MODELS[name] && isModelFile(name)) throw new Error(`model "${name}" isn't loaded yet`);
    const library = fixtureLibrary.get(name);
    if (library) {
      p = MODELS[library].scene.getObjectByName(name)!;
    } else if (name.startsWith('Estuary')) {
      p = estuaryPiece(name.split(':')[1], name.startsWith('Estuary2'));
    } else {
      p = MODELS[name]?.scene ?? (town.includes(name) ? village(name) : build(name));
    }
    protos.set(name, p);
  }
  const c = p.clone(true);
  // Own materials, so fading and tinting one copy leaves the others alone.
  c.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
  });
  return c;
}

/**
 * The village (the Estuary kit): 21 pieces at two levels of detail, near and
 * middle (the kit's far cards are for distant scenery, unused here). The middle
 * library (3 MB) loads first and is used everywhere; the near one (6 MB) loads
 * only where pieces are big enough on screen to want it (not on a phone), and
 * then each piece holds both and shows the one that suits its size (see
 * pickDetail). Until the library loads, the built-in village model stands in.
 * villageName asks for what's needed and says which model to use:
 * 'Estuary:house' (middle only), 'Estuary2:house' (both) or plain 'house'.
 */
const ESTUARY = new Set('house house2 house3 door sealed bench bank tower tent tent2 fountain altar pedestal lamp flag sign post fire gate cavedoor rubble'.split(' '));
const NEAR = 'Estuary.Estuary_LOD0';
const MIDDLE = 'Estuary.Estuary_LOD1';
export const estuaryReady = () => !!MODELS[MIDDLE];
export function villageName(name: string) {
  if (!ESTUARY.has(name)) return name;
  if (!estuaryReady()) {
    request(MIDDLE);
    return name;
  }
  if (MODELS[NEAR]) return 'Estuary2:' + name;
  // A house that would show near detail fetches it (lod.ts: not on a touch screen).
  if (chooseLevel(ESTUARY_DETAIL, 'activity', VIEW.pxPerUnit * 200, 0, 1) === 0) request(NEAR);
  return 'Estuary:' + name;
}
function estuaryPiece(name: string, both: boolean): Group {
  const out = new Group();
  out.name = 'Estuary:' + name;
  const files = both ? [NEAR, MIDDLE] : [MIDDLE];
  const nodes = files.map((f, i) => {
    const lib = MODELS[f].scene;
    const node = (lib.children.find((c) => c.name === name) ?? lib.getObjectByName(name))!.clone(true);
    node.visible = i === 0;
    out.add(node);
    return node;
  });
  if (both) {
    const box = new Box3().setFromObject(nodes[0]);
    out.userData.lod = { width: box.max.x - box.min.x, cur: 0 };
  }
  return out;
}
/**
 * Near detail when the piece is more than about 128 CSS px across on screen
 * (back to middle below 104: a margin so it doesn't flicker), as the kit's
 * lod.js chooses.
 */
export function pickDetail(model: Object3D, widthScale: number) {
  const lod = model.userData.lod as { width: number; cur: number } | undefined;
  if (!lod) return;
  const px = projectedSize(lod.width * widthScale, model.parent?.position.z ?? 0);
  const next = Math.min(1, chooseLevel(ESTUARY_DETAIL, 'activity', px, perspectiveOn() ? CAMERA.angle : 0, lod.cur));
  if (next === lod.cur) return;
  lod.cur = next;
  model.children.forEach((c, i) => (c.visible = i === next));
}

function tintAll(o: Object3D, opts: { emissive?: number; opacity?: number; color?: number }) {
  o.traverse((p) => {
    const m = (p as Mesh).material as MeshStandardMaterial | undefined;
    if (!m) return;
    if (opts.emissive !== undefined && m.emissive && m.emissive.getHex() !== opts.emissive) m.emissive.setHex(opts.emissive);
    if (opts.color !== undefined && m.color) m.color.setHex(opts.color);
    if (opts.opacity !== undefined) {
      // Fade relative to the material's own look (water, glass and wisps stay see-through).
      const base = (m.userData.base ??= { transparent: m.transparent, opacity: m.opacity });
      const want = base.transparent || opts.opacity < 0.999;
      if (m.transparent !== want) {
        m.transparent = want;
        m.needsUpdate = true;
      }
      m.opacity = base.opacity * opts.opacity;
    }
  });
}

/**
 * Everything without a rig: a model chosen by a "look" function from the
 * entity's state, swapped when the look changes.
 */
interface Look {
  name: string;
  x: number;
  y: number;
  z?: number;
  scale?: number;
  sx?: number;
  sy?: number;
  angle?: number;
  alpha?: number;
  glow?: number;
  visible?: boolean;
  /** Turn to show a side (radians), and tip toward the camera to show a bit of the top. */
  yaw?: number;
  pitch?: number;
  /** The layer it's on (layers.ts): sets its depth (unless `z` is given) and what its overlay may show. */
  layer?: LayerName;
}
class ModelView implements View3D {
  obj = new Group();
  layer?: LayerName;
  protected model?: Object3D;
  protected name = '';
  constructor(private look: (e: Entity, v: any, x: number, y: number, T: number) => Look | undefined) {}
  sync(e: Entity, v: any, x: number, y: number, T: number) {
    const L = this.look(e, v, x, y, T);
    this.obj.visible = !!L && L.visible !== false && (v.g?.visible ?? true);
    if (!L) return;
    if (L.name !== this.name) {
      this.model?.removeFromParent();
      this.model = prop(L.name);
      this.obj.add(this.model);
      this.name = L.name;
    }
    const s = L.scale ?? 1;
    this.layer = L.layer;
    const z = L.z ?? LAYERS[L.layer ?? 'play'].flatZ;
    this.obj.position.set(L.x, -L.y, z);
    // Roll first, then the turn, then the tip toward the camera.
    this.obj.rotation.set(L.pitch ?? 0, L.yaw ?? 0, L.angle ?? 0, 'XYZ');
    this.obj.scale.set(s * (L.sx ?? 1), s * (L.sy ?? 1), s);

    tintAll(this.model!, { emissive: L.glow ?? 0, opacity: L.alpha ?? 1 });
  }
  beforeRender(_camera: Camera) {
    if (this.model) pickDetail(this.model, this.obj.scale.x);
  }
  dispose() {
    this.obj.removeFromParent();
  }
}
const still = (look: (e: Entity, v: any, x: number, y: number, T: number) => Look | undefined): View3DFactory => () => new ModelView(look);

// Scenery (houses, trees, signs...), as the Watershed art pass draws them.
/** Advance the trees' wind (once a frame). */
export const setWind = (T: number) => {
  groveWind.value = T;
};

/**
 * A tree in the world (the Grove kit, see grove.ts): its species chosen once
 * from where it stands, turned to its own angle, and drawn at the level of
 * detail its plane and its size on screen call for (lod.ts). Trees beside the
 * path are on the activity plane: near or middle detail. A level that hasn't
 * loaded yet is asked for, and the nearest level that has stands in.
 */
class TreeView implements View3D {
  obj = new Group();
  layer: LayerName;
  private species: Species;
  private level = -1;
  private shown = -1;
  constructor(e: Entity) {
    this.layer = layerOf(e);
    this.species = speciesFor(e.x * 0.37 + e.y);
    this.obj.rotation.y = ((e.x * 0.618 + e.y * 0.31) % 1) * Math.PI * 2;
  }
  sync(e: Entity, _v: any, x: number, y: number) {
    const s = Math.abs(e.data.s ?? 1);
    // Its layer's place, each tree a hair apart so overlapping ones don't flicker.
    this.obj.position.set(x, -y, LAYERS[this.layer].flatZ - (e.x % 7));
    this.obj.scale.setScalar(s);
    // Height on screen (about 250 tall), smaller the further back it stands.
    const z = perspectiveOn() ? depthOf(LAYERS[this.layer].flatZ, CAMERA.spread) : 0;
    const px = 250 * s * VIEW.pxPerUnit * (VIEW.D ? VIEW.D / (VIEW.D - z) : 1);
    this.level = chooseLevel(GROVE_DETAIL, 'activity', px, perspectiveOn() ? CAMERA.angle : 0, this.level);
    if (!groveLoaded(this.species, this.level)) wantGrove(this.species, this.level);
    const show = [this.level, 1, 0, 2].find((l) => groveLoaded(this.species, l)) ?? -1;
    if (show !== this.shown) {
      this.shown = show;
      this.obj.clear();
      const t = show >= 0 ? groveTree(this.species, show) : undefined;
      if (t) this.obj.add(t);
    }
  }
  dispose() {
    this.obj.removeFromParent();
  }
}

/**
 * Where a model's own boards are, for the words the 2D view writes on them
 * (in the order the 2D view makes them; px from the model's base, font size,
 * and the widest a line may be: longer names shrink to fit).
 * The village sign's board is lower and larger than the old 2D one; the
 * village signpost has two arrows, right (top) and left, where the 2D one had
 * three boards, so the two places to the right share the top arrow.
 */
const MODEL_TEXT: Record<string, { x: number; y: number; size: number; w: number }[]> = {
  sign: [{ x: 0, y: -69, size: 17, w: 124 }],
  post: [
    { x: 8, y: -82, size: 9, w: 120 },
    { x: 8, y: -72, size: 9, w: 120 },
    { x: -6, y: -50, size: 12, w: 112 },
  ],
};
/** Put the 2D view's words where this model's boards are (once). */
function writeOnModel(v: any, model: string) {
  const at = MODEL_TEXT[model];
  if (!at || !v.spot || v.spot.writtenFor === model) return;
  v.spot.writtenFor = model;
  const texts = (v.spot.children as any[]).filter((c) => c.text !== undefined && c.style);
  texts.forEach((t, i) => {
    const a = at[i];
    if (!a) return;
    t.position.set(a.x, a.y);
    t.style.fontSize = a.size;
    // Long names shrink to fit the board (w: px across).
    t.scale.set(Math.min(1, a.w / Math.max(1, t.width)));
  });
}

function campTent(color: string) {
  return color === '#81b29a' ? 'Husk.cool' : 'Husk.warm';
}

function decorName(e: Entity): string {
  if (e.data.t === 'rock' && inQuarry(e.x, e.y)) {
    return e.x === 8300 ? 'quarryBank' : 'quarryStack';
  }
  return e.data.t;
}

function fireView(): View3D {
  const fire = new Campfire(MODELS[MIDDLE].scene.getObjectByName('fire') as Mesh);
  return {
    obj: fire.obj,
    layer: 'props',
    sync(_e, _v, x, y, time) {
      fire.obj.position.set(x, -y, LAYERS.props.flatZ);
      fire.update(time);
    },
    dispose: () => fire.dispose(),
  };
}

const decorStill = still((e, v, x, y, T) => {
  const d = e.data;
  if (!town.includes(d.t)) return undefined;
  const name = decorName(e);
  let angle = 0;
  const scale = d.s ?? 1;
  if (name === 'tent') return { name: campTent(d.col), x, y, scale, layer: layerOf(e) };
  if (name === 'flag') angle = 0.035 * Math.sin(T * 3);
  if (fixtureLibrary.has(name)) {
    writeOnModel(v, name);
    return { name, x, y, scale, angle, layer: layerOf(e) };
  }
  const model = name === 'fountain' ? 'Brook.fountain' : villageName(name);
  if (model.startsWith('Estuary')) writeOnModel(v, name);
  return { name: model, x, y, scale: name === 'fountain' ? 1.18 : scale, angle, layer: layerOf(e) };
});
VIEWS3D.decor = (e, ctx) => {
  if (e.data.t === 'fire') return fireView();
  const plant = planting(e);
  if (plant) return new PlantView(plant);
  return e.data.t === 'tree' ? new TreeView(e) : decorStill(e, ctx);
};
VIEWS3D.bank = still((e, _v, x, y) => {
  return { name: 'Walnut.vault', x, y, layer: layerOf(e) };
});
VIEWS3D.bench = still((e, _v, x, y) => {
  return { name: 'Brook.bench', x, y, layer: layerOf(e) };
});
VIEWS3D.door = still((e, v, x, y) => {
  return { name: villageName(v.sealed?.visible ? 'sealed' : 'door'), x, y, layer: layerOf(e) };
});
VIEWS3D.altar = still((e, v, _x, y) => {
  return { name: villageName('altar'), x: v.stone.x, y, layer: layerOf(e) };
});
/**
 * Burrows (the Hollow kit): sealed, rumbling and open, plain or rare (purple,
 * its colour built in). Their openings lean toward the camera: two morph
 * weights, set each frame from where the camera is (see kits/hollow/drive.js),
 * so the hole reads from a low angle and flattens out from high above. The 2D
 * view keeps its label, seal ring and the threads to the brood; only its mound
 * is hidden. The shake is the mound's (v.mound.x), the sealed fade its alpha.
 */
const burrowFile = (d: any) => 'Hollow.' + (d.state === 'sealed' ? 'Sealed' : (d.rare ? 'Rare' : '') + (d.state === 'open' ? 'Open' : 'Rumble'));
const burrowLook = (e: Entity, v: any, y: number): Look => {
  const d = e.data;
  const sealed = d.state === 'sealed';
  let name = burrowFile(d);
  // Each state's file loads when a burrow first needs it; the built-in mound stands in meanwhile.
  if (!MODELS[name]) {
    request(name);
    name = sealed ? 'sprout' : d.state === 'open' ? 'burrow' : d.rare ? 'rare' : 'mound';
  }
  return { name, x: v.mound.x, y, layer: layerOf(e), scale: d.rare && !sealed ? 1.35 : 1, alpha: Math.min(1, v.root.alpha), visible: v.root.alpha > 0.02 };
};
class BurrowView3D extends ModelView {
  private aim = new Vector3();
  constructor() {
    super((e, v, _x, y) => burrowLook(e, v, y));
  }
  beforeRender(camera: Camera) {
    if (!this.model || !this.name.startsWith('Hollow.') || this.name === 'Hollow.Sealed') return;
    const mesh = this.model.getObjectByName(this.name.slice(7)) as Mesh | undefined;
    if (mesh?.morphTargetInfluences) follow(mesh, camera, this.aim);
  }
}
VIEWS3D.burrow = () => new BurrowView3D();
VIEWS3D.crate = still((_e, _v, x, y) => {
  return { name: 'crate', x, y };
});
/**
 * Chests and barrels are detailed models: head-on and small, they read as flat
 * sprites. So they're drawn a bit larger. Chests turn on one axis to show a
 * side (alternating which side, by entity). Barrels are tipped a little to show
 * their tops and slowly sway back and forth through a 90° turn (`sweep`, over
 * `period` seconds), each at its own point in the sway. Drawing only: collision
 * is the simulation's, unchanged.
 */
export const PROP_LOOK = {
  chest: { scale: 1.35, yaw: 0.55 },
  barrel: { scale: 1.15, pitch: 0.24, sweep: Math.PI / 2, period: 7 },
};
const side = (e: Entity) => (e.id % 2 ? 1 : -1);

VIEWS3D.barrel = still((e, _v, x, y, T) => {
  const L = PROP_LOOK.barrel;
  const yaw = (L.sweep / 2) * Math.sin(((T + e.id * 1.7) * 2 * Math.PI) / L.period);
  return { name: 'barrel', x, y, scale: L.scale, yaw, pitch: L.pitch };
});
VIEWS3D.sack = still((_e, _v, x, y) => {
  return { name: 'sack', x, y };
});
VIEWS3D.token = still((_e, v, x, y) => {
  return { name: 'token', x, y: y - 18, alpha: v.root.alpha };
});
/**
 * Chests: wood, silver and gold models (bottom centre). A cracked chest swaps
 * to the tier below; an opened chest plays its lid opening once, after the
 * entity itself is gone.
 */
class ChestView implements View3D {
  obj = new Group();
  private rig?: Rig;
  private tier = -1;
  private leaving = 0;
  sync(e: Entity, v: any, x: number, y: number) {
    const tier = e.data.tier ?? 0;
    if (tier !== this.tier) {
      this.rig?.dispose();
      const name = MODELS['chest' + tier] ? 'chest' + tier : 'chest0';
      this.rig = new Rig(name);
      // The chest models come tipped forward about 10° at their root (and lifted to
      // make up for it). Stand them upright, base flat on the ground: the Open clip
      // only moves the lid, so the root is free to straighten.
      const body = findNode(this.rig.root, name[0].toUpperCase() + name.slice(1));
      if (body) {
        body.quaternion.identity();
        body.position.set(0, 0, 0);
        this.rig.root.updateMatrixWorld(true);
        body.position.y = -new Box3().setFromObject(this.rig.root).min.y;
      }
      this.rig.hold('Open', 0);
      this.obj.add(this.rig.root);
      const L = PROP_LOOK.chest;
      this.obj.scale.setScalar(L.scale);
      this.obj.rotation.set(0, L.yaw * side(e), 0);
      this.tier = tier;
    }
    this.obj.visible = v.g.visible;
    this.obj.position.set(x, -y, e.heldBy ? 450 : 40);
    this.rig!.opacity(v.g.alpha ?? 1);
    this.rig!.glow(e.data.flash > 0 ? 0xffffff : 0);
  }
  leave(why: string) {
    if (why !== 'opened' || !this.rig) return false;
    this.rig.play('Open', { restart: true, fade: 0 });
    this.leaving = 0.38 + 0.35;
    return true;
  }
  update(dt: number) {
    this.rig?.update(dt);
    this.leaving -= dt;
    // Open, linger a moment, then fade.
    this.rig?.opacity(Math.min(1, Math.max(0, this.leaving / 0.25)));
    return this.leaving > 0;
  }
  dispose() {
    this.rig?.dispose();
    this.obj.removeFromParent();
  }
}
VIEWS3D.chest = () => new ChestView();
VIEWS3D.key = still((e, v, x) => {
  return { name: 'key' + e.data.tier, x, y: v.g.y, angle: -v.g.rotation, visible: v.g.visible };
});
VIEWS3D.pickup = still((e, _v, x, y) => {
  return { name: 'pickup' + e.data.k, x, y };
});
VIEWS3D.item = still((e, v, x, y) => {
  return { name: e.data.item?.type ?? 'equipment', x, y, scale: v.g.scale.x };
});
VIEWS3D.relic = still((e, v, x) => {
  return { name: e.data.relic, x, y: v.g.y, angle: -v.g.rotation, alpha: v.root.alpha, z: e.heldBy ? 450 : 40 };
});
VIEWS3D.rubble = still((_e, v, x, y) => {
  const name = villageName('rubble');
  return { name, x, y, scale: name === 'rubble' ? 1.55 : 1, alpha: v.g.alpha };
});

// Props from the motion library.
VIEWS3D.hive = still((e, _v, x, y) => {
  return { name: 'hive', x, y, layer: layerOf(e) };
});
VIEWS3D.slamRock = still((e, _v, x, y) => {
  return { name: 'boulder', x, y: y - 19, z: e.heldBy ? 450 : 40 };
});
VIEWS3D.rock = still((_e, _v, x, y) => {
  return { name: 'boulder', x, y: y - 19 };
});
/**
 * The stag beetle's bark sheet, its own model (origin at the middle of its 66 height),
 * posed per the models guide: planted it stands 33 up turned 0.87 toward its
 * front; carried it's 40 up, turned 1.08 and tipped -0.165 with the bearer's
 * facing; flat it lies 6 up. Held or thrown, it spins around its centre the
 * way the 2D view turns it. Collision is the simulation's, unchanged.
 */
class ShieldView implements View3D {
  obj = new Group();
  private model = prop('shield');
  constructor(private ctx: View3DContext) {
    this.obj.add(this.model);
    this.obj.rotation.order = 'ZYX';
  }
  sync(e: Entity, v: any, x: number, y: number) {
    const d = e.data;
    const r = this.obj.rotation;
    let up = 33;
    let yaw = 0;
    let roll = 0;
    if (d.mode === 'planted') yaw = 0.87 * (d.face || 1);
    else if (d.mode === 'carried') {
      const f = this.ctx.w.get(d.owner)?.face || d.face || 1;
      up = 40;
      yaw = 1.08 * f;
      roll = -0.165 * f;
    } else if (d.mode === 'flat') {
      up = 6;
      yaw = 1.56;
      roll = -Math.PI / 2;
    } else roll = -(v.g.rotation ?? 0); // held or thrown: spin around its centre
    this.obj.position.set(x, -(y - up), e.heldBy ? 450 : 50);
    r.set(0, yaw, roll, 'ZYX');
  }
  dispose() {
    this.obj.removeFromParent();
  }
}
VIEWS3D.shield = (_e, ctx) => new ShieldView(ctx);
/**
 * Each kind of shot has its own model (the Eddy kit): grape pellets, spiked
 * balls, red-hot balls, shadow shells and plain balls, in that order of
 * precedence. The glow and the shadow's see-through look stay effects on top,
 * as before (a spiked shadow shell is the spiked model, faded and dark).
 */
function ballModel(e: Entity) {
  const d = e.data;
  return d.grape ? 'grape' : d.spikes ? 'spiked' : d.hot ? 'hot' : d.shadow ? 'shadow' : 'ball';
}
VIEWS3D.ball = still((e, v, x, y) => {
  const d = e.data;
  return {
    name: ballModel(e),
    x,
    y: y - d.r,
    scale: d.r / 19,
    angle: -d.spin,
    z: 80,
    alpha: (v.root.alpha ?? 1) * (d.shadow ? 0.55 : 1),
    glow: d.hot ? 0xb8402a : d.shadow ? 0x1a0d2e : 0,
  };
});

// ---------------------------------------------------------------- which models each view needs

// These can appear on the first input, before proximity prefetch sees them.
export const DEPLOYABLE_MODELS = ['hive', 'bee', 'ball', 'grape', 'spiked', 'hot', 'shadow'];

/** What a droplet of this class needs: the shared body, its costume, and the pirate's cannon. */
export const dropletNeeds = (cls: string) => [BODY, ...equipmentFiles(wornBy(cls)), ...(cls === 'pirate' ? ['cannon'] : [])];
NEEDS3D.player = (e) => [BODY, ...equipmentFiles(wornOn(e)), ...(e.data.cls === 'pirate' ? ['cannon'] : [])];
NEEDS3D.npc = (e) => dropletNeeds(e.data.cls);
NEEDS3D.giver = () => dropletNeeds('elder');
NEEDS3D.shadowThrow = (e) => [echoModel(e)];
NEEDS3D.zombie = (e) => [zombieModel(e)];
NEEDS3D.golem = (e) => [e.size > 1 ? 'quarry' : 'golem'];
NEEDS3D.bat = (e) => [e.data.swift ? 'swift' : e.data.brood ? 'brood' : 'bat'];
NEEDS3D.boss = () => ['boss', 'boulder'];
NEEDS3D.swarmBee = NEEDS3D.bee = () => ['bee'];
NEEDS3D.hive = () => ['hive'];
NEEDS3D.shield = () => ['shield'];
NEEDS3D.ball = (e) => [ballModel(e)];
NEEDS3D.rock = () => ['boulder'];
NEEDS3D.slamRock = NEEDS3D.rock;
NEEDS3D.barrel = () => ['barrel'];
NEEDS3D.burrow = (e) => [burrowFile(e.data)];
// A cracked chest swaps to the tier below, so it needs those too.
NEEDS3D.chest = (e) => ['chest0', 'chest1', 'chest2'].slice(0, (e.data.tier ?? 0) + 1);
// A tree waits for its species' middle detail (small); the other levels follow as wanted.
// Cave spires and crystal clusters are model files (Tributary); the rest of the decor is the village's.
NEEDS3D.bank = () => ['Walnut.vault'];
NEEDS3D.bench = () => ['Brook.bench'];
NEEDS3D.decor = (e) => {
  const { t, col } = e.data;
  const library = fixtureLibrary.get(decorName(e));
  if (library) return [library];
  if (t === 'fire') return [MIDDLE];
  if (t === 'tent') return [campTent(col)];
  if (t === 'fountain') return ['Brook.fountain'];
  if (planting(e)) return LEAF_FILES;
  if (t === 'tree') return [groveFile(speciesFor(e.x * 0.37 + e.y), 1)];
  return t === 'stal' || t === 'cryst' ? [t] : [];
};
// Keys, item drops and relics (Tributary); ingredient pickups and the altar token (Eddy); crates and sacks (Slip).
NEEDS3D.key = (e) => ['key' + (e.data.tier ?? 0)];
NEEDS3D.item = (e) => [e.data.item?.type ?? 'equipment'];
NEEDS3D.relic = (e) => [e.data.relic];
NEEDS3D.pickup = (e) => ['pickup' + (e.data.k ?? 0)];
NEEDS3D.token = () => ['token'];
NEEDS3D.crate = () => ['crate'];
NEEDS3D.sack = () => ['sack'];

/**
 * Loot can drop anywhere, the moment something dies: these load in the
 * background right after the game starts so drops appear immediately.
 */
export const LOOT_MODELS = ['chest0', 'chest1', 'chest2', 'key0', 'key1', 'key2', 'pickup0', 'pickup1', 'pickup2', 'sack', 'token', 'attachment', 'hat', 'equipment'];

/** Every model the things in a rectangle need (for loading ahead). */
export function needsIn(ents: readonly Entity[], x0: number, y0: number, x1: number, y1: number): Set<string> {
  const out = new Set<string>();
  for (const e of ents) if (e.x >= x0 && e.x <= x1 && e.y >= y0 && e.y <= y1) for (const n of NEEDS3D[e.kind]?.(e) ?? []) out.add(n);
  return out;
}
