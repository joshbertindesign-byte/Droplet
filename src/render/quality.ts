// Independent of camera presets and the release's camera reset.
const KEY = 'droplet-low-graphics';
export const graphics = { low: false };
try {
  graphics.low = localStorage.getItem(KEY) === '1';
} catch { /* Storage is optional. */ }

export function setLowGraphics(low: boolean) {
  graphics.low = low;
  try {
    localStorage.setItem(KEY, low ? '1' : '0');
  } catch { /* Keep the live selection in private mode. */ }
}

/**
 * Adaptive render resolution. The game starts at 1× (one pixel per CSS pixel)
 * and only climbs toward the screen's own density (up to 2×) while the device
 * keeps a steady frame rate; if frames start running long it steps back down,
 * and never climbs back past a level that was too slow.
 *
 * Phones have very dense screens (often 3×), and filling them at 2× was the
 * single biggest cost: 1× draws a quarter of the pixels of 2×.
 */
export const QUALITY = {
  /**
   * Resolution steps it can use, lowest first. It never goes below 1× on its own:
   * under that the picture turns blurry, which only pays off on a device whose
   * graphics chip is the bottleneck (try ?res=0.75 there).
   */
  levels: [1, 1.25, 1.5, 1.75, 2],
  /** Where it starts (capped by the screen's own density). */
  start: 1,
  /** A frame slower than this (ms) counts as slow; ~50 fps. */
  slowMs: 19.5,
  /** Average frame time (ms) that counts as comfortably steady; ~57 fps. */
  steadyMs: 17.6,
  /** Seconds per measuring window. */
  window: 1.5,
  /** Steady windows in a row before it steps up. */
  upAfter: 3,
};

/** The highest level at or below this scale. */
const levelAt = (scale: number) => {
  let i = 0;
  QUALITY.levels.forEach((s, j) => {
    if (s <= scale + 1e-6) i = j;
  });
  return i;
};

export class AdaptiveQuality {
  /** Index into QUALITY.levels. */
  private level: number;
  /** Highest level allowed: the screen's density, lowered when a level proved too slow. */
  private ceiling: number;
  private t = 0;
  private frames: number[] = [];
  private steady = 0;
  /** Called with the new resolution scale whenever it changes. */
  onChange: (scale: number) => void = () => {};
  /** Set false to pin the resolution (e.g. ?res=1.5 in the address). */
  adaptive = true;

  constructor(deviceRatio: number, fixed?: number) {
    const cap = Math.min(2, deviceRatio || 1);
    this.ceiling = levelAt(cap);
    if (fixed) {
      this.adaptive = false;
      this.fixed = fixed;
      this.level = 0;
    } else this.level = Math.min(this.ceiling, levelAt(QUALITY.start));
  }

  private fixed = 0;
  private low = false;

  // Pause the adaptive ladder while Low is active. Keep its learned ceiling.
  setLow(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.frames = [];
    this.t = this.steady = 0;
    this.onChange(this.scale);
  }

  get scale() {
    return this.fixed || (this.low ? 0.8 : QUALITY.levels[this.level]);
  }

  /** Feed one frame's interval (seconds). */
  frame(dt: number) {
    if (!this.adaptive || this.low) return;
    // Ignore hiccups from a hidden tab or a pause.
    if (dt <= 0 || dt > 0.1) return;
    this.frames.push(dt * 1000);
    this.t += dt;
    if (this.t < QUALITY.window) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.t = 0;
    this.frames = [];
    if (avg > QUALITY.slowMs && this.level > 0) {
      // Too slow here: step down, and don't come back up to this level.
      this.ceiling = this.level - 1;
      this.set(this.level - 1);
      this.steady = 0;
    } else if (avg < QUALITY.steadyMs) {
      if (++this.steady >= QUALITY.upAfter && this.level < this.ceiling) {
        this.set(this.level + 1);
        this.steady = 0;
      }
    } else this.steady = 0;
  }

  private set(level: number) {
    this.level = level;
    this.onChange(this.scale);
  }
}
