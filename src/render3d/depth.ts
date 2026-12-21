import { BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, SRGBColorSpace, type Texture } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cover, scatter } from '../kits/sedge/cover.js';
import { finish, group, kit } from '../basin/tools.js';
import { village } from '../basin/village.js';
import { MODELS } from './models';
import { depthOnLayer } from './layers';
import type { Room } from '../game/rooms';
import { Rng } from '../sim/math';
import { TILE_BY_ID, TS, type TileMap } from '../sim/tiles';

/**
 * The depth look (after Donkey Kong Country: Tropical Freeze): a perspective
 * camera with a long, narrow lens, placed so the play plane (z = 0, where every
 * character, monster, prop and the ground's front stand) lines up pixel for
 * pixel with the flat view. Gameplay reads exactly as before; depth shows away
 * from that plane:
 *
 * - behind it: the ground's top surface carries on back as a deep "deck", with
 *   houses and trees standing on it and further rows of trees and rocks in the
 *   haze beyond (real parallax and perspective, not painted speeds);
 * - in front: a sparse foreground layer passing by low and fast;
 * - and the tops and sides of things show as they move across the screen.
 *
 * The lens and angle themselves are live settings (camera.ts, the Camera
 * panel); this file holds the scenery's depths and the dressing.
 */
export const DEPTH = {
  /** Background rows: on the deck, and a far row beyond it in the haze. */
  nearRow: { z0: -360, z1: -650, step: [420, 680] },
  farRow: { z0: -1150, z1: -1550, step: [460, 760], drop: 130 },
  /** Grass tufts along the ground's front edge, just in front of the play plane. */
  tufts: { z0: 18, z1: 34, step: [40, 120] },
  /** Scattered tufts and flowers on the deck (per 100 px of run, per 100 px of depth); fewer in caves. */
  deckDots: 0.006,
  caveDots: 0.0015,
  /**
   * The deck by the kind of ground it continues: colour at the front, colour at
   * the back (which then melts into the haze), and how far back it runs. Stone
   * and cave decks are short so the painted backdrops still show.
   */
  ground: {
    dirt: [0x7fb23c, 0x5d8f4a, 700],
    stone: [0x6e7894, 0x7d8ea8, 300],
    rock: [0x2b2450, 0x1f1c44, 200],
    cave: [0x2b2450, 0x1f1c44, 200],
  } as Record<string, [number, number, number]>,
  /** Runs narrower than this (pillar tops) get no deck. */
  minDeck: 120,
  /** Haze: starts this far behind the play plane and is total this far back. */
  /**
   * Haze: none on the activity plane, then thickening smoothly with distance
   * behind it (1 − e^(−d / length), d the distance beyond `start`): about 10%
   * at the houses and trees beside the path, a quarter at the back rows, half at
   * the far row. So the playable plane is always the crispest thing on screen.
   * The Haze setting scales it (length / setting).
   */
  haze: { start: 30, length: 1800, outdoor: 0xa8cfd0, cave: 0x1c1a42 },
  /**
   * Contrast behind the path (post.ts): full contrast up to `start` behind the
   * activity plane (doors, burrows, lamps), then darks and lights drift towards
   * the middle value `mid` (the brightness they settle at, 0..1) by
   * most·(1 − e^(−d/length)): about a third at the trees beside the path, half
   * at the back rows, nearly two thirds at the far row and the backdrop. The
   * Contrast behind the path setting scales it.
   */
  contrast: { start: 50, length: 700, most: 0.7, mid: { outdoor: 0.65, cave: 0.22 }, backdrop: 1200 },
  /**
   * A curtain of haze standing at the far ground's back edge: haze-coloured at
   * the bottom, clearing upwards over `height`, its foot easing between levels over `ramp` either side of a step. Where the 3D world ends the sky
   * just above it is hazy too, so the edge melts into the backdrop instead of
   * cutting across it. Outdoors only (in caves the painted wall is the distance).
   */
  horizon: { height: 420, alpha: 0.75, curve: 1.6, ramp: 160 },
  /**
   * The far ground (outdoors): one continuous strip per room that follows the
   * ground's real level (see backland), so the landscape never has holes.
   * Pieces narrower than `min` (spike pillars, notches) take the level of
   * their lower neighbour; the strip runs `past` beyond the room's ends, and
   * the path's ground does too, so the camera never sees where the world stops.
   */
  backland: { min: 160, past: 2400 },
  /**
   * The ground in front of the path (Activity plane setting): its top and its
   * sides, by the kind of ground. The top matches the deck's front colour, so
   * the two read as one surface.
   */
  front: {
    dirt: [0x7fb23c, 0x8a402c],
    stone: [0x6e7894, 0x546885],
    rock: [0x2b2450, 0x373068],
  } as Record<string, [number, number]>,
};

