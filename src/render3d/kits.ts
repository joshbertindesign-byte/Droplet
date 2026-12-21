import { SRGBColorSpace, type Texture, TextureLoader } from 'three';
import { kit as rillKit } from '../kits/rill/world.js';
import { platforms } from '../kits/reach/platform.js';
import landUrl from '../kits/rill/land.webp';
import barkUrl from '../kits/rill/bark.webp';
import leavesUrl from '../kits/rill/atlas.webp';
import reachUrl from '../kits/reach/atlas.webp';
import sedgeUrl from '../kits/sedge/sedge.webp';

/**
 * The art kits delivered as code (in src/kits, copied unchanged from
 * assets/<Kit>; their HANDOFF.md files say how each is meant to be used):
 *
 * - Rill: painted ground for the perspective view (surfaces that run from the
 *   ground's front edge back into the distance, with rocky sides), a tree made
 *   for depth, shrubs, rock banks and rock stacks.
 * - Reach: one-way platforms (planks and grassy islands) built to any width.
 * - Sedge: ground cover clumps (grass, daisies, ferns, mossy stones).
 *
 * Their textures were shrunk from PNG to WebP (about 6.5 MB to 1.3 MB), and they
 * load only when first wanted, so a kit is undefined until its textures arrive.
 * Callers keep drawing what they drew before in the meantime.
 */
const loader = new TextureLoader();
const load = (url: string) =>
  loader.loadAsync(url).then((t) => {
    t.colorSpace = SRGBColorSpace;
    return t;
  });

type Rill = ReturnType<typeof rillKit>;
type Reach = ReturnType<typeof platforms>;

export const KITS: { rill?: Rill; reach?: Reach; sedge?: Texture } = {};
const asked = new Set<string>();

/** Start loading a kit if it isn't loaded or loading. */
export function wantKit(name: 'rill' | 'reach' | 'sedge') {
  if (KITS[name] || asked.has(name)) return;
  asked.add(name);
  const done = (p: Promise<unknown>) =>
    p.catch((err) => {
      console.warn(`kit ${name} failed to load`, err);
      asked.delete(name);
    });
  if (name === 'rill') done(Promise.all([load(landUrl), load(barkUrl), load(leavesUrl)]).then((t) => (KITS.rill = rillKit(t))));
  if (name === 'reach') done(load(reachUrl).then((t) => (KITS.reach = platforms(t))));
  if (name === 'sedge') done(load(sedgeUrl).then((t) => (KITS.sedge = t)));
}
