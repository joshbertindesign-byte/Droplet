import { Container, Graphics, Text } from 'pixi.js';
import type { World } from '../sim/world';
import type { Entity } from '../sim/entity';
import type { Input } from '../sim/input';
import { arenaBorders } from '../game/regions';

const gold = 0xffd262;
const ink = 0x112d40;
const mint = 0x7ef1af;
const purple = 0xdaa1ff;

/** The pennant sits on the ground at the exact point where the area changes. */
export class ArenaBorders {
  root = new Container();
  private glints = new Graphics();
  private posts: {x: number; y: number; top: number}[] = [];

  constructor(w: World) {
    const g = new Graphics();
    this.root.addChild(g, this.glints);
    for (const {x, y, top, dir, name: label} of arenaBorders(w)) {
      // Give town signs their own space above the pennant.
      const pole = y - 60;
      this.posts.push({ x, y, top });
      g.moveTo(x, pole + 1).lineTo(x, top).stroke({ color: gold, width: 3, alpha: 0.26 });
      g.roundRect(x - 4, pole, 8, 61, 3).fill(0xb56b37).stroke({color: 0x462f2b, width: 2});
      g.rect(x - 2, pole + 3, 2, 53).fill(0xffca75);
      g.circle(x, pole, 6).fill(gold).stroke({color: ink, width: 2});
      g.poly([x,pole+8,x+dir*43,pole+8,x+dir*34,pole+20,x+dir*43,pole+32,x,pole+32])
        .fill(0x12685c).stroke({color: ink, width: 2, join: 'round'});
      diamond(g, x+dir*17, pole+20, 7, gold);
      const name = new Text({text: label, style: { fontFamily: 'system-ui', fontWeight: '800',
        fontSize: 13, fill: 0xffedb5, stroke: {color: ink, width: 4, join:'round'} }});
      name.anchor.set(dir > 0 ? 0 : 1, 1);
      name.position.set(x + dir * 5, y - 117);
      this.root.addChild(name);
    }
  }

  draw(time: number) {
    const g = this.glints.clear();
    for (const p of this.posts) {
      for (let y = p.y - 73 - (time * 23) % 54; y > p.top; y -= 54) {
        diamond(g, p.x, y, 2.4 + Math.sin(time * 3 + y * 0.03), gold);
      }
    }
  }
}

function diamond(g: Graphics, x: number, y: number, r: number, color: number) {
  g.poly([x,y-r,x+r,y,x,y+r,x-r,y]).fill(color);
}

/** Keep projected directions distinct when two nests share a screen edge. */
export function nestCompass(g: Graphics, targets: Entity[], view: Input['view'], width: number, height: number) {
  if (!view) return;
  const placed: [number,number][] = [];
  for (const b of targets) {
    const u = (b.x - view.left) / (view.right - view.left);
    const v = (b.y - 22 - view.top) / (view.bottom - view.top);
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) continue;
    const side = u < 0 || u > 1;
    let x = Math.max(28, Math.min(width - 28, u * width));
    let y = Math.max(104, Math.min(height - 78, v * height));
    for (let i = 0; i < targets.length && placed.some(([a,c]) => Math.hypot(a-x,c-y)<34); i++) {
      if (side) y += v > 0.5 ? -38 : 38;
      else x += u > 0.5 ? -38 : 38;
    }
    placed.push([x,y]);
    const angle = Math.atan2((v - .5) * height, (u - .5) * width);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const c = b.data.rare ? purple : gold;
    g.circle(x,y,13).fill(ink).stroke({width: 2, color:c});
    diamond(g,x,y,7,c);
    g.poly([x+dx*24,y+dy*24,x+dx*15+dy*6,y+dy*15-dx*6,x+dx*15-dy*6,y+dy*15+dx*6])
      .fill(c).stroke({width:2,color:ink,join:'round'});
  }
}

export function nestBar(g: Graphics, b: Entity, x: number, y: number, view: Input['view']) {
  const c = b.data.rare ? purple : gold;
  // Slide below the nest as its usual bar approaches the HUD.
  const top = view && y - b.h - 21 < view.top + 104
    ? Math.max(view.top + 104, y + 9) : y - b.h - 21;
  const ratio = b.hp / b.maxHp;
  g.roundRect(x-34,top,68,10,5).fill(ink);
  g.roundRect(x-32,top+2,Math.max(2,64*ratio),6,3).fill(b.flash > 0 ? 0xffffff : ratio < .3 ? 0xff795c : c);
  diamond(g,x-35,top+5,9,ink);
  diamond(g,x-35,top+5,6,c);
  for (const dir of [-1,1]) {
    if (ratio > (dir < 0 ? .67 : .34)) continue;
    const a = x + dir * b.hw * .53;
    g.moveTo(a,y-24).lineTo(a-5*dir,y-16).lineTo(a+2*dir,y-14).lineTo(a-3*dir,y-6)
      .stroke({color:0x341d24,width:3,join:'round'});
  }
}

export function nestProgress(g: Graphics, x: number, y: number, total: number, done: number) {
  g.roundRect(x-124,y,248,44,14).fill({color:ink,alpha:.95}).stroke({color: done === total ? mint : gold,width:1.5});
  for (let i=0; i<total; i++) {
    const cx = x - 85 - (total-1)*8 + i*16;
    diamond(g,cx,y+33,6,i<done ? mint : gold);
    if (i>=done) diamond(g,cx,y+33,3.5,ink);
  }
}
