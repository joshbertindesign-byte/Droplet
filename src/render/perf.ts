import { Container, Graphics, Text } from 'pixi.js';

/**
 * A small performance readout, just under the HUD plate: frame rate and frame
 * time, the simulation's cost per step, 3D draw calls and triangles, and the
 * render resolution. Add ?perf to the address to show it (it stays on until
 * ?perf=0); it also shows with the debug overlay.
 */
export interface FrameStats {
  calls: number;
  triangles: number;
  scale: number;
  width: number;
  height: number;
  /** Model files loaded so far, of all there are. */
  models?: { loaded: number; total: number };
}

const KEY = 'droplet-perf';

export class PerfReadout {
  readonly root = new Container();
  private bg = new Graphics();
  private text = new Text({ text: '', style: { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', fontSize: 12, fill: 0xffffff, lineHeight: 15 } });
  private frames: number[] = [];
  private t = 0;
  private worst = 0;
  /** Shown because of ?perf (the debug overlay can also show it). */
  pinned = false;

  constructor() {
    this.root.addChild(this.bg, this.text);
    this.text.position.set(8, 6);
    try {
      const q = new URLSearchParams(location.search).get('perf');
      if (q !== null) localStorage.setItem(KEY, q === '0' ? '0' : '1');
      this.pinned = localStorage.getItem(KEY) === '1';
    } catch {
      this.pinned = new URLSearchParams(location.search).has('perf');
    }
  }

  /** Once per frame. dt: seconds since the last frame; simMs: ms per simulation step. */
  frame(dt: number, simMs: number, s: FrameStats, show: boolean, top: number) {
    this.root.visible = show || this.pinned;
    this.frames.push(dt * 1000);
    this.worst = Math.max(this.worst, dt * 1000);
    this.t += dt;
    if (this.t >= 0.5) {
      const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
      this.text.text = [
        `${(1000 / avg).toFixed(0)} fps   ${avg.toFixed(1)} ms/frame   worst ${this.worst.toFixed(0)} ms`,
        `sim ${simMs.toFixed(2)} ms/step   draws ${s.calls}   tris ${(s.triangles / 1000).toFixed(0)}k`,
        `res ${s.scale}×   ${s.width}×${s.height} px   models ${s.models ? `${s.models.loaded}/${s.models.total}` : '-'}`,
      ].join('\n');
      this.bg.clear().roundRect(0, 0, this.text.width + 16, this.text.height + 12, 6).fill({ color: 0x0b0d18, alpha: 0.7 });
      this.frames = [];
      this.worst = 0;
      this.t = 0;
    }
    this.root.position.set(8, top);
  }
}
