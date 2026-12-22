import * as T from 'three';
import { TS } from '../sim/tiles';

// Paint the end grain once. The rings are part of the cut face, so even at
// grazing angles there are no floating strips or overlapping discs.
function cutWood() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) * 2 / size - 1, v = (y + 0.5) * 2 / size - 1;
      const a = Math.atan2(v, u + 0.1);
      const r = Math.hypot(u + 0.1, v) + 0.024 * Math.sin(3 * a) + 0.012 * Math.sin(7 * a);
      const grain = Math.sin(r * 23 + 0.25 * Math.sin(5 * a));
      const rim = Math.hypot(u, v);
      const shade = rim > 0.94 ? -76 : rim > 0.86 ? 25 :
        16 * grain - 66 * Math.max(0, -grain) ** 4 + 5 * Math.sin(92 * r + 3 * a);
      const i = (y * size + x) * 4;
      pixels[i] = Math.min(255, 240 + shade * 0.8);
      pixels[i + 1] = 163 + shade;
      pixels[i + 2] = 77 + shade * 0.6;
      pixels[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(pixels, size, size);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ map, roughness: 0.94 });
}

let cut;
const plain = new T.MeshStandardMaterial({ color: 0x974427, roughness: 0.9, vertexColors: true });
const paints = new WeakMap();

export function paintedLog(h, seed, texture) {
  if (texture && !paints.has(texture))
    paints.set(texture, new T.MeshStandardMaterial({ map: texture, roughness: 0.9, vertexColors: true }));
  const bark = texture ? paints.get(texture) : plain;
  const radius = TS / 2;
  // The closed cylinder supplies a single flat top at y=0. Shape its side
  // rows into a chamfer, a shaded band under the rope and a darker foot.
  const rows = [
    [0, radius - 2, 1.25], [3, radius, 1], [18, radius, 0.55],
    [25, radius, 0.95], [h - 10, radius, 0.76], [h, radius, 0.42],
  ];
  const n = 24;
  const geo = new T.CylinderGeometry(radius - 2, radius, h, n, rows.length - 1);
  geo.translate(0, -h / 2, 0);
  const { position, uv } = geo.attributes;
  const colors = new Float32Array(position.count * 3).fill(1);
  const tint = new T.Color([0xfff3de, 0xffdfd3, 0xeacdd8][seed]);
  for (const [row, [depth, width, light]] of rows.entries()) {
    for (let j = 0; j <= n; j++) {
      const i = row * (n + 1) + j;
      const angle = 2 * Math.PI * j / n;
      position.setXYZ(i, width * Math.sin(angle), -depth, width * Math.cos(angle));
      uv.setY(i, 1 - depth / Math.max(120, h));
      colors.set([light * tint.r, light * tint.g, light * tint.b], i * 3);
    }
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, [bark, cut ??= cutWood(), bark]);
  mesh.rotation.y = Math.PI + seed * Math.PI / 4;
  return mesh;
}