type Box = { x0: number; y0: number; x1: number; y1: number; style?: string };
/** A rectangle of solid ground, in world pixels, with what its top is made of. */
export interface SolidRect {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  kind: string;
  /** A run of spike tiles (kept apart from the ground beside it: its own rectangle, for the wall spikes to line up with). */
  spike?: boolean;
}

/** Which tiles the painted perspective ground draws (gates keep their own art: they open). */
export const PAINTED = (name: string | undefined) => name !== 'gate';

/**
 * A room's solid ground as rectangles: each column's runs of solid tiles,
 * neighbouring columns with the same run (and the same top) joined. The kind
 * is the top tile's material (a spike column takes the ground under it), or
 * 'cave' in a cave.
 */
export function solidRects(room: Box, map: TileMap): SolidRect[] {
  const cave = room.style === 'cave';
  const c0 = Math.max(0, Math.floor(room.x0 / TS));
  const c1 = Math.min(map.cols, Math.ceil(room.x1 / TS));
  const r0 = Math.max(0, Math.floor(room.y0 / TS) - 2);
  const r1 = Math.min(map.rows, Math.ceil(room.y1 / TS) + 1);
  const name = (c: number, r: number) => TILE_BY_ID[map.tile(c, r)]?.name;
  const solid = (c: number, r: number) => map.solid(c, r) && PAINTED(name(c, r));
  const kindOf = (c: number, r: number) => {
    if (cave) return 'cave';
    let n = name(c, r);
    while (n === 'spike') n = name(c, ++r);
    return n === 'dirt' || n === 'rock' ? n : 'stone';
  };
  const spiky = (c: number, r: number) => name(c, r) === 'spike';
  const out: SolidRect[] = [];
  let open = new Map<string, SolidRect>();
  for (let c = c0; c <= c1; c++) {
    const next = new Map<string, SolidRect>();
    if (c < c1)
      for (let r = r0; r < r1; r++) {
        // A run starts where the tile above is open, or is the other sort (spike or not).
        if (!solid(c, r) || (r > r0 && solid(c, r - 1) && spiky(c, r - 1) === spiky(c, r))) continue;
        const spike = spiky(c, r);
        let b = r;
        while (b < r1 && solid(c, b) && spiky(c, b) === spike) b++;
        const kind = kindOf(c, r);
        const key = `${r}:${b}:${kind}:${spike}`;
        next.set(key, open.get(key) ?? { x0: c * TS, x1: 0, top: r * TS, bottom: b * TS, kind, spike });
        r = b - 1;
      }
    for (const [key, o] of open) if (!next.has(key)) out.push({ ...o, x1: c * TS });
    open = next;
  }
  return out;
}

/**
 * The solid ground of one room as boxes one unit deep (z 0..1), merged into one
 * mesh: stretched in z, it becomes the ground between the activity plane and
 * the ground's front face, when that face is moved toward the camera (the
 * Activity plane setting). The stand-in until the painted ground (Rill) loads.
 */
