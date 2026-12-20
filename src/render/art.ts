import { Texture } from 'pixi.js';
import baseSvg from '../assets/droplet_base.svg?raw';
import faceSvg from '../assets/droplet_face.svg?raw';

/** Geometry of Josh's droplet art (in SVG units, 31.75 wide). */
export const ART = {
  view: 31.75,
  /** Horizontal centre of the body. */
  cx: 16.02,
  /** Bottom of the body: the droplet stands here. */
  bottom: 29.02,
  /**
   * SVG units → "body units". Body units are the drawing space every droplet extra
   * (flames, arms, faces) is written in; one body unit is SC world pixels.
   */
  unit: 7.59,
};
/** Body units → world pixels. */
export const SC = 0.32;
export const OUTLINE = 0x14294d;

const RES = 384;

async function raster(svg: string, size = RES): Promise<Texture> {
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d')!.drawImage(img, 0, 0, size, size);
  return Texture.from(c);
}

/** Recolours the base droplet: body, shadow and highlight. */
function tint(body: string, shade: string, light: string) {
  return baseSvg.replaceAll('#5694df', body).replaceAll('#593e8a', shade).replaceAll('#b0ffe9', light);
}

// The face file repeats the base's two soft highlights; drop them so they don't double up.
const faceOnly = faceSvg.replace(/<path[^>]*?id="path7"[^>]*?\/>/s, '').replace(/<path[^>]*?id="path8"[^>]*?\/>/s, '');

export interface Art {
  hero: Texture;
  face: Texture;
  zombie: Texture;
  bigZombie: Texture;
  corpse: Texture;
  white: Texture;
  /** Other adventurers, by tint name. */
  tints: Record<string, Texture>;
}

/** Body colours for other adventurers: body, shadow, highlight. */
export const TINTS: Record<string, [string, string, string]> = {
  blue: ['#5694df', '#593e8a', '#b0ffe9'],
  pink: ['#f08fb6', '#8a3e6a', '#ffe0ec'],
  green: ['#7fd18a', '#2f6a3e', '#dcf7df'],
  purple: ['#b49cf0', '#4e3e8a', '#ece4ff'],
  orange: ['#f0b76a', '#8a5a2e', '#ffefd6'],
  teal: ['#58d6c8', '#2f6a6a', '#dcfff7'],
  elder: ['#b9c6d8', '#93a2b8', '#eef2f8'],
  stone: ['#8d93a6', '#666c82', '#c9cedb'],
};

export async function loadArt(): Promise<Art> {
  const [hero, face, zombie, bigZombie, corpse, white] = await Promise.all([
    raster(baseSvg),
    raster(faceOnly),
    raster(tint('#9cc26b', '#2f5a24', '#e3f7b8')),
    raster(tint('#c9c25a', '#6a6420', '#f4f0b0')),
    raster(tint('#aab4a0', '#55604c', '#e4e8dc')),
    raster(tint('#ffffff', '#ffffff', '#ffffff').replaceAll('#000000', '#ffffff')),
  ]);
  const tintNames = Object.keys(TINTS);
  const tintTex = await Promise.all(tintNames.map((n) => raster(tint(...TINTS[n]), 256)));
  const tints = Object.fromEntries(tintNames.map((n, i) => [n, tintTex[i]]));
  return { hero, face, zombie, bigZombie, corpse, white, tints };
}
