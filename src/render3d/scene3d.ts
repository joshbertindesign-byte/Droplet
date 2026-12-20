import { DirectionalLight, HemisphereLight, Object3D, Vector2, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import type { Entity } from '../sim/entity';
import type { TileMap } from '../sim/tiles';
import { ground } from '../basin/ground.js';
import { Sky3D } from './sky3d';
import { TerrainCards } from './terrain';
import { needsIn, NEEDS3D, VIEWS3D, type View3D, type View3DContext } from './views3d';
import { modelCounts, ready, request } from './models';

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
  private camera = new OrthographicCamera(0, 960, 0, -540, 1, 3000);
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
  bake = new URLSearchParams(location.search).get('bake') !== '0';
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
    this.camera.position.z = 1500;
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
    m.position.set(x, -y, z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    return m;
  };

  /** Start a frame: size, camera (in world pixels), sky and terrain. */
  begin(map: TileMap, camX: number, camY: number, viewW: number, viewH: number, room: { x0: number; y0: number; y1: number; style?: string }, T: number, screenW: number, screenH: number) {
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
    // Snap the camera to whole render pixels so the terrain cards land texel for pixel.
    const density = (screenW * this.scale) / viewW;
    camX = this.terrain.snap(camX, density);
    camY = this.terrain.snap(camY, density);
    Object.assign(this.camera, { left: camX, right: camX + viewW, top: -camY, bottom: -camY - viewH });
    this.camera.updateProjectionMatrix();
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
