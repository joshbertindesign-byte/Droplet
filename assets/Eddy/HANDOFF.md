# Integrating Eddy on main and camera

Use the [placement and animation guide](README.md#handoff-for-main-and-camera) and [scale reference](Scale.png). Only the 11 GLBs ship at runtime.

1. In `src/render3d/models.ts`, register after the existing URL loops. Preserve plain file IDs. Update any hosted DROPLET_MODEL_URLS overrides for these IDs as they take precedence.

```ts
const eddy = import.meta.glob('../../assets/Eddy/*.glb', {
  query: '?url', import: 'default', eager: true
}) as Record<string, string>;
for (const [path, url] of Object.entries(eddy)) URLS[nameOf(path)] = url;
```

2. In `src/render3d/views3d.ts` define this helper above VIEWS3D.ball. Replace its local name calculation with `const name = ballModel(e)` and update the existing prefetch entry.

```ts
function ballModel(e: Entity) {
  const d = e.data;
  return d.grape ? 'grape' : d.spikes ? 'spiked' : d.hot ? 'hot' : d.shadow ? 'shadow' : 'ball';
}
NEEDS3D.ball = e => [ballModel(e)];
```

3. Keep all existing alpha, glow and physics logic. Test a cold load with each shot type and a combined spiked shadow shot. Confirm the fallen droplet transitions from Thrown to Defeat on landing. Check the remaining placements using the guide above.
