import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  QuadraticBezierCurve3, Quaternion, SphereGeometry, TubeGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A short side of a wrestling ring. Cant the posts across the play plane
// so the depth of the cords reads from both the flat and perspective cameras.
function model() {
  const parts: BufferGeometry[] = [];
  const brass = 0xe49a36, dark = 0x342440, pad = 0xab2342, gold = 0xffd574;
  function add(shape: BufferGeometry, paint: number, x = 0, y = 0, z = 0) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    const color = new Color(paint);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    parts.push(g.translate(x, y, z));
  }
  for (const end of [-1, 1]) {
    const x = end * 34;
    const z = end * 46;
    const band = (r: number, h: number, y: number, color: number) =>
      add(new CylinderGeometry(r, r + 0.6, h, 12), color, x, y, z);
    band(10, 7, 4, dark);
    band(9, 4, 9, brass);
    band(5, 98, 58, 0x28445a);
    band(8, 6, 106, dark);
    band(7, 3, 110, brass);
    add(new SphereGeometry(6, 12, 8), gold, x, 113, z);
    for (const y of [22, 54, 86]) {
      band(7, 17, y, dark);
      band(7, 3, y + 8, brass);
      band(7, 3, y - 8, brass);
      add(new RoundedBoxGeometry(13, 14, 16, 2, 4).rotateY(0.62), pad, x - end * 5, y, z - end * 7);
    }
  }
  // Cache a relative morph so every instance can stretch independently
  // without rebuilding its tubes. The end fittings and posts stay rigid.
  const bends = new Map<BufferGeometry, number>();
  for (const y of [22, 54, 86]) {
    // The midpoint is at local x=0, the exact rebound coordinate.
    const cord = new QuadraticBezierCurve3(new Vector3(-29, y, -39), new Vector3(0, y - 7, 0), new Vector3(29, y, 39));
    add(new TubeGeometry(cord, 12, 3.6, 8), y === 54 ? 0xffe3a6 : 0xe8342c);
    bends.set(parts[parts.length - 1], y === 86 ? 0.62 : 1);
    for (const u of [0.12, 0.88]) {
      const point = cord.getPoint(u);
      const wrap = new CylinderGeometry(4.3, 4.3, 6, 10);
      wrap.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), cord.getTangent(u)));
      add(wrap, brass, point.x, point.y, point.z);
    }
  }
  const geometry = mergeGeometries(parts);
  const offsets = new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3);
  let first = 0;
  for (const part of parts) {
    const weight = bends.get(part);
    const end = first + part.attributes.position.count;
    // TubeGeometry has constant U around each cross-section.
    if (weight) for (let i = first; i < end; i++) {
      const u = geometry.attributes.uv.getX(i);
      const t = Math.min(1, Math.abs(u - 0.5) / 0.38);
      offsets.setX(i, weight * (1 - t * t * (3 - 2 * t)));
    }
    first = end;
  }
  geometry.morphAttributes.position = [offsets];
  geometry.morphTargetsRelative = true;
  return geometry;
}

/** One pooled, vertex-painted mesh per visible set of ropes. */
export class RingRopes {
  readonly group = new Group();
  private geometry?: BufferGeometry;
  private bright = new MeshStandardMaterial({ vertexColors: true, roughness: 0.63 });
  private dim = new MeshStandardMaterial({ vertexColors: true, color: 0xb8acc8, roughness: 0.8 });
  private used = 0;

  begin() {
    this.used = 0;
    for (const child of this.group.children) child.visible = false;
  }

  show(x: number, y: number, side: number, active: boolean, stretch = 0) {
    let mesh = this.group.children[this.used++] as Mesh | undefined;
    if (!mesh) {
      mesh = new Mesh(this.geometry ??= model(), this.bright);
      this.group.add(mesh);
    }
    mesh.visible = true;
    mesh.morphTargetInfluences![0] = stretch;
    mesh.material = active ? this.bright : this.dim;
    mesh.scale.x = side;
    mesh.position.set(x, -y, 0);
  }
}
