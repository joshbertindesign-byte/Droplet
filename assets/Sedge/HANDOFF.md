# Sedge • two triangles per clump
Use cover.js and Sedge512.png only at runtime. Load once with THREE.TextureLoader. Keep the default flipY. The four type IDs are grass 0, daisies 1, fern 2, moss stones 3. Each clump uses one upright tilted quad with an alpha cutoff and depth writes. Designed for the camera branch's side-scrolling projection. Avoid rotating them edge-on.

In src/render3d/depth.ts replace the oval tuft and deck dot loops for converted meadow runs. Reuse the room cache. Keep an array per room or visible chunk. For each supported surface:
```js
items.push(...scatter(s.x,-s.y,s.w,deckDepth,CAMERA.front,37+s.x*13+s.y,1))
```
Call cover(texture, items) once per nonempty batch and add the result to the room group. Use the actual support depth in world pixels. Exclude holes, caves, walls, narrow runs and floating platforms. Filter against tree and building footprints as needed. The algorithm keeps a 35 px band around the path clear. Front plants are smaller. Density 0.5 halves the approximate count. For stone use manually placed type 3. Seed is stable for fixed inputs.

Rebuild only on layout or setting changes. On removal dispose the InstancedMesh, geometry and material, keeping the shared texture until shutdown. The material uses Three WebGL onBeforeCompile and the uv_vertex chunk. No GLB loader or animation loop required. Preview includes two separate ground draws. Build uses Three.js, esbuild, Python Playwright and Chromium. The land texture and camera.ts are preview references from Rill.

Related platform kit Reach has its own HANDOFF.md. Keep its landing surfaces clear.
