/**
 * Levels of detail, by plane. Many art kits ship each model at three levels:
 * 0 near (full detail), 1 middle (simplified), 2 far (a card or two, for small
 * things in the distance). Which one to draw depends first on where a thing
 * stands, then on how big it is on screen:
 *
 * - the activity plane and things beside it (village pieces, trees along the
 *   path): near or middle, by size; never the far cards;
 * - the back rows (scenery behind the path): middle, or far when small;
 * - the far row (in the haze): far cards, or middle when the camera looks
 *   down steeply (crossed cards read badly from above).
 *
 * Sizes and angles come from each kit (its lod.js thresholds, with a margin so a
 * thing at the edge doesn't flicker between levels). Touch screens skip near
 * detail: the download isn't worth the small difference on a phone.
 */
export type Plane = 'activity' | 'back' | 'far';

/** A kit's thresholds, in CSS pixels on screen and degrees of camera angle (each with its way-back value). */
export interface Detail {
  /** Near detail above this size (until it shrinks below nearBack). */
  near: number;
  nearBack: number;
  /** Far detail below this size (until it grows past farBack), and only below this camera angle (farAngleBack). */
  far: number;
  farBack: number;
  farAngle: number;
  farAngleBack: number;
}

/** Grove trees (size = height on screen). */
export const GROVE_DETAIL: Detail = { near: 180, nearBack: 155, far: 70, farBack: 86, farAngle: 26, farAngleBack: 31 };
/** Estuary village pieces (size = width on screen). */
export const ESTUARY_DETAIL: Detail = { near: 128, nearBack: 104, far: 48, farBack: 60, farAngle: 23, farAngleBack: 28 };

export const TOUCH = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** The level to draw now. `current` is the level drawn last frame (-1 for none). */
export function chooseLevel(d: Detail, plane: Plane, px: number, elevation: number, current: number): number {
  const farOk = Math.abs(elevation) < (current === 2 ? d.farAngleBack : d.farAngle);
  if (plane === 'far') return farOk ? 2 : 1;
  let level = px > (current === 0 ? d.nearBack : d.near) ? 0 : farOk && px < (current === 2 ? d.farBack : d.far) ? 2 : 1;
  if (plane === 'activity' && level === 2) level = 1;
  if (plane === 'back' && level === 0) level = 1;
  if (level === 0 && TOUCH) level = 1;
  return level;
}
