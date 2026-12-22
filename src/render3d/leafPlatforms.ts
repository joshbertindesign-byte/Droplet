import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { type Surface, type TileMap, TILE_BY_ID, TS } from '../sim/tiles';
import { backOf } from './depth';
import { below } from './runoff';
import { LAYERS } from './layers';

// Share the Bramble GLB texture, but keep the play plane free of the scenery
// material's depth correction. Tile bounds include the author's mip gutters.
export const leafPaint = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .63 });
const tiles = { leaf: [6,6,308,404], stem: [326,6,84,404], petal: [422,6,148,244] };
const { sin, cos, PI } = Math;

export class Patches {
  positions: number[] = [];
  colors: number[] = [];
  uv: number[] = [];
  indices: number[] = [];

  patch(tile: keyof typeof tiles, n: number, m: number, point: (u: number, v: number) => Vector3,
    tint: number, shade: (u: number, v: number) => number) {
    const [x,y,w,h] = tiles[tile];
    const c = new Color(tint);
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const k = this.positions.length / 3;
      const u = i/n, v = j/m;
      const f = shade(u,v);
      this.positions.push(...point(u,v).toArray());
      this.colors.push(c.r*f, c.g*f, c.b*f);
      this.uv.push((x+w*u)/1536, 1-(y+h*(1-v))/1024);
      if (i<n && j<m) this.indices.push(k,k+1,k+n+2,k,k+n+2,k+n+1);
    }
  }
  finish() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    return g;
  }
}

// A folded blade with a rolled lip and a rounded, pale midrib at foot height.
function blade(out: Patches, l: Surface) {
  const phase = l.x * .041 + l.y * .013;
  const profile = (v: number) => Math.max(0, sin(PI*v)) ** .65 * (1.14 - .28*v);
  const point = (u: number, v: number) => {
    const side = 2*u-1, s = Math.abs(side);
    const f = profile(v);
    const ripple = sin(phase + v*PI*9 + side) + .4*sin(v*PI*17);
    const flare = f*(34 + ripple*2);
    const fold = (side > 0 ? 19 : 8) + ripple*2;
    return new Vector3(l.x + v*l.w, -l.y - 1 - s*(2+f*fold) + f*sin(s*PI)*3, side*(1+flare*s**.3));
  };
  out.patch('leaf', 10, 30, point, 0xf4ffac, (u,v) =>
    (.82 + .24*sin(PI*u) + .12*cos(phase + v*PI*9)) * (1.3 - .53*v));
  for (const side of [0,1]) {
    out.patch('leaf', 4, 30, (u,v) => {
      const p = point(side,v);
      const f = profile(v);
      p.y -= (2 + 5*f)*sin(u*PI*.79);
      p.z += (side*2-1)*f*(3*sin(u*PI)-10*u*u);
      return p;
    }, 0x95e9ab, u => .86 - .58*u);
  }
  out.patch('petal', 6, 30, (u,v) => {
    const r = 1.1 + profile(v)*(2.1 + .32*cos(phase+9*v));
    return new Vector3(l.x + v*l.w, -l.y - r*(1-cos(PI*u)), r*1.5*sin(PI*u));
  }, 0xffe574, u => 1.05 - .4*u);
}

export function stemRoot(map: TileMap, l: Surface) {
  const x = l.x + l.w / 2;
  const ground = below(map, x, l.y + 1, true);
  if (!ground) return;
  const kind = TILE_BY_ID[map.tile(Math.floor(x / TS), ground.y / TS)]?.name;
  // A short stalk reaching the full back row would project above its leaf.
  // Keep its foot on the deck and increase the setback as the leaf rises.
  const setback = Math.min(LAYERS.back.depth, backOf(kind) - 16, (ground.y - l.y) * .85);
  return new Vector3(x, -ground.y, -setback);
}

