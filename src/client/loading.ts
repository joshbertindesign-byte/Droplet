import heroUrl from '../assets/loading/hero.webp';
import valleyUrl from '../assets/loading/valley.webp';

/**
 * The loading screen: the painted luchador loop (assets/loading, its two
 * paintings as WebP here), drawn on a 1280×720 canvas letterboxed over the
 * page while the game starts, with the real progress, then faded out.
 *
 * The drawing is the asset's loop.js, unchanged apart from being a module:
 * the valley drifts, the luchador bobs, a golden key turns, leaves blow past,
 * droplets splash and stars twinkle.
 */
const W = 1280;
const H = 720;
const tau = Math.PI * 2;
const { sin, cos } = Math;

export class LoadingScreen {
  readonly root = document.createElement('div');
  private canvas = document.createElement('canvas');
  private g = this.canvas.getContext('2d')!;
  private art?: HTMLImageElement[];
  private progress: number | null = null;
  private frame = 0;
  private stopped = false;
  private start = performance.now();

  constructor() {
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', 'Loading Droplet');
    Object.assign(this.root.style, {
      position: 'fixed',
      inset: '0',
      zIndex: '50',
      background: '#08304a',
      display: 'grid',
      placeItems: 'center',
      transition: 'opacity 0.45s ease',
    });
    this.canvas.width = W;
    this.canvas.height = H;
    Object.assign(this.canvas.style, { position: 'static', width: 'min(100vw, 177.7778vh)', height: 'auto', display: 'block' });
    this.root.appendChild(this.canvas);
    Promise.all([valleyUrl, heroUrl].map(async (src) => {
      const i = new Image();
      i.src = src;
      await i.decode();
      return i;
    })).then(
      (art) => {
        this.art = art;
        if (!this.stopped) this.frame = requestAnimationFrame(this.animate);
      },
      () => {
        // Without its paintings the screen just stays its blue; the game still starts.
      },
    );
  }

  /** How far along loading is, 0..1 (null: unknown). */
  set(p: number | null) {
    this.progress = p === null ? null : Math.max(0, Math.min(1, p));
  }

  /** Fade out and go. */
  done() {
    this.set(1);
    this.root.style.opacity = '0';
    this.root.style.pointerEvents = 'none';
    setTimeout(() => {
      this.stopped = true;
      cancelAnimationFrame(this.frame);
      this.root.remove();
    }, 500);
  }

  private animate = (now: number) => {
    if (this.stopped) return;
    this.draw((now - this.start) / 1000);
    this.frame = requestAnimationFrame(this.animate);
  };

  private star(x: number, y: number, r: number) {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.scale(r, r);
    g.fillStyle = '#fffdeb';
    g.fill(new Path2D('M0 -1 Q.09 -.12 .8 0 Q.09 .12 0 1 Q-.09 .12 -.8 0 Q-.09 -.12 0 -1'));
    g.restore();
  }

  private key(u: number) {
    const g = this.g;
    g.save();
    g.translate(994 + 10 * sin(u * 2), 135 + 16 * sin(u * 2 + 2));
    g.rotate(0.66 + 0.13 * cos(u * 2));
    const light = g.createRadialGradient(0, 0, 10, 0, 0, 127);
    light.addColorStop(0, '#ffed81ee');
    light.addColorStop(1, '#ffef7300');
    g.fillStyle = light;
    g.fillRect(-130, -130, 260, 260);
    const p = new Path2D('M-9 29 C-66 13 -35 -34 0 -55 C35 -34 66 13 9 29 L9 64 H34 V80 H9 V90 H28 V106 H-9 Z M0 -32 C-53 27 53 27 0 -32Z');
    g.lineJoin = 'round';
    for (const [dy, c, l] of [
      [6, '#562443', 9],
      [3, '#bc541b', 7],
      [0, '#90401a', 6],
      [0, '#fffbac', 3],
    ] as const) {
      g.save();
      g.translate(0, dy);
      g.strokeStyle = c;
      g.lineWidth = l;
      g.stroke(p);
      g.fillStyle = c;
      g.fill(p, 'evenodd');
      g.restore();
    }
    const gold = g.createLinearGradient(-28, -35, 35, 64);
    ['#fff894', '#ff9b08', '#ffdf42', '#fffcc2', '#ffb315', '#ed6813'].forEach((c, i) => gold.addColorStop(i / 5, c));
    g.fillStyle = gold;
    g.fill(p, 'evenodd');
    g.fillRect(-16, 37, 32, 9);
    g.strokeStyle = '#a9420b';
    g.lineWidth = 3;
    g.strokeRect(-16, 37, 32, 9);
    this.star(-23, -23, 15 + 11 * cos(4 * u));
    this.star(36, 69, 8 - 7 * cos(4 * u));
    g.restore();
  }

