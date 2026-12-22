import { Application, Container, Graphics } from 'pixi.js';
import type { SimEvent } from '../sim/events';
import { EN_FUEGO } from '../game/combat';
import type { World } from '../sim/world';
import type { Input } from '../sim/input';
import type { Art } from './art';
import { DebugOverlay } from './debug';
import { Fx } from './fx';
import { ArenaBorders } from './arena';
import { Hud } from './hud';
import { Scene3D } from '../render3d/scene3d';
import { AdaptiveQuality, graphics } from './quality';
import { option } from '../client/options';
import { CameraDirector } from './moments';
import { PerfReadout } from './perf';
import { Deck, keyringFor } from './uiart';
import { Spikes } from './scene';
import { BACK_KINDS, makeView, type View } from './views';
import './worldviews';
import './questviews';
import './monsterviews';
import { roomAt } from '../game/rooms';
import './gearmenus';
import { SkillPanel } from './skillpanel';
import { ListMenu } from './listmenu';

/** The game always shows at least this much of the world; extra screen shows extra world. */
const MIN_VIEW_W = 960;
const MIN_VIEW_H = 540;
/** Keyring height on a droplet: 24% of the bare body (about 2.7 rig units at 25 px each), per the art handoff. */
const RING_H = 0.24 * 2.7 * 25;

export class Renderer {
  readonly app: Application;
  readonly debug = new DebugOverlay();
  /** Render resolution that adapts to how fast the device draws. */
  readonly quality: AdaptiveQuality;
  private perf = new PerfReadout();
  /** Camera moments: push in for big moves, ease back after (see moments.ts). */
  readonly director = new CameraDirector();
  readonly skills = new SkillPanel();
  readonly menu = new ListMenu();
  /** The world in 3D: sky, terrain and every model, on its own canvas under this one. */
  readonly scene3d: Scene3D;
  private spikes: Spikes;
  private cam = new Container();
  private entLayer = new Container();
  /** Keyrings hang at each droplet's KeyringSocket, drawn over the 3D world. */
  private rings = new Deck();
  private fx = new Fx();
  private hud = new Hud();
  private views = new Map<number, View>();
  viewBounds: Input['view'];
  private camX = 0;
  private camY = 0;
  private camReady = false;
  private T = 0;
  private fade = new Graphics();
  private borders: ArenaBorders;
  private fadeT = 0;

  constructor(
    app: Application,
    private world: World,
    private art: Art,
    private playerId: number,
  ) {
    this.app = app;
    this.spikes = new Spikes(world.map);
    this.scene3d = new Scene3D({ w: world, me: playerId });
    // ?res=1.5 in the address pins the resolution; otherwise it adapts.
    const fixed = Number(option('res')) || undefined;
    const dpr = window.devicePixelRatio || 1;
    this.quality = new AdaptiveQuality(dpr, fixed);
    const apply = (s: number) => {
      this.scene3d.scale = s;
      // The overlay (HUD text, menus) stays crisp: never below 1.5× where the screen allows.
      const res = Math.min(2, dpr, Math.max(s, 1.5));
      if (app.renderer.resolution !== res) app.renderer.resize(app.screen.width, app.screen.height, res);
    };
    this.quality.onChange = apply;
    if (graphics.low) this.quality.setLow(true);
    else apply(this.quality.scale);
    this.borders = new ArenaBorders(world);
    this.cam.addChild(this.borders.root, this.spikes.g, this.fx.under, this.entLayer, this.rings.root, this.fx.over, this.debug.world);
    app.stage.addChild(this.cam, this.fade, this.hud.root, this.skills.root, this.menu.root, this.debug.screen, this.perf.root);
  }

