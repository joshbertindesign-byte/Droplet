import { Box3, type Mesh, type MeshStandardMaterial, Vector3 } from 'three';
import { combine } from '../../assets/Copse/combine.mjs';
import type { Entity } from '../sim/entity';
import { CAMERA, VIEW } from './camera';
import { depthOnLayer, layerOf, LAYERS, type LayerName } from './layers';
import { chooseLevel, ESTUARY_DETAIL, GROVE_DETAIL } from './lod';
import { BANK_RUN } from './hills';
import { backOf, DEPTH, isShelf, type SolidRect, type BackPiece } from './depth';
import { MODELS } from './models';

export const LEAF_FILES = ['Bramble.Bramble', 'Copse.Copse'];
let library: ReturnType<typeof combine> | undefined;
function plants() {
  if (!library) {
    const [base, extra] = LEAF_FILES.map(name => MODELS[name].scene);
    library = combine(base, extra);
    const mat: MeshStandardMaterial = library.source('acorn').material;
    mat.map!.anisotropy = 4;
    mat.roughness = .47;
    // At very small spreads a façade can extend through the play plane.
    // Keep the actual projection, pivot and scale. Compress only depth-buffer
    // values within 190 units of play, preserving their order behind actors.
    mat.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
        #include <project_vertex>
        if (isPerspectiveMatrix(projectionMatrix)) {
          float z = (modelMatrix * vec4(transformed, 1.0)).z;
          if (z > -190.0) {
            float ordered = -190.0 + 120.0 * (1.0 - exp(-(z + 190.0) / 120.0));
            vec4 depth = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + ordered - z, 1.0);
            gl_Position.z = gl_Position.w * depth.z / depth.w;
          }
        }`);
    };
  }
  return library;
}

export interface Plant {
  key: string;
  x: number;
  y: number;
  scale: number;
  yaw: number;
  layer: LayerName;
  tilt?: number;
  /** Hanging vines share the root arch's support and keep their authored offset. */
  anchor?: { x: number; y: number };
  bed?: PlantBed;
}

interface PlantBed { near: number; far: number }

/** Seat outdoor border models on the same surfaces dressRoom and paintedGround draw. */
export function seatBorder(p: Plant, decks: SolidRect[], land: BackPiece[]) {
  const { x, y } = p.anchor ?? p;
  const far = land.find(piece => x >= piece.x0 && x < piece.x1);
  const deck = decks.reduce<SolidRect | undefined>((best, d) => {
    if (d.spike || x < d.x0 || x >= d.x1) return best;
    return !best || Math.abs(d.top - y) < Math.abs(best.top - y) ? d : best;
  }, undefined);
  const depth = deck ? (isShelf(deck) ? 80 : backOf(deck.kind)) : 0;
  const beyondDeck = p.layer === 'back' && deck?.top === far?.top && depth < LAYERS.back.depth;
  if (far && (p.layer === 'far' || beyondDeck)) {
    p.y += far.top + DEPTH.farRow.drop - y;
    p.bed = { near: backOf(far.kind) + BANK_RUN, far: -DEPTH.farRow.z1 + 60 };
  } else if (deck) {
    p.y += deck.top - y;
    p.bed = { near: 0, far: depth - 24 };
  } else return false;
  return true;
}

export function borderDepth(layer: LayerName, bed?: PlantBed) {
  if (!VIEW.D) return LAYERS[layer].flatZ;
  const z = depthOnLayer(layer, CAMERA.spread);
  return bed ? Math.min(-bed.near, Math.max(z, -bed.far)) : z;
}

const homes: Record<number, [string, number, number]> = {
  1640: ['loft', .86, .18],
  1960: ['burrow', .87, .065],
  2300: ['fallen', .72, -.15],
};
const stems: Record<number, string> = {
  160: 'parasol', 520: 'daisy', 860: 'fourleaf', 1180: 'daisy', 1440: 'cascade',
  2760: 'clover', 3100: 'toadstool', 3480: 'sedge', 3820: 'cascade', 4180: 'sedge',
};

export function planting(e: Entity): Plant | undefined {
  const { x, y, data } = e;
  if (data.t === 'house') {
    const [key, scale, yaw] = homes[x] ?? ['acorn', 1, 0];
    return { key, x: x + data.w / 2, y, scale, yaw, layer: layerOf(e) };
  }
  if (data.t === 'tree' && stems[x]) {
    return { key: stems[x], x, y, scale: data.s ?? 1, yaw: x % 3 * .3, layer: layerOf(e) };
  }
}

export const projectedSize = (span: number, z: number) =>
  span * VIEW.pxPerUnit * (VIEW.D ? VIEW.D / (VIEW.D - z) : 1);

// One mesh per placement. The sibling libraries share an atlas and ground pivots.
export class PlantView {
  readonly obj: Mesh;
  readonly layer: LayerName;
  private level = -1;
  private span: number;
  private house: boolean;

  constructor(readonly plant: Plant) {
    const { key, x, y, scale, yaw, layer, tilt } = plant;
    this.layer = layer;
    this.obj = plants().instance(key);
    this.house = ['loft', 'acorn', 'fallen', 'burrow'].includes(key);
    const size = new Box3().setFromObject(this.obj).getSize(new Vector3());
    this.span = scale * (this.house ? size.x : size.y);
    this.obj.position.set(x, -y, LAYERS[layer].flatZ);
    this.obj.scale.setScalar(scale);
    this.obj.rotation.set(0, yaw, tilt ?? 0, 'YXZ');
  }
  sync() {
    this.obj.position.z = LAYERS[this.layer].flatZ;
  }
  beforeRender() {
    const plane = this.layer === 'back' || this.layer === 'far' ? this.layer : 'activity';
    const px = projectedSize(this.span, this.obj.position.z);
    const next = chooseLevel(this.house ? ESTUARY_DETAIL : GROVE_DETAIL, plane, px, VIEW.D ? CAMERA.angle : 0, this.level);
    if (this.level !== next) {
      plants().change(this.obj, this.plant.key, next);
      this.level = next;
    }
  }
  dispose() { this.obj.removeFromParent(); }
}

// Continuous rows replace the overlapping per-camera arrangements in the study.
export function borders(cave: boolean, floor: (x: number, y: number) => number): Plant[] {
  const out: Plant[] = [];
  function add(key: string, x: number, y: number, scale = 1, yaw = 0, layer: LayerName = 'back', tilt = 0) {
    const plant: Plant = { key, x, y, scale, yaw, layer, tilt };
    out.push(plant);
    return plant;
  }
  function arch(x: number, y: number, scale: number) {
    add('root', x, y, scale);
    for (let j = 0; j < 5; j++) add('trailingVine', x - 130 + j * 54, y - 255 * scale, .8 + .2 * Math.sin(j)).anchor = { x, y };
  }
  if (cave) {
    arch(573, 360, .82);
    add('sprout', 389, 360, .8, 0, 'scenery');
    add('root', 357, 1030, 1.09);
    add('root', 1370, 2820, 1.94);
    return out;
  }
  for (let j = 0; j < 24; j++) {
    const x = j * 268 + 60 * Math.cos(j * 1.52);
    add(j % 3 ? 'sedge' : 'fourleaf', x, floor(x, 720) + 130, 1.72 + .58 * Math.cos(j * 3), j * .53, 'far');
  }
  for (const cx of [730, 2090, 3310, 4650]) {
    for (const d of [-529,-481,-401,-377,-163,-137,105,143,163,358,404,437,502]) {
      add('sedge', cx + d, floor(cx + d, 720) + 10, 1.23 + .61 * Math.sin(d), d * .02);
    }
  }
  for (const [x, s] of [[340,.66],[420,.78],[1034,.71]]) add('daisy', x, floor(x, 1100), s, Math.sin(x) * .4);
  add('parasol', 1570, 1360, .98);
  add('acorn', 1883, 1360, .64, -.17);
  add('cascade', 2650, 1360, 1.15);
  arch(3310, 1200, 1.15);
  for (const x of [2979,3037,3511,3549,3620]) add('toadstool', x, floor(x, 960), .9 + .3 * Math.sin(x), 0, 'scenery');
  add('cascade', 4930, 960, 1.3, 0, 'scenery');
  add('parasol', 4280, 960, 1.22);
  add('cascade', 5500, 1520, .85, 0, 'scenery');
  add('sprout', 5488, 1520, .9, 0, 'scenery');
  add('daisy', 5300, 1086, 2.03, .2, 'scenery', -.37);
  for (const cx of [5875,7400]) for (const d of [-484,-403,256,327,386])
    add('sedge', cx + d, floor(cx + d, 720), 2.4, .4, 'back', -.39);
  add('root', 8741, 1629, 1.65);
  return out;
}

export function placeBorder(view: PlantView) {
  view.obj.position.z = borderDepth(view.layer, view.plant.bed);
  view.beforeRender();
}
