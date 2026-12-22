import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TS } from '../sim/tiles';

const sides = 12;
const sector = 2 * Math.PI / sides;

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
      // Match the painted edge to the polygon, even between corners.
      const angle = Math.atan2(v, u);
      const rim = Math.hypot(u, v) * Math.cos(angle - (Math.floor(angle / sector) + .5) * sector) / Math.cos(sector / 2);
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

// One shared cutout sheet. The upper 512 × 96 wraps the trunk, and the
// lower two windows each contain a whole sprig, including the midribs.
function paintTrim() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  function fill(color, path) {
    g.fillStyle = color;
    g.fill(new Path2D(path));
  }
  // Warm reflected edge, with broken highlights over the bark.
  g.fillStyle = '#9a4624';
  g.fillRect(0,0,512,10);
  g.fillStyle = '#e9923e';
  g.fillRect(0,0,512,6);
  for (let i=0; i<12; i++) {
    g.save();
    g.translate(i*512/12,0);
    fill('#ffcb69','M1 0 H37 Q30 4 13 3 L5 6 Z');
    fill('#72321f','M34 6 L39 3 L37 15 Z');
    g.restore();
  }
  // Two twisted strands. The repeat meets at the back of the post.
  for (const y of [40,60]) {
    g.save();
    g.translate(0,y);
    g.fillStyle = '#57251b';
    g.fillRect(0,-1,512,21);
    g.fillStyle = '#a95223';
    g.fillRect(0,0,512,16);
    for (let j=-1; j<=32; j++) {
      g.save();
      g.translate(j*16,0);
      fill('#dd8532','M-4 12 Q-2 3 6 0 H20 Q12 5 10 14 Q1 18 -4 12');
      fill('#ffc75d','M-3 9 Q0 1 7 0 L19 1 Q12 4 11 9 Q4 12 -3 9');
      fill('#ffed98','M1 6 Q3 1 13 2 L9 5 Z');
      g.restore();
    }
    g.restore();
  }
  for (const foot of [0,1]) {
    g.save();
    g.translate(128+foot*256,239);
    for (const dir of [-1,1,0]) {
      g.save();
      g.rotate(dir*(dir<0 ? 1.04 : .85) - .09);
      g.scale(dir ? .88 : .75,dir ? 1 : 1.08);
      const [shadow,mid,light] = !dir ? ['#477729','#97bf30','#e4e956']
        : foot ? ['#104d42','#168661','#6cbb48'] : ['#21552c','#5c9e30','#b9d947'];
      fill(shadow,'M0 6 Q-54 -45 -7 -105 Q47 -67 0 6');
      fill(mid,'M-2 0 Q-43 -52 -7 -101 Q35 -64 -2 0');
      fill(light,'M-5 -15 Q-34 -56 -7 -101 Q-14 -74 -5 -15');
      fill(shadow,'M-1 2 L-9 -83 L-4 -52 L13 -70 L-3 -45 L-1 -28 L14 -44 Z');
      fill(light,'M-2 -11 L-9 -88 L-4 -57 L10 -74 L-3 -52 Z');
      g.restore();
    }
    g.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

let trim;
function bindings(h, seed) {
  trim ??= new T.MeshStandardMaterial({
    map: typeof document === 'undefined' ? null : paintTrim(), alphaTest: .46, roughness: .9,
  });
  const wrap = new T.CylinderGeometry(TS/2+.35, TS/2+.35, 24, sides, 1, true);
  wrap.translate(0,-12,0);
  const uv = wrap.attributes.uv;
  for (let i=0; i<uv.count; i++) uv.setY(i, 1-(1-uv.getY(i))*96/256);
  const side = seed % 2 ? 1 : -1;
  const sprigs = [0,1].map(foot => {
    const w = foot ? 39 : 25;
    const plane = new T.PlaneGeometry(w,w/2);
    const uv = plane.attributes.uv;
    for (let i=0; i<uv.count; i++) {
      uv.setX(i, (foot+uv.getX(i))*.5);
      uv.setY(i,uv.getY(i)*.5);
    }
    plane.translate(side*(foot ? -10 : 12), (foot ? -h : -17)+w*.20, 21);
    return plane;
  });
  return new T.Mesh(mergeGeometries([wrap,...sprigs]), trim);
}

export function paintedLog(h, seed, texture) {
  if (texture && !paints.has(texture))
    paints.set(texture, new T.MeshStandardMaterial({ map: texture, roughness: 0.9, vertexColors: true }));
  const bark = texture ? paints.get(texture) : plain;
  const geo = new T.CylinderGeometry(TS/2, TS/2, h, sides, 1);
  geo.translate(0, -h / 2, 0);
  geo.rotateY(Math.PI + seed*sector);
  const { position, uv } = geo.attributes;
  const colors = new Float32Array(position.count * 3).fill(1);
  const tint = new T.Color([0xfff3de, 0xffdfd3, 0xeacdd8][seed]);
  for (let i=0; i<2*(sides+1); i++) {
    const depth = -position.getY(i);
    uv.setY(i, 1 - depth / Math.max(120, h));
    const light = depth ? .58 : 1;
    colors.set([light*tint.r, light*tint.g, light*tint.b], i*3);
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3));
  const mesh = new T.Mesh(geo, [bark, cut ??= cutWood(), bark]);
  mesh.add(bindings(h, seed));
  return mesh;
}