  event(ev: SimEvent) {
    this.director.event(this.world, ev, this.world.get(this.playerId));
    if (ev.t === 'float' && ev.size === 26) this.borders.announce(ev.text, this.T);
    if (ev.t === 'leaf') {
      this.scene3d.landOnLeaf(ev.surface, ev.impact);
      return;
    }
    if (ev.t === 'defeat' || ev.t === 'opened') {
      this.scene3d.departed.set(ev.id, ev.t);
      return;
    }
    if (ev.t === 'say') {
      if (ev.player === this.playerId) this.hud.say(ev.who, ev.text, ev.x, ev.y);
      return;
    }
    if (ev.t === 'travel') {
      if (ev.player === this.playerId) {
        this.fadeT = 0.5;
        this.camReady = false; // jump straight to the new room
      }
      return;
    }
    this.fx.add(ev);
  }

  /** alpha: how far we are between the last tick and the next (0..1), for smooth motion. */
  draw(alpha: number, dt: number, simMs: number, frameDt = dt) {
    const w = this.world;
    this.quality.setLow(graphics.low);
    const sw = this.app.screen.width;
    const sh = this.app.screen.height;
    const k = Math.min(sw / MIN_VIEW_W, sh / MIN_VIEW_H);
    this.T += dt;
    const p = w.get(this.playerId);
    // Camera moments zoom the world view (3D and the overlay together); the HUD stays put.
    this.director.update(w, p, dt);
    const kz = k * this.director.zoom;
    const viewW = sw / kz;
    const viewH = sh / kz;

    // Camera: follow the player, stay inside the room they're in.
    const room = p ? roomAt(w, p.x, p.y) : undefined;
    const R = room ?? { x0: 0, y0: 0, x1: w.map.width, y1: w.map.height, style: 'outdoor' };
    if (p) {
      const px = p.px + (p.x - p.px) * alpha;
      const py = p.py + (p.y - p.py) * alpha;
      const rw = R.x1 - R.x0;
      const rh = R.y1 - R.y0;
      const clampX = (x: number) => (rw <= viewW ? R.x0 + (rw - viewW) / 2 : Math.max(R.x0, Math.min(R.x1 - viewW, x)));
      const clampY = (y: number) => (rh <= viewH ? R.y1 - viewH : Math.max(R.y0, Math.min(R.y1 - viewH, y)));
      // During a moment the camera's aim blends toward what it's about.
      const m = this.director;
      const ax = px + (m.focusX - px) * m.pull;
      const ay = py + (m.focusY - py) * m.pull;
      const tx = clampX(ax - viewW * 0.5);
      const ty = clampY(ay - viewH * (0.58 - 0.08 * m.pull));
      if (!this.camReady) {
        this.camX = tx;
        this.camY = ty;
        this.camReady = true;
      }
      const follow = 6 + 10 * this.director.pull;
      this.camX += (tx - this.camX) * Math.min(1, dt * follow);
      this.camY += (ty - this.camY) * Math.min(1, dt * (follow - 1));
      if (Math.abs(tx - this.camX) > viewW) this.camX = tx;
      if (Math.abs(ty - this.camY) > viewH) this.camY = ty;
    }
    this.viewBounds = { left: this.camX, right: this.camX + viewW, top: this.camY, bottom: this.camY + viewH };
    this.borders.draw(this.T);
    this.fx.update(dt);
    const shake = this.fx.shake > 0 ? this.fx.shake * 14 : 0;
    const sx = shake ? (Math.random() - 0.5) * shake : 0;
    const sy = shake ? (Math.random() - 0.5) * shake : 0;
    this.cam.scale.set(kz);
    this.cam.position.set(Math.round((-this.camX + sx) * kz), Math.round((-this.camY + sy) * kz));
    // The 3D camera sees exactly what the Pixi layer sees (shake and pixel rounding included).
    this.scene3d.begin(w.map, -this.cam.position.x / kz, -this.cam.position.y / kz, viewW, viewH, R, this.T, sw, sh, this.director.zoom);
    // The 3D spikes (with their own warning glow) take over once their models are in.
    if (this.scene3d.spikes.active) this.spikes.g.clear();
    else this.spikes.draw(this.camX, this.camX + viewW, this.camY, this.camY + viewH, w.time);

    // Entities: create views for new ones, drop views for removed ones.
    const seen = new Set<number>();
    for (const e of w.ents) {
      seen.add(e.id);
      let v = this.views.get(e.id);
      if (v && v.cls && v.cls !== e.data.cls) {
        this.entLayer.removeChild(v.root);
        v.root.destroy({ children: true });
        v = undefined;
      }
      if (!v) {
        v = makeView(e, this.art, w, this.playerId);
        this.views.set(e.id, v);
        if (BACK_KINDS.has(e.kind)) this.entLayer.addChildAt(v.root, 0);
        else this.entLayer.addChild(v.root);
      }
      // Only draw what's near the screen.
      const near = e.x > this.camX - 400 && e.x < this.camX + viewW + 400 && e.y > this.camY - 400 && e.y < this.camY + viewH + 500;
      v.root.visible = near;
      if (near) {
        const x = e.px + (e.x - e.px) * alpha;
        const y = e.py + (e.y - e.py) * alpha + this.scene3d.leafOffset(e);
        v.sync(e, x, y, this.T);
        const aim = e.data.ropeAim;
        if (aim?.distance && w.time >= aim.start) {
          for (const side of [-1, 1]) this.scene3d.ropes.show(x + side * aim.distance, y, side, side === e.face);
        }
        const out = e.data.ringOut;
        if (out?.rope && !out.returning) {
          const { x: anchor, y: base, side } = out.rope;
          this.scene3d.ropes.show(anchor, base, side, true, Math.max(0, (x - anchor) * side));
        } else if (out?.aimed && !out.returning) {
          const side = x >= out.originX ? 1 : -1;
          this.scene3d.ropes.show(out.originX + side * out.distance, out.originY, side, true);
        }
        const snap = e.data.ropeSnap;
        if (snap) {
          const age = w.time - snap.start;
          const recoil = -16 * Math.sin(age * 54) * Math.exp(-age * 13);
          this.scene3d.ropes.show(snap.x, snap.y, snap.side, true, recoil);
        }
        const burn = e.data.burn;
        if (burn && e.hp > 0) {
          const remaining = burn.next - e.age + (burn.left - 1) * EN_FUEGO.interval;
          this.fx.burning(x, y, e.hw, e.h, e.vx, this.T + e.id, remaining);
        }
        this.scene3d.sync(e, v, x, y, this.T, dt);
      }
    }
    for (const [id, v] of this.views)
      if (!seen.has(id)) {
        this.entLayer.removeChild(v.root);
        v.root.destroy({ children: true });
        this.views.delete(id);
      }
    this.rings.begin();
    for (const e of w.ents) {
      if (e.kind !== 'player' || e.data.dead > 0) continue;
      const a = this.scene3d.anchor(e.id, 'keyring');
      if (a) this.rings.image(keyringFor(e.data.keys ?? []), a.x, a.y, RING_H, 2, 0.5, 0);
    }
    this.rings.end();
    // Player on top.
    const pv = this.views.get(this.playerId);
    if (pv) this.entLayer.addChild(pv.root);

    this.scene3d.end(seen, dt);
    this.hud.draw(w, p, Math.min(3, k), this.T, sw, sh, dt);
    this.fadeT = Math.max(0, this.fadeT - dt);
    this.fade.clear();
    if (this.fadeT > 0) this.fade.rect(0, 0, sw, sh).fill({ color: 0x0b0d18, alpha: Math.min(1, this.fadeT / 0.3) });
    this.skills.draw(p, sw, sh);
    this.menu.draw(p, sw, sh);
    this.debug.draw(w, this.playerId, frameDt, simMs, sw);
    this.quality.frame(frameDt);
    this.perf.frame(frameDt, simMs, this.scene3d.stats(), this.debug.visible, 62 * Math.min(3, k) + 6);
  }
}
