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
| Skills | K | Choose a Pirate character at launch. Learn a playable skill with A and refund with S. Flowers frame the paths. Green dots identify implemented skills. |
| Workbench | F at a town workbench with free hands | The header counts common, uncommon and rare drops. Small dots indicate gear tier. Move down past the third row to reveal more recipes. Check costs and level warnings before crafting. |
| Bank | F at the counter with free hands | Move between chest, carried key and stored key shelves. Carry a chest to the counter and press F to deposit it. After withdrawal use down + F to open it on the ground. |

## Mouse, touch and pen

Every menu also works with a pointer, beside the keys and gamepad (`src/render/hits.ts`, `src/client/menupointer.ts`):

- A mouse highlights what it's over; a click does it (craft, wear, take out, learn). The wheel scrolls.
- A finger's first tap picks a tile so you can read about it; a second tap, or the action button under the grid, does it.
- ✕ closes, as does a press outside the frame. ▲ ▼ page through a long grid.
- The skill garden has Learn and Take back buttons.
- Mouse players get Bag and Skills buttons beside Camera; touch players use Gear and Skills in the touch controls.

A menu lists what can be pressed as it draws (`hits.add(...)`), so a new menu or tile gets pointer control by adding its rectangle. The selection is shared with the keys.

## Class hats

Each of the 15 class hats has its own thumbnail (`pirate1.png` … `lucha5.png`, baked from `assets/Regalia`); a hat item shows its `look`, and hat recipes count up the hat ladder (levels 2 to 5).

## Download size

The four frames and the impact sheet are stored as WebP (7.4 MB of PNG to 0.75 MB). After regenerating art, run `python3 assets/webp-menus.py` (needs Pillow) to convert the new PNGs.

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
