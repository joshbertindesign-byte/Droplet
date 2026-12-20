import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { millinery } from './hats.js';
import { ornaments } from './ornaments.js';
import model from './Ripple.glb?url';
import blink from './Blink.png';
import maskURL from './Silk.png';
import normalURL from './Bevel.png';
import finishURL from './Finish.png';
import { kit, group, finish, ink, gold, white, wood } from './tools.js';
let source, shut, mask;
export async function loadHero() {
  const loader = new T.TextureLoader();
  const [gltf, closed] = await Promise.all([new GLTFLoader().loadAsync(model), loader.loadAsync(blink)]);
  source = gltf.scene;
  shut = closed;
  shut.colorSpace = T.SRGBColorSpace;
  shut.flipY = false;
  const [maskTex, normalMap, finish] = await Promise.all([maskURL, normalURL, finishURL].map((url) => loader.loadAsync(url)));
  for (const tex of [normalMap, finish]) {
    tex.flipY = false;
    tex.anisotropy = 4;
  }
  maskTex.flipY = false;
  maskTex.colorSpace = T.SRGBColorSpace;
  maskTex.anisotropy = 4;

  mask = new T.MeshStandardMaterial({
    map: maskTex,
    alphaTest: 0.46,
    normalMap,
    roughnessMap: finish,
    metalnessMap: finish,
    roughness: 1,
    metalness: 1,
    emissiveMap: maskTex,
    emissive: 0x666666,
  });
}
export function ripple(cls, tint = 'blue') {
  const hero = clone(source),
    bones = {};
  const face = hero.getObjectByName('Droplet');
  const hue = { pink: 0.35, teal: -0.09, green: -0.24, purple: 0.19, orange: -0.48, elder: -0.05 }[tint] || 0;
  hero.traverse((o) => {
    if (o.isBone) bones[o.name] = o;
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    o.material = o.material.clone();
    o.material.customProgramCacheKey = () => String(hue);
    if (hue)
      o.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 vec3 axis=normalize(vec3(1.0));
 float a=${hue * 6.283};
 outgoingLight=outgoingLight*cos(a)+cross(axis,outgoingLight)*sin(a)+axis*dot(axis,outgoingLight)*(1.-cos(a));
 #include <opaque_fragment>`,
        );
      };
  });
  const open = face.material.map;
  const faceMesh = hero.getObjectByName('Droplet');
  const shellGeo = faceMesh.geometry.clone(),
    xyz = shellGeo.attributes.position,
    nor = shellGeo.attributes.normal;
  for (let i = 0; i < xyz.count; i++)
    xyz.setXYZ(i, xyz.getX(i) + 0.018 * nor.getX(i), xyz.getY(i) + 0.018 * nor.getY(i), xyz.getZ(i) + 0.018 * nor.getZ(i));

  const shell = new T.SkinnedMesh(shellGeo, mask);
  shell.bind(face.skeleton, face.bindMatrix);
  shell.frustumCulled = false;
  face.add(shell);
  if (cls === 'lucha') ornaments(shell);
  const hats = millinery(hero, bones, shell);
  hats.select({ lucha: 0, pirate: 1, bee: 2, elder: 3 }[cls] ?? 3);
  if (cls === 'elder') {
    const staff = group(),
      k = kit(staff);
    k.line(wood, 0.065, [1.32, 0, 0.4], [1.18, 1.5, 0.4], [1.39, 2, 0.4]);
    k.drop(1.39, 2, 0.4, 0.18);
    for (const s of [-1, 1]) {
      k.ring(ink, 0.226 * s, 1.1, 0.99, 0.21, 0.036);
      k.oval(white, 0.135 * s, 0.55, 1, 0.17, 0.29, 0.11, 0.44 * s);
    }
    k.box(gold, 0, 1.12, 1, 0.12, 0.05, 0.06);
    hero.add(finish(staff));
  }
  const crest = bones.Crest.quaternion.clone(),
    tip = bones.Tip.quaternion.clone();
  hero.userData.move = (e, t, st) => {
    bones.Crest.quaternion.copy(crest);
    bones.Tip.quaternion.copy(tip);
    bones.Tip.rotateZ(0.12 * Math.sin(t * 6) + e.vy * 0.00032);
    hats.step(e, e.face, t);
    hats.pose(st);
    face.material.emissiveIntensity = e.data.inv > 0 && Math.sin(t * 28) > 0 ? 1.6 : 1;
    face.material.emissiveMap = face.material.map = (t + e.id * 0.46) % 3.7 > 3.56 || e.data.dead > 0 ? shut : open;
  };
  return hero;
}
