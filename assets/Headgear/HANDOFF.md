# Equipping the shared player

Start with [SourceDrop](../SourceDrop/HANDOFF.md) for player registration, animations and sockets. Headgear includes identical copies of player.glb and equipment.mjs for standalone review. Register Tarn/player.glb once for all actors, including Elder. Keep the copies in Headgear and SourceDrop for standalone review only.

Use separate equipment IDs such as hat.pirate, hat.beekeeper and hat.luchador to avoid collisions with the existing class rigs. Follow the [wardrobe example](README.md#runtime) for each player instance. The mask needs the skin binding in wear.mjs. Keep the body and its equipment under the same facing and scale transform.

Check swaps while running, jumping, dashing and holding an item. Verify that unequipping restores the spike and that other players retain their own equipment. Standalone checks have passed. In-game integration remains pending.

## Loader and view changes

In src/render3d/models.ts register only the three accessories from this directory after the existing URL loops.

```ts
const hats = import.meta.glob('../../assets/Headgear/{pirate,beekeeper,luchador}.glb', {
  query: '?url', import: 'default', eager: true
})
for (const [path, url] of Object.entries(hats)) URLS['hat.' + nameOf(path)] = url as string
```

In src/render3d/views3d.ts map the three playable classes and elder to player in RIG_OF and use player for the fallback. Have dropletRig request player and all three hat IDs for players and adventurers. Keep the pirate cannon dependency. Set NEEDS3D.giver to request player and elderKit and follow Tarn for Elder’s attachment and Greet.

Create one wardrobe per cloned player or adventurer after applying body tint. Pass the loaded model records in the order below. Store the returned function on the view and reuse it on equipment changes.

```ts
const equip = wardrobe(this.rig.root, [
  MODELS['hat.pirate'], MODELS['hat.beekeeper'], MODELS['hat.luchador']
])
```

Use 0 for pirate, 1 for beekeeper, 2 for luchador and 3 for bare. Keep the equipped item independent of gameplay class. Leave the separate hive kit in control of hive. Test shared-body integration in game before deployment.
