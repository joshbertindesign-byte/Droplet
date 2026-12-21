# Equipping the shared player

Start with [SourceDrop](../SourceDrop/HANDOFF.md) for player registration, animations and sockets. Headgear includes identical copies of player.glb and equipment.mjs for standalone review. Register a single player URL.

Use separate equipment IDs such as hat.pirate, hat.beekeeper and hat.luchador to avoid collisions with the existing class rigs. Follow the [wardrobe example](README.md#runtime) for each player instance. The mask needs the skin binding in wear.mjs. Keep the body and its equipment under the same facing and scale transform.

Check swaps while running, jumping, dashing and holding an item. Verify that unequipping restores the spike and that other players retain their own equipment. Standalone checks have passed. In-game integration remains pending.