  private draw(t: number) {
    const g = this.g;
    const art = this.art!;
    const u = ((t % 6) * tau) / 6;
    g.drawImage(art[0], -16 + 8 * sin(u), -10 + 5 * cos(u), 1312, 740);
    for (let j = 0; j < 38; j++) {
      const q = u * 2 + j * 23.2;
      this.star(640 + 540 * sin(j * 19) + 18 * sin(q), 565 + 115 * cos(j * 13) + 10 * cos(q), Math.max(0, 6 * sin(q)));
    }
    for (let j = 0; j < 10; j++) {
      const a = (t / 6 + j * 0.107) % 1;
      g.save();
      g.translate(1320 - a * 1440, 100 + j * 51 + 65 * sin(u * 2 + j));
      g.rotate(u * 2 + j);
      g.scale(1, 0.6 + 0.3 * sin(j + u * 3));
      g.fillStyle = ['#99bd23', '#ffcf35', '#237a43'][j % 3];
      g.fill(new Path2D('M-16 0Q0 -14 16 0Q-4 11 -16 0'));
      g.restore();
    }
    const lift = sin(2 * u);
    g.save();
    g.translate(544 + 13 * lift, 356 - 14 * lift);
    g.rotate(-0.038 * cos(2 * u));
    g.drawImage(art[1], -350, -233, 700, 467);
    g.restore();
    this.key(u);
    for (let j = 0; j < 23; j++) {
      const a = (t / 3 + j * 0.173) % 1;
      const q = sin(a * Math.PI);
      const r = (3 + (j % 5) * 2) * q;
      g.save();
      g.translate(466 - a * 385 + j * 2, 526 - 155 * q * sin(j * 31) + a * 163);
      g.rotate(-0.5 + a);
      g.scale(r, r);
      const c = g.createRadialGradient(-0.26, -0.3, 0.1, 0, 0, 1.2);
      c.addColorStop(0, '#fcffff');
      c.addColorStop(0.35, '#67eaff');
      c.addColorStop(0.8, '#1094bb');
      c.addColorStop(1, '#fff');
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(0, 0, 1.45, 0.83, 0, 0, tau);
      g.fill();
      g.restore();
    }
    const shade = g.createLinearGradient(0, 530, 0, 720);
    shade.addColorStop(0, '#00244c00');
    shade.addColorStop(1, '#032444de');
    g.fillStyle = shade;
    g.fillRect(0, 530, 1280, 190);
    g.fillStyle = '#fffce9';
    g.font = 'bold 18px sans-serif';
    g.textAlign = 'center';
    g.shadowColor = '#003350';
    g.shadowBlur = 6;
    g.fillText('L O A D I N G' + (this.progress === null ? '' : '   ' + Math.round(this.progress * 100) + '%'), 640, 665);
    g.shadowBlur = 0;
    for (let i = 0; i < 3; i++) {
      const y = 624 - 8 * Math.max(0, sin(u * 3 - i * 0.8));
      g.beginPath();
      g.arc(618 + i * 22, y, 5, 0, tau);
      g.fill();
    }
  }
}
