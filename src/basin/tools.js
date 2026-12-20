import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const { sin, cos, PI } = Math;
export const ink = 0x242047,
  wood = 0x974427,
  bark = 0x5b2931,
  gold = 0xffb329,
  cream = 0xffedac,
  blue = 0x27cddf,
  green = 0x42963e,
  lime = 0xb3d72d,
  leaf = 0x067b65,
  red = 0xf44536,
  slate = 0x525180,
  white = 0xfffce3;
export const group = () => new T.Group();
const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.54 });
export function kit(root) {
  function put(g, c, x, y, z, r = 0) {
    const m = new T.Mesh(g, mat);
    m.position.set(x, y, z);
    m.rotation.z = r;
    m.userData.c = c;
    root.add(m);
    return m;
  }
  function oval(c, x, y, z, w, h = w, d = w, r = 0) {
    let m = put(new T.SphereGeometry(1, 10, 7), c, x, y, z, r);
    m.scale.set(w, h, d);
    return m;
  }
  function box(c, x, y, z, w, h, d, r = 0, b = 3) {
    return put(new RoundedBoxGeometry(w, h, d, 1, Math.min(w / 2, h / 2, d / 2, b)), c, x, y, z, r);
  }
  function pot(c, x, y, z, rt, rb, h, r = 0, n = 18) {
    return put(new T.CylinderGeometry(rt, rb, h, n), c, x, y, z, r);
  }
  function ring(c, x, y, z, R, b, flat = false) {
    let m = put(new T.TorusGeometry(R, b, 6, 18), c, x, y, z);
    if (flat) m.rotation.x = PI / 2;
    return m;
  }
  function line(c, r, ...pts) {
    return put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))), 10, r, 6), c, 0, 0, 0);
  }
  function gem(c, x, y, z, w, h = w, r = 0) {
    const m = put(new T.OctahedronGeometry(1), c, x, y, z, r);
    m.scale.set(w, h, w);
    m.rotation.y = 0.49;
    return m;
  }
  function drop(x, y, z, w, c = blue) {
    oval(c, x, y, z, w, w * 1.13, w);
    pot(c, x, y + w, w * 0.02 + z, 0.05, w * 0.95, w * 1.65);
    oval(white, x - w * 0.38, y + 0.32 * w, z + 0.87 * w, w * 0.21, w * 0.32, w * 0.16);
  }
  function sprig(x, y, z, s = 1, c = green) {
    for (let i = -1; i <= 1; i++) oval(i ? c : lime, x + i * s * 7, y + 7 * s, z, s * 4, s * 12, s * 3, -i * 0.89);
  }
  function bloom(x, y, z, s, c = white) {
    for (let i = 0; i < 6; i++) oval(c, x + cos((i * PI) / 3) * s, y + sin((i * PI) / 3) * s, z, s * 0.65, s * 0.65, s * 0.5);
    oval(gold, x, y, z + s * 0.32, s * 0.7);
  }
  return { oval, box, pot, ring, line, gem, drop, sprig, bloom };
}
// Batch static parts while keeping each animated joint independent.
export function finish(root) {
  const parts = [];
  for (const m of [...root.children]) {
    if (!m.isMesh || m.userData.c == null) continue;
    m.updateMatrix();
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    g.clearGroups();
    g.deleteAttribute('uv');
    g.applyMatrix4(m.matrix);
    const c = new T.Color(m.userData.c),
      a = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    parts.push(g);
    root.remove(m);
  }
  if (parts.length) root.add(new T.Mesh(mergeGeometries(parts), mat));
  return root;
}
export function joint(parent, name, x, y, z) {
  const m = group();
  m.name = name;
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
