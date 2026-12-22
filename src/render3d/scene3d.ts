import { Foreground } from './foreground';
import { ArenaFlags, PENNON } from './arenaFlags';
import { RingRopes } from './ringRopes';
import { graphics } from '../render/quality';
import { leafGeometry, leafPaint } from './leafPlatforms';
import { Garden } from './garden';
import { LEAF_FILES } from './underleaf';
import { BufferGeometry, DirectionalLight, Fog, ShaderChunk, type Group, type InstancedMesh, type Material, Mesh, type MeshStandardMaterial, HemisphereLight, Object3D, Vector2, OrthographicCamera, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYERS, type LayerName, depthOnLayer, OVERLAY_STAYS } from './layers';
import { Container, Text } from 'pixi.js';
import { CAVE_SCENERY, QUARRY_FILE, DEPTH, depthOf, dressRoom, frontGround, hazeShown, PAINTED, paintedGround } from './depth';
import { KITS, wantKit } from './kits';
import { WallSpikes } from './spikes3d';
import { Warmup } from './warm';
import { DistancePass } from './post';
import { GateFixtures } from './gates3d';
import { aimPerspective, CAMERA, perspectiveOn, VIEW } from './camera';
import { flag, option } from '../client/options';
import type { Entity } from '../sim/entity';
import type { TileMap } from '../sim/tiles';
import { ground } from '../basin/ground.js';
import { Sky3D } from './sky3d';
import { TerrainCards } from './terrain';
import { hideModelArt, needsIn, NEEDS3D, setWind, VIEWS3D, type View3D, type View3DContext } from './views3d';
import { groveLoaded, groveTree, SPECIES, speciesFor, wantGrove } from './grove';
import { chooseLevel, GROVE_DETAIL } from './lod';
import { MODELS, modelCounts, ready, request } from './models';

/**
 * The haze's curve. three.js's linear fog is an S-curve between near and far,
 * so things went from clear to hazy over a short stretch. Here there's none in
 * front of fog.near (just behind the activity plane), then 1 − e^(−d / fog.far),
 * d being the distance beyond it: it starts gently and keeps thickening, so the
 * playable plane stays the crispest thing and the distance melts away without
 * a step. (Exponential fog, FogExp2, is unchanged.)
 */
ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = 1.0 - exp( - max( 0.0, vFogDepth - fogNear ) / fogFar );
  #endif
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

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
/** The haze's colours as they show on screen (for the backdrop's haze). */
const HAZE_SHOWN = { outdoor: hazeShown(DEPTH.haze.outdoor), cave: hazeShown(DEPTH.haze.cave) };

export class Scene3D {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderer;
  private scene = new Scene();
  /** The flat view's camera, and the perspective one (both set by the Camera panel: see camera.ts). */
  private flat = new OrthographicCamera(0, 960, 0, -540, 1, 3000);
  private persp = new PerspectiveCamera(18, 16 / 9, 50, 8000);
  /** Is this frame drawn in perspective? (Read once per frame so a frame never mixes the two.) */
  private depth = perspectiveOn();
  private get camera() {
    return this.depth ? this.persp : this.flat;
  }
  private fog = new Fog(DEPTH.haze.outdoor, 1, 2);
  /** The depth view's dressing (deck, background rows, foreground), per room. */
  private dressings = new Map<string, { group: Group; trees: string }>();
  /** The far row's detail level last frame (for the kit's margin around its camera-angle limit). */
  private farLevel = 2;
  /** Contrast and haze by distance (perspective only). */
  private warm = new Warmup();
  /** Meshes still waiting for their shader to compile (the loading screen waits for none). */
  get warming() {
    return this.warm.pending;
  }
  private post = new DistancePass(4); // multisampled, as the canvas is: leaf cards' edges need it
  /** Wall spikes (Briar kit). */
  readonly spikes = new WallSpikes();
  /** Gate tiles (Estuary kit). */
  private gates = new GateFixtures();
  readonly ropes = new RingRopes();
  private flags?: ArenaFlags;
  private foreground = new Foreground();
  private optsKey = '';
  /** The one-way ledges per room (Reach kit), and the map version they were built from. */
  private leaves?: ReturnType<typeof leafGeometry>;
  private ledgeMeshes = new Map<string, { motion: ReturnType<typeof leafGeometry>; island?: Mesh; blades: Mesh; stems: Mesh; version: number }>();
  /** The painted ground per room, and what it was built for (map version, Activity plane). */
  private painted = new Map<string, { group: Group; version: number; front: number; cover: boolean; quarry: boolean }>();
  /** When the Activity plane setting last changed (the painted ground is rebuilt once it settles). */
  private frontSeen = { value: -1, at: 0 };
  /** The ground in front of the activity plane, per room (see frontGround), and the map version it was built from. */
  private fronts = new Map<string, { mesh?: Mesh; version: number }>();
  private sky = new Sky3D();
  /** The room being drawn in depth is a cave (its haze and middle value differ). */
  private inCave = false;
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

