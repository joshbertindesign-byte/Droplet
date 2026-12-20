import {
  group,
  kit,
  finish,
  gold,
  wood,
  bark,
  cream,
  green,
  leaf,
  lime,
  blue,
  slate,
  red,
  white,
  ink,
  PI,
  cos,
  sin,
  joint,
} from './tools.js';
export const town =
  'house house2 house3 tree fountain lamp sign post tent tent2 fire tower flag rock stal cryst bank bench door sealed cavedoor pedestal altar burrow rubble'.split(
    ' ',
  );
export function village(name) {
  const m = group(),
    { oval, box, pot, line, ring, sprig, bloom, drop, gem } = kit(m);
  const sides = [-1, 1];
  function reed(x, y, h, z = 0) {
    pot(wood, x, y + h / 2, z, 3, 5, h);
    for (let i = 0; i < h; i += 28) pot(gold, x, y + i + 3, z, 5, 5, 3);
  }
  function porthole(x, y, z, r) {
    oval(ink, x, y, z, r + 4, r + 4, 5);
    ring(gold, x, y, z + 4, r, 2);
    oval(cream, x, y, z + 5, r - 1, r - 1, 2);
    for (let i = 0; i < 2; i++) box(wood, x, y, z + 7, 2, 2 * r, 2, (i * PI) / 2);
  }
  if (name.startsWith('house')) {
    const i = ['house', 'house2', 'house3'].indexOf(name),
      c = [0x0b956f, 0x1b8fb2, 0xd94a35][i],
      edge = [lime, 0x53ead7, gold][i];
    // Hollow seed hull, scalloped leaf catchment, chains to two cisterns.
    pot(wood, 0, 45, -22, 76, 55, 86);
    oval([0xe7994b, 0xffca80, 0xf4a760][i], 0, 48, 0, 85, 60, 66);
    for (let j = -4; j <= 4; j++) {
      const x = j * 18,
        z = 68 * Math.sqrt(1 - (x / 90) ** 2);
      line(wood, 2, [x * 0.84, 5, z * 0.7], [x, 56, z], [x * 0.9, 103, z * 0.83]);
    }
    box(bark, 0, 28, 67, 46, 60, 10, 0, 18);
    box(c, 0, 27, 73, 36, 55, 7, 0, 16);
    ring(gold, 0, 36, 78, 8, 2);
    oval(gold, 10, 21, 78, 3);
    for (const s of sides) {
      porthole(48 * s, 54, 55, 15);
      sprig(52 * s, 4, 64, 1.25);
      bloom(s * 61, 21, 68, 5);
      line(gold, 2, [s * 91, 103, 15], [s * 91, 71, 19], [s * 87, 34, 24]);
      for (let j = 0; j < 4; j++) pot(c, s * (91 - j), 44 + j * 15, 25, 6, 2, 8);
      pot(leaf, s * 87, 14, 27, 13, 9, 25);
      ring(gold, s * 87, 27, 27, 13, 2, true);
      oval(blue, s * 87, 27, 27, 12, 2, 12);
    }
    oval(bark, 0, 95, 0, 100, 15, 80);
    for (let j = -5; j <= 5; j++) {
      let x = j * 17;
      oval(j % 2 ? c : edge, x, 96 + Math.abs(j), 32, 15, 13, 59, j * 0.043);
      line(c, 2, [x, 99, 89], [x * 0.84, 108, 65], [x * 0.65, 108, 4]);
    }
    box(c, 0, 109, 20, 201, 12, 129, 0, 6);
    box(edge, 0, 115, 20, 202, 3, 130);
    bloom(0, 89, 92, 8, cream);
  } else if (name === 'tree') {
    line(bark, 15, [-7, 1, 0], [6, 64, 0], [-6, 119, 0], [8, 170, 0]);
    for (const s of sides) {
      line(wood, 8, [s * 38, 1, 1], [s * 10, 17, 8], [s * 6, 60, 10], [s * 37, 100, 6], [s * 55, 150, 0]);
      sprig(29 * s, 4, 14, 1.4);
    }
    for (let j = 0; j < 9; j++) {
      let x = sin(j * 4) * 66,
        y = 139 + 63 * cos(j * 2.6),
        z = j * 5;
      oval(j % 2 ? leaf : green, x, y, z, 43, 33, 37);
      oval(j % 2 ? green : 0x8abe2a, x - 5, y + 14, z + 7, 37, 29, 34);
      for (let i = -2; i <= 2; i++) {
        oval([0x79be29, lime, green][(i + j + 3) % 3], x + i * 14, y + 6 - i * i * 3, z + 31, 9, 18, 6, i * 0.26 - 0.5);
        if (i === 1 && j % 2) drop(x + i * 14, y - 16, z + 32, 5);
        if (i === -1 && j % 3 === 0) bloom(x + i * 14, y + 12, z + 39, 6);
        if (i === 2 && j % 2) {
          line(leaf, 1.3, [x + 22, y + 7, z + 31], [x + 32, y - 32, z + 22], [x + 25, y - 68, z + 21]);
          for (let k = 0; k < 6; k++)
            oval(k % 2 ? green : lime, x + 29 + 5 * Math.sin(k * 3), y - 18 - k * 9, z + 25, 4, 10, 3, 0.67 * Math.cos(k * 3));
          drop(x + 25, y - 70, z + 21, 4);
        }
      }
    }
  } else if (name === 'tower') {
    for (const s of sides) line(wood, 9, [s * 36, 2, 0], [s * 15, 85, 0], [s * 35, 151, 0]);
    for (let j = 0; j < 8; j++) box(gold, 0, j * 14 + 9, 4, 40, 4, 8);
    pot(leaf, 0, 131, 0, 43, 22, 43);
    porthole(0, 133, 38, 12);
    for (let j = -3; j <= 3; j++) oval(j % 2 ? green : lime, j * 12, 161, 24, 10, 34, 11, -j * 0.29);
    ring(gold, 0, 154, 0, 41, 5, true);
    drop(0, 192, 0, 11);
  } else if (name.startsWith('tent')) {
    const c = name === 'tent' ? 0xf05633 : leaf;
    pot(c, 0, 42, 0, 3, 65, 84, 0, 9);
    for (let i = -2; i <= 2; i++)
      line(i === 0 ? cream : gold, 2, [0, 85, 0], [i * 15, 42, 26 - Math.abs(i) * 4], [i * 30, 1, 59 - Math.abs(i) * 11]);
    pot(bark, 0, 21, 55, 1, 19, 42);
    sprig(0, 83, 0, 0.88);
  } else if (name === 'fountain') {
    for (let i = 0; i < 3; i++) {
      let r = 54 - 17 * i,
        h = 8 + i * 25;
      pot(0x3c799a, 0, h, 0, r, r * 0.62, 16);
      ring(cream, 0, h + 8, 0, r, 3, true);
      oval(blue, 0, h + 9, 0, r, 3, r);
      for (let s of sides) if (i) line(blue, 3, [s * r, h + 8, 6], [s * (r + 6), h + 5, 7], [s * (r + 10), h - 17, 10]);
    }
    drop(0, 85, 0, 10);
    line(blue, 2, [0, 65, 0], [0, 73, 0], [0, 82, 0]);
    for (let s of sides) line(blue, 1.8, [s * 2, 69, 0], [s * 25, 82, 0], [s * 36, 44, 0]);
  } else if (name === 'lamp') {
    line(leaf, 4, [0, 0, 0], [-5, 90, 0], [12, 119, 0], [32, 109, 0]);
    oval(cream, 32, 94, 0, 11, 17, 11);
    pot(gold, 32, 109, 0, 3, 16, 10);
    sprig(0, 2, 5);
  } else if (name === 'fire') {
    for (let i = -2; i <= 2; i++) oval(slate, i * 12, 6, 0, 9, 7, 7);
    for (let i = -1; i <= 1; i++) {
      pot(red, i * 10, 24, 1, 0, 12, 40, -i * 0.3);
      oval(gold, i * 8, 18, 7, 7, 14, 6);
    }
  } else if (['post', 'flag', 'sign'].includes(name)) {
    reed(0, 0, name === 'flag' ? 143 : 102);
    sprig(0, 0, 4);
    if (name === 'flag') {
      oval(red, 31, 122, 0, 37, 16, 6, -0.16);
      drop(26, 122, 7, 7, cream);
      gem(gold, 0, 150, 0, 6, 10);
    } else
      for (let [x, y, w] of name === 'post'
        ? [
            [52, 86, 112],
            [54, 60, 118],
            [-44, 34, 93],
          ]
        : [[0, 80, 166]]) {
        box(bark, x, y, 3, w + 6, name === 'post' ? 25 : 36, 10, 0, 7);
        box(0xffcd74, x, y, 9, w, name === 'post' ? 21 : 29, 5);
        for (let s of sides) oval(gold, x + s * (w / 2 - 5), y, 13, 2);
      }
  } else if (name === 'bank') {
    box(cream, 0, 68, 0, 54, 17, 6);
    pot(leaf, 0, 25, 0, 39, 31, 49);
    ring(gold, 0, 48, 0, 38, 4, true);
    for (let i = -3; i <= 3; i++) oval(gold, i * 8, 49, 2, 7, 10, 6, -0.29 * i);
    ring(cream, 0, 24, 37, 15, 3);
    drop(0, 22, 40, 7, gold);
  } else if (name === 'bench') {
    box(wood, 0, 24, 0, 84, 10, 32);
    for (let s of sides) {
      reed(s * 31, 0, 24);
      sprig(s * 38, 0, 9, 0.6);
    }
    pot(slate, -7, 36, 0, 18, 10, 16);
    box(ink, -6, 45, 0, 50, 7, 19);
    box(wood, 20, 42, 14, 6, 42, 6, 0.5);
    box(gold, 11, 58, 14, 24, 12, 11, 0.5);
  } else if (name === 'door' || name === 'sealed' || name === 'cavedoor') {
    oval(ink, 0, 37, 0, 41, 58, 8);
    box(ink, 0, 22, 0, 79, 44, 12);
    for (let j = -5; j <= 5; j++) {
      let a = j * 0.31;
      oval(j % 2 ? slate : 0x72769d, 44 * sin(a), 42 + 53 * cos(a), 8, 13, 17, 13, -a);
    }
    for (let s of sides) {
      pot(slate, s * 44, 20, 7, 12, 17, 41);
      sprig(s * 43, 2, 20);
    }
    if (name === 'sealed') for (let s of sides) box(wood, 0, 37, 19, 11, 98, 8, s * 0.79);
    drop(0, 91, 22, 9, name === 'sealed' ? red : blue);
  } else if (name === 'pedestal') {
    pot(ink, 0, 19, 0, 12, 19, 36, 0, 8);
    pot(slate, 0, 6, 0, 18, 24, 10);
    pot(slate, 0, 34, 0, 24, 15, 10);
    ring(gold, 0, 38, 0, 21, 2, true);
    gem(blue, 0, 19, 17, 5, 9);
  } else if (name === 'altar') {
    pot(slate, 0, 31, 0, 57, 41, 60, 0, 7);
    box(ink, 0, 62, 22, 102, 28, 58);
    for (let s of sides) gem(0xa350f7, s * 52, 72, 7, 13, 35, -s * 0.24);
    ring(gold, 0, 42, 0, 47, 4, true);
    ring(ink, 0, 8, 0, 45, 8, true);
  } else if (name === 'stal' || name === 'cryst') {
    for (let i = -2; i <= 2; i++) {
      let h = 80 - 17 * Math.abs(i) + 8 * sin(i * 7);
      if (name === 'stal') {
        pot(i % 2 ? slate : 0x343366, i * 16, -h / 2, 0, 15, 1, h, 0, 7);
        drop(i * 16, -h, 0, 3);
      } else gem(i % 2 ? 0x6864ff : 0x27e8fb, i * 11, h * 0.33, 0, 12, h * 0.6, -i * 0.24);
    }
  } else {
    const hole = name === 'burrow';
    for (let i = -3; i <= 3; i++) oval(hole ? wood : slate, i * 11, 7, 0, 14, 10 + (i % 2 ? 7 : 0), 12, i * 0.4);
    if (hole) {
      oval(ink, 0, 10, 14, 31, 11, 7);
      sprig(-34, 10, 12);
    }
    if (name === 'rock') sprig(-16, 18, 4);
  }
  return finish(m);
}
