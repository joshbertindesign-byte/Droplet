# Integrating Shoal on main and camera

Register the five top-level GLBs after existing URL loops in src/render3d/models.ts. Keep plain IDs and check hosted URL overrides.

```ts
const shoal = import.meta.glob('../../assets/Shoal/*.glb', {
  query: '?url', import: 'default', eager: true
}) as Record<string, string>;
for (const [path, url] of Object.entries(shoal)) URLS[nameOf(path)] = url;
```

## Worker bee direction

Apply the supplied renderer change once from the repository root when enabling the new bee.

```sh
git apply --check assets/Shoal/bee-facing.patch
git apply assets/Shoal/bee-facing.patch
```

This initializes yaw at 0.99 radians (57°), eases toward 1.28 (73°) during attacks and returns to 0.99 afterward. Keep signed X mirroring and velocity pitch. Avoid baking additional yaw into the model. Verify both directions on spawn, platform rest, pickup, dive and recovery.

See [rig and placement notes](README.md#integration) for brute and bat tests. The viewer loops clips for inspection. Preserve runtime one-shot flags.
