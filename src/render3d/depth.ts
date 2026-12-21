import { BoxGeometry, BufferAttribute, type BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, group, kit } from '../basin/tools.js';
import { village } from '../basin/village.js';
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
  haze: { near: 150, far: 2000, outdoor: 0xb8dcef, cave: 0x1c1a42 },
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

/**
 * The solid ground of one room as boxes one unit deep (z 0..1), merged into one
 * mesh: stretched in z, it becomes the ground between the activity plane and
 * the ground's front face, when that face is moved toward the camera (the
 * Activity plane setting). Columns with the same run of solid tiles are joined.
 */
export function frontGround(room: { x0: number; y0: number; x1: number; y1: number; style?: string }, map: TileMap): Mesh | undefined {
  const cave = room.style === 'cave';
  const c0 = Math.max(0, Math.floor(room.x0 / TS));
  const c1 = Math.min(map.cols, Math.ceil(room.x1 / TS));
  const r0 = Math.max(0, Math.floor(room.y0 / TS) - 2);
  const r1 = Math.min(map.rows, Math.ceil(room.y1 / TS) + 1);
  const kindOf = (c: number, r: number) => {
    if (cave) return 'rock';
    const n = TILE_BY_ID[map.tile(c, r)]?.name;
    return n === 'dirt' || n === 'rock' ? n : 'stone';
  };
  const parts: BufferGeometry[] = [];
  const box = (x0: number, x1: number, top: number, bottom: number, kind: string) => {
    const [t, s] = DEPTH.front[kind] ?? DEPTH.front.stone;
    const g = new BoxGeometry(x1 - x0, (bottom - top) * TS, 1).toNonIndexed();
    g.translate((x0 + x1) / 2, -((top + bottom) / 2) * TS, 0.5);
    const n = g.attributes.normal;
    const col = new Float32Array(n.count * 3);
    const top3 = new Color(t);
    const side3 = new Color(s);
    for (let i = 0; i < n.count; i++) (n.getY(i) > 0.5 ? top3 : side3).toArray(col, i * 3);
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    parts.push(g);
  };
  // Open boxes, by run: extended while the next column has the same run.
  let open = new Map<string, { x0: number; top: number; bottom: number; kind: string }>();
  for (let c = c0; c <= c1; c++) {
    const next = new Map<string, { x0: number; top: number; bottom: number; kind: string }>();
    if (c < c1)
      for (let r = r0; r < r1; r++) {
        if (!map.solid(c, r) || (r > r0 && map.solid(c, r - 1))) continue;
        let b = r;
        while (b < r1 && map.solid(c, b)) b++;
        const kind = kindOf(c, r);
        const key = `${r}:${b}:${kind}`;
        next.set(key, open.get(key) ?? { x0: c * TS, top: r, bottom: b, kind });
        r = b;
      }
    for (const [key, o] of open) if (!next.has(key)) box(o.x0, c * TS, o.top, o.bottom, o.kind);
    open = next;
  }
  if (!parts.length) return undefined;
  return new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
}

/**
 * Where each thing sits in depth. In the flat view z only ordered things; here
 * it's real distance, so play objects are squeezed onto the play plane (a few
 * px of depth keeps their drawing order), scenery props sit just behind the
 * path, and houses and trees further back on the deck. `spread` (the Scenery
 * depth setting) stretches or squeezes all of it.
 */
export function depthOf(z: number, spread = 1): number {
  if (z >= 0) return z * 0.04 * spread; // players, monsters, props, held things: 0..18
  if (z > -200) return (-30 - (-z - 100) * 0.3) * spread; // bank, doors, altar, burrows, hive, bench: about -30..-45
  if (z > -400) return -80 * spread; // lamps, signs, posts, the fountain
  return (-190 - (-z - 480) * 8) * spread; // houses and trees: -190 and a little beyond
}

const rng = (seed: number) => new Rng(seed >>> 0);
const protos = new Map<string, Object3D>();
const scenery = (name: string) => {
  let p = protos.get(name);
  if (!p) protos.set(name, (p = village(name)));
  return p!.clone();
};
const between = (r: Rng, a: number, b: number) => a + r.next() * (b - a);

/**
 * Everything the depth view adds for one room: the deck, background rows and
 * foreground clumps. Built once per room, merged into as few meshes as possible.
 */
export function dressRoom(room: Room, map: TileMap, tree: (() => Object3D) | undefined): Group {
  const out = new Group();
  out.name = 'dressing:' + room.id;
  const cave = room.style === 'cave';
  const floors = map.surfaces.filter((s) => s.floor && s.x + s.w > room.x0 && s.x < room.x1 && s.y > room.y0 && s.y <= room.y1);

  // The deck: each ground run's top surface carried back into the distance,
  // coloured like the ground it continues (grass, stone, cave rock).
  const parts = floors.filter((s) => s.w >= DEPTH.minDeck).map((s) => {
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
  const deckOf = (s: (typeof floors)[number]) => (cave ? DEPTH.ground.cave[2] : (DEPTH.ground[TILE_BY_ID[map.tile(Math.floor((s.x + s.w / 2) / TS), Math.floor(s.y / TS))]?.name ?? 'dirt'] ?? DEPTH.ground.dirt)[2]);
  const back = (row: typeof DEPTH.nearRow & { drop?: number }, seed: number) => {
    for (const s of wide) {
      if (!row.drop && deckOf(s) < -row.z1) continue;
      const r = rng(seed + s.x * 7 + s.y);
      for (let x = s.x + between(r, 40, 200); x < s.x + s.w - 40; x += between(r, row.step[0], row.step[1])) {
        const z = between(r, row.z0, row.z1);
        const y = s.y + (row.drop ?? 0);
        const k = between(r, 0.8, 1.25) * (row.drop ? 1.35 : 1);
        let m: Object3D;
        if (cave) m = scenery(r.next() < 0.6 ? 'stal' : 'cryst');
        else if (tree && r.next() < 0.75) m = tree();
        else m = scenery(r.next() < 0.5 ? 'rock' : 'tree');
        m.position.set(x, -y, z);
        m.scale.setScalar(k);
        if (r.next() < 0.5 && !cave) m.scale.x *= -1;
        out.add(m);
      }
    }
  };
  back(DEPTH.nearRow, 11);
  back(DEPTH.farRow, 23);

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
  if (fg.children.length) out.add(finish(fg));
  return out;
}
