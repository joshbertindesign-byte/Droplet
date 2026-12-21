# Bat Matriarch integration for main and camera

Only boss.glb ships at runtime. In src/render3d/models.ts add the import with the other imports and assign the URL after all model registration loops.

```ts
import mantleBoss from '../../assets/Mantle/boss.glb?url';
```

```ts
URLS.boss = mantleBoss;
```

Update any hosted DROPLET_MODEL_URLS.boss override. Preserve motions.json and the existing BossView3D state machine. Keep both boss and boulder in NEEDS3D.boss. The rock is a separate prop and should appear only during carry. Keep its existing local position and scale.

See [placement and rig details](README.md#integration). In both camera modes check mirrored flight, double-sided wing visibility, Summon, WindUp into Swoop, CarryRock into DropRock and Down. Verify one rock appears during carry and releases without a duplicate. Gameplay testing remains pending.