  landOnLeaf(surface: number, impact: number) {
    this.leaves?.land(surface, impact, this.T);
  }

  leafOffset(e: Entity) {
    return e.onGround && e.ground && !e.ground.ent ? this.leaves?.offset(e.ground.id) ?? 0 : 0;
  }
  private garden?: Garden;
  private gardenRoom?: string;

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
    this.scene.add(this.spikes.group, this.gates.group, this.ropes.group, this.foreground.group);
    this.flat.position.z = 1500;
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
    // In perspective the ground's front face stands on the play plane, or in
    // front of it by the Activity plane setting (ledges you stand on stay on it).
    m.position.set(x, -y, this.depth ? (z <= -250 ? (CAMERA.front ? CAMERA.front - 5 : 0) : z <= -200 ? 0 : depthOf(z, CAMERA.spread)) : z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    return m;
  };

  /** Start a frame: size, camera (in world pixels), sky and terrain. */
  begin(map: TileMap, camX: number, camY: number, viewW: number, viewH: number, room: { id?: string; x0: number; x1: number; y0: number; y1: number; style?: string }, T: number, screenW: number, screenH: number, zoom = 1) {
    this.frame++;
    const elapsed = T - this.T;
    this.T = T;
    if (this.gl.getPixelRatio() !== this.scale) this.gl.setPixelRatio(this.scale);
    // Keep the haze and contrast shader. Skip the extra multisample
    // buffers and their color/depth resolves in Low, even at a pinned scale.
    const samples = graphics.low ? 0 : 4;
    if (this.post.target.samples !== samples) {
      this.post.target.dispose();
      this.post.target.samples = samples;
    }
    this.gl.info.reset();
    const size = this.gl.getSize(new Vector2());
    if (size.x !== screenW || size.y !== screenH) this.gl.setSize(screenW, screenH);
    VIEW.pxPerUnit = screenW / viewW;
    for (const row of this.pool.values()) {
      row.count = 0;
      for (const o of row.objects) o.visible = false;
    }
    if (this.frame % 20 === 1) this.prefetch(camX + viewW / 2, camY + viewH / 2, viewW, viewH);
    setWind(T);
    this.depth = perspectiveOn();
    if (!this.depth) VIEW.D = 0;
    // The outdoor pass keeps haze bounded even at zero contrast.
    this.scene.fog = this.depth && room.style === 'cave' && CAMERA.haze > 0 && CAMERA.contrast <= 0 ? this.fog : null;
    if (this.gardenRoom !== room.id || this.garden?.version !== map.version) {
      this.garden?.dispose();
      this.garden = undefined;
      this.gardenRoom = room.id;
      if ((room.id === 'overworld' || room.id === 'cave') && LEAF_FILES.every(ready)) {
        this.garden = new Garden(map, room, this.ctx.w.ents);
        this.scene.add(this.garden.root);
      }
    }
    this.platforms(map, room);
    this.spikes.update(map, camX, camY, camX + viewW, camY + viewH, this.ctx.w.time, perspectiveOn() ? CAMERA.front : 0);
    this.gates.update(map, this.depth);
    this.ropes.begin();
    if (!this.flags) {
      const pennon = MODELS[PENNON]?.scene.getObjectByName('Pennon');
      if (pennon instanceof Mesh) {
        this.flags = new ArenaFlags(this.ctx.w, pennon);
        this.scene.add(this.flags.group);
      } else request(PENNON);
    }
    this.flags?.update(T);
    if (this.depth) this.beginDepth(map, camX, camY, viewW, viewH, room);
    const plants = this.depth && CAMERA.dressing && room.id === 'overworld' && leafPaint.map;
    this.foreground.update(map, plants ? this.ctx.w.get(this.ctx.me) : undefined,
      this.persp, camY + viewH, viewW, viewH, elapsed);
    this.leaves?.frameX(camX, viewW, VIEW.D, this.stemScale);
    this.garden?.draw(T);
    if (this.garden) this.foreground.drawDew(elapsed, this.garden.foregroundBead);
    this.leaves?.update(T, this.garden?.spray);
    if (this.depth) {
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
      for (const r of missing) ground(map, this.place, r.x, r.y, r.w, r.h, this.terrain.opts);
    } else {
      this.terrain.hide();
      ground(map, this.place, camX, camY, viewW, viewH, this.terrain.opts);
    }
    this.bakedThisFrame = this.terrain.baked;
    for (const d of this.dressings.values()) d.group.visible = false;
    for (const f of this.fronts.values()) if (f.mesh) f.mesh.visible = false;
    for (const p of this.painted.values()) p.group.visible = false;
    // Count only this frame's drawing (not the baking) in the stats.
    this.gl.info.reset();
  }

