# SourceDrop • shared playable body

Use the [Tarn version of this shared body](../Tarn/player.glb) at runtime so Elder can greet players. This folder preserves the original 29-clip authoring version. The single skinned primitive has 4,980 triangles, one 1024² color atlas and a relative morph with position and normal deltas. The body includes both bead hands. No equipment is embedded. The viewer's two figures are independent instances of this file.

## Fitting contract

* Rig space is Y up, +Z forward, floor pivot. Use the current scale 25 and turn 0.49. Keep class gameplay and action selection independent of body appearance. Elder remains a separate NPC.
* Make each hat a separate centered asset, origin at its seating plane, no world transform. Parent one fresh instance to HatMount under Crest. Its rest center is (0, 1.73, 0) in model space. The orange ring shows radius 0.69. Body radii here are 0.683 and 0.664. Start with a 0.72 opening and check clearance through animation. The spike curls toward local negative X.
* With no hat, or a hat with an open top, SpikeCovered stays at 0. For a closed hat set it to 1. The crown then reaches 1.92 instead of 2.644 in bind pose. Allow internal clearance above the seat of at least 0.19 plus motion margin. Keep covered brims deep enough to hide the transition. Never scale the Tip bone to fit a hat.
* Use fitHat(playerScene, hatClone, 'covered') or fitHat(playerScene, hatClone, 'out') from equipment.mjs. Call fitHat(playerScene) to unequip. Reuse or dispose the returned detached item as appropriate. The entire HatMount is reserved for that single item. Keep independent accessories on BackSocket, HandL or HandR using local equipment offsets. Preserve KeyringSocket for existing overlay art.
* Use SkeletonUtils.clone per actor. Clone materials per actor before applying tint. Attach equipment after body tinting. Keep the pirate cannon independent.

## Renderer handoff

Follow the [Tarn registration instructions](../Tarn/HANDOFF.md) in src/render3d/models.ts. Register only Tarn/player.glb and Tarn/motions.json for player. These contain all 29 shared and class actions plus Greet. Exclude SourceDrop/player.glb and Headgear/player.glb from runtime registration. Update RIG_OF, fallback and prefetch in views3d.ts to request player for lucha, pirate and bee. Preserve the cls field for action logic. The 12 shared actions use the lucha source. Class-specific actions share the same skeleton. Recall is Pirate and BeeRecall is Beekeeper. Retain clip loop flags and preserve gameplay timing. Test mirrored movement, rapid equipment changes, keyring, carry and class actions in game. Use the [Headgear adapter](../Headgear/HANDOFF.md) for the three fitted items. The luchador mask follows the skeleton directly.

## Source

Player.blend is the editable import with packed texture. The GLB is authoritative. To regenerate, link rigs to assets/droplet-motion/Rigs with its parent motions.json available. Run python gen.py with NumPy, SciPy and Pillow, then blender -b -P source.py. For the offline viewer run python build.py with esbuild, three, Chromium and Playwright. node validate.cjs requires gltf-validator. node check.mjs tests both shapes during all 29 clips and verifies clone independence. The runtime viewer replays all actions for inspection.
