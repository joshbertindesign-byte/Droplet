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
export const beasts = 'zombie big brute shieldbearer corpse golem quarry bat brood swift boss bee'.split(' ');
export const goods =
  'shield cannon ball hot shadow grape spiked hive boulder crate barrel sack token crystal heart feather key0 key1 key2 chest0 chest1 chest2 pickup0 pickup1 pickup2 attachment hat equipment mound sprout rare'.split(
    ' ',
  );
export function build(name) {
  const m = group(),
    { oval, box, pot, line, ring, sprig, bloom, drop, gem } = kit(m);
  const sides = [-1, 1],
    tier = [0xcd803f, 0xb9d8ed, gold][+name.slice(-1)],
    purple = 0xab5afe;
  if (['zombie', 'big', 'brute', 'shieldbearer', 'corpse'].includes(name)) {
    const c = { zombie: 0x88c151, big: 0xdfb534, brute: 0xdb6336, shieldbearer: 0x38aca9, corpse: 0x8e9074 }[name];
    oval(c, 0, 23, 0, 26, 23, 23);
    oval(c, -5, 38, -2, 19, 19, 16, -0.3);
    pot(c, -13, 51, -2, 1, 13, 25, 0.67);
    sprig(-19, 56, 0, 0.66, leaf);
    for (let s of sides) {
      oval(ink, s * 9, 29, 21, 6, 7, 3);
      oval(name === 'corpse' ? slate : cream, s * 9, 28, 24, 3, 4, 2);
      box(leaf, s * 10, 36, 24, 15, 4, 4, 0.32 * s);
      oval(c, s * 26, 15, 8, 7, 8, 7);
    }
    box(ink, 0, 14, 22, 18, 7, 3, 0.12);
    box(white, -4, 16, 25, 5, 5, 2);
    for (let i = 0; i < 3; i++) oval(leaf, -16 + i * 3, 16 - i * 4, 19, 2);
    if (name === 'brute')
      for (let s of sides) {
        const fist = joint(m, 'hand' + s, s * 27, 18, 10),
          hand = kit(fist);
        hand.box(bark, 0, 0, 0, 20, 20, 20, 0.1 * s, 6);
        hand.gem(gold, 0, 2, 11, 5);
        finish(fist);
      }
    if (name === 'shieldbearer') {
      oval(slate, 0, 43, 0, 26, 16, 22);
      box(ink, 0, 40, 20, 48, 6, 7);
      gem(blue, 0, 45, 24, 6, 9);
    }
    if (name === 'big') for (let i = 0; i < 4; i++) oval(bark, -9 - i * 3, 47 + i * 3, 11, 6, 3, 4, -0.6);
  } else if (name === 'golem' || name === 'quarry') {
    const c = name === 'quarry' ? 0x59476d : 0x7882a0,
      e = name === 'quarry' ? 0xff6a35 : blue;
    box(ink, 0, 70, 0, 91, 118, 70, 0, 24);
    for (let s of sides) {
      box(c, s * 28, 51, 5, 54, 87, 76, s * 0.13, 16);
      box(c, s * 28, 110, 5, 62, 53, 74, s * 0.22, 13);
      box(ink, s * 19, 91, 45, 38, 19, 7, s * 0.22);
      box(gold, s * 19, 91, 50, 25, 9, 5, s * 0.22);
      const fist = joint(m, 'fist' + s, s * 78, 38, 14),
        k = kit(fist);
      k.box(c, 0, 0, 0, 61, 63, 60, 0, 16);
      for (let j = -1; j <= 1; j++) k.box(slate, j * 17, 0, 29, 15, 40, 12, 0, 6);
      k.box(ink, 0, 20, 2, 65, 10, 59);
      k.gem(e, 0, 20, 36, 8);
      finish(fist);
    }
    for (let j = -2; j <= 2; j++) gem(e, j * 15, 133, 0, 13, 32 - 7 * Math.abs(j), -j * 0.27);
    gem(ink, 0, 43, 51, 21, 28);
    gem(e, 0, 43, 56, 14, 20);
    sprig(-38, 133, 16, 1.2);
    box(ink, 0, 68, 45, 27, 5, 6);
    oval(green, -19, 131, 15, 29, 10, 20);
  } else if (['bat', 'brood', 'swift', 'boss'].includes(name)) {
    const boss = name === 'boss',
      c = { bat: 0x6237ad, swift: 0xda2452, brood: 0x332455, boss: 0x422263 }[name];
    for (let s of sides) {
      let wing = joint(m, 'wing' + s, s * 6, 1, 0),
        k = kit(wing);
      for (let i = 0; i < 3; i++) {
        k.oval(i === 1 ? c : 0x8b3d9a, s * (5 + 6 * i), 2 + i * 2, 0, 5, 8 - i, 2, -s * 0.6);
        k.gem(c, s * (3 + 6 * i), i * 3 - 2, 1, 3, 7, -s * 0.48);
      }
      k.line(c, 1.85, [0, 0, 1], [s * 10, 10, 1], [s * 23, 12, 1]);
      finish(wing);
      pot(c, s * 6, 11, 0, 0.2, 5, 13, -s * 0.35);
    }
    oval(c, 0, 0, 0, 10, 12, 9);
    for (let s of sides) {
      oval(ink, s * 4, 3, 8, 3.6, 4, 2);
      oval(boss || name === 'swift' ? red : gold, s * 4, 3, 10, 2.4, 2.5, 1.4);
      pot(white, s * 3, -5, 9, 1.6, 0, 4);
      if (boss || name === 'brood') gem(gold, s * 5, 13, 4, 3, 5, -s * 0.35);
    }
    if (boss) {
      box(gold, 0, 12, 5, 15, 3, 5);
      gem(purple, 0, 16, 7, 4, 7);
      gem(gold, 0, -8, 7, 3, 5);
    }
  } else if (name === 'bee') {
    oval(gold, 0, 0, 0, 20, 15, 14);
    for (let x of [-11, -2]) oval(ink, x, 0, 0, 4, 15, 14.5);
    oval(gold, 11, 1, 3, 12, 13, 13);
    oval(ink, 16, 3, 15, 3, 5, 2);
    pot(ink, -23, 0, 0, 0, 5, 11, PI / 2);
    for (let s of sides) {
      const w = joint(m, 'wing' + s, -2, 10, s * 4);
      kit(w).oval(0xc4ffff, 0, 9, 0, 7, 14, 3, s * 0.56);
      finish(w);
    }
  } else if (name === 'shield') {
    box(ink, 0, 0, 0, 24, 66, 15, 0, 7);
    box(0x8eb4ce, 0, 0, 7, 20, 60, 8);
    for (let s of sides) box(slate, 0, s * 17, 11, 24, 5, 5);
    gem(gold, 0, 0, 13, 9, 14);
  } else if (name === 'cannon') {
    pot(ink, 17, 0, 0, 11, 15, 68, -PI / 2);
    oval(ink, -14, 0, 0, 14);
    for (let i of [-7, 34, 50]) pot(gold, i, 0, 0, 14, 14, 5, -PI / 2);
    oval(0x100c24, 53, 0, 0, 3, 11, 11);
    line(bark, 2, [-17, 10, 0], [-24, 21, 0], [-32, 20, 0]);
    gem(red, -33, 20, 0, 4);
    ring(wood, -6, -8, 16, 10, 4);
    oval(gold, -6, -8, 18, 6);
  } else if (['ball', 'hot', 'shadow', 'grape', 'spiked', 'boulder'].includes(name)) {
    oval({ hot: red, grape: 0x596887, shadow: 0x61299b, boulder: 0x7d7496 }[name] || ink, 0, 0, 0, 19);
    oval(white, -6, 8, 15, 4, 2, 2, 0.45);
    if (name === 'spiked')
      for (let i = 0; i < 8; i++) gem(cream, cos((i * PI) / 4) * 19, sin((i * PI) / 4) * 19, 0, 5, 9, (i * PI) / 4 + PI / 2);
    if (name === 'hot') ring(gold, 0, 0, 14, 11, 2);
  } else if (name === 'hive') {
    for (let i = 0; i < 6; i++) oval(i % 2 ? gold : 0xed821a, 0, 8 + i * 9, 0, 34 - i * i * 0.77, 10, 26 - i * i * 0.52);
    oval(ink, 0, 16, 27, 10, 12, 4);
    bloom(-14, 48, 18, 6);
  } else if (name === 'crate' || name === 'barrel') {
    if (name === 'crate') {
      box(bark, 0, 20, 0, 40, 40, 39);
      for (let j = 0; j < 4; j++) box(wood, 0, j * 9 + 6, 19, 36, 8, 5);
      for (let s of sides) box(0xe79943, 0, 20, 23, 6, 48, 5, s * 0.79);
      sprig(0, 13, 26, 0.58);
    } else {
      oval(wood, 0, 22, 0, 21, 27, 21);
      for (let y of [7, 35]) ring(slate, 0, y, 0, 18, 3, true);
      ring(gold, 0, 42, 0, 15, 2, true);
      oval(blue, 0, 42, 0, 14, 2, 14);
      drop(0, 18, 20, 5);
    }
  } else if (name === 'sack') {
    oval(0xed9441, 0, 13, 0, 16, 14, 13);
    pot(wood, 0, 27, 0, 11, 5, 10);
    ring(red, 0, 23, 0, 8, 2, true);
    sprig(0, 7, 13, 0.5);
  } else if (name.startsWith('chest')) {
    box(wood, 0, 13, 0, 45, 25, 27);
    box(tier, 0, 25, 0, 48, 15, 30, 0, 6);
    for (let s of sides) box(tier, s * 18, 16, 15, 6, 32, 6);
    box(bark, 0, 18, 16, 45, 3, 3);
    box(ink, 0, 18, 19, 12, 12, 5);
    gem(gold, 0, 18, 22, 4);
  } else if (name.startsWith('key')) {
    ring(tier, -7, 0, 0, 6, 2.7);
    box(tier, 7, 0, 0, 17, 5, 5);
    for (let x of [7, 14]) box(tier, x, -3, 0, 4, 8, 4);
  } else if (name === 'heart') {
    for (let s of sides) oval(0x58d6b0, s * 6, 0, 0, 8, 16, 7, -s * 0.58);
    oval(white, -8, 7, 6, 3);
  } else if (name === 'feather') {
    for (let i = 0; i < 6; i++) for (let s of sides) oval(i % 2 ? purple : 0xffaaff, s * 4 + i * 2 - 6, i * 5 - 12, 0, 4, 8, 3, -s * 0.68);
    line(cream, 1.5, [-8, -20, 4], [-2, 0, 4], [8, 18, 4]);
  } else if (name === 'rare' || name === 'sprout' || name === 'mound') {
    oval(name === 'rare' ? slate : wood, 0, 4, 0, 33, name === 'sprout' ? 6 : 20, 16);
    sprig(0, name === 'sprout' ? 9 : 22, 0, 0.65);
    if (name === 'mound') {
      for (let j = -2; j <= 2; j++) oval(j % 2 ? bark : 0xb96328, j * 13, 7 + 5 * Math.cos(j), 12, 10, 9, 6);
      line(bark, 2, [-23, 7, 16], [-9, 17, 18], [2, 11, 19], [14, 17, 18]);
    }
    if (name === 'rare') for (let s of sides) gem(purple, s * 20, 16, 0, 7, 14, -s * 0.44);
  } else if (name.startsWith('pickup')) drop(0, 6, 0, 6, [0xeef7ff, blue, purple][+name.slice(-1)]);
  else if (name === 'attachment') {
    ring(gold, 0, 10, 0, 7, 3);
    gem(red, 0, 10, 0, 4);
  } else if (name === 'hat') {
    oval(purple, 0, 11, 0, 9, 9, 9);
    oval(gold, 0, 5, 0, 14, 3, 12);
  } else if (name === 'equipment') {
    box(leaf, 0, 10, 0, 16, 21, 6, 0.16);
    sprig(0, 6, 5, 0.55);
  } else {
    gem(name === 'token' ? purple : blue, 0, 0, 0, 13, 19);
    gem(white, -3, 4, 8, 4, 8);
  }
  return finish(m);
}
