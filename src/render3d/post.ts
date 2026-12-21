import type { Sky3D } from './sky3d';
import {
  Color,
  DepthTexture,
  Mesh,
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
 * The distance pass: how things look by how far they are behind the activity
 * plane, worked out per pixel from the depth. The playable plane keeps full
 * contrast; behind it, darks and lights drift towards a middle value the
 * further back they are (Hollow Knight, Ori), while shapes stay sharp. The eye
 * goes to contrast before detail, so it settles on the line of action.
 *
 * The backdrop and the 3D world are drawn into one image (with the world's
 * depth), then one full-screen pass finishes it:
 * - contrast: each pixel's brightness eases towards the middle value by its
 *   distance (DEPTH.contrast); its colour is kept, only the value moves. The
 *   backdrop counts as about as far as the far ground's end, so the two meet
 *   evenly and the backdrop never out-shouts the back rows.
 * - haze: the same curve and mix as the fog (see FRAG), so the Haze setting
 *   looks the same with this pass on or off. The backdrop isn't hazed here:
 *   it has its own haze (sky3d.ts).
 *
 * Further distance treatments (warmth, darkening) belong here too: one pass,
 * one setting each in the Camera panel.
 */

const QUAD = new PlaneGeometry(2, 2);

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tArt;
uniform mat3 uArtUV;
uniform vec3 uTint;
uniform bool uOutdoor;
uniform sampler2D tDepth;
uniform float uNear;
uniform float uFar;
uniform float uPlane;          // camera distance to the activity plane
uniform vec3 uHaze;            // haze colour: the fog colour's working values
uniform float uHazeStart;
uniform float uHazeLength;     // 0: no haze
uniform float uContrastStart;  // full contrast up to this far behind the plane
uniform float uContrastLength; // how quickly it eases off behind that
uniform float uContrastMost;   // the most it eases off, far away (0..1)
uniform float uMid;            // the middle value darks and lights drift towards
uniform float uBackdropAt;     // the backdrop counts as this far behind the plane
varying vec2 vUv;

vec3 toSRGB(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
float behind(float d) {
  float viewZ = (uNear * uFar) / ((uFar - uNear) * d - uFar);
  return -viewZ - uPlane;
}
void main() {
  // Stored as sRGB, read back as linear; worked on as sRGB, as the canvas shows it.
  vec3 c = toSRGB(texture2D(tScene, vUv).rgb);
  float d = texture2D(tDepth, vUv).x;
  bool backdrop = d >= 1.0; // the backdrop (and the horizon's haze curtain over it)
  // Contrast: the value moves towards the middle, the colour stays.
  float b = backdrop ? uBackdropAt : behind(d);
  float mist = 1.0;
  if (uOutdoor && !backdrop && b > 365.0) {
    vec3 art = texture2D(tArt, (uArtUV * vec3(vUv, 1.)).xy).rgb * uTint;
    float blend = smoothstep(365.0, 1090.0, b);
    c = mix(c, toSRGB(art), blend);
    b = mix(b, uBackdropAt, blend);
    mist = 1.0 - blend;
  }
  float k = uContrastMost * (1.0 - exp(-max(0.0, b - uContrastStart) / uContrastLength));
  float value = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = clamp(c + (mix(value, uMid, k) - value), 0.0, 1.0);
  // Haze, mixed as three.js mixes its fog (after the colour is sRGB, towards the
  // fog colour's working values), so it matches the fog exactly.
  if (!backdrop && uHazeLength > 0.0) c = mix(c, uHaze, mist * (1.0 - exp(-max(0.0, b - uHazeStart) / uHazeLength)));
  gl_FragColor = vec4(c, 1.0);
}`;

export interface DistanceLook {
  /** The Contrast behind the path setting (scales contrastMost). */
  contrast: number;
  /** The Haze setting (0: none). */
  haze: number;
  hazeColor: number;
  hazeStart: number;
  hazeLength: number;
  contrastStart: number;
  contrastLength: number;
  contrastMost: number;
  mid: number;
  backdropAt: number;
}

export class DistancePass {
  /** What the world is drawn into (shaders are compiled for it: warm.ts). */
  readonly target: WebGLRenderTarget;
  private size = new Vector2();
  private quadScene = new Scene();
  private quadCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: ShaderMaterial;

  constructor(samples: number) {
    this.target = new WebGLRenderTarget(1, 1, { samples, depthTexture: new DepthTexture(1, 1) });
    // 8 bits as sRGB: no banding in the darks.
    this.target.texture.colorSpace = SRGBColorSpace;
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        tArt: { value: null }, uArtUV: { value: null }, uTint: { value: null }, uOutdoor: { value: false },
        tScene: { value: this.target.texture },
        tDepth: { value: this.target.depthTexture },
        uNear: { value: 1 },
        uFar: { value: 2 },
        uPlane: { value: 1 },
        uHaze: { value: new Color() },
        uHazeStart: { value: 30 },
        uHazeLength: { value: 0 },
        uContrastStart: { value: 50 },
        uContrastLength: { value: 700 },
        uContrastMost: { value: 0.7 },
        uMid: { value: 0.55 },
        uBackdropAt: { value: 1700 },
      },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(QUAD, this.material);
    quad.frustumCulled = false;
    this.quadScene.add(quad);
  }

  /**
   * Draw the backdrop and the world into the image, then finish it onto the
   * screen. plane: the camera's distance to the activity plane.
   */
  render(gl: WebGLRenderer, backdrop: Sky3D, scene: Scene, camera: PerspectiveCamera, plane: number, o: DistanceLook) {
    gl.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    if (this.target.width !== w || this.target.height !== h) this.target.setSize(w, h);
    const u = this.material.uniforms;
    const art = backdrop.panel.material;
    u.tArt.value = art.map;
    u.uArtUV.value = art.map!.matrix;
    u.uTint.value = art.color;
    u.uOutdoor.value = backdrop.outdoors;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uPlane.value = plane;
    (u.uHaze.value as Color).setHex(o.hazeColor); // the same working values three.js gives its fog
    u.uHazeStart.value = o.hazeStart;
    u.uHazeLength.value = o.haze > 0 ? o.hazeLength / o.haze : 0;
    u.uContrastStart.value = o.contrastStart;
    u.uContrastLength.value = o.contrastLength;
    u.uContrastMost.value = Math.min(0.95, o.contrastMost * o.contrast);
    u.uMid.value = o.mid;
    u.uBackdropAt.value = o.backdropAt;

    const before = gl.getRenderTarget();
    gl.setRenderTarget(this.target);
    gl.clear();
    gl.render(backdrop.scene, backdrop.camera);
    gl.clearDepth();
    gl.render(scene, camera);
    gl.setRenderTarget(before);
    gl.render(this.quadScene, this.quadCam);
  }
}
