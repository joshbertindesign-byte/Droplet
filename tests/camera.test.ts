import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { aimPerspective } from '../src/render3d/camera';

// The promise the Camera panel relies on: whatever the lens and angle, the play
// plane (z = 0) fills the screen exactly as in the flat view, so the 2D overlay
// (names, bars, aiming arcs) stays on top of what it belongs to.
describe('perspective camera framing', () => {
  const viewW = 960;
  const viewH = 540;
  const camX = 1200;
  const camY = 800;
  for (const fov of [1, 18, 45, 60])
    for (const angle of [-20, 0, 12, 30, 45])
      it(`lens ${fov}°, angle ${angle}°`, () => {
        const cam = new PerspectiveCamera();
        aimPerspective(cam, camX, camY, viewW, viewH, fov, angle);
        cam.updateMatrixWorld(true);
        for (const [fx, fy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
          [0.5, 0.5],
          [0.25, 0.8],
        ]) {
          // A point on the play plane (world y up in 3D, down in the game)...
          const p = new Vector3(camX + fx * viewW, -(camY + fy * viewH), 0).project(cam);
          // ...lands at the same spot of the screen as in the flat view.
          expect((p.x + 1) / 2).toBeCloseTo(fx, 4);
          expect((1 - p.y) / 2).toBeCloseTo(fy, 4);
        }
      });
});
