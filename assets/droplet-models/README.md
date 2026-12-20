# Droplet model integration

This directory holds the 18 revised GLBs. Use these files for the IDs listed below, including the round yellow worker bee. The [original motion pack](../droplet-motion/README.md) still supplies the players, UI, keyring and other props. Its viewer and Blender files show the earlier versions of these enemies. This handoff does not activate the new models in gameplay.

## Revised ground actors

![Skull droplets](Reference/DriftSkull.png)
![Rainjaw](Reference/Brute.png)
![Kite Knight](Reference/Reed.png)
![Stone and Quarry golems](Reference/Cairn.png)

The six revised actors use rigid animated nodes. Keep the full hierarchy. The earlier lineup in Reference/overview.png predates these changes. The existing corpse asset is unchanged.

* For zombie and big use the bouncing skulls at entity size. For shieldbearer use 1.1. Set wrapper yaw to 0.49 times facing and mirror wrapper X by facing. Set rotation.y to −0.49 on children marked userData.billboard for the fixed camera. This keeps the skull wisp and the knight cape and plume facing the viewer. Skip procedural squash.
* For brute use 1.5 scale and yaw 0.67 times facing with the same X mirror. Play Lift for the one-second warning, then Hurl on release. Keep the carried monster separate at the simulation offset of 74 times size above the floor.
* Each golem uses nine rocks (540 triangles) and eight clips. Keep the embedded base color map for faces, moss and mineral seams. The [source atlas](Reference/CairnAtlas.png) is for editing only.
* For golem and quarry use entity size. Play WindUp for 1.1 seconds then Slam for 0.45 seconds. The disconnected rock fists move independently. Keep hit timing in the simulation.
* Spawn shield separately from shieldbearer. Its origin is the middle of the 66-unit height. Use world X from the shield entity. For planted, center 33 above ground, yaw 0.87 times data.face. For carried, center 40 above ground with yaw 1.08 times facing and roll −0.165 times facing in ZYX order. For flat use center height 6, yaw 1.56 and roll −π/2. For held and thrown use the existing entity and spin around its center. Keep collision unchanged. Fit Plant to the 0.35 second warning and cancel Guard when stolen.
* The shield face and billboard materials are unlit. Guard the old flash traversal with an emissive property check before setting mesh material emissive colors.

## Loading with Three.js and Vite

In [stage.js](../../src/basin/stage.js), use the resolved art ID from Stage.sync. Preload the models you need before placing them. The example paths assume a module inside src/basin. Assets include their own textures.

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { AnimationMixer, Group, LoopOnce } from 'three'
import motions from '../../assets/droplet-models/motions.json'
import { bindTree } from '../../assets/droplet-models/World/wind.js'

const urls = import.meta.glob('../../assets/droplet-models/*/*.glb',
  { eager: true, query: '?url', import: 'default' })
const loader = new GLTFLoader()
const cache = new Map()

async function spawn(id) {
  const file = motions[id]?.file ??
    (id === 'tree' ? 'World/Rainwood.glb' : 'Props/' + id + '.glb')
  const url = urls['../../assets/droplet-models/' + file]
  if (!url) throw new Error('Unknown art ID ' + id)
  if (!cache.has(url)) cache.set(url, loader.loadAsync(url))
  const asset = await cache.get(url)
  const model = clone(asset.scene)
  const outer = new Group()
  outer.add(model)
  const mixer = new AnimationMixer(model)
  const wind = id === 'tree' ? bindTree(model) : null
  let active
  return {
    outer,
    play(name) {
      if (active?.getClip().name === name) return
      const clip = asset.animations.find(a => a.name === name)
      if (!clip) throw new Error(id + ' has no clip ' + name)
      active?.stop()
      active = mixer.clipAction(clip).reset()
      if (motions[id]?.clips[name]?.[1] !== 'loop') {
        active.setLoop(LoopOnce, 1)
        active.clampWhenFinished = true
      }
      active.play()
    },
    reset() { mixer.stopAllAction(); active = undefined },
    update(camera, dt, elapsed) {
      mixer.update(dt)
      wind?.(camera, elapsed)
    }
  }
}
```

For example, await `spawn('bee')` once on creation, add its `outer` to the scene and call `play('Hover')`. Update once per frame with the camera, delta and elapsed time in seconds. Use simulation time for hitstop. Call reset before pooling or replaying the same one-shot. Keep mixers bound to entity IDs because the existing stage pool reassigns objects by draw order. On despawn remove the wrapper and release its mixer. Share geometry and textures. Clone materials before changing individual flashes or opacity.

Stage.place is synchronous. Cache the loaded templates before entering that path or keep the existing placeholder until the instance is ready. Apply stage transforms to the wrapper so the GLB rest transforms survive. Preserve Pixi warnings, health indicators and effects. Skip the old procedural wing, hand and fist lookups on these models. Clips drive those joints. Avoid applying a second hang rotation or a second attack motion. The simulation still controls hitboxes, item release, damage and timing.

## Placement and clips

Use +Y up and +Z toward the viewer. Stage.place already negates game Y. Models use world pixels before entity scaling. [motions.json](motions.json) contains the 106 creature clip names, durations in seconds and loop policies.

| Art ID | Selection and placement |
| --- | --- |
| zombie, big, brute, shieldbearer, corpse | Foot anchor. Resolve death first, then shield AI, brute AI, heavy, ordinary. Retain entity scale and facing. Swap to corpse for the defeated state. |
| golem, quarry | Foot anchor. Use quarry when size exceeds 1. Scale by entity size. The fists use HandL and HandR. |
| bat, swift, brood | Center anchor. Select swift first, then brood, otherwise bat. Scale by size divided by 0.8. Use Hang, Unfold, Swoop and Rise on state transitions. |
| boss | Bat Matriarch. Use 4× base scale and center 56 px above the entity anchor. Keep the carried boulder separate. |
| bee | Friendly worker. Use the existing bee body Y or center 22 px above the entity anchor, applied once. Use Hover, Patrol, Sting and the other bee actions from the manifest. |
| barrel | Static. Bottom center, 36 × 40. Use for every hidden key tier. Remove on break. |
| chest0, chest1, chest2 | Bottom center, 44 × 30 closed. Use tier 0 wood, 1 silver, 2 gold. Swap on downgrade. Play Open once for 0.38 s. Allow 46 px vertical space. If the entity disappears immediately, retain a cosmetic copy until the clip ends. |
| tree | Rainwood. Ground pivot, decor scale and stage depth −480. Keep scale positive and uniform. Skip the procedural mirror and trunk sway. |

![Chests in tier order](Reference/chests.png)
![Barrel](Reference/barrel-preview.png)

## Rainwood

![Front, side and trunk](Reference/rainwood.jpg)

[wind.js](World/wind.js) turns the 29 curved foliage cards toward the camera and adds wind. Call the bound function after camera and parent transforms, before rendering. A third argument of 0 disables wind while keeping billboard tracking. Without the helper the GLB has static cards. The trunk uses scene lighting. Profile repeated trees as each instance has 30 draws.

## Integration checks

Verify independent playback on two copies, hanging and swooping bats, the bee's sting, golem slam, corpse carry, chest downgrade and opening, and tree alignment during camera movement. Review faces and texture seams at gameplay scale. The preview sheets frame each asset independently. These files have been checked as standalone assets. In-game placement and performance still need testing.