export function frontGround(room: Box, map: TileMap): Mesh | undefined {
  const parts: BufferGeometry[] = [];
  for (const { x0, x1, top, bottom, kind } of solidRects(room, map)) {
    const [t, s] = DEPTH.front[kind === 'cave' ? 'rock' : kind] ?? DEPTH.front.stone;
    const g = new BoxGeometry(x1 - x0, bottom - top, 1).toNonIndexed();
    g.translate((x0 + x1) / 2, -(top + bottom) / 2, 0.5);
    const n = g.attributes.normal;
    const col = new Float32Array(n.count * 3);
    const top3 = new Color(t);
    const side3 = new Color(s);
    for (let i = 0; i < n.count; i++) (n.getY(i) > 0.5 ? top3 : side3).toArray(col, i * 3);
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  }
  if (!parts.length) return undefined;
  return new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
}

type CoverItem = { type: number; x: number; y: number; z: number; size?: number; flip?: boolean; shade?: number; yaw?: number };

/** How far back the ground runs behind the path, by kind (the deck's depths). */
export const isShelf = (s: SolidRect) => !s.spike && s.bottom - s.top <= 2 * TS && s.x1 - s.x0 <= 6 * TS;
export const backOf = (kind: string) => (DEPTH.ground[kind] ?? DEPTH.ground.dirt)[2];

/** The painted-ground kit (Rill): see kits.ts. */
interface GroundKit {
  ground(width: number, height: number, front: number, back: number, kind?: string, worldX?: number): Object3D;
  shrub: Object3D;
}

/**
 * The perspective view's painted ground for one room (Rill): each solid
 * rectangle becomes ground whose top runs from `front` (toward the camera)
 * back to its kind's depth, with rocky sides. Its top at z = 0 is exactly where
 * the simulation's ground is. Built for one Activity plane setting (rebuilt when
 * it changes, never stretched) and merged per material in chunks about 1280 px
 * wide, so the camera skips chunks off screen and a room costs a few draws.
 */
