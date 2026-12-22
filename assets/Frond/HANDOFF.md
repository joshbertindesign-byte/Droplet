# Frond

Three foreground plants for the perspective overworld. See Meadow.png and Jump.png for the same spot on foot and in the air. Village.png shows the four-leaf spray, Camp.png shows the higher trail, and Stone.png shows sparse growth on rock. Captures are 1280 × 720.

## Artwork

Edit the folded blades, clover and fern in src/render3d/fronds.ts. Each plant is a single mesh built once per renderer using the leaf and stem regions of the existing painted Bramble atlas. Patches supplies the UV gutters and vertex tints. Keep the distinctive shapes near the tips because most of the stem stays below the crop.

## Placement

src/render3d/foreground.ts seeds the row from the supporting floor's coordinates. A solid run at least nine tiles wide qualifies. Stone gets shorter blades at roughly half density. The world X and depth supply parallax. The camera's bottom ray sets the crop, with a lower profile through the center and clearance below the player.

The row takes 0.52 seconds to rise and 0.20 seconds to withdraw. Switching floors clears the previous row before the next one rises. There are no collisions or gameplay triggers. Run tests/foreground.test.ts to check transitions and projected heights.
