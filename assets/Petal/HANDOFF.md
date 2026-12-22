# Petal · adventure gear

Columns in Lineup.png show Plain, Fine, Grand, then the Bat Wings quest reward. The last row samples the shared run clip at 25 px per model unit. The lower views use Regalia hats for scale. The sheet is a standalone rig preview.

| Slot | Mount | Plain | Fine | Grand | Quest |
| --- | --- | ---: | ---: | ---: | ---: |
| Folded leaf cape or Bat Wings | BackSocket | 54 | 98 | 118 | 118 |
| Dew pendant | Crest | 48 | 48 | 48 | |

The leaf, spring and blossom are painted directly on both faces of the stone. The DewPendant node pivots at its hidden attachment. The renderer applies a damped swing on local Z after the body animation. The static sheet shows the neutral hang.

Counts are triangles. Each GLB has one double-sided mesh, one material, one embedded texture (128 × 128 for pendants, 256 × 256 for back pieces) and no additional bones or clips. All mounts use the player's local axes. Slot replacement and class hats are independent.

From the repo root run `node assets/Petal/build.mjs` with Three.js, Playwright and its Chromium browser installed. Edit the painted paths and geometry in gear.js. The exporter reloads the GLBs before rendering the sheet and seven 192 px inventory portraits. Keep their filenames aligned with src/render/adventure.ts. Ground drops retain Tributary's category silhouette.

For a play check, equip each tier in the inventory, run and turn, swap hats and remove the hat. Replace a cape with Bat Wings and confirm only one back piece remains. Inspect both directions and verify the keyring, eyes and hands remain readable.
