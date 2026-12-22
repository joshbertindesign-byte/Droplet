// From the repository root, with Playwright and Chromium installed.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const b = await chromium.launch({args:['--enable-unsafe-swiftshader']});
try {
  const p = await b.newPage();
  await p.route('http://kit.local/**', r=>{
    const file = new URL(r.request().url()).pathname.slice(1);
    if (!file) return r.fulfill({contentType:'text/html',body:'<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'});
    if(!/^(assets|node_modules\/three)\//.test(file)) return r.abort();
    return r.fulfill({path:resolve(file)});
  });
  await p.goto('http://kit.local/');
  const files = await p.evaluate(async()=>{
    const T=await import('three');
    const {pennon}=await import('/assets/Pennon/model.js');
    const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
    const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const files={}, exporter=new GLTFExporter(), loader=new GLTFLoader();
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    const scene=new T.Scene(), key=new T.DirectionalLight(0xffefd7,2.1);
    key.position.set(-4,7,5);
    scene.add(key,new T.HemisphereLight(0xfffaff,0xdcbfa7,2.05));
    const sheet=document.createElement('canvas');
    sheet.width=960; sheet.height=320;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#d3eaec';ctx.fillRect(0,0,960,320);
    function draw(mesh,size,yaw,pitch,span,center) {
      scene.add(mesh);
      renderer.setSize(size,size);
      const cam=new T.OrthographicCamera(-1,1,1,-1,.01,600);
      cam.position.set(0,0,240).applyEuler(new T.Euler(-pitch,yaw,0,'YXZ'));
      cam.lookAt(0,0,0);
      const box=new T.Box3().setFromObject(mesh);
      cam.position.add(center??box.getCenter(new T.Vector3()));
      cam.zoom=2/(span??Math.max(box.max.x-box.min.x,box.max.y-box.min.y)*1.24);
      cam.updateProjectionMatrix();
      renderer.render(scene,cam);
      scene.remove(mesh);
      return renderer.domElement;
    }
    const model=pennon();
    const data=await exporter.parseAsync(model,{binary:true});
    files['assets/Pennon/pennon.glb']=btoa(Array.from(new Uint8Array(data),b=>String.fromCharCode(b)).join(''));
    files['assets/Pennon/Paint.png']=model.material.map.image.toDataURL().split(',')[1];
    const mesh=(await loader.parseAsync(data,'')).scene.getObjectByName('Pennon');
    for (const [i,yaw] of [0,.76,-.32].entries()) {
      mesh.scale.x=i===2?-1:1;
      mesh.morphTargetInfluences[0]=Math.sin(i*2);
      mesh.morphTargetInfluences[1]=Math.cos(i*2);
      ctx.drawImage(draw(mesh,320,yaw,i===2?.58:.16,94,new T.Vector3(17*mesh.scale.x,36,0)),i*320,0);
    }
    files['assets/Pennon/Review.png']=sheet.toDataURL().split(',')[1];
    return files;
  });
  for(const [file,data] of Object.entries(files)) await writeFile(file,Buffer.from(data,'base64'));
} finally { await b.close(); }
