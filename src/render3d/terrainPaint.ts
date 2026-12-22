import { type MeshStandardMaterial, type Texture, Vector2 } from 'three';

// Reuse variants across chunk rebuilds. The Rill and quarry kits each load once.
const quarryMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
const bankMaterials = new WeakMap<MeshStandardMaterial, MeshStandardMaterial>();
export const QUARRY_BLEND = 210;

export function quarryPaint(base: MeshStandardMaterial, slate: Texture, left: number, right: number) {
  const cached = quarryMaterials.get(base);
  if (cached) return cached;
  const mat = base.clone();
  // The hillside already has a grass shader. Blend the stone first, under its grass.
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + '/quarry';
  mat.onBeforeCompile = (shader, gl) => {
    base.onBeforeCompile(shader, gl);
    shader.uniforms.quarrySlate = { value: slate };
    shader.uniforms.quarryEnds = { value: new Vector2(left, right) };
    shader.vertexShader = 'varying vec3 vTerrainPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vTerrainPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = 'varying vec3 vTerrainPosition; uniform sampler2D quarrySlate; uniform vec2 quarryEnds;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        float intoQuarry = min(vTerrainPosition.x - quarryEnds.x, quarryEnds.y - vTerrainPosition.x);
        float region = smoothstep(-${QUARRY_BLEND}.0, ${QUARRY_BLEND}.0, intoQuarry);
        if (region > 0.0) {
          vec3 dry = texture2D(quarrySlate, vMapUv).rgb;
          float grain = dot(dry, vec3(0.30, 0.59, 0.11));
          float threshold = 0.5 + 0.18 * sin(dot(vTerrainPosition, vec3(0.011, 0.022, 0.017)))
                            + 0.13 * sin(dot(vTerrainPosition, vec3(0.032, -0.013, 0.039)))
                            - 0.22 * (grain - 0.35);
          float dryWeight = smoothstep(threshold - 0.12, threshold + 0.12, region);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * dry, dryWeight);
        }`);
  };
  quarryMaterials.set(base, mat);
  return mat;
}

/** Carry the meadow paint over the lip, then let the painted bank break up into slate. */
export function bankPaint(bank: MeshStandardMaterial, grass: MeshStandardMaterial, slate: MeshStandardMaterial) {
  const cached = bankMaterials.get(bank);
  if (cached) return cached;
  const mat = bank.clone();
  mat.onBeforeCompile = shader => {
    shader.uniforms.turfMap = { value: grass.map };
    shader.uniforms.turfTint = { value: grass.color };
    shader.uniforms.slateMap = { value: slate.map };
    shader.uniforms.slateTint = { value: slate.color };
    shader.vertexShader = 'attribute vec2 bankLayer; varying vec2 vBankLayer; varying vec3 vBankPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vBankLayer = bankLayer;
        vBankPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = `
      varying vec2 vBankLayer;
      varying vec3 vBankPosition;
      uniform sampler2D turfMap, slateMap;
      uniform vec3 turfTint, slateTint;
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float belowLip = vBankLayer.x;
      vec3 turf = texture2D(turfMap, (vBankPosition.xz + vec2(0.0, belowLip)) / 220.0).rgb;
      float grain = dot(turf, vec3(0.30, 0.59, 0.11));
      float ripple = sin(dot(vBankPosition.xz, vec2(0.061, 0.048)));
      float lip = min(vBankLayer.y * 0.20, 7.0 + 16.0 * grain + 4.0 * ripple);
      diffuseColor.rgb = mix(turf * turfTint, diffuseColor.rgb, smoothstep(0.0, lip + 5.0, belowLip));
      float soilDepth = vBankLayer.y - 12.0 + 14.0 * ripple + 14.0 * (grain - 0.35);
      vec3 stone = texture2D(slateMap, vec2(vMapUv.x, 1.0 + vBankPosition.y / 200.0)).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, stone * slateTint, smoothstep(soilDepth - 16.0, soilDepth + 16.0, belowLip));
    `);
  };
  bankMaterials.set(bank, mat);
  return mat;
}
