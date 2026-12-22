import * as T from 'three';
import { kit, group, finish, gold, wood, bark, cream, leaf, green, lime, blue, ink, slate } from './tools.js';
import { TILE_BY_ID, TILE_TYPES, TS } from '../sim/tiles';
import { paintedLog } from './paintedLog.js';
const LOG = TILE_TYPES['|'].id;

// A whole trunk per vertical run, so bark and roots don't repeat at tile seams.
function logPost(h, seed, texture) {
  const m = group();
  const { ring, sprig } = kit(m);
  const side = seed % 2 ? 1 : -1;
  const x = TS / 2;
  const trunk = paintedLog(h, seed, texture);
  trunk.position.x = x;
  m.add(trunk);
  for (const y of [-12, -17]) ring(0xe8a74f, x, y, 0, 20, 2, true);
  sprig(x + side * 13, -13, 17, 0.75);
  sprig(x - side * 12, -h, 20, 1.1, leaf);
  return finish(m);
}
const soilMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
export function tile(name, top, seed, depth) {
  const m = group(),
    { box, oval, line, gem, bloom, sprig, pot } = kit(m);
  const dirt = name === 'dirt',
    rock = name === 'rock';
  const [a, b, c] = dirt
    ? [
        [0x974628, 0xaa5530, 0xe28144],
        [0x71322a, 0x8a402c, 0xbb6338],
        [0x552534, 0x692c32, 0x804033],
        [0x411e30, 0x532637, 0x6a3639],
      ][depth]
    : rock
      ? [0x211b48, 0x373068, 0x514780]
      : [0x354362, 0x546885, 0x8296a8];
  if (dirt) {
    // Continue the same sediment contour across neighboring tile edges.
    const colors = [0xac562a, 0x793128, 0x552336, 0x38182e, 0x30142b];
    const geom = new T.PlaneGeometry(40.2, 40.2, 6, 5);
    const values = [],
      pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i) / 40 + 0.5,
        v = 0.5 - pos.getY(i) / 40;
      const drift = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * Math.sin(seed + u * 2) * 0.29;
      const fade = Math.max(0, Math.min(1, v + drift));
      const col = new T.Color(colors[depth]).lerp(new T.Color(colors[depth + 1]), fade);
      values.push(...col.toArray());
    }
    geom.setAttribute('color', new T.Float32BufferAttribute(values, 3));
    const soil = new T.Mesh(geom, soilMat);
    soil.position.set(20, -20, 5);
    m.add(soil);
  } else box(a, 20, -20, -4, 40.2, 40.2, 20, 0, 0);
  if (name === 'gate') {
    for (let x of [9, 31]) {
      box(leaf, x, -20, 9, 12, 41, 14);
      box(gold, x, -17, 16, 15, 6, 6);
      gem(blue, x, -18, 21, 5, 10);
    }
    box(wood, 20, -32, 11, 42, 7, 10);
  } else {
    const q = seed * 2.39;
    for (let i = 0; i < (dirt ? (seed % 3) + 1 : 3); i++) {
      let x = 20 + 12 * Math.cos(q + i * 2.1),
        y = -20 + 11 * Math.sin(q + i * 2.1);
      if (dirt) oval(i === 0 && seed % 3 ? c : b, x, y, 7, 3 + (seed % 7), 2 + i, 3, Math.sin(q) * 0.48);
      else box(i === seed % 3 ? c : b, x, y, 7, 16 + ((seed + i) % 11), 14 + 3 * (i % 2), 9, 0.14 * Math.sin(2 * i + seed), 6);
    }
    if (dirt && depth === 2 && seed === 6) {
      oval(0x39162a, 18, -22, 11, 16, 11, 3, 0.28);
      for (let i = -1; i <= 1; i++) gem(i === 0 ? 0x208791 : 0x27697b, 18 + i * 6, -23, 15, 4, i === 0 ? 10 : 7, -i * 0.48);
    }
    if (top && dirt && seed % 3 === 1) {
      let h = 27 + seed * 3;
      line(bark, 2, [12, 0, 13], [14, -16, 14], [6, -h * 0.7, 14], [17, -h, 14]);
      line(wood, 1.4, [12, -4, 14], [16, -15, 14], [30, -23, 14], [32, -34, 14]);
      for (let i = 0; i < 4; i++) oval(i % 2 ? green : leaf, 10 + 4 * Math.sin(i * 2), -10 - i * 5, 17, 5, 3, 2, 0.6 * i);
    }
    if (top) {
      box(dirt ? leaf : c, 20, -6, 14, 41, 13, 10);
      for (let j = 0; j < 4; j++) oval(dirt ? (j % 2 ? green : 0x8fc926) : b, 5 + 10 * j, -4, 18, 7, 6 + ((seed + j) % 5), 5);
      box(dirt ? lime : rock ? 0x6c77ab : 0x9fbccc, 20, -2, 19, 41, 5, 8);
      if (dirt) {
        sprig(6 + seed * 2, 0, 17, 0.43);
        if (seed % 4 === 2) bloom(21, 5, 22, 3);
      } else if (seed === 3) gem(blue, 23, -13, 23, 4, 7);
    }
  }
  return finish(m);
}
export function ledge(w, island) {
  const m = group(),
    { box, oval, pot, line, sprig, bloom } = kit(m);
  if (island) {
    for (let j = 0; j < 9; j++) {
      let f = j / 8;
      oval(j % 2 ? wood : bark, w * (0.08 + 0.84 * f), -9 - 14 * Math.sin(Math.PI * f), 0, w * 0.096, 8 + 15 * Math.sin(Math.PI * f), 9);
    }
    for (let i = 3; i < w; i += 12) oval(i % 24 === 3 ? green : leaf, i, -10, 11, 10, 10, 6);
    line(bark, 2, [w * 0.14, -9, 10], [w * 0.32, -29, 10], [w * 0.68, -31, 10], [w * 0.74, -43, 10]);
    for (let i = 0; i < 5; i++) oval(i % 2 ? lime : green, w * 0.24 + i * 5, -18 - i * 5, 14, 5, 3, 3, i % 2 ? 0.4 : -0.7);
    box(lime, w / 2, -4, 15, w, 9, 11);
    sprig(w * 0.8, 0, 7, 0.74);
    bloom(w * 0.15, 4, 7, 4);
  } else {
    box(bark, w / 2, -8, 0, w, 15, 20);
    for (let i = 0; i < 3; i++) box([0xe8ad48, wood, 0xad5923][i], w / 2, -2 - i * 5, 12, w, 5, 6);
    for (let i = 9; i < w; i += 38) {
      box(leaf, i, -8, 14, 8, 17, 6, 0.1);
      box(gold, i, -8, 17, 3, 16, 3, 0.1);
    }
    sprig(w - 12, -11, 9, 0.54);
  }
  return finish(m);
}
/**
 * Place the terrain pieces in a rectangle. `opts.solids(name)` (optional) says
 * which solid tiles to draw, by tile name (others are drawn by something else,
 * such as the perspective view's painted ground); `opts.ledges === false`
 * leaves the one-way ledges out (drawn by the platform kit).
 */
