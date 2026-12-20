import { DirectionalLight, Fog, type Group, HemisphereLight, Object3D, Vector2, OrthographicCamera, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { DEPTH, depthOf, depthOn, dressRoom } from './depth';
import { flag, option } from '../client/options';
import type { Entity } from '../sim/entity';
import type { TileMap } from '../sim/tiles';
import { ground } from '../basin/ground.js';
import { Sky3D } from './sky3d';
import { TerrainCards } from './terrain';
import { needsIn, NEEDS3D, rainwoodCopy, setWind, VIEWS3D, type View3D, type View3DContext } from './views3d';
import { MODELS, modelCounts, ready, request } from './models';

/** The Watershed lights: a soft sky fill and two warm suns. */
export function lighting(scene: Scene) {
  scene.add(new HemisphereLight(0xfffaff, 0xd5c5fe, 1.65));
  for (const [x, y, z, col, v] of [
    [-3, 6, 4, 0xfff3da, 1.99],
    [2, 2, -4, 0xffefac, 2.35],
  ]) {
    const sun = new DirectionalLight(col, v);
    sun.position.set(x, y, z);
    scene.add(sun);
  }
}

/**
 * The world in 3D, drawn on its own canvas under the Pixi one (which keeps the
 * HUD, menus, names, bars, warnings and effects). The camera is orthographic and
 * measured in simulation pixels, so a model stands exactly where its entity is;
 * the simulation never knows any of this exists.
 */
export class Scene3D {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderer;
  private scene = new Scene();
  /** The flat view's camera (?cam=flat), and the depth view's long-lens one (see depth.ts). */
  private flat = new OrthographicCamera(0, 960, 0, -540, 1, 3000);
  private persp = new PerspectiveCamera(DEPTH.fov, 16 / 9, 50, 8000);
  readonly depth = depthOn.value;
  private get camera() {
    return this.depth ? this.persp : this.flat;
  }
  private fog = new Fog(DEPTH.haze.outdoor, 1, 2);
  /** The depth view's dressing (deck, background rows, foreground), per room. */
  private dressings = new Map<string, { group: Group; trees: boolean }>();
  private sky = new Sky3D();
  /** Terrain baked into flat cards (see terrain.ts). */
  private terrain: TerrainCards;
  private pool = new Map<string, { count: number; objects: Object3D[] }>();
  private views = new Map<number, { view: View3D; key: string; frame: number }>();
  private ghosts: View3D[] = [];
  /** Why entities left since the last frame ('defeat', 'opened'), from display events. */
  readonly departed = new Map<number, string>();
  private frame = 0;
  /** Render resolution (pixels per CSS pixel), set by the adaptive quality. */
  scale = 1;
  /** Bake terrain into cards (?bake=0 in the address turns it off, for comparison). */
  bake = option('bake') !== '0' && !flag('nobake');
  private bakedThisFrame = 0;
  private T = 0;

  constructor(private ctx: View3DContext) {
    // Antialiasing stays on: at 1× resolution it's what keeps model edges smooth,
    // and phone GPUs (tile-based) do it cheaply. Resolution is the big cost.
    this.gl = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.gl.info.autoReset = false;
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.autoClear = false;
    this.gl.setClearColor(0x9fd8f5);
    this.canvas = this.gl.domElement;
    lighting(this.scene);
    this.terrain = new TerrainCards(this.gl, this.scene, lighting);
    this.flat.position.z = 1500;
    if (this.depth) this.scene.fog = this.fog;
  }

  /** Terrain and ledges reuse a pool: at most as many copies of a piece as are ever on screen at once. */
  private place = (key: string, make: () => Object3D, x: number, y: number, z: number) => {
    let row = this.pool.get(key);
    if (!row) {
      row = { count: 0, objects: [] };
      this.pool.set(key, row);
    }
    let m = row.objects[row.count++];
    if (!m) {
      m = row.objects.length ? row.objects[0].clone() : make();
      row.objects.push(m);
      this.scene.add(m);
    }
    m.visible = true;
    // In the depth view the ground's front stands on the play plane.
    m.position.set(x, -y, this.depth ? (z <= -200 ? 0 : depthOf(z)) : z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    return m;
  };

  /** Start a frame: size, camera (in world pixels), sky and terrain. */
  begin(map: TileMap, camX: number, camY: number, viewW: number, viewH: number, room: { x0: number; y0: number; y1: number; style?: string }, T: number, screenW: number, screenH: number, zoom = 1) {
    this.frame++;
    this.T = T;
    if (this.gl.getPixelRatio() !== this.scale) this.gl.setPixelRatio(this.scale);
    this.gl.info.reset();
    const size = this.gl.getSize(new Vector2());
    if (size.x !== screenW || size.y !== screenH) this.gl.setSize(screenW, screenH);
    for (const row of this.pool.values()) {
      row.count = 0;
      for (const o of row.objects) o.visible = false;
    }
    if (this.frame % 20 === 1) this.prefetch(camX + viewW / 2, camY + viewH / 2, viewW, viewH);
    setWind(T);
    if (this.depth) {
      this.beginDepth(map, camX, camY, viewW, viewH, room);
      this.gl.info.reset();
      return;
    }
    // Snap the camera to whole render pixels so the terrain cards land texel for pixel.
    // (During a camera moment's zoom the cards keep their usual density: they're
    // placed in the world, so they stay put, just a touch softer for a moment.)
    const density = (screenW * this.scale) / (viewW * zoom);
    camX = this.terrain.snap(camX, density);
    camY = this.terrain.snap(camY, density);
    Object.assign(this.flat, { left: camX, right: camX + viewW, top: -camY, bottom: -camY - viewH });
    this.flat.updateProjectionMatrix();
    this.sky.draw(camX - room.x0, camY - room.y0, viewW, viewH, room.y1 - room.y0, T, room.style ?? 'outdoor');
    // Terrain: baked cards, plus live tiles for any block not baked yet.
    if (this.bake) {
      const missing = this.terrain.update(map, camX, camY, viewW, viewH, density);
      for (const r of missing) ground(map, this.place, r.x, r.y, r.w, r.h);
    } else {
      this.terrain.hide();
      ground(map, this.place, camX, camY, viewW, viewH);
    }
    this.bakedThisFrame = this.terrain.baked;
    // Count only this frame's drawing (not the baking) in the stats.
    this.gl.info.reset();
  }

  /**
   * The depth view's frame: a long-lens camera whose view of the play plane
   * (z = 0) is exactly the flat view's rectangle, haze for the distance, the
   * room's dressing, and the terrain drawn live (baking assumes a flat picture).
   */
  private beginDepth(map: TileMap, camX: number, camY: number, viewW: number, viewH: number, room: { id?: string; x0: number; y0: number; x1?: number; y1: number; style?: string }) {
    const cam = this.persp;
    // The lens: distance D sets how strong the depth is; the eye sits \`lift\`
    // above the view's top, and the picture is the lower part of a taller,
    // shifted frustum, so the play plane (z = 0) is framed exactly as flat.
    const D = viewH / 2 / Math.tan(((DEPTH.fov / 2) * Math.PI) / 180);
    const lift = viewH * DEPTH.lift;
    const fullH = 2 * (viewH + lift);
    cam.fov = (2 * Math.atan(fullH / 2 / D) * 180) / Math.PI;
    cam.aspect = viewW / fullH; // of the whole (taller) frustum
    cam.setViewOffset(viewW, fullH, 0, viewH + 2 * lift, viewW, viewH);
    cam.near = Math.max(20, D - 900);
    cam.far = D + 6000;
    cam.position.set(camX + viewW / 2, -(camY - lift), D);
    cam.updateProjectionMatrix();
    const cave = room.style === 'cave';
    this.fog.color.setHex(cave ? DEPTH.haze.cave : DEPTH.haze.outdoor);
    this.fog.near = D + DEPTH.haze.near;
    this.fog.far = D + DEPTH.haze.far;
    this.sky.draw(camX - room.x0, camY - room.y0, viewW, viewH, room.y1 - room.y0, this.T, room.style ?? 'outdoor');
    this.terrain.hide();
    ground(map, this.place, camX - 40, camY - 40, viewW + 80, viewH + 80);
    // This room's dressing (built once; rebuilt when the tree model arrives).
    const key = room.id ?? 'world';
    let d = this.dressings.get(key);
    const trees = !!MODELS.Rainwood;
    if (!trees) request('Rainwood');
    if (room.id && (!d || (trees && !d.trees))) {
      d?.group.removeFromParent();
      d = { group: dressRoom(room as Parameters<typeof dressRoom>[0], map, trees ? rainwoodCopy : undefined), trees };
      this.dressings.set(key, d);
      this.scene.add(d.group);
    }
    for (const [k, v] of this.dressings) v.group.visible = k === key;
  }

  /**
   * Load ahead: models for everything within a few screens of the view, and
   * around the far side of any door in that range (so a room is ready when you
   * walk through).
   */
  private prefetch(cx: number, cy: number, viewW: number, viewH: number) {
    const ents = this.ctx.w.ents;
    const rx = viewW * 2.5;
    const ry = viewH * 2;
    const want = needsIn(ents, cx - rx, cy - ry, cx + rx, cy + ry);
    for (const d of ents)
      if (d.kind === 'door' && Math.abs(d.x - cx) < rx && Math.abs(d.y - cy) < ry) {
        const to = ents.find((o) => o.kind === 'door' && o.data.id === d.data.to);
        if (to) for (const n of needsIn(ents, to.x - viewW, to.y - viewH, to.x + viewW, to.y + viewH)) want.add(n);
      }
    for (const n of want) request(n);
  }

  /** Place one entity's model, after its 2D view has synced. */
  sync(e: Entity, v2d: unknown, x: number, y: number, T: number, dt: number) {
    const make = VIEWS3D[e.kind];
    if (!make) return;
    // A droplet that changes class gets a new model.
    const key = e.kind + ':' + (e.data.cls ?? '');
    let slot = this.views.get(e.id);
    if (slot && slot.key !== key) {
      slot.view.dispose();
      slot = undefined;
    }
    if (!slot) {
      // Its models still loading: leave the 2D drawing up for now.
      const needs = NEEDS3D[e.kind]?.(e) ?? [];
      if (!needs.every(ready)) {
        for (const n of needs) request(n);
        return;
      }
      const view = make(e, this.ctx);
      if (!view) return;
      this.scene.add(view.obj);
      slot = { view, key, frame: 0 };
      this.views.set(e.id, slot);
    }
    slot.frame = this.frame;
    slot.view.obj.visible = true;
    slot.view.sync(e, v2d, x, y, T, dt);
    // Depth view: squeeze it onto the play plane (or set it back, if it's scenery).
    if (this.depth) slot.view.obj.position.z = depthOf(slot.view.obj.position.z);
  }

  /** Draw calls and triangles in the last frame (sky and world), and the canvas size. */
  stats() {
    const i = this.gl.info.render;
    return { calls: i.calls, triangles: i.triangles, scale: this.scale, width: this.canvas.width, height: this.canvas.height, baked: this.bakedThisFrame, models: modelCounts() };
  }

  /** A named point on an entity's model (see View3D.anchor), in world pixels. */
  anchor(id: number, name: string) {
    return this.views.get(id)?.view.anchor?.(name);
  }

  /** Finish the frame: retire views of entities that are gone, hide off-screen ones, draw. */
  end(alive: Set<number>, dt: number) {
    for (const [id, slot] of this.views) {
      if (!alive.has(id)) {
        this.views.delete(id);
        // A defeated monster plays Defeat, an opened chest Open, before it goes.
        const why = this.departed.get(id);
        if (why && slot.view.leave?.(why)) this.ghosts.push(slot.view);
        else slot.view.dispose();
      } else if (slot.frame !== this.frame) slot.view.obj.visible = false;
    }
    this.departed.clear();
    this.ghosts = this.ghosts.filter((g) => {
      if (g.update?.(dt)) return true;
      g.dispose();
      return false;
    });
    for (const { view } of this.views.values()) if (view.obj.visible) view.beforeRender?.(this.camera, this.T);
    this.gl.clear();
    this.gl.render(this.sky.scene, this.sky.camera);
    this.gl.clearDepth();
    this.gl.render(this.scene, this.camera);
  }
}
