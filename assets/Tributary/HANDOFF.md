# Integrating Tributary on main and camera

See [the ID and pivot table](README.md#runtime-map) and [game-scale preview](Scale.png). Use the 12 non-hive GLBs. The separate hive kit owns the hive ID. The viewer, Blender project, source maps and previews are authoring files.

1. In src/render3d/models.ts add the following after registering REVISED. Preserve the separate hive kit registration. The KIT loop prefixes names, so keep these files out of that loop.

```ts
const tributary = import.meta.glob(['../../assets/Tributary/*.glb', '!../../assets/Tributary/hive.glb'], {
  query: '?url', import: 'default', eager: true
}) as Record<string, string>;
for (const [path, url] of Object.entries(tributary)) URLS[nameOf(path)] = url;
```

2. In src/render3d/views3d.ts extend the existing NEEDS3D table before spawning views. Preserve the existing hive dependency and tree selection.

```ts
NEEDS3D.key = e => ['key' + e.data.tier];
NEEDS3D.item = e => [e.data.item?.type ?? 'equipment'];
NEEDS3D.relic = e => [e.data.relic];
```

Extend NEEDS3D.decor to return [e.data.t] for stal and cryst. Leave the existing tree branch intact. The crystal ID is a quest relic. The cryst ID is scenery.

3. In src/render3d/depth.ts the background scenery helper caches village models independently. Request cryst and stalagmite on cave entry, then pass loaded templates to the dressing builder and clone them per placement. For floor rows select stalagmite wherever the old selector used stal. Keep authored ceiling stal anchors unchanged. Rebuild dressing once if assets arrive after room creation. Keep the existing fallback until they load.

4. Test cold loads and room changes in both camera presets. Check all key tiers, held and dropped relics, each item category, the hive entrance, and floor and ceiling contact. Preserve shared physics, collision, loot, keyring UI and save data. The standalone viewer tests the assets only.
