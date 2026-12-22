import { Float32BufferAttribute, type Mesh, type Object3D, SkinnedMesh, Uint16BufferAttribute } from 'three';
import { findNode, MODELS } from './models';
import { ADVENTURE_ART } from '../render/adventure';
import type { Rig } from './rig';

/**
 * Worn equipment. Every droplet (the three classes, adventurers, Elder Drip) is
 * the same body (assets/Tarn/player.glb, the SourceDrop body with all 30
 * moves); what makes a class look like itself is what it wears, put on the
 * body's mounts (assets/SourceDrop/HANDOFF.md, the fitting contract):
 * - HatMount, on the crest: one hat (a closed hat tucks the spike in:
 *   SpikeCovered 1; with no hat, or an open one, the spike shows);
 * - BackSocket, HandL, HandR: other accessories, at their own offsets;
 * - Body: things on the body as a whole (Elder's glasses, moustache and staff);
 * - 'fit': a piece that bends with the body (the luchador's mask), skinned to
 *   the body's Body and Crest bones at load (see fit below).
 * KeyringSocket is the keyring's (the HUD draws it there).
 *
 * The headgear is the Regalia kit (assets/Regalia): five levels of hat per
 * class, loaded as 'hat.pirate1' ... 'hat.lucha5'. A player wears the hat in
 * their class's hat slot (game/gear.ts); adventurers wear level 1. A mask takes
 * the hat slot: one piece of headgear at a time.
 *
 * An open table: a new hat or cape is an entry here and a GLB. One thing per
 * slot: wearing a new hat replaces the hat. A class's costume is what it wears
 * by default (COSTUME); the gear system can replace it through wornBy's `extra`.
 * What a droplet wears never changes how it plays.
 */
export interface Equipment {
  /** The model file (a models.ts name). */
  file: string;
  /** Where it goes: a node of the body ('HatMount', 'BackSocket', 'Body'...), or 'fit'. */
  mount: string;
  /** One thing per slot: 'hat', 'back', 'face'... */
  slot: string;
  /** The body's shape keys while it's worn ('SpikeCovered': the spike tucks under a closed hat). */
  morphs?: Record<string, number>;
}

export const EQUIPMENT: Record<string, Equipment> = {
  elder: { file: 'elderKit', mount: 'Body', slot: 'face' },
};

for (const [slot, files] of Object.entries(ADVENTURE_ART)) {
  const mount = slot === 'back' ? 'BackSocket' : 'Crest';
  for (const file of files) EQUIPMENT[file] = { file, mount, slot };
}

/**
 * Class hats (the Regalia kit): one model per class and hat level, named by the
 * hat's look ('<class><level>': game/gear.ts makeHat), as 'hat.<look>'. Closed
 * hats sit on HatMount with the spike tucked in; the luchador's masks are fitted.
 * A new class's hats: its GLBs in the kit and a row here.
 */
export const HAT_LEVELS_ART = 5;
const HAT_MOUNT: Record<string, 'HatMount' | 'fit'> = { pirate: 'HatMount', bee: 'HatMount', lucha: 'fit' };
for (const [cls, mount] of Object.entries(HAT_MOUNT))
  for (let n = 1; n <= HAT_LEVELS_ART; n++) {
    const id = `hat.${cls}${n}`;
    EQUIPMENT[id] = mount === 'fit' ? { file: id, mount, slot: 'hat' } : { file: id, mount, slot: 'hat', morphs: { SpikeCovered: 1 } };
  }

/** The equipment a hat item's look names, if there's a model for it. */
export const hatId = (look: string | undefined) => (look && EQUIPMENT['hat.' + look] ? 'hat.' + look : undefined);

/** What each kind of droplet wears by default: its costume (the class's level 1 hat). Elder wears no hat. */
export const COSTUME: Record<string, string[]> = {
  lucha: ['hat.lucha1'],
  pirate: ['hat.pirate1'],
  bee: ['hat.bee1'],
  elder: ['elder'],
};

