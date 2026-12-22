import { AnimationClip, Group, Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import motions from '../../assets/droplet-motion/motions.json';
import revised from '../../assets/droplet-models/motions.json';
import tarn from '../../assets/Tarn/motions.json';
import mantleBoss from '../../assets/Mantle/boss.glb?url';
import meadHive from '../../assets/Mead/hive.glb?url';

/**
 * The model library, found automatically (drop a new GLB in and it loads), in
 * order, a later file replacing an earlier one of the same name:
 * - assets/droplet-motion: the original props (and motion data for the rigs);
 * - assets/droplet-models: the revised models (barrel, chests, the World set);
 * - the art kits' model files, named "<Kit>.<file>" (see KIT);
 * - the kits that replace models by name (each kit's HANDOFF.md): Tributary
 *   (keys, item drops, relics, cave spires; not its hive, which another kit
 *   will own), Slip (crate, sack, cannon), Eddy (every cannonball skin,
 *   boulder, ingredient pickups, altar token; not its fallen droplet: every
 *   monster keeps its own model as a corpse), Shoal (bee,
 *   bats, brute), Tarn (the shared player body, Elder's kit, skull zombies,
 *   both golems), Stag (beetle and bark shield), Mantle (the Bat Matriarch) and Mead
 *   (the keeper's hive);
 * - Headgear: the class hats and mask, worn on that body (equipment.ts).
 *   (SourceDrop is the body's authoring copy: Tarn's player.glb, which adds
 *   Elder's Greet, is the one used.)
 * Each folder's motions.json gives clip lengths and loop/once.
 *
 * Files a later kit replaces aren't loaded (or shipped) at all.
 *
 * Models are loaded once; views clone them (rigs with SkeletonUtils.clone).
 */
// The players' old class rigs are replaced by the shared body (Tarn) and its equipment; the old
// props by Eddy (ball, boulder), Slip (cannon) and Mead (hive); the old shield by Stag's.
const ORIGINAL = import.meta.glob(['../../assets/droplet-motion/Props/*.glb', '!../../assets/droplet-motion/Props/{shield,ball,boulder,cannon,hive}.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
// The revised creatures are all replaced by Shoal, Tarn, Eddy and Mantle, and the shield by Stag's.
// The Watershed Rainwood is replaced by the Grove kit's trees (render3d/grove.ts).
const REVISED = import.meta.glob(['../../assets/droplet-models/{Props,World}/*.glb', '!../../assets/droplet-models/Props/shield.glb', '!../../assets/droplet-models/World/Rainwood.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/**
 * The art kits' model files (assets/<Kit>, see their HANDOFF.md), named
 * "<Kit>.<file>": Hollow's burrows ('Hollow.Open'...), Briar's wall spikes
 * ('Briar.Briar', 'Briar.Frost') and Estuary's village library at its near and
 * middle detail ('Estuary.Estuary_LOD0', 'Estuary.Estuary_LOD1'; its far cards
 * are for distant scenery, which the game doesn't use, so they aren't shipped).
 * Other kits' example files (Rill's fixed terrain spans, Reach's modules, Delta,
 * which Estuary includes) aren't used either: those kits are built from code.
 */
const KIT = import.meta.glob(['../../assets/Bramble/Bramble.glb', '../../assets/Copse/Copse.glb', '../../assets/Quarry/quarry.glb', '../../assets/Sprig/sprig.glb', '../../assets/Reed/lookout.glb', '../../assets/Pennon/pennon.glb', '../../assets/Walnut/vault.glb', '../../assets/Husk/{warm,cool}.glb', '../../assets/Brook/{fountain,bench}.glb', '../../assets/{Hollow,Briar,Grove}/*.glb', '../../assets/Estuary/Estuary_LOD{0,1}.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** Kits whose files replace models by plain name (Tributary's hive is left out: the Mead kit owns the hive). */
const REPLACING = import.meta.glob(['../../assets/{Tributary,Slip,Eddy,Shoal,Tarn,Stag}/*.glb', '!../../assets/Tarn/{shieldbearer,shield}.glb', '!../../assets/Tributary/hive.glb', '!../../assets/Eddy/corpse.glb'], { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** The Regalia kit's class hats, five levels each, as 'hat.pirate1' ... 'hat.lucha5' (they replace the Headgear kit's three, which are its level 3 designs). */
const HEADGEAR = import.meta.glob('../../assets/Regalia/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const nameOf = (path: string) => path.split('/').pop()!.replace('.glb', '');
const kitName = (path: string) => path.split('/').slice(-2).join('.').replace('.glb', '');
/** One URL per model name, later kits winning. */
const URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(ORIGINAL)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(REVISED)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(KIT)) URLS[kitName(path)] = url;
for (const [path, url] of Object.entries(REPLACING)) URLS[nameOf(path)] = url;
for (const [path, url] of Object.entries(HEADGEAR)) URLS['hat.' + nameOf(path)] = url;
const PETAL = import.meta.glob('../../assets/Petal/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
for (const [path, url] of Object.entries(PETAL)) URLS[nameOf(path)] = url;
URLS.boss = mantleBoss;
// The keeper's hive (the Mead kit) answers to 'hive', over the motion library's and Tributary's.
URLS.hive = meadHive;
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

/** Loaded models by file name without extension: 'player', 'zombie', 'cannon'... */
export const MODELS: Record<string, ModelSource> = {};
/** Clip info by model name, then clip name. */
export const CLIPS: Record<string, Record<string, ClipInfo>> = {};

type Manifest = Record<string, { file: string; clips: Record<string, [number, string]> }>;
// The shared player's clips (Tarn) come last: they're the ones its file has.
for (const list of [motions, revised, tarn] as unknown as Manifest[])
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
 * you get near (see Scene3D.prefetch).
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