export function paintedGround(room: Box, map: TileMap, art: GroundKit, front: number, coverTexture?: Texture): Group {
  const out = new Group();
  out.name = 'painted ground';
  const CHUNK = 1280;
  const chunks = new Map<number, Map<Material, BufferGeometry[]>>();
  const add = (chunk: number, mesh: Mesh, at: Matrix4) => {
    let byMat = chunks.get(chunk);
    if (!byMat) chunks.set(chunk, (byMat = new Map()));
    const base = mesh.material as MeshStandardMaterial;
    const mat = room.style === 'cave' ? base : damp(base);
    let list = byMat.get(mat);
    if (!list) byMat.set(mat, (list = []));
    mesh.updateMatrix();
    list.push(mesh.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(at, mesh.matrix)));
    mesh.geometry.dispose();
  };
  // Rill materials are shared with the underground kit. Tint only outdoor chunks.
  function damp(base: MeshStandardMaterial) {
    let mat = dampMaterials.get(base);
    if (!mat) {
      mat = base.clone();
      mat.color.setHex(base.name === 'Grass' ? 0x63bb91 : base.name === 'Slate' ? 0xc8d6e8 : 0xa896ae);
      dampMaterials.set(base, mat);
    }
    return mat;
  }
  const r = rng(91 + room.x0);
  const rects = solidRects(room, map);
  // Outdoors, the path's ground carries on past the room's ends at the level of
  // its end columns (DEPTH.backland.past), so the camera never sees where the
  // world stops, however deep it looks.
  if (room.style !== 'cave') {
    const land = backland(room, map, 0);
    const past = DEPTH.backland.past;
    const bottom = Math.ceil(room.y1 / TS) * TS + TS;
    for (const [p, x0] of [
      [land[0], room.x0 - past],
      [land[land.length - 1], room.x1],
    ] as const)
      if (p && p.top < room.y1) rects.push({ x0, x1: x0 + past, top: p.top, bottom, kind: p.kind, spike: false });
  }
  for (const s of rects) {
    // Short suspended shelves (a thin solid you can't walk under) get a shallower back.
    const shelf = isShelf(s);
    const back = shelf ? 80 : backOf(s.kind);
    // Spike tiles keep the ground in front like the rest (their thorns are also
    // drawn along the front edge: spikes3d.ts), so the path's ground never breaks.
    const f = shelf ? Math.min(front, 40) : front;
    const g = art.ground(s.x1 - s.x0, s.bottom - s.top, f, back, s.kind, s.x0);
    const at = new Matrix4().makeTranslation(s.x0, -s.top, 0);
    const chunk = Math.floor(s.x0 / CHUNK);
    g.traverse((o) => (o as Mesh).isMesh && add(chunk, o as Mesh, at));
    // Sparse shrubs just inside the front lip, when there's room for them.
    if (f > 38 && !shelf && s.kind === 'dirt')
      for (let x = s.x0 + between(r, 60, 260); x < s.x1 - 40; x += between(r, 260, 620)) {
        const k = between(r, 0.12, 0.37);
        const sh = art.shrub.clone();
        sh.position.set(x, -s.top, f - between(r, 10, 22));
        sh.scale.setScalar(k / 0.37);
        sh.updateMatrixWorld(true);
        sh.traverse((o) => {
          const m = o as Mesh;
          if (!m.isMesh) return;
          let byMat = chunks.get(chunk);
          if (!byMat) chunks.set(chunk, (byMat = new Map()));
          const mat = m.material as Material;
          let list = byMat.get(mat);
          if (!list) byMat.set(mat, (list = []));
          list.push(m.geometry.clone().applyMatrix4(m.matrixWorld));
        });
      }
  }
  for (const byMat of chunks.values())
    for (const [mat, list] of byMat) {
      const merged = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)));
      list.forEach((g) => g.dispose());
      if (merged) out.add(new Mesh(merged, mat));
    }
  // Ground cover (Sedge): clumps of grass, daisies and ferns over the meadow
  // (a clear band along the path, smaller plants in front), moss stones on stone.
  if (coverTexture && room.style !== 'cave') {
    const items: CoverItem[] = [];
    const floors = map.surfaces.filter((s) => s.floor && s.w >= DEPTH.minDeck && s.x + s.w > room.x0 && s.x < room.x1 && s.y > room.y0 && s.y <= room.y1);
    for (const s of floors) {
      const n = TILE_BY_ID[map.tile(Math.floor((s.x + s.w / 2) / TS), Math.floor(s.y / TS))]?.name;
      if (n === 'dirt') items.push(...scatter(s.x, -s.y, s.w, backOf('dirt'), front, 37 + s.x * 13 + s.y, 1));
      else {
        const r = rng(53 + s.x * 7 + s.y);
        for (let x = s.x + between(r, 30, 200); x < s.x + s.w - 30; x += between(r, 180, 420))
          items.push({ type: 3, x, y: -s.y, z: -between(r, 45, backOf('stone') - 40), size: between(r, 16, 30), flip: r.next() < 0.5, shade: between(r, 0.7, 1), yaw: between(r, -0.3, 0.3) });
      }
    }
    if (items.length) out.add(cover(coverTexture, items));
  }
  return out;
}

/**
 * Where each thing sits in depth. In the flat view z only ordered things; here
 * it's real distance, so play objects are squeezed onto the play plane (a few
 * px of depth keeps their drawing order), scenery props sit just behind the
 * path, and houses and trees further back on the deck. `spread` (the Scenery
 * depth setting) stretches or squeezes all of it.
 */
export function depthOf(z: number, spread = 1): number {
  if (z >= 0) return z * 0.04 * spread; // the play layer: players, monsters, props, held things: 0..18 (order only)
  // The flat view's bands for the other layers (layers.ts): path, props, scenery (a little beyond, by its order).
  if (z > -200) return depthOnLayer('path', spread);
  if (z > -400) return depthOnLayer('props', spread);
  return depthOnLayer('scenery', spread) - (-z - 480) * 8 * spread;
}

const dampMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
const rng = (seed: number) => new Rng(seed >>> 0);
const protos = new Map<string, Object3D>();
/**
 * The cave's spires and crystal clusters (Tributary): the rows stand on the
 * floor, so a spire is the upward stalagmite (the hanging stal is for ceilings).
 * Until they've arrived the village's built-in versions stand in (scene3d.ts
 * asks for them on entering a cave and rebuilds the rows once they're here).
 */
export const CAVE_SCENERY = ['stalagmite', 'cryst'];
const scenery = (name: string) => {
  const file = name === 'stal' ? 'stalagmite' : name;
  const key = MODELS[file] ? file : 'village:' + name;
  let p = protos.get(key);
  if (!p) protos.set(key, (p = MODELS[file] ? MODELS[file].scene : village(name)));
  return p!.clone();
};
const between = (r: Rng, a: number, b: number) => a + r.next() * (b - a);

/** The painted-ground kit's pieces the dressing uses. */
export interface DressKit {
  ground(width: number, height: number, front: number, back: number, kind?: string, worldX?: number): Object3D;
  bank: Object3D;
  stack: Object3D;
}

/** Merge every mesh under `root` into one mesh per material (for things that never move). */
export function mergeStatic(root: Object3D): Group {
  root.updateMatrixWorld(true);
  const byMat = new Map<Material, BufferGeometry[]>();
  root.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    const mat = m.material as Material;
    let list = byMat.get(mat);
    if (!list) byMat.set(mat, (list = []));
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    // Swaying foliage keeps its own pace once merged: its phase from where it stands.
    const ph = g.attributes.aPhase;
    if (ph) (ph.array as Float32Array).fill(m.matrixWorld.elements[12] * 0.013);
    list.push(g.index ? g.toNonIndexed() : g);
  });
  const out = new Group();
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    if (merged) out.add(new Mesh(merged, mat));
  }
  return out;
}

/**
 * The colour the haze actually shows as. three.js mixes fog in after the
 * colour is made sRGB, towards the fog colour's linear working values, so a
 * haze of #a8cfd0 shows as a deeper teal. The curtain and backdrop haze use
 * this so they match the hazed scenery exactly.
 */
export function hazeShown(hex: number): Color {
  const working = new Color(hex);
  return new Color().setRGB(working.r, working.g, working.b, SRGBColorSpace);
}

/** Shared by every curtain; its opacity follows the Haze setting (scene3d.ts). */
export const HORIZON = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });

/**
 * The horizon's haze curtain (DEPTH.horizon): one strip along the far ground's
 * back edge, just in front of it. Haze from well below the edge up to it, then
 * clearing upwards over `height`. Where the far ground steps between levels
 * the curtain's foot eases from one level to the other over `ramp` either side
 * (the part inside the higher ground is hidden by it), so the haze has no seams.
 * steps: the far ground's pieces in order (x0, x1, top: its top, down
 * positive); z: how far back its edge is; bottom: well below everything.
 */
