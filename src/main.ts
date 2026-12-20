import { Application, Sprite, Texture } from 'pixi.js';
import baseSvg from './assets/droplet_base.svg?raw';
import faceSvg from './assets/droplet_face.svg?raw';

// Placeholder page: shows the droplet art until the game lands.
async function svgTexture(svg: string, size: number): Promise<Texture> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d')!.drawImage(img, 0, 0, size, size);
  return Texture.from(c);
}

const app = new Application();
await app.init({ resizeTo: window, background: '#9fd8f5', antialias: true });
document.body.appendChild(app.canvas);

const body = new Sprite(await svgTexture(baseSvg, 512));
const face = new Sprite(await svgTexture(faceSvg, 512));
for (const s of [body, face]) {
  s.anchor.set(0.5);
  app.stage.addChild(s);
}
let t = 0;
app.ticker.add((tk) => {
  t += tk.deltaMS / 1000;
  const k = Math.min(app.screen.width, app.screen.height) / 900;
  for (const s of [body, face]) {
    s.position.set(app.screen.width / 2, app.screen.height / 2);
    s.scale.set(k / (1 + 0.03 * Math.sin(t * 3)), k * (1 + 0.03 * Math.sin(t * 3)));
  }
});
