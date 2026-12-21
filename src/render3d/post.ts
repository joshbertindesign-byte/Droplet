import {
  Color,
  CustomBlending,
  DepthTexture,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

/**
 * Distance blur and haze, after Donkey Kong Country: Tropical Freeze: the
 * activity plane stays sharp, and everything behind it goes softer and hazier
 * the further back it is, so the eye reads the playable plane first and the
 * distance melts away instead of ending in a hard line.
 *
 * Fog can only tint each pixel; it can't soften an edge. So the 3D world is
 * drawn into an image first (with its depth), and a few passes finish it:
 *
 * 1. Far layer (quarter size): each pixel's colour, hazed by its distance,
 *    weighted by how blurred it should be (none on the activity plane). Near
 *    things weigh nothing, so they never smear into what's behind them; nor
 *    does the horizon's haze curtain, which is soft already.
 * 2. Blur that layer (across then down, twice).
 * 3. Put it together over the backdrop: a sharp pixel stays sharp, a far one
 *    takes the blurred colour, and where the world ends against the backdrop
 *    the blurred far layer spills over the edge, so the end of the ground and
 *    the tops of far trees fade softly into the backdrop.
 *
 * Settings: Distance blur (camera.ts) scales the blur; the haze matches the
 * fog curve (DEPTH.haze), and the backdrop gets the same haze colour (sky3d.ts).
 */

const QUAD = new PlaneGeometry(2, 2);

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Shared by the passes: depth to distance behind the activity plane, blur amount and haze. */
const COMMON = /* glsl */ `
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
uniform float uPlane;      // camera distance to the activity plane
uniform float uFocus;      // sharp up to this far behind the plane
uniform float uBlurRange;  // fully blurred this much further back
uniform float uBlur;       // Distance blur setting
uniform vec3 uHaze;        // haze colour, as the fog shows it (see hazed)
uniform float uHazeStart;
uniform float uHazeLength; // 0: no haze
// Nothing solid drawn here: the backdrop, or only see-through things (the horizon's haze curtain).
bool empty(vec2 uv) {
  return texture2D(tDepth, uv).x >= 1.0;
}
float behind(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  float viewZ = (uNear * uFar) / ((uFar - uNear) * d - uFar);
  return -viewZ - uPlane;
}
float coc(float b) {
  return clamp(uBlur * (b - uFocus) / uBlurRange, 0.0, 1.0);
}
float haze(float b) {
  return uHazeLength > 0.0 ? 1.0 - exp(-max(0.0, b - uHazeStart) / uHazeLength) : 0.0;
}
vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
// A premultiplied linear pixel, hazed, as premultiplied sRGB: mixed the way
// three.js mixes its fog (after the colour is made sRGB, towards the fog
// colour's working values), so the haze looks the same with the blur off.
vec4 hazed(vec4 c, float b) {
  vec3 s = c.a > 0.0 ? toSRGB(c.rgb / c.a) : vec3(0.0);
  return vec4(mix(s, uHaze, haze(b)) * c.a, c.a);
}`;

const FAR = /* glsl */ `
uniform sampler2D tScene;
uniform vec2 uTexel; // one full-size pixel
varying vec2 vUv;
${COMMON}
vec4 tap(vec2 uv) {
  if (empty(uv)) return vec4(0.0); // the curtain is soft already: it mustn't wash over the things in front of it
  vec4 c = texture2D(tScene, uv);
  float b = behind(uv);
  return hazed(c, b) * coc(b);
}
void main() {
  // Four taps over the 4x4 full-size pixels this quarter-size pixel covers.
  vec2 o = uTexel;
  gl_FragColor = 0.25 * (tap(vUv + vec2(-o.x, -o.y)) + tap(vUv + vec2(o.x, -o.y)) + tap(vUv + vec2(-o.x, o.y)) + tap(vUv + vec2(o.x, o.y)));
}`;

const BLUR = /* glsl */ `
uniform sampler2D tIn;
uniform vec2 uStep; // one texel, along the blur's direction, times the blur's width
varying vec2 vUv;
void main() {
  vec4 s = texture2D(tIn, vUv) * 0.2270;
  s += (texture2D(tIn, vUv + uStep * 1.3846) + texture2D(tIn, vUv - uStep * 1.3846)) * 0.3162;
  s += (texture2D(tIn, vUv + uStep * 3.2308) + texture2D(tIn, vUv - uStep * 3.2308)) * 0.0703;
  gl_FragColor = s;
}`;

const COMPOSE = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tFar;
varying vec2 vUv;
${COMMON}
void main() {
  vec4 s = texture2D(tScene, vUv);
  vec4 f = texture2D(tFar, vUv);
  float b = behind(vUv);
  vec4 c = hazed(s, b);
  // A far pixel takes the blurred colour of the far things around it.
  float k = empty(vUv) ? 0.0 : coc(b) * clamp(f.a * 3.0, 0.0, 1.0);
  vec3 farColor = f.rgb / max(f.a, 1e-4);
  c = mix(c, vec4(farColor * s.a, s.a), k);
  // Where nothing was drawn (or not fully), the blurred far layer spills over: soft far edges.
  // Premultiplied sRGB, laid over the backdrop as the canvas blends.
  gl_FragColor = c + (1.0 - c.a) * f;
}`;

export class DepthPost {
  private scene: WebGLRenderTarget;
  private farA = new WebGLRenderTarget(1, 1);
  private farB = new WebGLRenderTarget(1, 1);
  private size = new Vector2();
  private quadScene = new Scene();
  private quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: Mesh;
  private common = {
    tDepth: { value: null as DepthTexture | null },
    uNear: { value: 1 },
    uFar: { value: 2 },
    uPlane: { value: 1 },
    uFocus: { value: 40 },
    uBlurRange: { value: 900 },
    uBlur: { value: 1 },
    uHaze: { value: new Color() },
    uHazeStart: { value: 30 },
    uHazeLength: { value: 1800 },
  };
  private far: ShaderMaterial;
  private blur: ShaderMaterial;
  private compose: ShaderMaterial;
  private clear = new Color();

  constructor(samples: number) {
    this.scene = new WebGLRenderTarget(1, 1, { samples, depthTexture: new DepthTexture(1, 1) });
    // Stored as sRGB (8 bits without banding in the darks), read back as linear.
    this.scene.texture.colorSpace = SRGBColorSpace;
    this.common.tDepth.value = this.scene.depthTexture;
    this.far = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FAR,
      uniforms: { ...this.common, tScene: { value: this.scene.texture }, uTexel: { value: new Vector2() } },
      depthTest: false,
      depthWrite: false,
    });
    this.blur = new ShaderMaterial({ vertexShader: VERT, fragmentShader: BLUR, uniforms: { tIn: { value: null }, uStep: { value: new Vector2() } }, depthTest: false, depthWrite: false });
    this.compose = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: COMPOSE,
      uniforms: { ...this.common, tScene: { value: this.scene.texture }, tFar: { value: this.farA.texture } },
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneMinusSrcAlphaFactor,
    });
    this.quad = new Mesh(QUAD, this.far);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  /**
   * Draw `scene` through the passes onto whatever is on screen (the backdrop).
   * plane: the camera's distance to the activity plane.
   */
  render(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, plane: number, o: { blur: number; haze: number; hazeColor: number; hazeStart: number; hazeLength: number; focus: number; range: number }) {
    gl.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    if (this.scene.width !== w || this.scene.height !== h) {
      this.scene.setSize(w, h);
      this.farA.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      this.farB.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    }
    const u = this.common;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uPlane.value = plane;
    u.uFocus.value = o.focus;
    u.uBlurRange.value = o.range;
    u.uBlur.value = o.blur;
    u.uHaze.value.setHex(o.hazeColor); // the same working values three.js gives its fog
    u.uHazeStart.value = o.hazeStart;
    u.uHazeLength.value = o.haze > 0 ? o.hazeLength / o.haze : 0;

    const before = gl.getRenderTarget();
    gl.getClearColor(this.clear);
    const alpha = gl.getClearAlpha();
    gl.setClearColor(0x000000, 0);

    // The world, with depth.
    gl.setRenderTarget(this.scene);
    gl.clear();
    gl.render(scene, camera);
    // 1. Far layer, quarter size.
    this.quad.material = this.far;
    (this.far.uniforms.uTexel.value as Vector2).set(1 / w, 1 / h);
    gl.setRenderTarget(this.farA);
    gl.clear();
    gl.render(this.quadScene, this.quadCam);
    // 2. Blur: across, then down, twice (taps close enough together not to leave blocks).
    this.quad.material = this.blur;
    const wide = Math.max(1, h / 4 / 180); // the same softness at any resolution
    for (let pass = 0; pass < 2; pass++) {
      this.blur.uniforms.tIn.value = this.farA.texture;
      (this.blur.uniforms.uStep.value as Vector2).set(wide / this.farA.width, 0);
      gl.setRenderTarget(this.farB);
      gl.clear();
      gl.render(this.quadScene, this.quadCam);
      this.blur.uniforms.tIn.value = this.farB.texture;
      (this.blur.uniforms.uStep.value as Vector2).set(0, wide / this.farA.height);
      gl.setRenderTarget(this.farA);
      gl.clear();
      gl.render(this.quadScene, this.quadCam);
    }
    // 3. Together, over the backdrop already on screen.
    gl.setRenderTarget(before);
    gl.setClearColor(this.clear, alpha);
    this.quad.material = this.compose;
    gl.render(this.quadScene, this.quadCam);
  }
}