  /**
   * The perspective frame: a camera whose view of the play plane (z = 0) is
   * exactly the flat view's rectangle whatever its lens and angle, haze for the
   * distance and the room's dressing if they're switched on, and the terrain
   * drawn live (baking assumes a flat picture).
   */
  private beginDepth(map: TileMap, camX: number, camY: number, viewW: number, viewH: number, room: { id?: string; x0: number; y0: number; x1?: number; y1: number; style?: string }) {
    // The lens sets how strong the depth is, the Angle how high the eye sits;
    // either way the play plane (z = 0) is framed exactly as flat.
    const D = aimPerspective(this.persp, camX, camY, viewW, viewH);
    VIEW.D = D;
    const cave = room.style === 'cave';
    this.inCave = cave;
    this.fog.color.setHex(cave ? DEPTH.haze.cave : DEPTH.haze.outdoor);
    // See HAZE_FRAGMENT: near is where the haze starts, far its length.
    this.fog.near = D + DEPTH.haze.start;
    this.fog.far = DEPTH.haze.length / Math.max(0.05, CAMERA.haze);
    this.sky.draw(camX - room.x0, camY - room.y0, viewW, viewH, room.y1 - room.y0, this.T, room.style ?? 'outdoor', { color: cave ? HAZE_SHOWN.cave : HAZE_SHOWN.outdoor, amount: CAMERA.haze });
    this.terrain.hide();
    const here = room.id ?? 'world';
    const box = { ...room, x1: room.x1 ?? map.width };
    // The painted ground (Rill kit), once its textures are in: it draws the
    // solid ground; the tile pieces are left for gates (and ledges).
    wantKit('rill');
    const art = KITS.rill;
    const painted = art ? this.paintedFor(here, box, map, art) : undefined;
    for (const [k, p] of this.painted) p.group.visible = k === here && !!painted;
    // A wide lens sees further to the sides behind the play plane, so draw more ground there.
    const m = 40 + (300 * Math.max(viewW, viewH)) / D;
    const solids = this.terrain.opts.solids;
    ground(map, this.place, camX - m, camY - m, viewW + 2 * m, viewH + 2 * m, { ...this.terrain.opts, ...(painted ? { solids: (n: string) => !PAINTED(n) && (!solids || solids(n)) } : {}) });
    // This room's dressing, if it's switched on (built once; rebuilt when its trees arrive).
    const key = CAMERA.dressing ? here : '';
    let d = this.dressings.get(key);
    // Trees in the rows (Grove), at the detail their plane calls for: the back
    // rows' trees are about 200 px tall on screen, the far row's are cards
    // unless the camera looks down steeply. Rebuilt when those change or arrive.
    const levels = {
      back: chooseLevel(GROVE_DETAIL, 'back', (250 * VIEW.pxPerUnit * D) / (D + 500), CAMERA.angle, 1),
      far: chooseLevel(GROVE_DETAIL, 'far', 0, CAMERA.angle, this.farLevel),
    };
    this.farLevel = levels.far;
    if (key && !cave && room.id !== 'overworld') for (const sp of SPECIES) for (const l of [levels.back, levels.far]) if (!groveLoaded(sp, l)) wantGrove(sp, l);
    // In caves the rows are spires and crystal clusters (Tributary): asked for on entry, rebuilt once they arrive.
    if (key && cave) for (const n of CAVE_SCENERY) request(n);
    const trees = `${room.id === 'overworld' && ready(QUARRY_FILE)}:${art ? 'kit' : ''}:${levels.back}${levels.far}:${SPECIES.map((sp) => +groveLoaded(sp, levels.back) + +groveLoaded(sp, levels.far)).join('')}:${cave ? CAVE_SCENERY.map((n) => +!!MODELS[n]).join('') : ''}`;
    if (key && room.id && (!d || d.trees !== trees)) {
      d?.group.removeFromParent();
      const tree = (seed: number, plane: 'back' | 'far') => groveTree(speciesFor(seed), levels[plane]);
      d = { group: dressRoom(room as Parameters<typeof dressRoom>[0], map, tree, art), trees };
      this.dressings.set(key, d);
      this.scene.add(d.group);
    }
    for (const [k, v] of this.dressings) v.group.visible = k === key;
    // Until then, plain blocks fill the ground between the activity plane and the ground's front face.
    let f = this.fronts.get(here);
    if (!painted && CAMERA.front > 0 && (!f || f.version !== map.version)) {
      f?.mesh?.removeFromParent();
      f = { mesh: frontGround(box, map), version: map.version };
      if (f.mesh) this.scene.add(f.mesh);
      this.fronts.set(here, f);
    }
    for (const [k, v] of this.fronts)
      if (v.mesh) {
        v.mesh.visible = k === here && CAMERA.front > 0 && !painted;
        // One unit deep, stretched from just behind the plane to just behind the front face.
        v.mesh.scale.z = CAMERA.front + 5;
        v.mesh.position.z = -8;
      }
  }

