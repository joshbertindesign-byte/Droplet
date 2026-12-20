# Watershed art pass

Run `npm ci` and `npm run dev` with Node 24. The production build uses `npm run build`. This branch needs WebGL 2. The simulation, collision geometry, drops, recipes and input bindings are unchanged. Press C to cycle through the three classes, I for gear and K for skills.

## World art

The village collects rain in leaf eaves, spills it down cups into cisterns, and stores it in seed vessels. The anvil and bank keep their original interaction anchors. The three eaves meet the actual ledges 116 pixels above their floors. Reed lashings mark one-way platforms. Cut banks expose roots and small deposits. Cooler mineral seams appear in the quarry and caves.

All sources are in `src/basin` unless indicated.

| File | What it controls |
| --- | --- |
| sky.js | Four outdoor Pixi planes. Air, clouds, mountains and river hills move by 0.012, 0.047, 0.109 and 0.235 times camera travel. Clouds also drift independently. Cave rooms have a separate painting. |
| air.webp, cloud.webp, valley.webp | Painted sky, alpha clouds and a two-frame landscape atlas. Mountain frame [2,0,1532,398], river frame [2,456,1532,515] in x, y, width, height order. The two frames are independent sprites. |
| ground.js, ../render/scene.ts | Seeded soil, stone, cave rock, gate bars, islands and reed planks. Exposed spikes follow the simulation timer and warning flash. |
| village.js | Scenery, rain collector houses, fountain, lantern, signs, tower, camp, flora, crystals, gates to rooms, pedestal, workbench, bank and altar. |
| creatures.js | Zombie variants and corpse, shield, golem variants, bat family and Matriarch, weapons and summons, breakables, loot, ingredient grades, relics and burrows. |
| Ripple.glb, ripple.js, hats.js, ornaments.js | Skinned player and tinted villagers. Tricorn, beekeeper brim and the fitted Luchador mask with raised gold geometry. Elder has a staff and spectacles. Class headwear identifies the class. As on main, crafting and equipping individual gear tiers do not swap the character mesh. |
| tools.js, stage.js | Model batching, instance pools, poses, material states and orthographic projection. Models use positive Y up. Stage converts world coordinates and reads the state of Pixi views after sync. |
| ../render/enamel.ts | HUD, gear, bank, crafting and implemented skill glyphs. Placeholder skill nodes keep their existing text. |

## Verification and limits

Run `npm test` for simulation and mesh checks. Inspect aim and attack telegraphs when changing model scale. Pixi still computes the original view transforms, labels, warnings and effects. The 3D layer hides the corresponding original bodies. Both renderers are active, with a canvas texture transfer each frame. Profile on target devices before release. Cosmetic motions run at display cadence and simulation timing stays fixed. The sky and terrain are visual layers only.
