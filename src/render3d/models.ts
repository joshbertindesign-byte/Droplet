import { AnimationClip, Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import motions from '../../assets/droplet-motion/motions.json';
import revised from '../../assets/droplet-models/motions.json';

/**
 * The model library, found automatically (drop a new GLB in and it loads):
 * - assets/droplet-motion: the players' rigs, the original creatures and props;
 * - assets/droplet-models: the revised models (creatures, barrel, chests, the
 *   Rainwood tree). A revised model replaces the original with the same name.
 * Each folder's motions.json gives clip lengths and loop/once.
 *
 * Models are loaded once; views clone them (rigs with SkeletonUtils.clone).
 */
// Every creature in droplet-motion/Enemies has a revised version, so that folder
// isn't loaded (or shipped) at all.
const ORIGINAL = import.meta.glob('../../assets/droplet-motion/{Rigs,Props}/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const REVISED = import.meta.glob('../../assets/droplet-models/{Enemies,Props,World}/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const nameOf = (path: string) => path.split('/').pop()!.replace('.glb', '');
/** One URL per model name, revised winning. */
const URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(ORIGINAL)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(REVISED)) URLS[nameOf(path)] = url;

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

export async function loadModels(onProgress?: (done: number, total: number) => void) {
  const loader = new GLTFLoader();
  const entries = Object.entries(URLS);
  let done = 0;
  await Promise.all(
    entries.map(async ([name, url]) => {
      const gltf = await loader.loadAsync(url);
      MODELS[name] = { scene: gltf.scene, clips: gltf.animations };
      onProgress?.(++done, entries.length);
    }),
  );
}

/** Find a node by name, ignoring the rig suffix Blender adds on export. */
export function findNode(root: Object3D, name: string): Object3D | undefined {
  let hit: Object3D | undefined;
  root.traverse((o) => {
    if (!hit && (o.name === name || o.name.startsWith(name + '_') || o.name.startsWith(name + '.'))) hit = o;
  });
  return hit;
}
