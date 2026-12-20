import { AnimationClip, Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import motions from '../../assets/droplet-motion/motions.json';

/**
 * The droplet-motion library: every rig, creature and prop GLB in
 * assets/droplet-motion, found automatically (drop a new GLB in and it loads),
 * plus each rig's clip list from motions.json (durations and loop/once).
 *
 * Models are loaded once; views clone them (rigs with SkeletonUtils.clone).
 */
const URLS = import.meta.glob('../../assets/droplet-motion/{Rigs,Enemies,Props}/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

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

for (const [name, m] of Object.entries(motions as unknown as Record<string, { file: string; clips: Record<string, [number, string]> }>)) {
  const base = m.file.split('/').pop()!.replace('.glb', '');
  CLIPS[base] = {};
  for (const [clip, [duration, mode]] of Object.entries(m.clips)) CLIPS[base][clip] = { duration, loop: mode === 'loop' };
  void name;
}

export async function loadModels(onProgress?: (done: number, total: number) => void) {
  const loader = new GLTFLoader();
  const entries = Object.entries(URLS);
  let done = 0;
  await Promise.all(
    entries.map(async ([path, url]) => {
      const gltf = await loader.loadAsync(url);
      const name = path.split('/').pop()!.replace('.glb', '');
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