export function horizonCurtain(steps: { x0: number; x1: number; top: number }[], z: number, bottom: number): Mesh {
  const { height, alpha, curve, ramp } = DEPTH.horizon;
  // The foot of the curtain along the edge: level along each piece, easing across each step.
  const foot: [number, number][] = [];
  steps.forEach((p, i) => {
    const w = p.x1 - p.x0;
    const inL = i > 0 && steps[i - 1].top !== p.top ? Math.min(ramp, w / 2) : 0;
    const inR = i < steps.length - 1 && steps[i + 1].top !== p.top ? Math.min(ramp, w / 2) : 0;
    if (!inL) foot.push([p.x0, p.top]);
    foot.push([p.x0 + inL, p.top], [p.x1 - inR, p.top]);
    if (!inR) foot.push([p.x1, p.top]);
  });
  const levels: [number, number][] = [[NaN, alpha]];
  for (let i = 0; i <= 6; i++) levels.push([(i / 6) * height, alpha * (1 - i / 6) ** curve]);
  const pos: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const c = hazeShown(DEPTH.haze.outdoor);
  const R = levels.length;
  foot.forEach(([x, top], i) => {
    for (const [up, a] of levels) {
      pos.push(x, Number.isNaN(up) ? -bottom : -top + up, -z + 2);
      col.push(c.r, c.g, c.b, a);
    }
    if (i)
      for (let k = 0; k < R - 1; k++) {
        const q = (i - 1) * R + k;
        index.push(q, q + R, q + R + 1, q, q + R + 1, q + 1);
      }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 4));
  g.setIndex(index);
  const m = new Mesh(g, HORIZON);
  m.name = 'horizon';
  return m;
}

/** One level piece of the far ground: x0..x1 at top (down positive), and what it's made of. */
export interface BackPiece {
  x0: number;
  x1: number;
  top: number;
  kind: string;
}

/**
 * The ground's real level across a room, for the far ground: in each column,
 * the top of the solid that rises from the room's floor (floating islands,
 * shelves and planks don't count; where nothing rises from the floor the level
 * is the room's bottom). Columns at the same level are joined into pieces, and
 * any piece narrower than `min` (a spike pillar, a notch) takes the level of
 * its lower neighbour, so the far ground has no slits or spikes. Pieces cover
 * the room's whole width with no gaps.
 */
export function backland(room: Box, map: TileMap, min = DEPTH.backland.min): BackPiece[] {
  const c0 = Math.max(0, Math.floor(room.x0 / TS));
  const c1 = Math.min(map.cols, Math.ceil(room.x1 / TS));
  const floorRow = Math.min(map.rows, Math.ceil(room.y1 / TS)) - 1;
  const name = (c: number, r: number) => TILE_BY_ID[map.tile(c, r)]?.name;
  const pieces: BackPiece[] = [];
  for (let c = c0; c < c1; c++) {
    let r = floorRow;
    let top = room.y1;
    let kind = 'stone';
    if (map.solid(c, r)) {
      while (r > 0 && map.solid(c, r - 1)) r--;
      top = r * TS;
      let k = r;
      while (k < floorRow && (name(c, k) === 'spike' || name(c, k) === 'gate')) k++;
      const n = name(c, k);
      kind = n === 'dirt' || n === 'rock' ? n : 'stone';
    }
    const last = pieces[pieces.length - 1];
    if (last && last.top === top && last.kind === kind) last.x1 = (c + 1) * TS;
    else pieces.push({ x0: c * TS, x1: (c + 1) * TS, top, kind });
  }
  // Narrow pieces take their lower neighbour's level (and its ground), then neighbours alike join.
  for (;;) {
    let n = -1;
    for (let i = 0; i < pieces.length; i++) if (pieces.length > 1 && pieces[i].x1 - pieces[i].x0 < min && (n < 0 || pieces[i].x1 - pieces[i].x0 < pieces[n].x1 - pieces[n].x0)) n = i;
    if (n < 0) break;
    const a = pieces[n - 1];
    const b = pieces[n + 1];
    const to = !a ? b : !b ? a : a.top >= b.top ? a : b;
    pieces[n].top = to.top;
    pieces[n].kind = to.kind;
    for (let i = pieces.length - 1; i > 0; i--)
      if (pieces[i].top === pieces[i - 1].top && pieces[i].kind === pieces[i - 1].kind) {
        pieces[i - 1].x1 = pieces[i].x1;
        pieces.splice(i, 1);
      }
  }
  return pieces;
}

/**
 * Everything the depth view adds for one room: the deck, background rows and
 * foreground clumps. Built once per room, merged into as few meshes as possible.
 */
