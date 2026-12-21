# Droplet environment studies

**Start with Underleaf.** This is the current art direction. The earlier studies are archived for comparison. For gameplay integration follow [HANDOFF.md](HANDOFF.md), including the removal of house roof traversal. This upload leaves the live game unchanged.

![Dewdrop Village](01.jpg)

## On another computer

Clone Droplet or update your local main branch. Open `assets/Underleaf/Underleaf.html` from your computer in a WebGL2 browser. It works offline. Use the zone selector, drag to pan, switch camera modes and expand the layer inspector. The [15-second recording](Underleaf.mp4) and numbered images are also ready to view.

## Edit and rebuild

Keep the whole repository together. The shared GLBs and textures live in sibling asset folders. The [canopy](canopy.png), scene composition in render.js, water.js, routes.js, zones.js and shell.html are the editable sources. The TypeScript files here are study snapshots. Keep live gameplay changes in src.

With Node.js 22 or newer, run these commands at the repository root. The second command installs the bundler locally without changing the game's manifest or lockfile.

```sh
npm ci
npm install --prefix assets/Underleaf --no-save --package-lock=false esbuild@0.28.2
node assets/Underleaf/rebuild.mjs
```

The last command replaces Underleaf.html. Pass `all` to rebuild every viewer, or pass `Habitat` or `Spindrift` for one earlier version. The Python capture and test utilities are optional. Their original Linux setup is described in the handoff.

## Earlier versions

- [Habitat](../Habitat/) covers the first 13-zone layout and [asset inventory](../Habitat/GUIDE.md).
- [Spindrift](../Spindrift/) preserves the After Rain motion study, earlier sky and water treatments, and a wet/dry comparison.
- [Bramble](../Bramble/) and [Copse](../Copse/) contain the authored houses and plants, Blender sources and three levels of detail.

Older roof planks, gutters and placement notes belong to the comparison studies. Use Underleaf for current decisions.