  private get stemScale() {
    return this.depth ? Math.min(1.2, Math.max(.45, CAMERA.spread)) : .06;
  }

  /** Procedural leaves and Reach islands, cached per room until the terrain changes. */
  private platforms(map: TileMap, room: { id?: string; x0: number; y0: number; x1?: number; y1: number }) {
    wantKit('reach');
    wantKit('bark');
    const bramble = MODELS[LEAF_FILES[0]];
    if (!bramble) request(LEAF_FILES[0]);
    else if (!leafPaint.map) {
      const source = bramble.scene.getObjectByName('acorn_L0') as Mesh<BufferGeometry, MeshStandardMaterial>;
      leafPaint.map = source.material.map;
      leafPaint.needsUpdate = true;
    }
    const kit = KITS.reach;
    // What the terrain pieces leave to the kits: ledges (Reach), gates (Estuary).
    const gates = this.gates.active;
    const key = `${!!kit}:${gates}:${!!KITS.bark}`;
    if (key !== this.optsKey) {
      this.optsKey = key;
      this.terrain.opts = { bark: KITS.bark, ledges: !kit, ...(gates ? { solids: (n: string) => n !== 'gate' } : {}) };
      this.terrain.redraw();
    }
    const here = room.id ?? 'world';
    let p = this.ledgeMeshes.get(here);
    if (!p || p.version !== map.version) {
      for (const m of [p?.blades, p?.stems, p?.island]) {
        m?.removeFromParent();
        m?.geometry.dispose();
      }
      const x1 = room.x1 ?? map.width;
      const ledges = map.ledges.filter(l => l.x + l.w > room.x0 && l.x < x1 && l.y > room.y0 - 400 && l.y <= room.y1);
      const geo = leafGeometry(map, ledges);
      p = { motion: geo, blades: new Mesh(geo.blades, leafPaint), stems: new Mesh(geo.stems, leafPaint), version: map.version };
      this.scene.add(p.blades, p.stems);
      this.ledgeMeshes.set(here, p);
    }
    this.leaves = p.motion;
    if (kit && !p.island) {
      const parts: BufferGeometry[] = [];
      for (const l of map.ledges) {
        if (l.style !== 'island' || l.x < room.x0 || l.x >= (room.x1 ?? map.width) || l.y < room.y0 - 400 || l.y > room.y1) continue;
        parts.push(kit.run(l.w, 'island').geometry.translate(l.x, -l.y, 0));
      }
      const geo = parts.length ? mergeGeometries(parts) : new BufferGeometry();
      parts.forEach(g => g.dispose());
      p.island = new Mesh(geo, kit.piece('island', 'Solo').material as Material);
      this.scene.add(p.island);
    }
    for (const [k, v] of this.ledgeMeshes) {
      const z = this.depth ? 0 : -200;
      v.blades.visible = v.stems.visible = k === here;
      v.blades.position.z = z;
      v.stems.position.z = z;
      v.stems.scale.z = this.stemScale;
      if (v.island) {
        v.island.visible = k === here;
        v.island.position.z = z;
      }
    }
  }