/**
 * What a droplet of this class wears: its costume, with anything in `extra`
 * taking over its slot. `bare` lists slots left empty (a player who took their hat off).
 */
export function wornBy(cls: string, extra: string[] = [], bare: string[] = []): string[] {
  const out = new Map<string, string>();
  for (const id of [...(COSTUME[cls] ?? []), ...extra]) {
    const eq = EQUIPMENT[id];
    if (eq) out.set(eq.slot, id);
  }
  for (const slot of bare) out.delete(slot);
  return [...out.values()];
}

/** The model files these need. */
export const equipmentFiles = (ids: string[]) => ids.map((id) => EQUIPMENT[id]?.file).filter((f): f is string => !!f);

/**
 * Put equipment on a body (a Rig of the shared player): returns what was added,
 * to take off with `takeOff`. The model must be loaded (see NEEDS3D).
 */
export function wear(rig: Rig, id: string): Object3D[] {
  const eq = EQUIPMENT[id];
  const src = eq && MODELS[eq.file];
  if (!eq || !src) return [];
  const body = bodyMesh(rig.root);
  let piece: Object3D | undefined;
  if (eq.mount === 'fit') {
    const skin = body as SkinnedMesh | undefined;
    if (skin?.isSkinnedMesh) {
      piece = fit(src.scene, skin);
      skin.parent!.add(piece);
    }
  } else {
    const mount = findNode(rig.root, eq.mount);
    if (mount) {
      piece = src.scene.clone(true);
      mount.add(piece);
    }
  }
  if (!piece) return [];
  rig.adopt(piece);
  for (const [key, value] of Object.entries(eq.morphs ?? {})) rig.morph(key, value);
  return [piece];
}

/** Take equipment off again (and let the spike back out). */
export function takeOff(rig: Rig, pieces: Object3D[]) {
  for (const p of pieces) {
    p.removeFromParent();
    p.traverse((o) => {
      const m = o as Mesh;
      if ((m as SkinnedMesh).isSkinnedMesh) m.geometry.dispose();
    });
  }
  rig.morph('SpikeCovered', 0);
}

/**
 * The luchador's mask, fitted to one body (the Headgear kit's wear.mjs): its
 * shell is stored in hat coordinates, seated at the hat's rest height (1.73),
 * and bent with the body by weighting each point between the Body and Crest
 * bones by its height, so it follows the eyes through squash and tilt. Its own
 * copy of the geometry (dispose it with the mask).
 */
function fit(scene: Object3D, body: SkinnedMesh): SkinnedMesh {
  let src: Mesh | undefined;
  scene.traverse((o) => {
    if (!src && (o as Mesh).isMesh) src = o as Mesh;
  });
  const g = src!.geometry.clone();
  g.translate(0, 1.73, 0);
  const n = g.attributes.position.count;
  const joints: number[] = [];
  const weights: number[] = [];
  for (let i = 0; i < n; i++) {
    let t = Math.min(1, Math.max(0, (g.attributes.position.getY(i) - 1.1) / 0.72));
    t = t * t * (3 - 2 * t);
    joints.push(1, 2, 0, 0); // Body, Crest (the body's joints: Root, Body, Crest, Tip, HandL, HandR)
    weights.push(1 - t, t, 0, 0);
  }
  g.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  const mask = new SkinnedMesh(g, src!.material);
  mask.name = 'FittedMask';
  mask.bind(body.skeleton, body.bindMatrix);
  mask.frustumCulled = false;
  return mask;
}

/** The body's own skinned mesh (the one with the shape keys). */
export function bodyMesh(root: Object3D): Mesh | undefined {
  let hit: Mesh | undefined;
  root.traverse((o) => {
    const m = o as Mesh;
    if (!hit && m.isMesh && m.morphTargetDictionary?.SpikeCovered !== undefined) hit = m;
  });
  return hit;
}
