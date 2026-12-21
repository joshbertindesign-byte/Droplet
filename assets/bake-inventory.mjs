// Run from the repo root with Node, playwright-core and Chrome installed.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
const out = 'src/assets/inventory';
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.route('http://bake.local/**', async (route) => {
    const path = new URL(route.request().url()).pathname.slice(1);
    if (!path)
      return route.fulfill({
        contentType: 'text/html',
        body: '<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>',
      });
    if (!/^(assets|node_modules\/three)\//.test(path)) return route.abort();
    await route.fulfill({
      body: await readFile(path),
      contentType: path.endsWith('.js')
        ? 'text/javascript'
        : 'model/gltf-binary',
    });
  });
  await page.goto('http://bake.local/');
  const files = await page.evaluate(async () => {
    const T = await import('three'),
      { GLTFLoader } =
        await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const renderer = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(192, 192);
    const scene = new T.Scene(),
      cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 2000);
    const key = new T.DirectionalLight(0xffefd7, 2.1);
    key.position.set(-4, 7, 5);
    scene.add(key, new T.HemisphereLight(0xfffaff, 0xdcbfa7, 2.05));
    const files = {};
    for (const [dir, names] of Object.entries({
      Tributary: ['key0', 'key1', 'key2', 'attachment', 'equipment', 'hat'],
      Eddy: ['pickup0', 'pickup1', 'pickup2'],
      Headgear: ['beekeeper', 'pirate', 'luchador'],
      // The class hats, five levels each (the inventory and workbench show the hat itself).
      Regalia: ['pirate', 'bee', 'lucha'].flatMap((c) => [1, 2, 3, 4, 5].map((n) => c + n)),
      'droplet-models/Props': ['chest0', 'chest1', 'chest2'],
    })) {
      for (const name of names) {
        const model = (
          await new GLTFLoader().loadAsync(
            '/assets/' + dir + '/' + name + '.glb',
          )
        ).scene;
        const root = new T.Group();
        root.add(model);
        scene.add(root);
        root.rotation.set(0.24, -0.32, name.startsWith('key') ? 0.55 : 0);
        const box = new T.Box3().setFromObject(root, true);
        root.position.sub(box.getCenter(new T.Vector3()));
        const size = box.getSize(new T.Vector3()),
          span = Math.max(size.x, size.y) * 1.04;
        cam.position.z = 500;
        cam.zoom = 2 / span;
        cam.updateProjectionMatrix();
        renderer.render(scene, cam);
        files[name] = renderer.domElement.toDataURL();
        scene.remove(root);
      }
    }
    // Use the chest's own atlas: recessed interior above, planks and hardware below.
    const bytes = await (
      await fetch('/assets/droplet-models/Props/chest0.glb')
    ).arrayBuffer();
    const len = new DataView(bytes).getUint32(12, true);
    const json = JSON.parse(
      new TextDecoder().decode(new Uint8Array(bytes, 20, len)),
    );
    const v = json.bufferViews[json.images[0].bufferView],
      offset = 28 + len + v.byteOffset;
    const atlas = await createImageBitmap(
      new Blob([bytes.slice(offset, offset + v.byteLength)], {
        type: 'image/png',
      }),
    );
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    function start(w, h) {
      canvas.width = w * 2;
      canvas.height = h * 2;
      ctx.scale(2, 2);
    }
    function rect(x, y, w, h, r, color) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = color;
      ctx.fill();
    }
    const cut = (...a) => ctx.drawImage(atlas, ...a);
    start(796, 572);
    ctx.translate(44, 30);
    rect(7, 10, 694, 499, 30, '#361a17');
    ctx.save();
    rect(7, 3, 694, 497, 26, '#7a361b');
    ctx.clip();
    cut(0, 128, 512, 512, 7, 3, 694, 497);
    cut(279, 15, 209, 83, 33, 62, 642, 307);
    cut(51, 225, 406, 74, 32, 24, 644, 42);
    cut(51, 320, 406, 82, 32, 370, 644, 111);
    rect(31, 24, 646, 42, 0, '#38150967');
    rect(31, 370, 646, 111, 0, '#35101899');
    rect(31, 64, 646, 308, 6, '#24102738');
    for (const y of [62, 369]) {
      rect(30, y, 650, 6, 3, '#2b1015');
      rect(30, y + 5, 650, 2, 1, '#e89442');
    }
    // preserve the painted brass corners and the sprig
    for (const [dx, dy] of [
      [7, 3],
      [640, 3],
      [7, 439],
      [640, 439],
    ]) {
      ctx.save();
      ctx.translate(dx + (dx > 100 ? 61 : 0), dy + (dy > 100 ? 61 : 0));
      ctx.scale(dx > 100 ? -1 : 1, dy > 100 ? -1 : 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(61, 0);
      ctx.lineTo(61, 23);
      ctx.lineTo(67, 38);
      ctx.lineTo(41, 65);
      ctx.lineTo(26, 60);
      ctx.lineTo(0, 61);
      ctx.closePath();
      ctx.clip();
      cut(0, 128, 68, 68, 0, 0, 68, 68);
      ctx.restore();
    }
    cut(0, 190, 44, 380, 7, 64, 27, 375);
    cut(469, 190, 43, 380, 674, 64, 27, 375);
    cut(62, 128, 388, 41, 68, 3, 572, 23);
    cut(62, 598, 388, 42, 68, 476, 572, 24);
    const fade = ctx.createRadialGradient(621, 425, 23, 621, 425, 60);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(1, '#fff0');
    const sprig = document.createElement('canvas');
    sprig.width = 120;
    sprig.height = 120;
    const sc = sprig.getContext('2d');
    sc.drawImage(atlas, 350, 476, 120, 120, 0, 0, 120, 120);
    sc.globalCompositeOperation = 'destination-in';
    sc.translate(-561, -365);
    sc.fillStyle = fade;
    sc.fillRect(561, 365, 120, 120);
    ctx.drawImage(sprig, 558, 365, 116, 111);
    ctx.restore();
    // Grow past the rails into the transparent margin. The box pivot stays centered.
    function leaf(x, y, angle, length, breadth, lime, dew = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.scale(length / 60, breadth / 32);
      const shape = new Path2D(
        'M0 0 Q13 -26 42 -12 Q53 -7 60 -9 Q42 16 22 15 Q7 14 0 0Z',
      );
      const paint = ctx.createLinearGradient(5, 12, 39, -16);
      paint.addColorStop(0, '#15412a');
      paint.addColorStop(0.45, lime ? '#74a526' : '#398537');
      paint.addColorStop(1, lime ? '#e4f75c' : '#92d743');
      ctx.shadowColor = '#210e13aa';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = paint;
      ctx.fill(shape);
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#344621';
      ctx.stroke(shape);
      ctx.save();
      ctx.clip(shape);
      ctx.fillStyle = '#12382555';
      ctx.fill(new Path2D('M0 0 Q31 5 60 -9 L55 20 H0Z'));
      ctx.fillStyle = '#f2ff9966';
      ctx.fill(new Path2D('M9 -7 Q22 -22 45 -9 L29 -11 L32 -8 Q22 -12 9 -7Z'));
      ctx.strokeStyle = '#e5fc8785';
      ctx.lineWidth = 1.4;
      ctx.stroke(new Path2D('M2 0 Q31 5 58 -9 M20 1 L29 -8 M32 0 L42 4'));
      ctx.restore();
      ctx.restore();
      if (dew) {
        const a = (angle * Math.PI) / 180;
        const dx = x + length * 0.48 * Math.cos(a);
        const dy = y + length * 0.48 * Math.sin(a);
        const water = ctx.createRadialGradient(dx - 2, dy - 3, 1, dx, dy, 6);
        water.addColorStop(0, '#dffff9');
        water.addColorStop(0.34, '#69e6ee');
        water.addColorStop(0.8, '#16878f');
        water.addColorStop(1, '#75faff');
        ctx.beginPath();
        ctx.arc(dx, dy, 5.4, 0, Math.PI * 2);
        ctx.shadowColor = '#163329';
        ctx.shadowOffsetY = 2;
        ctx.fillStyle = water;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(dx - 1.7, dy - 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Tuck the stems behind the fittings and keep the four brass studs visible.
    ctx.save();
    ctx.lineCap = 'round';
    const vine = new Path2D(
      'M8 125 Q-14 79 16 49 M44 9 Q83 -4 127 9 M696 54 Q718 80 697 151 M10 448 Q-2 413 9 376 M660 493 Q610 507 578 492',
    );
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#384620';
    ctx.stroke(vine);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#92aa36';
    ctx.stroke(vine);
    leaf(49, 10, -25, 55, 28, false);
    leaf(87, 6, 17, 46, 21, true);
    leaf(56, 11, 18, 41, 24, true, true);
    leaf(13, 51, 203, 49, 25, false);
    leaf(10, 56, 131, 56, 29, true, true);
    leaf(7, 83, 73, 45, 22, false);
    leaf(4, 115, 128, 28, 16, true);
    leaf(697, 53, -39, 48, 24, true);
    leaf(700, 57, 48, 58, 29, false, true);
    leaf(704, 87, 116, 44, 21, true);
    leaf(702, 119, 62, 36, 20, false);
    leaf(699, 139, 108, 26, 15, true);
    leaf(8, 436, 232, 51, 27, false);
    leaf(9, 437, 166, 43, 24, true, true);
    leaf(6, 402, 301, 37, 19, true);
    leaf(6, 391, 248, 31, 17, false);
    leaf(653, 492, 159, 55, 30, false, true);
    leaf(615, 497, 203, 43, 20, true);
    leaf(590, 494, 159, 34, 18, false);
    ctx.restore();
    files.box = canvas.toDataURL();
    // All variants share the wooden rim, transparent bleed and center pivot.
    const base = await createImageBitmap(canvas);
    function variant(name, decorate) {
      ctx.save();
      ctx.clearRect(-44, -30, 796, 572);
      ctx.drawImage(base, -44, -30, 796, 572);
      decorate();
      ctx.restore();
      files[name] = canvas.toDataURL();
    }
    variant('workbench', () => {
      // Inlaid rule across the front of the bench.
      rect(79, 471, 550, 18, 4, '#532b19');
      rect(80, 472, 548, 15, 3, '#f9bb5d');
      for (let i = 0; i <= 90; i++)
        rect(84 + i * 6, 473, 1.5, i % 5 === 0 ? 12 : 6, 0, '#72391c');
      for (const side of [0, 1]) {
        ctx.save();
        if (side) {
          ctx.translate(708, 0);
          ctx.scale(-1, 1);
        }
        for (let j = 0; j < 3; j++) {
          ctx.translate(0, 10);
          ctx.strokeStyle = '#77431c';
          ctx.lineWidth = 10;
          const tie = new Path2D('M4 184 L36 196');
          ctx.stroke(tie);
          ctx.strokeStyle = '#efbb71';
          ctx.lineWidth = 6;
          ctx.stroke(tie);
          ctx.strokeStyle = '#ffe3a1';
          ctx.lineWidth = 1.5;
          ctx.stroke(tie);
        }
        ctx.restore();
      }
    });
    variant('vault', () => {
      rect(35, 70, 638, 298, 4, '#063936cf');
      for (const py of [166, 266]) {
        rect(34, py, 640, 6, 2, '#170f14');
        rect(35, py, 638, 3, 1, '#d59b48');
      }
      for (const px of [142, 531]) {
        rect(px, 0, 35, 29, 4, '#54301c');
        rect(px + 3, 1, 29, 26, 4, '#bc7834');
        rect(px + 5, 3, 25, 4, 2, '#ffe990');
        rect(px + 13, 14, 9, 9, 5, '#7c3a20');
      }
      ctx.translate(354, 486);
      for (const [radius, tone] of [
        [31, '#351a19'],
        [28, '#ffe48d'],
        [25, '#b36720'],
        [22, '#ffbe43'],
      ]) {
        ctx.fillStyle = tone;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#2c1621';
      ctx.beginPath();
      ctx.arc(0, -5, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fill(new Path2D('M-4 -4L-7 13H7L4 -4Z'));
    });
    variant('garden', () => {
      // Extend the growing space down into the large inventory detail rail.
      cut(279, 15, 209, 83, 34, 68, 640, 346);
      rect(34, 68, 640, 346, 2, '#143824a1');
      rect(34, 414, 640, 4, 1, '#cc8b42');
      rect(34, 419, 640, 56, 0, '#31171899');
      for (const [x, y, size] of [
        [24, 65, 1],
        [100, 8, 0.68],
        [694, 102, 0.9],
        [705, 128, 0.6],
        [16, 426, 0.85],
        [636, 494, 0.96],
        [600, 498, 0.6],
      ]) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size, size);
        ctx.shadowColor = '#421416aa';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 3;
        for (let j = 0; j < 5; j++) {
          ctx.rotate(Math.PI * 0.4);
          ctx.fillStyle = j % 2 ? '#fff1d8' : '#ffc1ac';
          ctx.beginPath();
          ctx.ellipse(0, -9, 6, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffb32b';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });
    base.close();
    for (const [name, tone] of [
      ['bud', '#382119a0'],
      ['bloom', '#286539ba'],
      ['seed', '#382534df'],
    ]) {
      start(112, 44);
      rect(0, 0, 112, 44, 11, '#26141a');
      rect(
        1,
        1,
        110,
        41,
        10,
        name === 'bloom' ? '#badb6c' : name === 'bud' ? '#efb968' : '#926747',
      );
      rect(3, 3, 106, 37, 9, tone);
      ctx.save();
      ctx.clip();
      cut(48, 228, 410, 71, 3, 3, 106, 37);
      rect(3, 3, 106, 37, 9, tone);
      ctx.restore();
      files[name] = canvas.toDataURL();
    }

    for (const selected of [false, true]) {
      start(96, 92);
      rect(0, 0, 96, 92, 13, '#250f15');
      rect(1, 2, 94, 89, 12, selected ? '#fff49b' : '#a6582b');
      rect(2, 1, 92, 87, 11, selected ? '#ffc239' : '#683120');
      const grad = ctx.createLinearGradient(0, 4, 0, 88);
      grad.addColorStop(0, selected ? '#286f67' : '#884422');
      grad.addColorStop(0.18, selected ? '#4b9981' : '#ac6232');
      grad.addColorStop(1, selected ? '#77b68b' : '#cf8948');
      rect(5, 5, 86, 80, 9, grad);
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.14;
      cut(56, 319, 350, 85, 4, 4, 88, 82);
      ctx.restore();
      rect(5, 63, 86, 22, [0, 0, 9, 9], selected ? '#163e39' : '#45201b');
      const shadow = ctx.createRadialGradient(0, 0, 1, 0, 0, 34);
      shadow.addColorStop(0, '#250e10aa');
      shadow.addColorStop(1, '#250e1000');
      ctx.translate(48, 54);
      ctx.scale(1, 0.24);
      ctx.fillStyle = shadow;
      ctx.fillRect(-35, -35, 70, 70);
      files[selected ? 'focus' : 'pocket'] = canvas.toDataURL();
    }
    return files;
  });
  for (const [key, url] of Object.entries(files))
    await writeFile(
      out + '/' + key + '.png',
      Buffer.from(url.split(',')[1], 'base64'),
    );
} finally {
  await browser.close();
}
