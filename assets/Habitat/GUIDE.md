# Droplet · A watershed at ground level

Review study for the two areas in main at 300471d. Open Habitat.html offline. Choose a zone, drag to pan, change elevation or switch to flat view. Each image below is a render from the viewer. Map positions are local to each area.

The viewer samples authored grid surfaces, ledges and objects. It simplifies depth, roof construction, ceilings, stateful fixtures and lighting. The player is a scale reference. Combat, physics, NPCs, dynamic spawns and quest conditions are absent. The proposed carvings, designs and paint treatments below are production recommendations. The study uses existing kit geometry and prototype leaf canopies.

## One storm ties the map together

Follow a drop after rain. A daisy catches it. A clover feeds a village gutter. Overflow undercuts the root, exposes a pebble seam and leaves a mineral rim underground. Repeat that rim on the bank, arch and quarry faces. A passerby should recognize where water collects even when nothing moves.

Give each frame one dominant large form and one quiet opening. Put small detail where something touches something else. A sprout belongs against damp bark, a lantern belongs between two tie points, and the brightest wear belongs where feet land. Leave dry stretches bare.

## Map studies

| View | Composition and next art pass |
| --- | --- |
| [Sunny Meadow](00.jpg) | Daisies against sky, a low four-leaf rosette, clear middle. Replace the five tree placements with two related groups and a clearing. Break the repeated turf edge with curled grass and a few seed hulls. |
| [Dewdrop Village](01.jpg) · [Flat](flat.jpg) | Burrow, upright shell and fallen shell share a catchment. Build three fitted cap ridges. Anchor the inlet to the loft and visually connect the gutter to the fountain. |
| [Bramble Ridge](02.jpg) | Let an exposed root explain the climb past the five remaining tree slots. Bury both ends. Vines follow cracks. Mushrooms cluster on the shaded side. Reserve sharp points for hazards. |
| [Crossroads Camp](03.jpg) | Test two halves of one folded seed husk as tent bodies. Put the painted inner ribs on the open face. Face both openings toward the existing fire. Preserve the warm and cool tent colors. |
| [Stone Hollow](04.jpg) | A cool damp seam descends to the altar. Paint the same line on adjacent low pebbles. Remove grassy caps from the tallest stacks. Leave the golem's movement and the wall spikes clear. |
| [Windy Peaks](05.jpg) | Leave the island gaps bright. A diagonal line of bent stems should emerge from below the frame at every angle. Add one sparse, wind-stripped seed head. |
| [Lookout Outpost](06.jpg) | Replace the square tower with a split reed holding a cupped seed casing. Keep the open viewing slot, a ladder and the flag. Offset the flower so its petals clear the tower cap. |
| [Old Quarry](07.jpg) | Use broken, dry faces with a pale mineral tide mark. Replace repeated mossy tops with exposed chipped strata. Leave the golem silhouette uninterrupted. |
| [Cave Mouth](08.jpg) | Echo the root passage. The last red caps mark the entrance. Reuse the same worn threshold on both sides of the door. |
| [Echo Cavern](09.jpg) | Let a fractured root lead to a blue outcrop. Keep distant crystal value below collectible value. Remove tiny decorative glints close to the Echo Crystal. |
| [Dripstone Depths](10.jpg) | Hang one family of long mineral teeth above a smaller fan. Paint the wet tips and use a single bead. Keep the heart's warm highlight unique. |
| [Roost Hollow](11.jpg) | Use hanging root fibers and dark husks in the outer thirds. Replace the bright leaf proxies with pale bare roots. Keep flight space open. |
| [Matriarch's Nest](12.jpg) | A broad root vault and two mineral fans frame the existing arena. Retain a quiet wall behind the boss and the reward spot. |

## Environment asset decisions

| Family | Decision | Production change |
| --- | --- | --- |
| Sky, cloud, valley, cave wall | Repaint distance cues | Retain Rill's depth separation. Replace recognizable full-size tree rows and settlement silhouettes with hazy seed heads and overlapping blade tips. Keep the cave wall dark behind relics. |
| Dirt, turf, stone, cave and edge fillers | Reuse Rill surfaces | Keep the deck, side faces and tile boundaries. Author damp and dry edge strips. Paint a few large breaks across several tiles to hide repeats. |
| Trees, shrubs, bank and stack | Change selection | Bypass Grove tree choices in miniature zones. Use Bramble and Copse by zone and altitude. Reserve isolated banks for transitions. Add a dry chipped version of the Rill stack. |
| Grass, flowers, moss, ferns | Reuse Sedge | Scatter in contact patches. Narrow the palette on stone. Use angled static planes and sparse front cover. Cull anything hiding a landing. |
| Planks, floating islands and roofs | Keep Reach geometry for planks and islands | Leave wooden perches floating. Preserve widths, top edges and island undersides. Give roof edges their own short bark profile that joins the cap. |
| House, house2, house3 | Fit Copse and Bramble | Use a separate walkable cap with a recessed stem. Keep the tall loft in the back row. Avoid solving height by stretching the whole shell. |
| Tent, tent2, tower, flag | Redesign silhouettes | Prototype the folded husks and reed tower first. Use one tapered cloth plane with a seed-fiber seam for the flag. Retain its sway. |
| Sign, post, lamp, lanterns | Adapt mounts | Bark slivers on a forked stem, pod lamps with amber windows. Keep board faces clear for live text. Preserve both arrows. Attach lantern endpoints to real supports. |
| Fountain, gutter, fork, fire | Reuse and connect | Keep Brook's readable basin and fixed water sheet. Align spout, falling bead and receiving bowl. Keep a recognizable fire above a low ash cup. |
| Bank, bench | Redesign bank housing, retain Brook anvil | A seed vault needs a visible lock, brass rim and deposit slot. Keep the anvil horn and striking face. A buried shell can carry the base. |
| Door, sealed, cavedoor, gate, rubble | Reuse interactions | Stone arch wedged under the root. Match the wet stripe across open and sealed versions. Keep the broken rock footprint and every gate tile. |
| Altar, pedestal, relic sockets | Paint selectively | Carry the quarry band onto the altar rim. Keep recesses dark and preserve each relic's hue and socket spacing. |
| Stal, stalagmite, cryst | Recompose Tributary | Attach stal to ceilings and stalagmite to floors. Pair by runoff direction. Keep cryst scenery distinct from the collectible crystal. |
| Thorn and stone spike | Keep Briar and Frost | Paint only the surrounding socket. Retain timing, exposed-side rules, telegraph colors and full travel. |
| Monster nests and hive | Keep Hollow and Mead | Blend the ground contact with debris. Preserve circular top reads, rings, threads, animation states and the current hive kit. |
| Barrels, crates, sacks, chests, cannon, thrown rocks | Keep existing gameplay shapes | Reuse the bark color and waterline at contact edges. Retain lid motion, rarity, handles, fuse, grab silhouettes and gameplay scale. Keep loose props visually distinct from fixed scenery. |
| Pickups, keys, relics, tokens | Protect contrast | Avoid matching decorative silhouettes or saturated glows behind them. Keep their existing models and state logic. |

## Implementation order

1. Start with the three roofs. In overworld.ts each starts at x 1640, 1960 or 2300 and spans 200, 180 or 210 px respectively. All tops are y 1244 above ground y 1360. Preserve the standable path and house center depth in views3d.ts and scene3d.ts. Check both end pixels and the center with a moving player, including the tallest hat. The preview's planks are measurement proxies.
2. Register Bramble and Copse as named libraries in models.ts. Use Copse/combine.mjs to share the material. In views3d.ts replace the explicit TreeView selection and its dependency list together. In depth.ts also replace the procedural tree selection in dressRoom for both rows. Otherwise ordinary trees return behind the giant leaves.
3. Select by area plus zone bounds in both axes. Stone Hollow sits below Windy Peaks. Old Quarry is below Lookout. Cave floors share X. Use fixed map anchors and stable seeds, independent of camera and client. Transition between groups with gaps. Do not translate every tree into one giant clover.
4. Preserve layers.ts and existing text anchors, interaction coordinates and collision. Respect the play, path, props, scenery, back and far layers. Keep the hive and burrow overlays on the play plane. Use local-only change for light, dew or color. Never change shared terrain or gate state for decoration.
5. Batch by model, level and spatial cell. Keep one visible level per placement. Use the flat-surface check before adding faces. Spend geometry on the outer bend, underside and contact edge. Paint ribs, veins, chips and wear into the planned UV regions. Review at actual screen size first. Then check backfaces, seams and clipping in the depth camera.
6. Validate in the real client at both camera extremes, low detail and touch settings. Compare draw calls and frame times with the same populated room. The scene study is unbatched and unsuitable for performance estimates.
