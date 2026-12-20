import { group, kit, gold, finish } from './tools.js';
import * as T from 'three';
import { Texture, Sprite } from 'pixi.js';
import { ripple } from './ripple.js';
import { build } from './creatures.js';
import { village, town } from './village.js';
import { ground } from './ground.js';
export function lighting(scene) {
  scene.add(new T.HemisphereLight(0xfffaff, 0xd5c5fe, 1.65));
  for (const [x, y, z, col, v] of [
    [-3, 6, 4, 0xfff3da, 1.99],
    [2, 2, -4, 0xffefac, 2.35],
  ]) {
    const sun = new T.DirectionalLight(col, v);
    sun.position.set(x, y, z);
    scene.add(sun);
  }
}
// Three draws the bodies. Pixi composites the sky, this canvas and the existing
// world-space cues in that order. Keep the camera in simulation pixels.
export class Stage {
  scene = new T.Scene();
  camera = new T.OrthographicCamera(0, 960, 0, -540, 1, 3000);
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  pool = new Map();
  constructor() {
    lighting(this.scene);
    this.camera.position.z = 1500;
    this.renderer.setSize(1280, 720, false);
    this.sprite = new Sprite(Texture.from(this.renderer.domElement));
  }
  // Reuse at most the peak number of visible instances of each model.
  place = (key, make, x, y, z) => {
    let row = this.pool.get(key);
    if (!row) {
      row = { count: 0, objects: [] };
      this.pool.set(key, row);
    }
    let m = row.objects[row.count++];
    if (!m) {
      m = row.objects.length && (key.startsWith('tile') || key.startsWith('ledge')) ? row.objects[0].clone() : make();
      row.objects.push(m);
      this.scene.add(m);
    }
    m.visible = true;
    m.position.set(x, -y, z);
    m.rotation.set(0, 0, 0);
    m.scale.setScalar(1);
    return m;
  };
  begin(map, x, y, w, h) {
    for (const row of this.pool.values()) {
      row.count = 0;
      for (const o of row.objects) o.visible = false;
    }
    const cam = this.camera;
    Object.assign(cam, { left: x, right: x + w, top: -y, bottom: -y - h });
    cam.updateProjectionMatrix();
    this.sprite.position.set(x, y);
    this.sprite.width = w;
    this.sprite.height = h;
    const height = Math.min(2048, Math.round((1280 * h) / w));
    if (this.renderer.domElement.height !== height || this.renderer.domElement.width !== 1280) {
      this.renderer.setSize(1280, height, false);
      this.sprite.texture.source.resize(1280, height);
      this.sprite.texture.update();
      this.sprite.width = w;
      this.sprite.height = h;
    }
    ground(map, this.place, x, y, w, h);
  }
  end() {
    this.renderer.render(this.scene, this.camera);
    this.sprite.texture.source.update();
  }
  sync(e, v, x, y, t) {
    const d = e.data,
      k = e.kind,
      f = e.face || 1,
      s = Math.sin;
    let n = k,
      z = 40,
      scale = 1,
      angle = 0,
      flip = 1,
      sy = 1;
    // Hide only the original artwork. Text, hit warnings and aiming guides remain.
    const hide = (...parts) => {
      for (let a of parts) if (a) a.renderable = false;
    };
    if (['player', 'npc', 'giver'].includes(k)) {
      const cls = k === 'giver' ? 'elder' : d.cls;
      if (e.onGround)
        this.place(
          'shade',
          () => {
            const shade = new T.Mesh(
              new T.CircleGeometry(1, 24),
              new T.MeshBasicMaterial({ color: 0x271734, transparent: true, opacity: 0.31 }),
            );
            return shade;
          },
          x,
          y - 1,
          -48,
        ).scale.set(27, 4, 1);
      if (k === 'player') {
        hide(...v.inner.children.filter((o) => o instanceof Sprite), v.wheel, v.cannon);
        if (cls === 'pirate' && !d.dead) {
          const c = this.place('cannon', () => build('cannon'), v.cannon.x, v.cannon.y, 220);
          c.rotation.z = -v.cannon.rotation;
          c.scale.set(f * (1 + (d.charging ? 0.15 : 0)), 1, 1);
        }
      } else hide(v.outer, v.staff);
      const m = this.place(cls + (d.tint || k), () => ripple(cls, k === 'giver' ? 'elder' : d.tint), x, y, k === 'player' ? 340 : 0);
      const st = v.outer.scale.y / 0.32,
        sz = k === 'player' ? 25 : 22;
      m.scale.set((sz * v.outer.scale.x) / 0.32, sz * st, sz);
      m.rotation.y = 0.49;
      m.rotation.z = -(v.inner?.rotation || 0);
      m.userData.move(e, t, st);
      m.visible = !d.dead || v.outer.alpha > 0.1;
      return;
    }
    if (k === 'decor') {
      if (!town.includes(d.t)) return;
      n = d.t;
      hide(v.g);
      scale = d.s || 1;
      z = -480;
      if (n === 'house') {
        n = d.w === 180 ? 'house2' : d.w === 210 ? 'house3' : 'house';
        x += d.w / 2;
      }
      if (n === 'tent' && d.col === '#81b29a') n = 'tent2';
      if (n === 'fire') sy = 1 + 0.1 * s(t * 14);
      if (n === 'flag') angle = 0.035 * s(t * 3);
      if (n === 'tree') angle = 0.018 * s(t * 1.7 + x);
      if (n === 'lamp' || n === 'sign' || n === 'post' || n === 'fountain') z = -340;
    } else if (k === 'bank') {
      hide(v.spot.children[0]);
      z = -145;
    } else if (k === 'door') {
      n = v.sealed.visible ? 'sealed' : 'door';
      hide(v.g, v.glow);
      z = -145;
    } else if (k === 'altar') {
      hide(v.stone);
      x = v.stone.x;
      z = -145;
    } else if (k === 'burrow') {
      hide(v.mound);
      x = v.mound.x;
      z = -140;
      n = d.state === 'sealed' ? 'sprout' : d.state === 'open' ? 'burrow' : 'mound';
      if (d.rare && n !== 'sprout') {
        scale = 1.35;
        if (n === 'mound') n = 'rare';
      }
      if (v.root.alpha < 0.2) return;
    } else if (k === 'hive') {
      hide(v.hive);
      z = -110;
    } else if (k === 'crate') hide(v.box);
    else if (k === 'token') {
      hide(v.gem);
      y -= 18;
    } else if (k === 'rock') {
      hide(v.rock);
      n = 'boulder';
    } else if (k === 'ball') {
      hide(v.ball);
      scale = d.r / 19;
      y -= d.r;
      angle = -d.spin;
      n = d.grape ? 'grape' : d.spikes ? 'spiked' : d.hot ? 'hot' : d.shadow ? 'shadow' : 'ball';
    } else if (k === 'bee') {
      hide(v.body);
      y = v.body.y;
      flip = d.dir || f;
      angle = -v.body.rotation;
    } else if (k === 'zombie') {
      const a = v.base || v;
      hide(a.inner, v.arms);
      n = e.hp <= 0 ? 'corpse' : d.ai === 'shield' ? 'shieldbearer' : d.ai === 'brute' ? 'brute' : e.flags.heavy ? 'big' : 'zombie';
      flip = f;
      angle = -a.inner.rotation * f;
      scale = Math.abs(a.outer.scale.x) / 0.32;
      sy = a.outer.scale.y / (scale * 0.32);
    } else if (k === 'golem') {
      hide(v.outer);
      x = v.outer.x;
      y = v.outer.y;
      n = e.size > 1 ? 'quarry' : 'golem';
      scale = e.size;
      sy = v.outer.scale.y / (0.85 * e.size);
    } else if (k === 'boss') {
      hide(v.body);
      scale = 4 * v.body.scale.x;
      y -= 56;
      if (d.state === 'carry') this.place('boulder', () => build('boulder'), x, y + 62, 65);
    } else {
      if (!v.g) return;
      hide(v.g);
      if (!v.g.visible) return;
      if (k === 'bat') {
        n = d.swift ? 'swift' : d.brood ? 'brood' : 'bat';
        scale = e.size / 0.8;
        angle = d.state === 'hang' && !e.heldBy && !e.flying && e.hp > 0 && e.stun <= 0 ? Math.PI : -v.g.rotation;
      }
      if (k === 'shield') {
        angle = -v.g.rotation;
        x = v.g.x + Math.sin(-angle) * (33 + v.g.pivot.y);
        y = v.g.y - Math.cos(angle) * (33 + v.g.pivot.y);
      }
      if (k === 'key' || k === 'chest') n += d.tier;
      if (k === 'pickup') n += d.k;
      if (k === 'item') {
        n = d.item.type;
        scale = v.g.scale.x;
      }
      if (k === 'relic') n = d.relic;
      if (k === 'relic' || k === 'key') {
        y = v.g.y;
        angle = -v.g.rotation;
      }
      if (k === 'rubble') scale = 1.55;
      if (k === 'bench') z = -100;
    }
    const m = this.place(n, () => (town.includes(n) ? village(n) : build(n)), x, y, e.heldBy ? 450 : z);
    if (k === 'ball' || k === 'bee' || k === 'rubble' || k === 'chest' || k === 'relic') {
      const alpha = v.root.alpha * (v.g?.alpha ?? 1);
      m.traverse((part) => {
        if (!part.isMesh) return;
        if (alpha < 1 && !part.material.transparent) {
          part.material = part.material.clone();
          part.material.transparent = true;
        }
        if (part.material.transparent) part.material.opacity = alpha;
      });
    }
    if (k === 'boss' && d.state === 'down')
      for (let j = 0; j < 3; j++) {
        const a = t * 4 + j * 2.094;
        this.place(
          'star',
          () => {
            let star = group();
            kit(star).gem(gold, 0, 0, 0, 6, 9);
            return finish(star);
          },
          x + 40 * Math.cos(a),
          y - 61 + 10 * s(a),
          165,
        );
      }
    m.rotation.z = angle;
    m.scale.set(scale * flip, scale * sy, scale);
    if (k === 'decor' && d.t === 'tree') m.scale.x *= Math.floor(e.x / 100) % 2 ? -1 : 1;
    if (k === 'decor' && d.t === 'house') m.scale.x = d.w / 200;
    if (k === 'boss' || k === 'bat' || k === 'bee')
      for (let i of [-1, 1]) {
        const wing = m.getObjectByName('wing' + i);
        wing.rotation.z =
          i *
          (k === 'bat' && angle === Math.PI
            ? 1.32
            : d.state === 'down'
              ? -0.75
              : s(t * (k === 'bee' ? 40 : d.state === 'swoop' ? 28 : 13)) * 0.6);
      }
    if (n === 'brute') for (let i of [-1, 1]) m.getObjectByName('hand' + i).position.y = d.held ? 51 : 18;
    if (k === 'golem')
      for (let i of [-1, 1])
        m.getObjectByName('fist' + i).position.y =
          d.state === 'wind'
            ? 38 + 140 * Math.min(1, Math.max(0, (1 - d.t / 1.1) * 1.6))
            : d.state === 'slam' || d.state === 'down'
              ? 21
              : 38 + 4 * s(t * 4);
    if (k === 'boss' || k === 'bat' || k === 'zombie' || k === 'golem' || k === 'bee' || k === 'chest' || k === 'burrow') {
      if (!m.userData.flash) {
        m.traverse((a) => {
          if (a.isMesh) a.material = a.material.clone();
        });
        m.userData.flash = true;
      }
      m.traverse((a) => {
        if (a.isMesh)
          a.material.emissive.set(
            d.rare ? 0x421269 : e.flash > 0 || d.flash > 0 ? 0xffffff : d.state === 'wind' && s(t * 30) > 0 ? 0xb01719 : 0,
          );
      });
    }
  }
}
