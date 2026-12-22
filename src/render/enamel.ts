import type { Graphics } from 'pixi.js';
const brass = 0xffc456,
  pool = 0x123550,
  mint = 0x72edda,
  ivory = 0xfff3cf;
export function plaque(g: Graphics, x: number, y: number, w: number, h: number) {
  g.roundRect(x, y + 4, w, h, 17).fill({ color: 0x112139, alpha: 0.75 });
  g.roundRect(x, y, w, h, 17).fill(0x12354a).stroke({ width: 2, color: 0x09213b });
  g.roundRect(x + 3, y + 3, w - 6, h - 6, 14).stroke({ width: 1.5, color: brass });
  g.roundRect(x + 6, y + 6, w - 12, h - 12, 11).fill(0x102d44);
  g.moveTo(x + 16, y + 6)
    .lineTo(x + w - 16, y + 6)
    .stroke({ width: 1, color: 0x347791 });
}
export function pearl(g: Graphics, x: number, y: number, r: number, color = mint) {
  g.circle(x, y + 1, r).fill(0x0c2138);
  g.circle(x, y, r * 0.89).fill(color);
  g.ellipse(x - r * 0.28, y - r * 0.35, r * 0.32, r * 0.18).fill({ color: 0xffffff, alpha: 0.88 });
}
// Silhouettes are drawn in a sixteen-unit square around the origin.
const silhouettes: Record<string, number[]> = {
  back: [-4, -7, 4, -7, 8, 7, 0, 4, -8, 7],
  ear: [0, -8, 6, 2, 0, 8, -6, 2],
  hat: [-8, 3, -5, 1, -4, -5, 4, -5, 5, 1, 8, 3, 8, 5, -8, 5],
  buckle: [-7, -5, 7, -5, 7, 5, -7, 5],
  strap: [-8, -2, 6, -5, 8, 1, -6, 5],
  studs: [-7, 3, -5, -5, -2, 2, 2, -7, 4, 2, 7, -4, 8, 5],
  tassels: [-2, -7, 2, -7, 3, -1, 7, 6, -6, 6, -3, 0],
  patch: [0, -8, 7, -4, 6, 4, 0, 8, -6, 4, -7, -4],
  roof: [-8, 2, 0, -6, 8, 2, 8, 4, -8, 4],
  door: [-6, 7, -6, -3, -2, -7, 2, -7, 6, -3, 6, 7],
  combs: [-8, 0, -4, -7, 4, -7, 8, 0, 4, 7, -4, 7],
  stand: [-7, -5, 7, -5, 7, -1, 4, 0, 6, 7, 2, 7, 0, 2, -3, 7, -6, 7, -4, 0, -7, -1],
  smoker: [-7, 6, -7, -3, -3, -6, 1, -3, 7, -7, 5, 1, 2, 6],
  barrel: [-7, 5, -7, -1, 4, -5, 4, -7, 7, -7, 7, 3, 4, 3, 4, 1],
  fuse: [-7, 6, -3, -3, 2, -1, 5, -7, 7, -4, 3, 3, -2, 1, -4, 7],
  carriage: [-8, -4, 8, -4, 5, 2, 5, 6, 1, 6, 0, 2, -4, 6, -7, 6, -5, 1],
  flag: [-6, 8, -6, -7, 7, -7, 4, -3, 7, 1, -4, 1, -4, 8],
  hotshot: [0, -8, 6, -1, 6, 4, 0, 8, -6, 4, -6, -3, -3, 0],
  deck: [-8, -4, 8, -4, 6, 4, -5, 4],
  through: [-3, -7, 3, -7, 3, 0, 8, 0, 0, 8, -8, 0, -3, 0],
  crack: [1, -8, 7, -8, 2, -1, 6, -1, -5, 8, -2, 2, -7, 2],
  sealegs: [-8, 1, -4, -3, 0, 1, 4, -3, 8, 1, 8, 5, 4, 2, 0, 6, -4, 2, -8, 6],
  call: [-7, 0, 0, -7, 0, -3, 7, -3, 7, 3, 0, 3, 0, 7],
  spikes: [0, -8, 2, -3, 8, -4, 4, 1, 7, 7, 0, 4, -7, 7, -4, 1, -8, -4, -2, -3],
  chest: [-8, -3, -5, -6, 5, -6, 8, -3, 8, 6, -8, 6],
  key: [-6, -4, -2, -4, -2, -1, 7, -1, 7, 4, 4, 4, 4, 1, -2, 1, -2, 4, -6, 4],
  beelift: [-8, 5, -5, -1, 8, -8, 6, -3, 0, 1, 5, 0, 2, 4, -3, 6],
  queen: [-8, -5, -3, -1, 0, -7, 3, -1, 8, -5, 6, 5, -6, 5],
  honeynet: [-8, -5, -4, -3, 0, -5, 4, -3, 8, -5, 6, 5, 0, 8, -6, 5],
  growinghive: [-8, 5, -7, -1, -5, -5, -2, -7, 2, -7, 5, -5, 7, -1, 8, 5],
  mobilehive: [-8, -3, 1, -3, 1, -7, 9, 0, 1, 7, 1, 3, -8, 3],
  vigilant: [-9, 0, -5, -4, 0, -6, 5, -4, 9, 0, 5, 4, 0, 6, -5, 4],
  venom: [0, -8, 6, 1, 6, 5, 2, 8, -3, 7, -6, 4, -5, 0],
  divebomb: [-7, -7, 3, -3, 6, 6, -4, 2, -4, -1, -8, -3, -3, -3],
  jelly: [-5, -7, 5, -7, 5, -5, 3, -5, 3, -3, 6, -1, 6, 6, 4, 8, -4, 8, -6, 6, -6, -1, -3, -3, -3, -5, -5, -5],
  bumble: [-9, 1, -3, -5, -3, -2, 1, -2, 4, -4, 6, -7, 7, -3, 4, 1, 0, 3, -3, 3, -3, 6],
  forthehive: [0, -9, 3, -4, 8, -5, 5, 0, 8, 4, 3, 4, -3, 9, -2, 4, -8, 5, -5, 0, -7, -5, -2, -4],
};
const beeColors: Record<string, number> = {
  beelift: ivory, queen: brass, honeynet: brass, growinghive: brass, mobilehive: brass, vigilant: ivory,
  venom: 0xa9de68, divebomb: 0xff9a59, jelly: 0xffb64f, hiveswarm: brass, bumble: brass, forthehive: 0xff9462,
};
export function icon(g: Graphics, label: string, x: number, y: number) {
  const name =
    label
      .toLowerCase()
      .replace(/keys/g, 'key')
      .split(/[^a-z]+/)
      .find((w) => w in silhouettes || w in beeColors || ['cape', 'earring', 'wheels', 'whirlwind', 'shadowbox', 'heel', 'bigstar', 'starpower', 'dashgrab', 'pogo', 'unlimited', 'ringout', 'double', 'grape', 'shadow', 'roll', 'belly', 'wrought'].includes(w)) ||
    '';
  const key = ({ cape: 'back', earring: 'ear' } as Record<string, string>)[name] || name;
  const color = /wooden/i.test(label) ? 0xdb9154 : /grand|gold/i.test(label) ? brass : /fine|silver/i.test(label) ? ivory : mint;
  g.circle(x, y, 11).fill(pool).stroke({ width: 1, color: 0x417180 });
  if (key === 'bigstar' || key === 'starpower') {
    if (key === 'bigstar') g.star(x, y, 5, 9, 4).fill(brass);
    else for (const dx of [-5, 0, 5]) g.star(x + dx, y + (dx ? 3 : -4), 5, 4, 2).fill(brass);
    return;
  }
  if (key === 'whirlwind') {
    for (let i = 0; i < 3; i++) g.ellipse(x, y - 5 + i * 5, 8 - i * 2, 2).stroke({ width: 1.5, color });
    return;
  }
  if (key === 'shadowbox') {
    pearl(g, x - 3, y - 2, 6, 0x8756cc);
    pearl(g, x + 3, y + 2, 5, ivory);
    return;
  }
  if (key === 'heel') {
    g.moveTo(x - 6, y - 3).lineTo(x, y + 4).lineTo(x + 6, y - 3).stroke({ width: 3, color });
    return;
  }
  if (key === 'dashgrab') {
    g.moveTo(x - 9, y - 3).lineTo(x, y - 3).moveTo(x - 7, y + 2).lineTo(x, y + 2).stroke({ width: 2, color });
    pearl(g, x + 4, y, 5, brass);
    return;
  }
  if (key === 'pogo') {
    g.moveTo(x - 6, y - 5).lineTo(x, y + 5).lineTo(x + 6, y - 5).stroke({ width: 2, color });
    g.moveTo(x - 6, y + 7).lineTo(x + 6, y + 7).stroke({ width: 2, color: brass });
    return;
  }
  if (key === 'unlimited') {
    g.poly([x - 8, y + 2, x - 4, y - 6, x + 3, y - 7, x + 8, y + 1, x + 4, y + 6, x - 5, y + 6]).fill(color);
    g.moveTo(x - 3, y - 5).lineTo(x + 1, y - 1).lineTo(x - 2, y + 3).stroke({ width: 2, color: pool });
    return;
  }
  if (key === 'ringout') {
    g.moveTo(x - 6, y - 5).lineTo(x + 2, y - 5).quadraticCurveTo(x + 10, y, x + 2, y + 4)
      .lineTo(x - 5, y + 4).stroke({ width: 2, color });
    g.poly([x - 8, y + 4, x - 2, y, x - 2, y + 8]).fill(brass);
    return;
  }
  if (key === 'double') {
    pearl(g, x - 4, y - 2, 4, color);
    pearl(g, x + 4, y + 2, 4, brass);
    return;
  }
  if (key === 'grape' || key === 'hiveswarm') {
    for (const [u, v] of [
      [0, -4],
      [-4, 3],
      [4, 3],
    ])
      pearl(g, x + u, y + v, 4, beeColors[key] ?? color);
    return;
  }
  if (silhouettes[key]) {
    g.poly(silhouettes[key].map((p, i) => p + (i % 2 ? y : x))).fill(beeColors[key] ?? color);
    if (['buckle', 'combs', 'door', 'patch', 'chest', 'vigilant'].includes(key)) g.circle(x, y, 3).fill(pool);
    if (key === 'honeynet') for (const dx of [-3, 2]) {
      g.moveTo(x + dx - 2, y - 3).lineTo(x + dx + 2, y + 5)
        .moveTo(x + dx + 2, y - 3).lineTo(x + dx - 2, y + 5).stroke({ width: 1, color: pool });
    }
    if (key === 'growinghive') g.moveTo(x - 3, y).lineTo(x + 3, y).moveTo(x, y - 3).lineTo(x, y + 3).stroke({ width: 2, color: pool });
  } else {
    pearl(g, x, y, 7, key === 'shadow' ? 0xb780ff : color);
    if (key === 'wheels' || key === 'roll') g.circle(x, y, 3).fill(pool);
    if (key === 'wrought' || key === 'belly') g.roundRect(x - 7, y - 1, 14, key === 'belly' ? 5 : 2, 1).fill(brass);
  }
}
