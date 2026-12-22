# Frond

Three foreground plants for the perspective overworld. See Meadow.png and Jump.png for the same spot on foot and in the air. Village.png shows the four-leaf spray, Camp.png shows the higher trail, and Stone.png shows sparse growth on rock. Captures are 1280 × 720.

## Artwork

Edit the folded blades, clover and fern in src/render3d/fronds.ts. Each plant is a single mesh built once per renderer using the leaf and stem regions of the existing painted Bramble atlas. Patches supplies the UV gutters and vertex tints. Keep the distinctive shapes near the tips because most of the stem stays below the crop.

## Placement

src/render3d/foreground.ts seeds the row from the supporting floor's coordinates. A solid run at least nine tiles wide qualifies. Stone gets shorter blades at roughly half density. The world X and depth supply parallax. The camera's bottom ray sets the crop, with a lower profile through the center and clearance below the player.

The row takes 0.52 seconds to rise and 0.20 seconds to withdraw. Switching floors clears the previous row before the next one rises. There are no collisions or gameplay triggers. Run tests/foreground.test.ts to check transitions and projected heights.

## Scale review

Models.png shows the complete meshes. Open /assets/Frond/Viewer.html on the Vite development server and drag horizontally to rotate them. The game uses 1.85 times the original scale with a nominal height budget of 10.5% in the center and 20.5% at the sides before adjusting for plant size, aspect ratio and clearance.

## Layers and dew

The foreground layer sits in front of play and follows Scenery depth, with limits for the deck and near clip. The Scenery rows switch hides the plants and their water together. Flat view stays clear.

After changing a mesh, run `node assets/Frond/bake.mjs` to rebuild src/render3d/frondDew.json. DewLab finds two separated runoff paths per mesh. The leaf preset drives growth, sliding, hanging and falling. Garden draws visible beads in its foreground batch. Paths end below the crop, so the game omits splash rings. The viewer runs the same simulation.
