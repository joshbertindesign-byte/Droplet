# Droplet asset pipeline

Use [Tarn’s Stone and Quarry Golems](Tarn/Pair.png) as a reference for large characters. Budget the shape and the painted surface separately.

1. **Set the viewing conditions.** Record world scale, likely screen size, concurrent instance count, camera limits and animation extremes. Preserve gameplay anchors, collision and timing. Compare variants together at their actual relative sizes.
2. **Block the mesh first.** In clay, check the silhouette, weight, negative space between moving parts and overlaps from the side and above. Give important variants different proportions and profiles. For large actors, allow enough geometry to separate the masses and articulate the joints.
3. **Decide what can lie flat.** Ask “Will this read at game scale as a flat surface?” Use the surface for flush details. Use fixed folded or crossed sheets for thin details beyond the outline. Reserve volume for openings, motion, significant parallax and silhouette. Test edge-on views before adding polygons.
4. **Unwrap the approved mesh.** Check distortion with a grid, give focal surfaces enough texels and pad seams for mipmaps. Paint on the actual UVs or rasterize from local surface coordinates. Keep front-only features off rear faces.
5. **Give painting a dedicated pass.** Establish light and dark planes, material boundaries and the face or other focal point. Add directional edge highlights, chips, mineral veins, growth and wear where the form supports them. Vary these across parts. Use broad readable marks first. Keep fine accents subordinate to the face and action cues. Check the result before and after baked occlusion.
6. **Review in motion.** Compare clay, paint, wireframe and UV views under the same lighting. Inspect at 1× and enlarged, front, three-quarter, rear and steep angles. Check mirrored idle and action extremes. Revise geometry where silhouettes merge and repaint areas that still look generic or noisy.
7. **Deliver and verify.** Record triangle, material, texture and moving-group costs. Validate GLBs, clip names and durations. Include editable sources, previews and instructions for registration, dependencies, pivots and smoke tests. Distinguish standalone checks from gameplay testing.

The Stone Golem uses overlapping moss, leaves and a recessed water core. Quarry uses split shoulders, exposed crystals and warm mineral strata. Both keep the same attack timing. Their 958 and 1,140 triangles are examples for this scale, not universal targets.