function stem(out: Patches, l: Surface, root: Vector3) {
  const h = -l.y - root.y;
  const bend = Math.sin(l.x * .07 + l.y * .023) * Math.min(h * .22, 48);
  const axis = (t: number) => new Vector3(root.x + bend * sin(PI*t),
    root.y + (h - 7) * t, root.z * (1-t) ** 1.65);
  const steps = Math.max(12, Math.ceil(h/23));
  out.patch('stem', 10, steps, (u,t) => {
    const p = axis(t);
    const a = 2*PI*u - PI/2;
    const r = 5 + 4*(1-t)**4 + 2*t**8;
    p.x += cos(a)*r;
    p.z += sin(a)*r;
    return p;
  }, 0xddffbd, (_,t) => .94 - .46*t**5);
  for (let i = 0; i < Math.min(3, Math.floor(h/110)); i++) {
    const p = axis(.22 + i*.21);
    const dir = (i % 2 ? -1 : 1) * (bend < 0 ? -1 : 1);
    out.patch('leaf', 4, 8, (u,v) => {
      const w = sin(PI*v)*(u-.5);
      return new Vector3(p.x + dir*37*v, p.y + 23*v*v + 19*w, p.z + 9*v - 10*Math.abs(w));
    }, 0xc4ffc9, (_,v) => .6 + .4*v);
  }
}

// A twisted runner on the play plane. Paired young leaves distinguish the
// free end from the receding support stalks on the walkable leaf platforms.
function vine(out: Patches, l: Surface, length: number) {
  const x = l.x + l.w / 2;
  // Reach islands extend to z=31 and down by up to 47 px. Keep both
  // strands clear of the front lip, then curl back behind passing players.
  const axis = (t: number) => {
    const drop = length*t;
    const bend = Math.min(1, Math.max(0, (drop-54)/Math.max(1, Math.min(52, length-54))));
    return new Vector3(x + 3*sin(t*9 + x), -l.y - drop, 35 - 44*bend*bend*(3-2*bend));
  };
  const steps = Math.ceil(length/9);
  for (const side of [-1,1]) {
    out.patch('stem', 3, steps, (u,t) => {
      const p = axis(t);
      const twist = t*length*.085;
      p.x += side*2.8*cos(twist) + (u-.5)*(7-2*t);
      p.z += side*2.8*sin(twist) + 2*sin(PI*u);
      return p;
    }, side > 0 ? 0xffeb81 : 0xc5ff88, u => .85 + .47*sin(u*PI));
  }
  function sprout(t: number, side: number, size: number) {
    const p = axis(t);
    out.patch('leaf', 2, 5, (u,v) => {
      const fold = sin(PI*v)*(2*u-1);
      return new Vector3(p.x + side*size*v, p.y + size*(.25*sin(PI*v)-.34*v+.33*fold),
        p.z + 6 - 4*Math.abs(fold) + 2*v);
    }, 0xecff92, (u,v) => .8 + .5*v + .35*sin(PI*u));
  }
  // Small folded leaves frame the attachment at the grassy edge.
  sprout(4/length, -1, 16);
  sprout(4/length, 1, 20);
  for (let i=0; i*31+45 < length-16; i++) sprout((i*31+45)/length, i%2 ? 1 : -1, 22);
  sprout(.97, -1, 18);
  sprout(.97, 1, 23);
}

