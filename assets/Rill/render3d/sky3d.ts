import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Points, PointsMaterial, Scene, SRGBColorSpace, Texture, TextureLoader } from 'three';
import air from '../basin/air.webp';
import cloud from '../basin/cloud.webp';
import valley from '../basin/valley.webp';
import cave from '../basin/cave.webp';

/**
 * The backdrop, drawn first in screen space: four outdoor planes (air, clouds,
 * mountains, river hills) moving at different fractions of camera travel, or a
 * cave painting underground, with a light mist and drifting motes on top.
 * (The Watershed art pass's sky, moved from Pixi into Three.)
 */
let layers: Texture[] = [];

export async function loadSky() {
  const loader = new TextureLoader();
  const [a, b, v, c] = await Promise.all([air, cloud, valley, cave].map((u) => loader.loadAsync(u)));
  for (const t of [a, b, v, c]) t.colorSpace = SRGBColorSpace;
  // The valley atlas holds two frames: mountains and river hills.
  const band = (y: number, h: number) => {
    const t = v.clone();
    const W = v.image.width;
    const H = v.image.height;
    t.repeat.set(1532 / W, h / H);
    t.offset.set(2 / W, 1 - (y + h) / H);
    t.needsUpdate = true;
    return t;
  };
  layers = [a, b, band(0, 398), band(456, 515), c];
}

const SPEEDS = [0.012, 0.047, 0.109, 0.235, 0.094];
const HEIGHTS = [1, 0.54, 0.49, 0.6, 1.15];
const MOTES = 30;

export class Sky3D {
  readonly scene = new Scene();
  readonly camera = new OrthographicCamera(0, 960, 0, -540, -10, 10);
  private planes: Mesh[][];
  private mist: Mesh;
  private motes: Points;

  constructor() {
    const geo = new PlaneGeometry(1, 1);
    this.planes = layers.map((tex, i) =>
      Array.from({ length: 3 }, () => {
        const m = new Mesh(geo, new MeshBasicMaterial({ map: tex, transparent: i > 0, side: DoubleSide, depthWrite: false, opacity: i === 2 ? 0.84 : 1 }));
        m.renderOrder = i;
        this.scene.add(m);
        return m;
      }),
    );
    this.mist = new Mesh(geo, new MeshBasicMaterial({ color: 0xfff7d7, transparent: true, opacity: 0.13, depthWrite: false }));
    this.mist.renderOrder = 10;
    this.scene.add(this.mist);
    const pts = new BufferGeometry();
    pts.setAttribute('position', new BufferAttribute(new Float32Array(MOTES * 3), 3));
    this.motes = new Points(pts, new PointsMaterial({ size: 3, color: 0xfff7bb, transparent: true, opacity: 0.45, depthWrite: false }));
    this.motes.renderOrder = 11;
    this.motes.frustumCulled = false;
    this.scene.add(this.motes);
  }

  /** x, y: camera position within the room; w, h: view size; rh: room height. */
  draw(x: number, y: number, w: number, h: number, rh: number, t: number, style: string) {
    const cam = this.camera;
    Object.assign(cam, { left: 0, right: w, top: 0, bottom: -h });
    cam.updateProjectionMatrix();
    const depth = Math.min(1, Math.max(0, y / Math.max(1, rh - h)));
    const W = Math.max(w * 1.13, h * 2.12);
    const underground = style === 'cave';
    const tops = [0, 0.015, 0.18 + 0.07 * (1 - depth), 0.42 + 0.065 * (1 - depth), -0.14 * depth];
    this.planes.forEach((row, i) => {
      const offset = x * SPEEDS[i] + (i === 1 ? t * 3.2 : 0) + 0.06 * W;
      const n = Math.floor(offset / W);
      row.forEach((m, j) => {
        m.visible = underground === (i === 4);
        const flip = (n + j) % 2 !== 0;
        const px = (n + j) * W - offset;
        const ph = h * HEIGHTS[i];
        m.position.set(px + W / 2, -(h * tops[i] + ph / 2), 0);
        m.scale.set((flip ? -1 : 1) * (W + 1), ph, 1);
      });
    });
    const mist = this.mist.material as MeshBasicMaterial;
    mist.color = new Color(underground ? 0x110d40 : 0xfff7d7);
    mist.opacity = underground ? 0.18 : 0.13;
    this.mist.position.set(w / 2, -h / 2, 1);
    this.mist.scale.set(w, h, 1);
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