  /**
   * A room's painted ground, built for the current Activity plane. A change of
   * that setting rebuilds it once the slider has been still for a moment (the
   * old ground stays up meanwhile); a change of the map rebuilds it at once.
   */
  private paintedFor(here: string, box: Parameters<typeof paintedGround>[0], map: TileMap, art: NonNullable<typeof KITS.rill>) {
    const now = performance.now();
    if (CAMERA.front !== this.frontSeen.value) this.frontSeen = { value: CAMERA.front, at: now };
    const settled = now - this.frontSeen.at > 180;
    let p = this.painted.get(here);
    wantKit('sedge');
    const quarry = here === 'overworld' && ready(QUARRY_FILE);
    if (!p || p.quarry !== quarry || p.version !== map.version || (p.front !== CAMERA.front && settled) || p.cover !== !!KITS.sedge) {
      if (p) {
        p.group.removeFromParent();
        p.group.traverse((o) => {
          const m = o as InstancedMesh;
          if (!m.isMesh) return;
          m.geometry.dispose();
          // Ground cover has its own material and instance buffers; the ground's materials are the kit's, shared.
          if (m.isInstancedMesh) {
            (m.material as Material).dispose();
            m.dispose();
          }
        });
      }
      p = { group: paintedGround(box, map, art, CAMERA.front, KITS.sedge), version: map.version, front: CAMERA.front, cover: !!KITS.sedge, quarry };
      this.painted.set(here, p);
      this.scene.add(p.group);
    }
    return p;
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
    hideModelArt(e.kind, v2d);
    // A droplet that changes class gets a new model.
    const key = e.kind + ':' + (e.data.cls ?? '');
    let slot = this.views.get(e.id);
    if (slot && slot.key !== key) {
      slot.view.dispose();
      slot = undefined;
    }
    if (!slot) {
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
    const view = slot.view;
    const layer = view.layer ?? 'play';
    // Perspective: to its layer's depth (play things squeezed onto the play plane, a few px apart to keep their order).
    if (this.depth) {
      const z = view.obj.position.z;
      const L = LAYERS[layer];
      view.obj.position.z = layer === 'play' ? depthOf(z, CAMERA.spread) : depthOnLayer(layer, CAMERA.spread) + (z - L.flatZ) * 8 * CAMERA.spread;
    }
    this.overlay(e.kind, view, layer, v2d);
  }

  /**
   * The 2D overlay of a thing behind the play plane (such as a bank
   * label) goes where the thing really is: in perspective a point at depth z
   * shows at the eye's spot plus D/(D − z) of its offset from it, so the whole
   * overlay is scaled by that about the eye. Its layer decides whether it may
   * show text at all (layers.ts). Overlays that mark the play plane itself
   * (OVERLAY_STAYS) stay put.
   */
  private overlay(kind: string, view: View3D, layer: LayerName, v2d: unknown) {
    const root = (v2d as { root?: Container } | undefined)?.root;
    if (!root) return;
    const L = LAYERS[layer];
    let texts = this.texts.get(root);
    if (!texts) {
      texts = [];
      const find = (c: Container) => {
        for (const k of c.children) {
          if (k instanceof Text) texts!.push(k);
          else find(k as Container);
        }
      };
      find(root);
      this.texts.set(root, texts);
    }
    for (const t of texts) t.renderable = L.text;
    const z = view.obj.position.z;
    const k = this.depth && L.depth > 0 && !OVERLAY_STAYS.has(kind) && z < 0 ? VIEW.D / (VIEW.D - z) : 1;
    if (k === 1) {
      if (root.scale.x !== 1) {
        root.scale.set(1);
        root.position.set(0, 0);
      }
      return;
    }
    const ex = this.persp.position.x;
    const ey = -this.persp.position.y;
    root.scale.set(k);
    root.position.set((1 - k) * ex, (1 - k) * ey);
  }
  /** Each overlay's text objects (found once). */
  private texts = new WeakMap<Container, Text[]>();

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
    const posted = this.depth && (!this.inCave || CAMERA.contrast > 0);
    // Nothing is drawn with a shader that's still compiling (warm.ts): no stalls when something new comes into view.
    this.warm.update(this.gl, this.scene, posted ? this.persp : this.camera, posted ? this.post.target : null);
    if (posted) {
      const c = DEPTH.contrast;
      this.post.render(this.gl, this.sky, this.scene, this.persp, VIEW.D, {
        contrast: CAMERA.contrast,
        haze: CAMERA.haze,
        hazeColor: this.fog.color.getHex(),
        hazeStart: DEPTH.haze.start,
        hazeLength: DEPTH.haze.length,
        contrastStart: c.start,
        contrastLength: c.length,
        contrastMost: c.most,
        mid: this.inCave ? c.mid.cave : c.mid.outdoor,
        backdropAt: c.backdrop,
      });
      return;
    }
    this.gl.clear();
    this.gl.render(this.sky.scene, this.sky.camera);
    this.gl.clearDepth();
    this.gl.render(this.scene, this.camera);
  }
}
