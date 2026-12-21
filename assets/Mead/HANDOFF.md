# Integrating the Mead hive on main and camera

See [the runtime notes](README.md#runtime) and [the three hives at game scale](Hives.png). Only hive.glb ships at runtime. The viewer, Blender project, maps and previews are authoring files. No game files were changed.

Three files now answer to `hive`: the motion prop, Tributary's and this one. This is the one to use.

1. In src/render3d/models.ts add the import with the other imports and assign the URL after every model registration loop, Tributary's included. The last assignment wins. Keep Mead out of the KIT loop, which prefixes names.

```ts
import meadHive from '../../assets/Mead/hive.glb?url';
```

```ts
URLS.hive = meadHive;
```

If the Tributary glob from its handoff is in place, leave its hive out so the unused file is not shipped.

```ts
const tributary = import.meta.glob(['../../assets/Tributary/*.glb', '!../../assets/Tributary/hive.glb'], {
  query: '?url', import: 'default', eager: true
}) as Record<string, string>;
```

Update any hosted DROPLET_MODEL_URLS.hive override, as it takes precedence.

2. Change nothing in src/render3d/views3d.ts. NEEDS3D.hive already waits for `hive`. VIEWS3D.hive draws it still at `z: -110` with no turn, which is what the model is built for. The doorway faces +Z.

3. Test a cold load, then place and lift the hive as the beekeeper. Check both camera presets and both ends of the angle slider, 20° looking up and 45° looking down.

- Bees aim ten pixels above the hive's base. That point is inside the doorway, which is centred on x=0 and open from y=4.75 to y=17.9.
- The doorstep reaches z=38.6 from the pivot. That is 7.9 nearer the camera than the motion prop and 11.2 nearer than Tributary's hive. Check the keeper and bees still draw in front of it.
- The plinth is 63.8 wide. The motion prop is 66.2 and Tributary's hive 66.3. Check floor contact at platform edges.
- The rear is plain. If a view ever turns the hive, look at it first.

Preserve collision and the beekeeper logic. Gameplay testing remains pending.
