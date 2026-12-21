# Wooden menus

These menus are wired into the existing game. The PNGs are committed, so a normal build needs no art tools.

## Run and verify

Use Node 24 and run these commands from the repository root.

```sh
npm ci
npm test
npm run build
npm run dev
```

Open the local URL printed by Vite. Use arrows or the D-pad to move and A to confirm. K or Escape closes a menu.

| Menu | Open | Check |
| --- | --- | --- |
| Inventory | I | Collect two keys of one tier. They share one tile. Select gear to wear or remove it. Only owned items appear. |
| Skills | K | Switch to Pirate before opening. Learn a playable skill with A and refund with S. Flowers frame the paths. Green dots identify implemented skills. |
| Workbench | F at a town workbench with free hands | The header counts common, uncommon and rare drops. Small dots indicate gear tier. Move down past the third row to reveal more recipes. Check costs and level warnings before crafting. |
| Bank | F at the counter with free hands | Move between chest, carried key and stored key shelves. Carry a chest to the counter and press F to deposit it. After withdrawal use down + F to open it on the ground. |

## Integrate or extend

- Keep the checked-in files in `src/assets/inventory/`. Vite imports the PNGs through `src/render/uiart.ts`. The existing UI loader registers each filename under the `box-` prefix. Live text, counts and highlights remain in Pixi.
- Edit `src/render/gearmenus.ts` for inventory and recipes, and `src/render/menus.ts` for bank shelf data. Each menu item names a model without its extension. Keep simulation indices in commands when grouping items. The existing game systems validate commands.
- `src/render/listmenu.ts` handles selection and scrolling. Grids show six columns and three rows. The bank supports five chest spaces, three carried keys and three stored key tiers. If capacities change, revise the shelf spacing too.
- `src/render/skillpanel.ts` lays out the skill paths. The garden uses the same centered frame as the other menus, stretched for the skill tree. Bud, bloom and seed textures indicate available, learned and locked skills.
- The models for keys, ingredients, hats and chests come from Tributary, Eddy, Headgear and droplet-models. Adventure gear and weapon attachments use the shared world pickup models. The workbench adds slot icons to distinguish them.

## Rebuild artwork after changing models

Install Chrome and the optional Playwright driver. Run from the repository root with the full assets checkout.

```sh
npm install --no-save --package-lock=false playwright-core
node assets/bake-inventory.mjs
npm run build
```

The generator uses local GLBs and the painted atlas embedded in the wooden chest. It renders 192 px thumbnails with Three.js and creates the frames at twice their display size. If the chest UV layout changes, adjust the atlas crops in the generator. Keep text out of baked textures. Inspect all four menus and commit the generator with the regenerated PNGs. No browser automation runs in the game.
