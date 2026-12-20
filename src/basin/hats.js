import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function millinery(hero, bones, luchador) {
  const neutral = bones.Body.quaternion.clone();
  const mount = new T.Group();
  hero.add(mount);
  const navy = 0x262054,
    gold = 0xffb827,
    red = 0xe72543,
    cream = 0xfff2cd,
    blue = 0x2576f6;
  const { sin, cos, PI } = Math;
  const gear = [],
    V = (...args) => new T.Vector3(...args);
  let current;
  function start(name) {
    current = new T.Group();
    current.name = name;
    mount.add(current);
    gear.push(current);
  }
  function put(geo, c, x = 0, y = 0, z = 0) {
    let obj = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, roughness: 0.49, side: T.DoubleSide }));
    current.add(obj);
    obj.position.set(x, y, z);
    return obj;
  }
  function bead(c, x, y, z, w, h = w, d = w) {
    let o = put(new T.SphereGeometry(1, 24, 14), c, x, y, z);
    o.scale.set(w, h, d);
    return o;
  }
  function lathe(c, points) {
    return put(
      new T.LatheGeometry(
        points.map(([r, h]) => new T.Vector2(r, h)),
        56,
      ),
      c,
    );
  }
  function rim(c, y, r, width) {
    put(new T.TorusGeometry(r, width, 8, 56), c, 0, y).rotation.x = PI / 2;
  }
  function cord(c, points, r, loop = false) {
    put(new T.TubeGeometry(new T.CatmullRomCurve3(points, loop), loop ? 80 : 20, r, 8, loop), c);
  }
  start('Captain');
  bead(navy, 0, 0.26, 0, 0.86, 0.64, 0.83);
  rim(red, 0.08, 0.785, 0.106);
  function brim(t, u) {
    let a = cos(3 * t),
      r = 0.71 + (0.54 + 0.12 * a) * u;
    return V(r * sin(t), 0.11 + u * u * (0.43 + 0.29 * a), r * cos(t));
  }
  const v = [],
    f = [],
    edge = [];
  for (let i = 0; i < 96; i++) {
    let t = (i * PI) / 48;
    edge.push(brim(t, 1));
    for (let j = 0; j <= 10; j++) {
      v.push(...brim(t, j / 10).toArray());
      if (j) {
        let a = i * 11 + j,
          b = ((i + 1) % 96) * 11 + j;
        f.push(a - 1, a, b, b, b - 1, a - 1);
      }
    }
  }
  let g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setIndex(f);
  g.computeVertexNormals();
  put(g, navy);
  cord(gold, edge, 0.049, true);
  bead(cream, 0, 0.56, 1.27, 0.169, 0.152, 0.095);
  bead(cream, 0, 0.437, 1.22, 0.109, 0.088, 0.063);
  for (let s of [-1, 1]) bead(navy, 0.066 * s, 0.564, 1.354, 0.039, 0.054, 0.021);
  // curled feather
  for (let i = 0; i < 9; i++) {
    let u = i / 8;
    bead(i % 2 ? 0x12bcd8 : 0x46e3fa, -0.55 - 0.85 * u, 0.55 + 0.8 * u - 0.26 * u * u, 0, 0.105, 0.24 - 0.105 * u, 0.065).rotation.z =
      0.22 + u * 0.92;
  }
  cord(cream, [V(-0.59, 0.43, 0.08), V(-0.93, 0.86, 0.08), V(-1.44, 1.11, 0.08)], 0.018);
  start('Sunflower');
  lathe(0xf4a033, [
    [0, 0.11],
    [0.65, 0.085],
    [1.27, -0.035],
    [1.34, 0.006],
    [1.26, 0.064],
    [0.79, 0.192],
    [0.715, 0.55],
    [0.55, 0.702],
    [0.3, 0.765],
    [0, 0.77],
  ]);
  rim(0xffda64, 0.014, 1.293, 0.05);
  for (let j = 0; j < 5; j++) rim(0xffc653, 0.065 + 0.022 * j, 1.227 - 0.083 * j, 0.014);
  lathe(red, [
    [0.79, 0.177],
    [0.802, 0.2],
    [0.774, 0.36],
    [0.74, 0.37],
  ]);
  for (let i = 0; i < 8; i++) {
    let a = (i * PI) / 4;
    bead(cream, -0.39 + 0.158 * sin(a), 0.337 + 0.158 * cos(a), 0.703, 0.072, 0.145, 0.052).rotation.z = -a;
  }
  bead(0xffb300, -0.39, 0.337, 0.768, 0.127, 0.13, 0.065);
  for (let s of [-1, 1]) {
    cord(navy, [V(0.28 * s, 0.68, 0), V(0.46 * s, 0.96, 0), V(0.62 * s, 1, 0.04)], 0.035);
    bead(gold, 0.62 * s, 1, 0.04, 0.12);
  }
  start('Bare');
  for (let group of gear) {
    let batches = new Map();
    for (let o of [...group.children])
      if (o.isMesh) {
        o.updateMatrix();
        let key = o.material.color.getHex();
        if (!batches.has(key)) batches.set(key, []);
        let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        geo.deleteAttribute('uv');
        geo.applyMatrix4(o.matrix);
        batches.get(key).push(geo);
        group.remove(o);
      }
    for (let [c, gs] of batches)
      group.add(new T.Mesh(mergeGeometries(gs), new T.MeshStandardMaterial({ color: c, roughness: 0.48, side: T.DoubleSide })));
  }
  const bare = gear.at(-1);
  gear.push(luchador);
  let index = gear.length - 1,
    angle = 0,
    speed = 0,
    lift = 0,
    vertical = 0,
    oldV = 0,
    spin = 0,
    nod = 0;
  function select(d) {
    index = (index + d + gear.length) % gear.length;
    gear.forEach((o, i) => (o.visible = i === index));
  }
  function reset() {
    angle = speed = lift = vertical = oldV = spin = nod = 0;
  }
  function step(p, face, time) {
    let accel = (p.vx - oldV) * face;
    oldV = p.vx;
    let target = 0.042 * Math.sin(time * 2.85) + 0.045 * Math.sin(time * 12) * Math.min(1, Math.abs(p.vx) / 216) + 0.00012 * p.vy;
    nod += (target - nod) * 0.21;
    speed = (speed + (0.52 * nod - angle) * 0.105 + accel * 0.00019) * 0.78;
    angle = T.MathUtils.clamp(angle + speed, -0.155, 0.155);
    vertical = (vertical - lift * 0.14 + Math.min(650, p.impact || 0) * 0.000117) * 0.77;
    lift = T.MathUtils.clamp(lift + vertical, -0.035, 0.135);
    spin += (1.9 + Math.abs(p.vx) * 0.038 + Math.abs(p.vy) * 0.016) / 60;
  }
  function pose(squash) {
    const hat = gear[index] !== bare && gear[index] !== luchador;
    bones.Tip.scale.setScalar(hat ? 0.2 : 1);
    bones.Body.quaternion.copy(neutral);
    bones.Body.rotateZ(nod * 0.48);
    bones.Body.rotateX(0.015 * Math.sin(spin * 0.42) + nod * 0.22);
    bones.Crest.rotateZ(nod);
    bones.Crest.rotateX(nod * 0.55);
    mount.position.set(-0.043, 0.463, 0);
    bones.Crest.updateWorldMatrix(true, false);
    hero.worldToLocal(mount.position.applyMatrix4(bones.Crest.matrixWorld));
    mount.position.y += lift;
    mount.rotation.set(nod * 0.55 + 0.035, 0, bones.Crest.rotation.z + angle + 0.052);
    mount.scale.setScalar((1 / Math.sqrt(squash)) * 0.77 + 0.23);
  }
  select(0);
  return { step, pose, reset, select };
}
