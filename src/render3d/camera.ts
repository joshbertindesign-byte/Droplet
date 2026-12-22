/**
 * Camera settings you can change while playing (the Camera panel, V or the
 * Camera button). The game's rules never see any of this: only how the world is
 * drawn changes, and the play plane (where every character, monster and the
 * ground's front stand) always lines up exactly with the 2D overlay, so names,
 * bars and aiming arcs stay where they belong.
 *
 * - Perspective: 0 is today's flat view (an orthographic camera). Above 0 the
 *   camera becomes a perspective one with that lens: small numbers are a long
 *   lens (gentle depth), big numbers a wide one (strong depth).
 * - Angle: how steeply the camera looks down at the middle of the screen (its
 *   eye moves up while the lens shifts to keep the same framing). 0 looks
 *   straight on; negative looks up from below.
 * - Scenery depth: how far behind the path the scenery stands (houses, trees,
 *   lamps, the bank), as a multiple of the prototype's spacing. 0 puts it all on
 *   the play plane.
 * - Activity plane: how far back from the ground's front edge the characters
 *   and monsters walk. 0 is the edge (as today); further back, the ground's
 *   front face comes toward the camera and its top shows in front of them, so
 *   the action sits inside the scene instead of at its front.
 * - Haze behind the path: none on the activity plane, thickening smoothly
 *   with distance behind it (see DEPTH.haze); 0 turns it off.
 * - Contrast behind the path: full contrast on the activity plane, darks and
 *   lights drifting towards a middle value further back, so the eye settles on
 *   the line of action (post.ts). 0 turns it off (a little faster).
 * - Scenery rows (foreground plants, trees and rocks behind the path, and a far row on its own
 *   ground) and zoom on big moves: each on its own switch. The
 *   ground itself is the painted ground (render3d/kits.ts, depth.ts).
 *
 * The choices are remembered on this device.
 */
import type { PerspectiveCamera } from 'three';

export interface CameraSettings {
  fov: number;
  angle: number;
  spread: number;
  front: number;
  contrast: number;
  dressing: boolean;
  haze: number;
  moments: boolean;
}

/** The flat (orthographic) view, no extras: how the game looked before the depth view. */
export const FLAT: CameraSettings = { fov: 0, angle: 12, spread: 1, front: 0, contrast: 1, dressing: false, haze: 1, moments: false };
/** Where the depth art kits suggest starting (Rill's handoff: 22° lens, 15° angle, 90 px in front, 1.2× scenery depth). */
export const SUGGESTED: CameraSettings = { fov: 22, angle: 15, spread: 1.2, front: 90, contrast: 1, dressing: true, haze: 1, moments: false };
/** What a new player starts with (chosen 2026-12-21: the depth view is the game's look). */
export const DEFAULT = SUGGESTED;

type NumKey = 'fov' | 'angle' | 'spread' | 'front' | 'haze' | 'contrast';
type BoolKey = 'dressing' | 'moments';

/** The panel's sliders, in order. Add a row here to add a slider. */
export const SLIDERS: { key: NumKey; label: string; min: number; max: number; step: number; show: (v: number) => string; needsPerspective?: boolean }[] = [
  { key: 'fov', label: 'Perspective', min: 0, max: 60, step: 1, show: (v) => (v ? `${v}° lens` : 'Flat (today)') },
  {
    key: 'angle',
    label: 'Angle',
    min: -20,
    max: 45,
    step: 1,
    show: (v) => (v > 0 ? `${v}° looking down` : v < 0 ? `${-v}° looking up` : 'Straight on'),
    needsPerspective: true,
  },
  { key: 'spread', label: 'Scenery depth', min: 0, max: 3, step: 0.1, show: (v) => `${v.toFixed(1)}×`, needsPerspective: true },
  { key: 'front', label: 'Activity plane', min: 0, max: 200, step: 5, show: (v) => (v ? `${v} px back from the front` : 'At the front edge'), needsPerspective: true },
  { key: 'haze', label: 'Haze behind the path', min: 0, max: 3, step: 0.1, show: (v) => (v ? `${v.toFixed(1)}×` : 'Off'), needsPerspective: true },
  { key: 'contrast', label: 'Contrast behind the path', min: 0, max: 2, step: 0.1, show: (v) => (v ? `${v.toFixed(1)}×` : 'Off (faster)'), needsPerspective: true },
];

/** The panel's switches. */
export const TOGGLES: { key: BoolKey; label: string; needsPerspective?: boolean }[] = [
  { key: 'dressing', label: 'Scenery rows', needsPerspective: true },
  { key: 'moments', label: 'Zoom on big moves' },
];

const STORE = 'droplet-camera';

function load(): CameraSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    const out = { ...DEFAULT };
    for (const s of SLIDERS) if (typeof saved[s.key] === 'number') out[s.key] = Math.min(s.max, Math.max(s.min, saved[s.key]));
    for (const t of TOGGLES) if (typeof saved[t.key] === 'boolean') out[t.key] = saved[t.key];
    return out;
  } catch {
    return { ...DEFAULT };
  }
}

/** The live settings: the renderer reads them every frame. */
export const CAMERA: CameraSettings = load();

export function saveCamera() {
  try {
    localStorage.setItem(STORE, JSON.stringify(CAMERA));
  } catch {
    // No storage (private mode): the settings just last until the page closes.
  }
}

/** About the frame being drawn: CSS pixels per world pixel on the play plane (for choosing a level of detail). */
export const VIEW = { pxPerUnit: 1, /** The perspective camera's distance from the play plane (0 in the flat view). */ D: 0 };

/** Is the perspective camera on (anything above 0)? */
export const perspectiveOn = () => CAMERA.fov > 0;

/**
 * The perspective camera's numbers for a view: its distance from the play plane
 * (which sets the lens) and how far its eye sits above the view's top edge
 * (negative: below it), from the Angle setting.
 */
export function lens(viewH: number, fov = CAMERA.fov, angle = CAMERA.angle) {
  const D = viewH / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
  const lift = D * Math.tan((angle * Math.PI) / 180) - viewH / 2;
  return { D, lift };
}

/**
 * Aim a perspective camera so its view of the play plane (z = 0) is exactly the
 * rectangle camX..camX+viewW, camY..camY+viewH (world pixels, y down), like the
 * flat view's. The eye sits `lift` above the view's top; the picture is a
 * part of a bigger frustum centred on the eye, H being half that frustum's
 * height (enough to reach both the view's top and its bottom from the eye).
 * Returns the camera's distance from the play plane.
 */
export function aimPerspective(cam: PerspectiveCamera, camX: number, camY: number, viewW: number, viewH: number, fov = CAMERA.fov, angle = CAMERA.angle) {
  const { D, lift } = lens(viewH, fov, angle);
  const H = Math.max(viewH + lift, -lift, 1);
  cam.fov = (2 * Math.atan(H / D) * 180) / Math.PI;
  cam.aspect = viewW / (2 * H); // of the whole frustum
  cam.setViewOffset(viewW, 2 * H, 0, H + lift, viewW, viewH);
  cam.near = Math.max(20, D - 900);
  cam.far = D + 6000;
  cam.position.set(camX + viewW / 2, -(camY - lift), D);
  cam.updateProjectionMatrix();
  return D;
}
