import { Box3, BufferAttribute, type Material, type Mesh, type Object3D, Vector3 } from 'three';
import { MODELS, request } from './models';

/**
 * Trees (the Grove kit): three species, each at three levels of detail
 * (assets/Grove/<Species>_LOD<n>.glb; see its HANDOFF.md and render3d/lod.ts).
 * Levels 0 and 1 are a Wood mesh and a Foliage mesh; level 2 is two crossed
 * cards. One game pixel per unit, about 220–270 tall, origin at the roots.
 *
 * A species is chosen once per placement (from a seed), and each level loads
 * only when something first wants it. Copies share geometry and materials.
 *
 * Wind: the trees are static models, so the foliage sways in the vertex shader,
 * tips most (by height up the tree) and each tree at its own phase. That works
 * the same for a single tree and for a row merged into one mesh (the phase
 * rides in a vertex attribute there; see mergeStatic).
 */
export const SPECIES = ['Rainwood', 'RibbonWillow', 'SpringCedar'] as const;
export type Species = (typeof SPECIES)[number];

export const groveFile = (species: Species, level: number) => `Grove.${species}_LOD${level}`;
export const groveLoaded = (species: Species, level: number) => !!MODELS[groveFile(species, level)];
export function wantGrove(species: Species, level: number) {
  request(groveFile(species, level));
}

/** A species for a placement, from its seed (a position, say). */
export const speciesFor = (seed: number) => SPECIES[Math.abs(Math.floor(seed * 9301 + 49297)) % SPECIES.length];

/** Shared wind clock for every tree's foliage. */
export const groveWind = { value: 0 };

const templates = new Map<string, Object3D>();

/** A copy of a species at a level (undefined until that level's file has loaded). */
export function groveTree(species: Species, level: number): Object3D | undefined {
  const file = groveFile(species, level);
  if (!MODELS[file]) return undefined;
  let t = templates.get(file);
  if (!t) templates.set(file, (t = prepare(MODELS[file].scene, level < 2)));
  return t.clone();
}

function prepare(scene: Object3D, sway: boolean): Object3D {
  const out = scene.clone(true);
  if (!sway) return out;
  out.updateMatrixWorld(true);
  const box = new Box3().setFromObject(out);
  const height = Math.max(1, box.max.y - box.min.y);
  const v = new Vector3();
  out.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || m.name !== 'Foliage') return;
    const g = (m.geometry = m.geometry.clone());
    const pos = g.attributes.position;
    const sw = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) sw[i] = Math.max(0, (v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).y - box.min.y) / height);
    g.setAttribute('aSway', new BufferAttribute(sw, 1));
    g.setAttribute('aPhase', new BufferAttribute(new Float32Array(pos.count), 1));
    m.material = windy(m.material as Material);
  });
  return out;
}

function windy(base: Material): Material {
  const mat = base.clone();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = groveWind;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway;\nattribute float aPhase;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         // Tips sway most; each tree (its position, or its phase once merged into a row) at its own pace.
         float gp = aPhase + modelMatrix[3].x * 0.013;
         float gs = aSway * aSway;
         transformed.x += gs * 3.0 * sin(uWind * 1.3 + gp);
         transformed.z += gs * 1.5 * sin(uWind * 0.9 + gp * 1.7);`,
      );
  };
  mat.customProgramCacheKey = () => 'grove-wind';
  return mat;
}
