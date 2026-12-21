import { BufferAttribute, BufferGeometry, Color, MirroredRepeatWrapping, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader } from 'three';
import canopy from '../../assets/Underleaf/canopy.png';
import cave from '../basin/cave.webp';

let leaves: Texture, wall: Texture;
export async function loadSky() {
  const loader = new TextureLoader();
  [leaves, wall] = await Promise.all([canopy, cave].map(url => loader.loadAsync(url)));
  for (const t of [leaves, wall]) {
    t.colorSpace = SRGBColorSpace;
    t.wrapS = MirroredRepeatWrapping;
  }
}

const MOTES = 30;

/**
 * Haze over the lower backdrop (depth view): clear at the top of the screen,
 * thickening down towards where the 3D world's far edge sits, in the same
 * colour the distance fades to. So the end of the far ground meets haze, not
 * bright sky, and the two read as one distance.
 */
export const BACKDROP_HAZE = { top: 0.08, full: 0.7, strength: 0.62 };

const hazeMaterial = () =>
  new ShaderMaterial({
    uniforms: { uColor: { value: new Color() }, uAmount: { value: 0 }, uTop: { value: BACKDROP_HAZE.top }, uFull: { value: BACKDROP_HAZE.full } },
    vertexShader: /* glsl */ `
      varying float vDown;
      void main() {
        vDown = 1.0 - uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAmount;
      uniform float uTop;
      uniform float uFull;
      varying float vDown;
      void main() {
        gl_FragColor = vec4(uColor, uAmount * smoothstep(uTop, uFull, vDown));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });

export class Sky3D {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera(0, 960, 0, -540, -10, 10);
  readonly panel = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: leaves, depthWrite: false }));
  get outdoors() { return this.panel.material.map === leaves; }
  private mist: Mesh;
  private motes: Points;
  private haze = new Mesh(new PlaneGeometry(1, 1), hazeMaterial());

  constructor() {
    const geo = new PlaneGeometry(1, 1);
    this.scene.add(this.panel);
    this.mist = new Mesh(geo, new MeshBasicMaterial({ color: 0xfff7d7, transparent: true, opacity: 0.13, depthWrite: false }));
    this.mist.renderOrder = 10;
    this.scene.add(this.mist);
    const pts = new BufferGeometry();
    pts.setAttribute('position', new BufferAttribute(new Float32Array(MOTES * 3), 3));
    this.motes = new Points(pts, new PointsMaterial({ size: 3, color: 0xfff7bb, transparent: true, opacity: 0.45, depthWrite: false }));
    this.motes.renderOrder = 11;
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
    this.haze.renderOrder = 9;
    this.haze.visible = false;
    this.scene.add(this.haze);
  }

  /** x, y: camera position within the room; w, h: view size; rh: room height. */
  draw(x: number, y: number, w: number, h: number, rh: number, t: number, style: string, haze?: { color: Color; amount: number }) {
    const cam = this.camera;
    Object.assign(cam, { left: 0, right: w, top: 0, bottom: -h });
    cam.updateProjectionMatrix();
    const depth = Math.min(1, Math.max(0, y / Math.max(1, rh - h)));
    const underground = style === 'cave';
    const tex = underground ? wall : leaves;
    // One mirrored canvas, with the same UV transform used by the distance pass.
    const W = underground ? Math.max(w * 1.13, h * 2.12) : h * 1170 / 540;
    const H = h * (underground ? 1.15 : 605 / 540);
    tex.repeat.set(w / W, h / H);
    tex.offset.set(.5 - w / (2 * W) + x * (underground ? .094 : .12) / W,
      (1 - h / H) * (underground ? 1 - depth : .5));
    tex.updateMatrix();
    this.panel.material.map = tex;
    this.panel.material.color.setHex(underground ? 0xffffff : 0x91baba);
    this.panel.position.set(w / 2, -h / 2, 0);
    this.panel.scale.set(w, h, 1);
    const mist = this.mist.material as MeshBasicMaterial;
    mist.color = new Color(underground ? 0x110d40 : 0xfff7d7);
    mist.opacity = underground ? 0.18 : 0;
    this.mist.position.set(w / 2, -h / 2, 1);
    this.mist.scale.set(w, h, 1);
    // The depth view's haze, under the mist and motes.
    this.haze.visible = underground && !!haze && haze.amount > 0;
    if (haze) {
      const u = (this.haze.material as ShaderMaterial).uniforms;
      (u.uColor.value as Color).copy(haze.color);
      u.uAmount.value = Math.min(0.95, BACKDROP_HAZE.strength * Math.sqrt(haze.amount));
      this.haze.position.set(w / 2, -h / 2, 0.5);
      this.haze.scale.set(w, h, 1);
    }
    const p = this.motes.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < MOTES; i++) {
      const u = (((i * 331 - x * 0.32 + t * 5) % w) + w) % w;
      const v = (((i * 93 - y * 0.15 - t * 7) % h) + h) % h;
      p.setXYZ(i, u + Math.sin(t + i) * 5, -v, 2);
    }
    p.needsUpdate = true;
    (this.motes.material as PointsMaterial).color = new Color(underground ? 0x61fdff : 0xfff7bb);
  }
}
