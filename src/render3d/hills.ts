import { BufferGeometry, Color, Float32BufferAttribute, type MeshStandardMaterial, type Texture } from 'three';
import type { BackPiece } from './depth';

export const BANK_RUN = 420;
const RIDGE_START = 1660;

const smooth = (n: number) => {
  const t = Math.max(0, Math.min(1, n));
  return t * t * (3 - 2 * t);
};

/** Average the land across each hill so the distant skyline carries across cliffs. */
function ridgeLevel(x: number, land: BackPiece[]) {
  let total = 0, width = 0;
  for (const p of land) {
    const overlap = Math.max(0, Math.min(x + 680, p.x1) - Math.max(x - 680, p.x0));
    total += p.top * overlap;
    width += overlap;
  }
  return total / width;
}

/** A continuation of a painted deck, with a level bed for the scenery and a rolling ridge behind it. */
export function hillside(p: BackPiece, land: BackPiece[], deck: number, drop: number, bottom: number) {
  const cover: number[] = [];
  const pos: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  const depths = [deck, deck + 40, deck + 130, deck + 240, deck + 350, deck + BANK_RUN,
    1150, RIDGE_START, 1800, 1960, 2120, 2280, 2440, 2600, 2760, 2920, 3080, 3240];
  const edge = new Color(0x62adac);
  const moss = new Color(0xc0ad86);
  const pigment = new Color();
  const columns = Math.ceil((p.x1 - p.x0) / 100);
  for (let col = 0; col <= columns; col++) {
    const x = p.x0 + (p.x1 - p.x0) * col / columns;
    const level = ridgeLevel(x, land);
    const crest = 2480 + 210 * Math.sin(x / 580);
    const height = 115 + 70 * Math.sin(x / 440) + 36 * Math.sin(x / 227 + 1.4);
    for (let row = 0; row < depths.length; row++) {
      const d = depths[row];
      const rise = smooth((d - RIDGE_START) / (crest - RIDGE_START));
      const shoulder = 1 - 0.62 * smooth((d - crest) / 750);
      // The hollow behind the scenery row leaves canopy visible above the crests.
      const hollow = 145 * smooth((d - RIDGE_START) / 540);
      const bed = -p.top - drop * smooth((d - deck) / BANK_RUN);
      const y = bed - hollow + rise * (p.top - level + height * shoulder);
      pos.push(x, y, -d);
      // Match Rill's painted top at the deck edge, including its world-space texture phase.
      uv.push(x / 220, -d / 220);
      cover.push(rise);
      pigment.copy(edge).lerp(moss, rise * (0.8 + 0.14 * Math.sin(x / 360)));
      pigment.multiplyScalar(p.kind === 'rock' ? 0.45 + 0.55 * rise : 1).toArray(color, color.length);
      if (col && row) {
        const i = col * depths.length + row;
        const prev = i - depths.length;
        index.push(prev - 1, i - 1, i, prev - 1, i, prev);
      }
    }
  }

  // Close the exposed ends where adjacent pieces step between floor levels.
  const piece = land.indexOf(p);
  for (const [col, neighbor] of [[0, piece - 1], [columns, piece + 1]]) {
    const next = land[neighbor];
    if (next && (next.top < p.top || (next.top === p.top && next.kind === p.kind))) continue;
    const start = pos.length / 3;
    for (let row = 0; row < depths.length; row++) {
      const v = (col * depths.length + row) * 3;
      for (const y of [pos[v + 1], -bottom]) {
        pos.push(pos[v], y, pos[v + 2]);
        uv.push(-pos[v + 2] / 220, y / 220);
        cover.push(cover[col * depths.length + row]);
        color.push(color[v], color[v + 1], color[v + 2]);
      }
      const i = start + row * 2;
      if (row) index.push(i - 2, i, i + 1, i - 2, i + 1, i - 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('hillCover', new Float32BufferAttribute(cover, 1));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Grass gradually takes over the rocky valley paint as the slope rises.
const hillMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
export function hillMaterial(ground: MeshStandardMaterial, grass: Texture) {
  let mat = hillMaterials.get(ground);
  if (mat) return mat;
  mat = ground.clone();
  mat.onBeforeCompile = shader => {
    shader.uniforms.hillGrass = { value: grass };
    shader.vertexShader = 'attribute float hillCover; varying float vCover;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCover = hillCover;');
    shader.fragmentShader = 'uniform sampler2D hillGrass; varying float vCover;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        if (vCover > 0.0) {
          vec2 hillUV = vMapUv * 0.56 + 0.22 * sin(vMapUv.yx * 0.43);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * texture2D(hillGrass, hillUV).rgb, vCover);
        }`);
  };
  hillMaterials.set(ground, mat);
  return mat;
}
