# Tarn • medium-priority review

Open Viewer.html locally. Select a model, motion and material mode and drag to orbit. One-shot clips repeat in the viewer. Angle.png normalizes sizes for inspection. SmallFront.png uses illustrative entity scales. Elder wears the original removable accessory mesh. The preview omits environment, gameplay physics and other actors.

## Renderer integration

Use the [shared pipeline](../PIPELINE.md). The two top-level golem GLBs are the final [Strata designs](Pair.png). Their earlier Tarn versions are superseded. This pack leaves the separate hive kit in control of hive.

In src/render3d/models.ts add the following after existing URL registration loops.

```ts
const tarn = import.meta.glob('../../assets/Tarn/*.glb', {
  query: '?url', import: 'default', eager: true
}) as Record<string, string>;
for (const [path, url] of Object.entries(tarn)) URLS[nameOf(path)] = url;
```

Import ./../../assets/Tarn/motions.json alongside the existing manifests and include it last in the CLIPS loop. Keep the existing enemy metadata. Use the separate player and elderKit entries together for Elder. For playable classes, retain current class rigs until their separate equipment is wired up.

In src/render3d/models.ts map zombie, big, shieldbearer, shield, golem and quarry to their matching GLBs here after REVISED registration. Check hosted URL overrides. Keep the existing clip metadata for the five animated enemies. Preserve simulation timing, collision, placement, facing and corpse swaps. The six models total 3,638 triangles. Each uses one embedded atlas (1024 px for the two Strata golems, 512 px for the others) and a separate mesh per moving group. Double-sided fixed surfaces replace camera tracking. Preserve double-sided materials. There are no billboard flags to process.

* Keep skull yaw 0.49 and existing size multipliers. Test Walk, Lunge and Thrown with the two fixed intersecting wisp sheets from above and the side.
* Keep the knight's folded cape and swept plume on their animation pivots. Load shield separately, centered at half its 66-unit height. Preserve ShieldView transforms and the Guard, Plant and Retrieve sequence. Check the grip side, flat state and spin.
* Use quarry when size exceeds 1. Keep the existing 1.1 s WindUp and 0.45 s Slam. Check hands against ground and adjacent actors.

## Elder Drip

Use this player.glb and motions.json as the single shared SourceDrop runtime version for all player classes and Elder. They add Greet to the same 29 actions. Register elderKit separately. In src/render3d/views3d.ts keep the giver class elder for dialogue and greeting logic, route its rig to player and request both player and elderKit in NEEDS3D.giver. After cloning the rig, attach a fresh clone of elderKit.scene to the Body bone at local identity. Keep SpikeCovered at zero. Preserve scale 25 and yaw 0.49. Disable regular headgear for this giver. The kit contains the existing glasses, facial hair and staff. Confirm eye alignment, staff contact, greeting playback and ordinary character equipment in game. Only standalone checks have run.

## Authoring

Tarn.blend contains the skulls, knight and shield. Strata/Strata.blend contains both golems. Enable the relevant NLA tracks on the prefixed objects. For regeneration copy original enemy GLBs and Props/shield.glb from assets/droplet-models plus droplet-motion/Rigs/elder.glb into rigs/. Put copies of the original golem.glb and quarry.glb in Strata/rigs/ too.

Run blender -b -t 4 -P forms.py -- bake followed by bash make.sh separately in Tarn and Strata. Copy the resulting Strata GLBs and maps up into Tarn. The bundled player already includes Greet. To regenerate the shared body from scratch, run python gen.py inside Base then python elder.py in Tarn. Run python audit.py, node validate.cjs, python build.py and python verify.py in Tarn. Requires Blender 4.3, NumPy, SciPy, Pillow, Playwright, Chromium, Three.js, esbuild and gltf-validator.