export function ground(map, place, x, y, w, h, opts = {}) {
  const first = Math.max(0, Math.floor(y / TS) - 1);
  for (let r = first; r < Math.min(map.rows, (y + h) / TS + 1); r++)
    for (let c = Math.max(0, Math.floor(x / TS) - 1); c < Math.min(map.cols, (x + w) / TS + 1); c++) {
      if (!map.solid(c, r)) continue;
      if (opts.solids && !opts.solids(TILE_BY_ID[map.tile(c, r)]?.name)) continue;
      let key = TILE_BY_ID[map.tile(c, r)]?.name;
      if (key === 'log') {
        // A card or viewport can begin halfway down a post.
        if (r !== first && map.tile(c, r - 1) === LOG) continue;
        let start = r, end = r + 1;
        while (map.tile(c, start - 1) === LOG) start--;
        while (map.tile(c, end) === LOG) end++;
        const height = (end - start) * TS;
        const seed = c % 3;
        place('log:' + height + ':' + seed + ':' + !!opts.bark, () => logPost(height, seed, opts.bark), c * TS, start * TS, -210);
        continue;
      }
      if (key === 'spike') {
        let j = r;
        while (j < map.rows && TILE_BY_ID[map.tile(c, j)]?.name === 'spike') j++;
        key = TILE_BY_ID[map.tile(c, j)]?.name || 'stone';
      }
      const top = !map.solid(c, r - 1) || map.tile(c, r - 1) === LOG,
        seed = Math.floor(43758 * Math.abs(Math.sin(c * 49 + r * 81))) % 12;
      let depth = 0;
      while (depth < 3 && map.solid(c, r - depth - 1) && map.tile(c, r - depth - 1) !== LOG) depth++;
      place('tile' + key + ':' + depth + ':' + seed, () => tile(key, top, seed, depth), c * TS, r * TS, -280);
    }
  if (opts.ledges !== false)
    for (const p of map.ledges)
      if (p.style === 'island' && p.x + p.w > x - 30 && p.x < x + w + 30 && p.y > y - 60 && p.y < y + h + 40)
        place('ledge' + p.w + p.style, () => ledge(p.w, p.style === 'island'), p.x, p.y, -210);
}
