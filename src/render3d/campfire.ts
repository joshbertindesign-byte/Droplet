import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, Group,
  InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, Vector2,
} from 'three';

// A soft edge on each coal also lets the same batch draw the larger halo.
function emberTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(.32, 'rgba(255,255,255,.83)');
  glow.addColorStop(.62, 'rgba(255,255,255,.23)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

const sparks = 10;

export class Campfire {
  readonly obj = new Group();
  private readonly flame = new PlaneGeometry(1, 1, 6, 8);
  private readonly particles = new InstancedMesh(
    new PlaneGeometry(),
    new MeshBasicMaterial({ map: emberTexture(), transparent: true, blending: AdditiveBlending, depthWrite: false }),
    sparks + 1,
  );
  private readonly particle = new Object3D();
  private readonly tint = new Color();

  constructor(private readonly source: Mesh) {
    // Estuary packs three crossed flame quads before the painted logs.
    // Keep the log triangles and remap the front painting to a flexible sheet.
    const logs = source.geometry.clone();
    logs.setDrawRange(18, logs.attributes.position.count - 18);
    this.obj.add(new Mesh(logs, source.material));
    const atlas = logs.attributes.uv;
    const uv = this.flame.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, atlas.getX(0) + uv.getX(i) * (atlas.getX(2) - atlas.getX(0)),
        atlas.getY(0) + uv.getY(i) * (atlas.getY(2) - atlas.getY(0)));
    }
    (this.flame.attributes.position as BufferAttribute).setUsage(DynamicDrawUsage);
    const paint = new MeshBasicMaterial({
      map: (source.material as MeshStandardMaterial).map, alphaTest: .4, side: DoubleSide,
    });
    const sheet = new Mesh(this.flame, paint);
    sheet.frustumCulled = false;
    this.obj.add(sheet);

    const cup = new LatheGeometry([
      new Vector2(18, 0), new Vector2(28, 5), new Vector2(26, 7), new Vector2(0, 4),
    ], 10);
    const ash = new Mesh(cup, new MeshStandardMaterial({ color: 0x69463c, flatShading: true }));
    ash.scale.z = .72;
    this.obj.add(ash);
    this.particles.instanceMatrix.setUsage(DynamicDrawUsage);
    this.particles.frustumCulled = false;
    this.obj.add(this.particles);
  }

  update(t: number) {
    // Wave travels up the flame. The contact edge stays tucked into the logs.
    const positions = this.flame.attributes.position;
    const breeze = Math.sin(t * 2.3) * 4 + Math.sin(t * 4.1) * 2;
    for (let row = 0; row <= 8; row++) {
      const h = 1 - row / 8;
      const wave = Math.sin(7 * t - 6 * h);
      for (let col = 0; col <= 6; col++) {
        const x = col / 3 - 1;
        const flicker = 3 * Math.sin(t * 11 + x * 5) + 2 * Math.sin(t * 6 - x * 3);
        positions.setXYZ(row * 7 + col, x * (24 + h * wave * 2) + h * (breeze + wave * 3),
          8 + h * (46 + flicker), 4 - 8 * x * x);
      }
    }
    positions.needsUpdate = true;

    const p = this.particle;
    p.position.set(0, 26, 9);
    p.scale.set(86, 76, 1);
    p.rotation.z = 0;
    p.updateMatrix();
    this.particles.setMatrixAt(0, p.matrix);
    this.particles.setColorAt(0, this.tint.setRGB(.34 + .05 * Math.sin(t * 9), .085, .01));

    // Absolute ages keep the fixed pool in motion across culling and frame drops.
    for (let i = 1; i <= sparks; i++) {
      const phase = i * 2.4;
      const age = (t / (1.45 + .38 * Math.sin(phase)) + i * .618) % 1;
      const fade = Math.sin(Math.PI * age);
      const drift = breeze * age + Math.sin(phase + age * 6) * 6;
      p.position.set(14 * Math.cos(phase) + drift, 21 + age * (55 + 16 * Math.cos(i * 4)), 6 + 5 * Math.sin(i));
      const width = (3.8 + Math.sin(i)) * fade;
      p.scale.set(width, width * (1.55 + .35 * Math.sin(phase + t * 6)), 1);
      p.rotation.z = .45 * Math.cos(phase + age * 6);
      p.updateMatrix();
      this.particles.setMatrixAt(i, p.matrix);
      this.particles.setColorAt(i, this.tint.setRGB(1.6, .82 - age * .66, .09).multiplyScalar(fade));
    }
    this.particles.instanceMatrix.needsUpdate = true;
    this.particles.instanceColor!.needsUpdate = true;
  }

  dispose() {
    this.obj.removeFromParent();
    this.particles.dispose();
    this.particles.material.map!.dispose();
    for (const child of this.obj.children) {
      if (!(child instanceof Mesh)) continue;
      child.geometry.dispose();
      // The log material and its atlas belong to the shared Estuary library.
      if (child.material !== this.source.material) child.material.dispose();
    }
  }
}