export function dressRoom(room: Room, map: TileMap, tree: ((seed: number, plane: 'back' | 'far') => Object3D | undefined) | undefined, art?: DressKit): Group {
  const out = new Group();
  out.name = 'dressing:' + room.id;
  const cave = room.style === 'cave';
  const floors = map.surfaces.filter((s) => s.floor && s.x + s.w > room.x0 && s.x < room.x1 && s.y > room.y0 && s.y <= room.y1);

  // The deck: each ground run's top surface carried back into the distance,
  // coloured like the ground it continues (grass, stone, cave rock). The painted
  // ground (Rill) has its own, so then there's none here.
  const parts = (art ? [] : floors).filter((s) => s.w >= DEPTH.minDeck).map((s) => {
    const kind = cave ? 'cave' : (TILE_BY_ID[map.tile(Math.floor((s.x + s.w / 2) / TS), Math.floor(s.y / TS))]?.name ?? 'dirt');
    const [n, f, depth] = DEPTH.ground[kind] ?? DEPTH.ground.dirt;
    const near = new Color(n);
    const far = new Color(f).lerp(new Color(cave ? DEPTH.haze.cave : DEPTH.haze.outdoor), 0.5);
    const g = new BoxGeometry(s.w, 30, depth).toNonIndexed();
    g.translate(s.x + s.w / 2, -s.y - 15, -8 - depth / 2);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const f = Math.min(1, (-8 - pos.getZ(i)) / depth) ** 0.7;
      near.clone().lerp(far, f).toArray(col, i * 3);
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  if (parts.length) out.add(new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })));

  // Background rows along the wide runs.
  const wide = floors.filter((s) => s.w >= 320);
  // The near row stands on the deck, so only where the deck runs far back.
  const deckKind = (s: (typeof floors)[number]) => {
    const n = TILE_BY_ID[map.tile(Math.floor((s.x + s.w / 2) / TS), Math.floor(s.y / TS))]?.name;
    return n === 'dirt' || n === 'rock' ? n : 'stone';
  };
  const deckOf = (s: (typeof floors)[number]) => (cave ? DEPTH.ground.cave[2] : (DEPTH.ground[deckKind(s)] ?? DEPTH.ground.dirt)[2]);
  // The rows never move, so they're merged per material at the end (a few draws a room).
  const rows = new Group();
  // The far ground's pieces (outdoors), its ends carried on past the room's.
  const land = cave ? [] : backland(room, map);
  if (land.length) {
    land[0].x0 -= DEPTH.backland.past;
    land[land.length - 1].x1 += DEPTH.backland.past;
  }
  const back = (row: typeof DEPTH.nearRow & { drop?: number }, seed: number) => {
    // The near row stands on the path's ground; the far row on the far ground (in caves, the floor).
    const along = row.drop && !cave ? land.filter((p) => p.x1 - p.x0 >= 320).map((p) => ({ x: p.x0, y: p.top, w: p.x1 - p.x0 })) : wide;
    for (const s of along) {
      if (!row.drop && deckOf(s as (typeof wide)[number]) < -row.z1) continue;
      const r = rng(seed + s.x * 7 + s.y);
      for (let x = s.x + between(r, 40, 200); x < s.x + s.w - 40; x += between(r, row.step[0], row.step[1])) {
        // Underleaf owns the continuous meadow and village rows.
        if (room.id === 'overworld' && x < 5150) continue;
        const z = between(r, row.z0, row.z1);
        const y = s.y + (row.drop ?? 0);
        const k = between(r, 0.8, 1.25) * (row.drop ? 1.35 : 1);
        let m: Object3D | undefined;
        if (cave) m = scenery(r.next() < 0.6 ? 'stal' : 'cryst');
        else if (room.id !== 'overworld' && tree && r.next() < 0.75) m = tree(x * 0.37 + y, row.drop ? 'far' : 'back');
        if (!m && art) m = (r.next() < 0.5 ? art.bank : art.stack).clone();
        if (!m) m = scenery(r.next() < 0.5 ? 'rock' : 'tree');
        // On the painted ground, keep the whole footprint on the ground it stands on.
        const zz = art && !row.drop ? Math.max(z, -deckOf(s as (typeof wide)[number]) + 100 * k) : z;
        m.position.set(x, -y, zz);
        m.scale.setScalar(k);
        if (r.next() < 0.5 && !cave) m.scale.x *= -1;
        m.rotation.y += r.next() * Math.PI * 2 * (cave ? 0 : 1);
        rows.add(m);
      }
    }
  };
  back(DEPTH.nearRow, 11);
  back(DEPTH.farRow, 23);
  out.add(mergeStatic(rows));
  // The far ground (not in caves: there the painted cave wall is the distance):
  // one strip across the whole room and past its ends, following the ground's
  // real level a little lower (see backland), from just behind the path's
  // ground back past the far row, and down below everything, so it has no holes
  // and steps between levels are closed cliffs. (The path's own ground carries
  // on past the room's ends too: see paintedGround.)
  if (art && !cave && land.length) {
    const drop = DEPTH.farRow.drop ?? 0;
    const end = -DEPTH.farRow.z1 + 100;
    const bottom = room.y1 + 400;
    const far = new Group();
    for (const p of land) {
      const front = backOf(p.kind) + 20;
      const g = art.ground(p.x1 - p.x0, Math.max(60, bottom - p.top - drop), 0, Math.max(560, end - front), p.kind, p.x0);
      g.position.set(p.x0, -(p.top + drop), -front);
      far.add(g);
    }
    out.add(mergeStatic(far));
    // Every piece's back edge is at the same depth (end), the deepest path ground being well in front of it.
    if (room.id !== 'overworld') out.add(horizonCurtain(land.map((p) => ({ x0: p.x0, x1: p.x1, top: p.top + drop })), Math.max(end, backOf('dirt') + 20 + 560), bottom));
  }

  // Small things on the ground: tufts along the front edge (characters walk just
  // behind them) and tufts and flowers scattered over the deck. One mesh per room.
  const fg = group();
  const { oval } = kit(fg);
  const greens = cave ? [0x3b2f6b, 0x4b3d86, 0x2a2350] : [0x5b9c32, 0x3f7a2c, 0x77b23c];
  const tuft = (r: Rng, x: number, y: number, z: number, k: number) => {
    for (let i = 0; i < 3; i++) oval(greens[i], x + (i - 1) * 6 * k, y + (5 + (i % 2) * 3) * k, z, 4 * k, 9 * k, 3 * k, (i - 1) * 0.5);
    if (!cave && r.next() < 0.25) oval(r.next() < 0.5 ? 0xfff3c4 : 0xf6a5c0, x, y + 15 * k, z + 1, 3.2 * k);
  };
  for (const s of floors) {
    const r = rng(37 + s.x * 13 + s.y);
    for (let x = s.x + between(r, 10, 60); x < s.x + s.w - 10; x += between(r, DEPTH.tufts.step[0], DEPTH.tufts.step[1]))
      tuft(r, x, -s.y, between(r, DEPTH.tufts.z0, DEPTH.tufts.z1), between(r, 0.8, 1.3));
    const kind = TILE_BY_ID[map.tile(Math.floor((s.x + s.w / 2) / TS), Math.floor(s.y / TS))]?.name;
    if (!cave && kind !== 'dirt') continue; // no grass on stone
    if (s.w < DEPTH.minDeck) continue;
    const depth = deckOf(s);
    const dots = Math.floor(s.w * (cave ? DEPTH.caveDots : DEPTH.deckDots) * (depth / 100));
    for (let i = 0; i < dots; i++) tuft(r, s.x + r.next() * s.w, -s.y, -20 - r.next() * (depth - 40), between(r, 0.9, 1.6));
  }
  if (fg.children.length && !art) out.add(finish(fg));
  return out;
}
