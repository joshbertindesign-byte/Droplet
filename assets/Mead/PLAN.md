# Mead • Detail planning
The Slip question, asked of the hive: **Will this look good at game scale as a flat surface?**

## Record
- Size · 60 by 60 game pixels. The entity is `hw: 30, h: 60`.
- Pivot · Middle of the base.
- Movement · None. It never turns. The front always faces the camera.
- Most oblique view · The camera tilts from −20° to 45°. From above the lid and doorstep show their tops. From below the eave and the door's head show their undersides.
- Role · The beekeeper's home and weak point. Bees fly back into the door. It has to say hive first, and the keeper's second.

## Silhouette
The original spends 1,680 triangles on five smooth rings, a board and a dome, shaded by vertex colour. At 60 pixels it reads as a stack of plain rounded bands. The revision keeps a stacked outline and spends the budget on what the outline can carry: four coils that step in, a wide hat brim, a top-knot, the door frame standing proud, the doorstep, and the daisy breaking the brim on one side. Twelve sides hold the round at this size. The UV seams of the coils sit 105° to either side of the front, behind the outline the game camera sees.

## Decisions
- Coils · Geometry: one belly and one crease per coil. Paint: straw strands, cane stitches, the shadow in each crease, a slight change of hue from coil to coil.
- Plinth · Geometry: a short drum, wider than the first coil. Paint: planks, teal hoop, gold studs.
- Doorway · Geometry. It is a visible opening and the bees' target, so it is a real recess eight pixels deep with a floor, reveal and back wall. One quad column of the first coil is left out to make the hole. The frame covers the cut. Paint: frame blocks, keystone, studs, honeycomb on the back wall.
- Doorstep · Geometry. It breaks the base line in every view and catches light from above.
- Lid · Geometry: the brim and crown of a straw hat, with an eave so it shades the top coil from below. Paint: plaited rounds, the red ribbon and its two tails.
- Top-knot · Geometry, six sides. It is the tip of the outline.
- Daisy · A fixed cutout: one cupped fan of six petals with a button, tucked into the ribbon. The material is double-sided so its back shows too. It may narrow edge-on.
- Honey · Paint only. Four runs from under the lid and one bead on the doorstep, with a dark rim so they hold at 1×. Shine is kept off faces that look up.
- Back · Plain straw, hoop and hat. It is never seen in game and gets three quarters of the density.
- Hidden faces · The underside of the plinth and of the doorstep are flat dark wood at a fifth and a third of the density.

## Checks at 1×
Compare.png, Scale.png and FamilySmall.png. Three things were changed after looking at them. The door was enlarged and its inside darkened, because the original's black arch read more clearly. The stitches were thinned and quietened, because they read as tread. The straw was deepened, because the hive looked pale beside the Slip props.

## Cost
609 triangles, 586 vertices, one material, one 512px base colour. The original is 1,680 triangles and 5,040 vertices. Pivot and size are unchanged. Tributary's hive is 196 triangles and one 256px map, with a smooth dome and a painted entrance. This one costs about three times the triangles and four times the texels, spent on the stepped coils, the hat and the open doorway.

## Not done
- It has not been tried in the running game, beside the keeper's weapons or with bees entering.
- No damage states, glow or wobble. The game does not ask for them today.
- The honey is not emissive and there is no normal or roughness map, as with the Slip props.
