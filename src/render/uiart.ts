import fireSheet from '../assets/en-fuego.png';
import { Assets, Container, NineSliceSprite, Sprite, Texture, Rectangle } from 'pixi.js';

/**
 * The finished UI art from the motion handoff (assets/droplet-motion/UI and
 * Keyring): panels, bars, skill-node states, icons and the keyring states, as
 * PNGs. Panels and controls are drawn at 2×, icons at 4×; panels stretch with an
 * 18-unit border (nine-slice). Live text is still drawn separately.
 *
 * A Deck is a pool of sprites redrawn every frame, the way the menus already
 * redraw their Graphics: call begin(), place what's needed, then end().
 */
const URLS = import.meta.glob(['../../assets/droplet-motion/{UI,Keyring}/*.png', '../assets/inventory/*.{png,webp}'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const TEX: Record<string, Texture> = {};

export const fireFrames: Texture[] = [];
export async function loadUiArt() {
  const fire = Assets.load<Texture>(fireSheet);
  await Promise.all(
    Object.entries(URLS).map(async ([path, url]) => {
      const folder = path.includes('/inventory/') ? 'box-' : path.includes('/Keyring/') ? 'ring-' : '';
      TEX[folder + path.split('/').pop()!.replace(/\.(png|webp)$/, '')] = await Assets.load(url);
    }),
  );
  const atlas = await fire;
  const size = atlas.width / 2;
  for (let i = 0; i < 4; i++) {
    fireFrames[i] = new Texture({
      source: atlas.source,
      frame: new Rectangle((i % 2) * size, Math.floor(i / 2) * size, size, size),
    });
  }
  TEX['icon-caliente'] = TEX['icon-fuego'] = fireFrames[1];
}

/** Icons by the words in a label ("Wooden key", "Iron Belly", "Cape of ...") or a skill id. */
const ALIAS: Record<string, string> = { cape: 'back', earring: 'ear', boots: 'feet', keys: 'key', hot: 'hotshot', skewer: 'spikes' };
export function iconFor(label: string): string | undefined {
  for (const w of label.toLowerCase().split(/[^a-z]+/)) {
    const k = ALIAS[w] ?? w;
    if (TEX['icon-' + k]) return 'icon-' + k;
  }
  return undefined;
}

/** Keyring art for a list of key tiers (0 wood, 1 silver, 2 gold), in order, up to three. */
export function keyringFor(tiers: number[]): string {
  const s = tiers
    .slice(0, 3)
    .map((t) => 'WSG'[t] ?? 'W')
    .join('');
  return 'ring-' + (s || 'Empty');
}

export class Deck {
  readonly root = new Container();
  private nines: NineSliceSprite[] = [];
  private sprites: Sprite[] = [];
  private n = 0;
  private s = 0;

  begin() {
    this.n = this.s = 0;
  }

  /** A stretched panel or bar: `name` is the file name, x/y/w/h in UI units. */
  panel(name: string, x: number, y: number, w: number, h: number, border = 18) {
    const tex = TEX[name];
    if (!tex || w <= 0 || h <= 0) return;
    let m = this.nines[this.n++];
    if (!m) {
      m = new NineSliceSprite({ texture: tex });
      this.nines.push(m);
      this.root.addChild(m);
    }
    // Never let the corners overlap on a small piece.
    const b = Math.min(border, w / 2, h / 2) * 2;
    m.texture = tex;
    m.leftWidth = m.rightWidth = Math.min(b, tex.width / 2);
    m.topHeight = m.bottomHeight = Math.min(b, tex.height / 2);
    m.scale.set(0.5);
    m.width = w * 2;
    m.height = h * 2;
    m.position.set(x, y);
    m.visible = true;
  }

  /** An image at its own size (art scale `k`: 2 for controls, 4 for icons), centred unless anchor given. */
  image(name: string, x: number, y: number, size?: number, k = 2, anchorX = 0.5, anchorY = 0.5) {
    const tex = TEX[name];
    if (!tex) return;
    let m = this.sprites[this.s++];
    if (!m) {
      m = new Sprite(tex);
      this.sprites.push(m);
      this.root.addChild(m);
    }
    m.texture = tex;
    m.anchor.set(anchorX, anchorY);
    m.scale.set(size ? size / tex.height : 1 / k);
    m.position.set(x, y);
    m.rotation = 0;
    m.visible = true;
    return m;
  }

  /** An icon by label, `size` units across. Returns false when there's no art for it. */
  icon(label: string, x: number, y: number, size = 22) {
    const name = iconFor(label);
    if (!name) return false;
    this.image(name, x, y, size, 4);
    return true;
  }

  end() {
    for (let i = this.n; i < this.nines.length; i++) this.nines[i].visible = false;
    for (let i = this.s; i < this.sprites.length; i++) this.sprites[i].visible = false;
  }
}