export function leafGeometry(map: TileMap, ledges: Surface[]) {
  const blades = new Patches(), stems = new Patches();
  const spans = new Map<number, { leaf: Surface; start: number; end: number; stalk: number; stop: number; base: number }>();
  // Keep each batch in horizontal order so the camera can draw a contiguous
  // index range without rebuilding geometry or adding a draw per platform.
  const ranges: { left: number; right: number; bladeStart: number; bladeEnd: number; stemStart: number; stemEnd: number }[] = [];
  for (const l of [...ledges].sort((a, b) => a.x - b.x)) {
    const bladeStart = blades.indices.length, stemStart = stems.indices.length;
    if (l.style === 'island') {
      if (l.vine) {
        vine(blades, l, l.vine);
        ranges.push({ left: l.x, right: l.x+l.w, bladeStart, stemStart,
          bladeEnd: blades.indices.length, stemEnd: stemStart });
      }
      continue;
    }
    const start = blades.positions.length / 3, stalk = stems.positions.length / 3;
    blade(blades, l);
    const root = stemRoot(map, l);
    if (root) stem(stems, l, root);
    ranges.push({ left: l.x, right: l.x + l.w, bladeStart, stemStart,
      bladeEnd: blades.indices.length, stemEnd: stems.indices.length });
    spans.set(l.id, { leaf: l, start, end: blades.positions.length / 3, stalk, stop: stems.positions.length / 3, base: root?.y ?? -l.y });
  }
  const bladeMesh = blades.finish(), stemMesh = stems.finish();
  const active = new Map<number, { time: number; strength: number; offset: number }>();

  function frameX(x: number, width: number, distance: number, stemScale: number) {
    // Allow for the curved stalk (48 px), side leaves (37 px), and the
    // perspective frustum widening behind the play plane at the deepest root.
    const extra = 96 + (distance ? width / 2 * LAYERS.back.depth * stemScale / distance : 0);
    const left = x - extra, right = x + width + extra;
    let first, last;
    for (const r of ranges) {
      if (r.left > right) break;
      if (r.right < left) continue;
      first ??= r;
      last = r;
    }
    bladeMesh.setDrawRange(first?.bladeStart ?? 0, first && last ? last.bladeEnd - first.bladeStart : 0);
    stemMesh.setDrawRange(first?.stemStart ?? 0, first && last ? last.stemEnd - first.stemStart : 0);
  }

  function land(id: number, impact: number, time: number) {
    if (!spans.has(id)) return;
    active.set(id, { time, strength: Math.min(1, .35 + impact / 900), offset: 0 });
  }

  function update(time: number, spray?: (x: number, y: number, radius: number, stretch: number) => void) {
    for (const [id, hit] of active) {
      const { leaf, start, end, stalk, stop, base } = spans.get(id)!;
      const t = Math.max(0, time - hit.time);
      // Damped spring, positive down. Restore the exact rest mesh at the end.
      const dy = hit.offset = t >= .62 ? 0 : 10 * hit.strength * Math.exp(-8*t) * sin(28*t);
      const pos = bladeMesh.attributes.position as Float32BufferAttribute;
      for (let i = start; i < end; i++) pos.setY(i, blades.positions[3*i+1] - dy);
      pos.addUpdateRange(start*3, (end-start)*3);
      pos.needsUpdate = true;
      if (stop > stalk) {
        const stemPos = stemMesh.attributes.position as Float32BufferAttribute;
        for (let i = stalk; i < stop; i++) {
          const y = stems.positions[3*i+1];
          const weight = Math.min(1, (y-base) / Math.max(1, -leaf.y-7-base));
          stemPos.setY(i, y - dy * weight * weight);
        }
        stemPos.addUpdateRange(stalk*3, (stop-stalk)*3);
        stemPos.needsUpdate = true;
      }
      // Shake four beads from the tips as the leaf springs back.
      if (spray) for (let i = 0; i < 4; i++) {
        const age = t - .06 - .014*i;
        if (age < 0 || age >= .46) continue;
        const dir = i % 2 ? 1 : -1;
        const x = leaf.x + leaf.w/2 + dir*(leaf.w*.44 + (65 + i*19)*age);
        const y = -leaf.y - 10 + (175 - 23*i)*hit.strength*age - 470*age*age;
        spray(x, y, (4.6 - .55*i)*Math.min(1, (.46-age)*8), 1 + .35*age/.46);
      }
      if (t >= .62) active.delete(id);
    }
  }
  return { blades: bladeMesh, stems: stemMesh, frameX, land, update, offset: (id: number) => active.get(id)?.offset ?? 0 };
}
