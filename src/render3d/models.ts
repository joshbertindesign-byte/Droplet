import { AnimationClip, Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import motions from '../../assets/droplet-motion/motions.json';
import revised from '../../assets/droplet-models/motions.json';

/**
 * The model library, found automatically (drop a new GLB in and it loads):
 * - assets/droplet-motion: the players' rigs, the original creatures and props;
 * - assets/droplet-models: the revised models (creatures, barrel, chests). A
 *   revised model replaces the original with the same name.
 * Each folder's motions.json gives clip lengths and loop/once.
 *
 * Models are loaded once; views clone them (rigs with SkeletonUtils.clone).
 */
// Every creature in droplet-motion/Enemies has a revised version, so that folder
// isn't loaded (or shipped) at all.
// (Its shield is replaced by the Kite Knight's, so that one isn't shipped either.)
const ORIGINAL = import.meta.glob(['../../assets/droplet-motion/{Rigs,Props}/*.glb', '!../../assets/droplet-motion/Props/shield.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
// The Watershed Rainwood is replaced by the Grove kit's trees (render3d/grove.ts), so it isn't shipped.
const REVISED = import.meta.glob(['../../assets/droplet-models/{Enemies,Props,World}/*.glb', '!../../assets/droplet-models/World/Rainwood.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/**
 * The art kits' model files (assets/<Kit>, see their HANDOFF.md), named
 * "<Kit>.<file>": Hollow's burrows ('Hollow.Open'...), Briar's wall spikes
 * ('Briar.Briar', 'Briar.Frost') and Estuary's village library at its near and
 * middle detail ('Estuary.Estuary_LOD0', 'Estuary.Estuary_LOD1'; its far cards
 * are for distant scenery, which the game doesn't use, so they aren't shipped).
 * Other kits' example files (Rill's fixed terrain spans, Reach's modules, Delta,
 * which Estuary includes) aren't used either: those kits are built from code.
 */
const KIT = import.meta.glob(['../../assets/{Hollow,Briar,Grove}/*.glb', '../../assets/Estuary/Estuary_LOD{0,1}.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const nameOf = (path: string) => path.split('/').pop()!.replace('.glb', '');
const kitName = (path: string) => path.split('/').slice(-2).join('.').replace('.glb', '');
/** One URL per model name, revised winning. */
const URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(ORIGINAL)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(REVISED)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(KIT)) URLS[kitName(path)] = url;
/**
 * A host that can't serve .glb files beside the page (a Claude test page) can
 * store them elsewhere and set window.DROPLET_MODEL_URLS = { name: url } before
 * the game starts. Anything not named there loads from its usual place.
 */
const HOSTED = (globalThis as { DROPLET_MODEL_URLS?: Record<string, string> }).DROPLET_MODEL_URLS ?? {};
const urlOf = (name: string) => HOSTED[name] ?? URLS[name];

export interface ModelSource {
  scene: Group;
  clips: AnimationClip[];
}
export interface ClipInfo {
  duration: number;
  loop: boolean;
}

/** Loaded models by file name without extension: 'lucha', 'zombie', 'cannon'... */
export const MODELS: Record<string, ModelSource> = {};
/** Clip info by model name, then clip name. */
export const CLIPS: Record<string, Record<string, ClipInfo>> = {};

type Manifest = Record<string, { file: string; clips: Record<string, [number, string]> }>;
for (const list of [motions, revised] as unknown as Manifest[])
  for (const m of Object.values(list)) {
    const base = nameOf(m.file);
    CLIPS[base] = {};
    for (const [clip, [duration, mode]] of Object.entries(m.clips)) CLIPS[base][clip] = { duration, loop: mode === 'loop' };
  }

// The chests' Open clip isn't in a manifest: it plays once, 0.38 s (per the models guide).
for (const t of [0, 1, 2]) CLIPS['chest' + t] = { Open: { duration: 0.38, loop: false } };

/**
 * Models load when they're needed, not all up front: the game starts with the
 * player rigs and whatever is around the starting spot, then fetches the rest as
 * you get near (see Scene3D.prefetch). Until a model arrives, the thing it's for
 * shows its 2D drawing.
 */
const loader = new GLTFLoader();
const pending = new Map<string, Promise<void>>();

/** Is this a model file we have (as opposed to a Watershed model built in code)? */
export const isModelFile = (name: string) => name in URLS;
/** Loaded and ready? (Names that aren't model files count as ready.) */
export const ready = (name: string) => !!MODELS[name] || !isModelFile(name);

/** Start loading a model if it isn't loaded or loading yet. */
export function request(name: string): Promise<void> {
  if (MODELS[name] || !isModelFile(name)) return Promise.resolve();
  let p = pending.get(name);
  if (!p) {
    p = loader.loadAsync(urlOf(name)).then(
      (gltf) => {
        MODELS[name] = { scene: gltf.scene, clips: gltf.animations };
      },
      (err) => {
        // Let a later request try again (a dropped connection, say).
        pending.delete(name);
        console.warn(`model ${name} failed to load`, err);
      },
    );
    pending.set(name, p);
  }
  return p;
}

/** Load these models (all of them, with no list) and wait for them. */
export async function loadModels(names: string[] = Object.keys(URLS), onProgress?: (done: number, total: number) => void) {
  let done = 0;
  await Promise.all(names.map((n) => request(n).then(() => onProgress?.(++done, names.length))));
}

/** How many model files there are, and how many have loaded (for the readout). */
export const modelCounts = () => ({ loaded: Object.keys(MODELS).length, total: Object.keys(URLS).length });

/** Find a node by name, ignoring the rig suffix Blender adds on export. */
export function findNode(root: Object3D, name: string): Object3D | undefined {
  let hit: Object3D | undefined;
  root.traverse((o) => {
    if (!hit && (o.name === name || o.name.startsWith(name + '_') || o.name.startsWith(name + '.'))) hit = o;
  });
  return hit;
}
