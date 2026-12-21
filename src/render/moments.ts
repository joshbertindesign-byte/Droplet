import type { Entity } from '../sim/entity';
import type { SimEvent } from '../sim/events';
import type { World } from '../sim/world';
import { CHARGE_MAX } from '../game/pirate';
import { CAMERA } from '../render3d/camera';

/**
 * Camera moments: the camera pushes in (or pulls back) for a beat when something
 * big happens, then settles back to the normal view. Display only: the
 * simulation never waits on the camera, and the HUD doesn't move.
 *
 * A moment says where to look, how far to zoom (1 = normal, 1.3 = 30% closer,
 * below 1 pulls back) and for how long. Rules watch the world each frame and the
 * game's events; add a rule here (or push one onto MOMENTS from a feature) to
 * give something its own moment.
 */
export interface Moment {
  x: number;
  y: number;
  zoom: number;
  /** Seconds held before easing back. */
  hold: number;
  /** A bigger one replaces a smaller one already playing. */
  weight: number;
}
export interface MomentRule {
  /** Checked every frame. mem is this rule's own memory between frames. */
  each?: (w: World, me: Entity | undefined, mem: Record<string, any>) => Moment | undefined;
  /** Checked for every game event. */
  event?: (w: World, ev: SimEvent, me: Entity | undefined, mem: Record<string, any>) => Moment | undefined;
}

/** How far a big moment can be from you and still take the camera (world px). */
const NEAR = 1100;
const near = (me: Entity | undefined, x: number, y: number) => !!me && Math.abs(me.x - x) < NEAR && Math.abs(me.y - y) < NEAR * 0.7;

export const MOMENTS: MomentRule[] = [
  // The luchador's signature: push in on them as they go up.
  {
    each(_w, me, mem) {
      const sig = me?.data.dive === 'sig';
      const start = sig && !mem.sig;
      mem.sig = sig;
      if (start) return { x: me!.x, y: me!.y - 60, zoom: 1.35, hold: 0.55, weight: 3 };
    },
  },
  // A boss or golem crashing down: frame you and it together.
  {
    each(w, me, mem) {
      const down: Record<number, boolean> = (mem.down ??= {});
      let m: Moment | undefined;
      for (const b of w.ents) {
        if (!b.flags.boss) continue;
        const isDown = b.data.state === 'down';
        if (isDown && !down[b.id] && near(me, b.x, b.y)) m = { x: (b.x + me!.x) / 2, y: Math.min(b.y, me!.y) - 80, zoom: 1.2, hold: 0.9, weight: 4 };
        down[b.id] = isDown;
      }
      return m;
    },
  },
  // A boss defeated: push in where it fell.
  {
    each(w, _me, mem) {
      const at: Record<number, [number, number]> = (mem.at = {});
      for (const b of w.ents) if (b.flags.boss) at[b.id] = [b.x, b.y];
    },
    event(_w, ev, me, mem) {
      const p = ev.t === 'defeat' ? mem.at?.[ev.id] : undefined;
      if (p && near(me, p[0], p[1])) return { x: p[0], y: p[1] - 100, zoom: 1.3, hold: 1.1, weight: 5 };
    },
  },
  // A gold chest opening.
  {
    each(w, me, mem) {
      const gold: Record<number, [number, number]> = (mem.gold = {});
      if (me) for (const c of w.ents) if (c.kind === 'chest' && c.data.tier === 2 && near(me, c.x, c.y)) gold[c.id] = [c.x, c.y];
    },
    event(_w, ev, _me, mem) {
      const p = ev.t === 'opened' ? mem.gold?.[ev.id] : undefined;
      if (p) return { x: p[0], y: p[1] - 50, zoom: 1.25, hold: 0.8, weight: 2 };
    },
  },
  // Charging a big cannon shot: ease back a little to see where it'll go.
  {
    each(_w, me) {
      const ch = me?.data.charging ? (me.data.ch ?? 0) : 0;
      if (ch > CHARGE_MAX * 0.55) return { x: me!.x + me!.face * 160, y: me!.y - 120, zoom: 0.9, hold: 0.12, weight: 1 };
    },
  },
];

/** Plays moments: eases the zoom in fast and back out gently, and blends where the camera looks. */
export class CameraDirector {
  zoom = 1;
  /** How much of the camera's aim goes to the moment's focus (0..1). */
  pull = 0;
  focusX = 0;
  focusY = 0;
  private active?: Moment & { t: number };
  private mems = MOMENTS.map(() => ({}) as Record<string, any>);
  /** Switched on and off in the Camera panel (see camera.ts). */
  get enabled() {
    return CAMERA.moments;
  }

  private offer(m: Moment | undefined) {
    if (!m || !this.enabled) return;
    if (this.active && this.active.t < this.active.hold && this.active.weight > m.weight) return;
    this.active = { ...m, t: 0 };
  }

  event(w: World, ev: SimEvent, me: Entity | undefined) {
    MOMENTS.forEach((r, i) => this.offer(r.event?.(w, ev, me, this.mems[i])));
  }

  update(w: World, me: Entity | undefined, dt: number) {
    MOMENTS.forEach((r, i) => this.offer(r.each?.(w, me, this.mems[i])));
    const a = this.active;
    let zoom = 1;
    let pull = 0;
    if (a) {
      a.t += dt;
      if (a.t > a.hold + 0.6) this.active = undefined;
      else {
        // In over 0.15 s, held, back out over 0.6 s.
        const f = a.t < 0.15 ? a.t / 0.15 : a.t < a.hold ? 1 : 1 - (a.t - a.hold) / 0.6;
        const e = f * f * (3 - 2 * f);
        zoom = 1 + (a.zoom - 1) * e;
        pull = e;
        this.focusX = a.x;
        this.focusY = a.y;
      }
    }
    // Smooth anyway, so a replaced moment doesn't jump.
    this.zoom += (zoom - this.zoom) * Math.min(1, dt * 14);
    this.pull += (pull - this.pull) * Math.min(1, dt * 14);
  }
}
