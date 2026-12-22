import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';

/** One painted surface per Sprig sign, including both arrows of a direction post. */
export function signText(kind: 'sign' | 'post', title: string) {
  const width = 144, height = 64, density = 4;
  const canvas = document.createElement('canvas');
  canvas.width = width * density;
  canvas.height = height * density;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(density, density);
  ctx.fillStyle = '#3a2a14';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const line = (text: string, x: number, y: number, size: number, maxWidth: number) => {
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.fillText(text, width / 2 + x, 96 - y, maxWidth);
  };
  if (kind === 'sign') {
    line(title, 0, 69, 17, 124);
  } else {
    line('Windy Peaks', 8, 82, 9, 100);
    line('Stone Hollow', 8, 72, 9, 100);
    line('Village', -6, 50, 12, 98);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const ink = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({
    map, transparent: true, depthTest: true, depthWrite: false,
  }));
  // Sprig's bark face is at local z=6. Keep ink off the bark but behind the ties at z=7.
  ink.position.set(0, 64, 6.5);
  return ink;
}
