# Droplet • Motion handoff

Open Viewer.html in a desktop browser with WebGL 2. It contains all 16 rigs. Select an actor, then a clip. Drag to rotate, scroll to zoom and scrub the time slider to pause. The viewer repeats one-shot clips for inspection. It is a standalone art tool and has no game logic.

## Runtime use

* Load a GLB as a whole scene. Keep the armature and all skinned meshes, which are scene siblings. For Three.js, clone with SkeletonUtils.clone and make a separate AnimationMixer for each character. Rigs and Enemies contain matching packed Blender 4.3 sources. In Blender, select the armature and switch actions in the Dope Sheet Action Editor. Imported names carry a rig suffix. Muted NLA tracks are intentional. Adjust the preview range to the selected action. GLB timings in seconds are authoritative.
* motions.json lists each relative GLB path, clip duration in seconds and playback mode. Use LoopOnce with clampWhenFinished for one-shots. Stop or crossfade to the next state. Avoid stacking clips with full weights. Gameplay owns movement, direction, hit detection, release events, targets and projectile trajectories. Use the simulation clock for hitstop. Keep the outer transform separate from animated nodes.
* The character rigs use local +Y up and face +Z. For the prior side view, rotate around Y by about 0.49 radians and scale by 25 world pixels per unit. Mirror the parent for leftward movement. Enemy models are authored in world-pixel units. Apply entity size to zombies and golems. Bats use size divided by 0.8. The Matriarch uses 4× the bat mesh scale. Flyers have a centered origin, ground units have a foot origin. Move the Matriarch origin 56 px above her entity anchor, the bee 22 px above. Size is external to the clip.
* Root > Body > Crest > Tip and Body > HandL / HandR are shared by the four droplet rigs. Rest transforms matter, including compressed Tip on hats. HatMount follows Crest, ElderAccessories follows Body, and the Luchador mask and gold trim follow skin weights. Blink.png is an optional texture swap. No facial blend shapes. Zombies use Root, Body, Crest and both hands. Golems use Root, Body and two fists named HandL and HandR. Flyers use Root, Body and WingL / WingR. Match names within a rig family. The wings and armored fists are weighted rigidly to their bones.
* Props are independent meshes. Use the game's placement for cannon aim and kick, hive, thrown or planted shield, cannonball and carried boulder. The viewer shows body actions only. No additional hitboxes, firing or damage events are embedded.

## Suggested transitions

| State | Clips and timing |
| --- | --- |
| Traversal | Idle or Run → Jump → Fall → Land. Cut to Fall at the apex. Adjust Run speed by horizontal velocity. Dash defaults to 0.16 s. Hurt can interrupt any action. Knockout lasts 1.4 s. |
| Luchador | Chop lasts 0.18 s. Retiming Grab to the actual grip window of 0.16–0.26 s accounts for heat. Carry loops. Throw, TossUp and Slam release from that pose. For aerial slams hold Dive to contact. Align Signature’s compression at 85% with impact, then recover. |
| Pirate | Sample Charge by charge / 2.4 and hold the last frame. Fire, Lob, Skim and FireDown mirror recoil for the four aim modes. Grape, hot and shadow shots share body motion. Ride balances above the rolling ball. Recall reaches for returning shots. |
| Beekeeper | PlaceHive / LiftHive, Grab → Carry, then SetBee, Release, Throw, TossUp or SendDown. Recall calls bees home. Use the separate worker bee for Patrol, Still, Hover, Swoop, Return, Sting, Held and Thrown. |
| Zombies | Walk → WindUp (0.45 s) → Lunge until landing → Recover (0.5 s). The brute lifts for 1 s before Hurl. Shieldbearer has Guard, Plant and Retrieve. Corpse is a separate color variant for Defeat, Held and Thrown. |
| Golems | Idle / Walk → WindUp (1.1 s) → Slam (0.45 s). Down lasts 3.5 s and Hop lasts 0.5 s. Ground travel and the hop arc stay external. |
| Bats | Hang → Unfold → Swoop → Rise → Hang. Stop Swoop at the simulation transition. Use shortest-path blending to rotate back into Hang. |
| Matriarch | Hover → WindUp (0.9 s) → Swoop, or Summon (1.1 s), or CarryRock (1.5 s) → DropRock. Down lasts 5 s. |

Clip durations without an explicit game timer are artistic defaults. Retiming or interrupting them should never delay simulation events. The Elder shares traversal clips for reuse. Greet is an optional presentation gesture.

## UI and keyring

KeyringSocket is attached to Body at local [-0.88, 0.59, 0.60]. Project to screen space. Use a top-center pivot on the transparent 96 × 112 artwork and start at 24% of the bare body height. Render as an overlay. Tier 0 is W (wood), 1 is S (silver) and 2 is G (gold). Preserve order and duplicates. Use Empty or any one-to-three-letter sequence. All 40 states have SVG and 2× PNG files. For separate keys, pivot at [17,16] within the 36 × 68 viewBox and use Keyring/sockets.json for [x,y,clockwise degrees].

UI contains 45 SVG/PNG pairs. Keep an 18-unit panel border when stretching. Icons are 4× and controls and panels 2×. Draw live text separately. UI/enamel.ts provides optional Pixi helpers.
