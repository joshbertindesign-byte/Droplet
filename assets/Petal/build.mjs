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
    const {create}=await import('/assets/Petal/gear.js');
    const {GLTFExporter}=await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
    const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');
    const files={}, exporter=new GLTFExporter(), loader=new GLTFLoader();
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    const scene=new T.Scene(), key=new T.DirectionalLight(0xffefd7,2.1);
    key.position.set(-4,7,5);
    scene.add(key,new T.HemisphereLight(0xfffaff,0xdcbfa7,2.05));
    const sheet=document.createElement('canvas');
    sheet.width=1000; sheet.height=885;
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#d3eaec';ctx.fillRect(0,0,1000,885);
    function draw(mesh,size,yaw,pitch,span,center) {
      scene.add(mesh);
      renderer.setSize(size,size);
      const cam=new T.OrthographicCamera(-1,1,1,-1,.01,100);
      cam.position.set(0,0,12).applyEuler(new T.Euler(-pitch,yaw,0,'YXZ'));
      cam.lookAt(0,0,0);
      const box=new T.Box3().setFromObject(mesh);
      cam.position.add(center??box.getCenter(new T.Vector3()));
      cam.zoom=2/(span??Math.max(box.max.x-box.min.x,box.max.y-box.min.y)*1.24);
      cam.updateProjectionMatrix();
      renderer.render(scene,cam);
      scene.remove(mesh);
      return renderer.domElement;
    }
    for(let t=0;t<4;t++) {
      const player=await loader.loadAsync('/assets/Tarn/player.glb');
      const root=player.scene;
      const hat=['pirate1','bee2','pirate4','bee1'][t];
      root.getObjectByName('HatMount').add((await loader.loadAsync('/assets/Regalia/'+hat+'.glb')).scene);
      root.traverse(o=>{if(o.morphTargetDictionary?.SpikeCovered!=null)o.morphTargetInfluences[o.morphTargetDictionary.SpikeCovered]=1});
      for(const [j,slot] of ['back','ear'].entries()) {
        if(t===3 && j) continue;
        const name=t===3?'batWings':slot+t;
        const mesh=create(slot,t);
        mesh.name=slot==='ear'?'DewPendant':name;
        const data=await exporter.parseAsync(mesh,{binary:true});
        files['assets/Petal/'+name+'.glb']=btoa(String.fromCharCode(...new Uint8Array(data)));
        const art=(await loader.parseAsync(data,'')).scene;
        const icon=draw(art,192,j===0?Math.PI:-.21,.1);
        files['src/assets/inventory/'+name+'.png']=icon.toDataURL().split(',')[1];
        ctx.drawImage(icon,250*t+29,145*j-15,192,192);
        root.getObjectByName(['BackSocket','Crest'][j]).add(art);
      }
      const pose=(yaw,pitch,size=250)=>draw(root,size,yaw,pitch,size===96?3.84:5.15,new T.Vector3(0,1.25,0));
      ctx.drawImage(pose(-.49,.13),t*250,285);
      ctx.drawImage(pose(2.93,.29),t*250,530);
      const mixer=new T.AnimationMixer(root);
      const run=player.animations.find(a=>/run/i.test(a.name));
      if(run) mixer.clipAction(run).play();
      for(let i=0;i<2;i++) {
        mixer.update(.12);
        ctx.drawImage(pose(-.49,.18,96),t*250+24+i*106,773);
      }
    }
    const detail=document.createElement('canvas');
    detail.width=750; detail.height=395;
    const dc=detail.getContext('2d');
    dc.drawImage(sheet,0,145,750,395,0,0,750,395);
    files['assets/Petal/Pendants.png']=detail.toDataURL().split(',')[1];
    files['assets/Petal/Lineup.png']=sheet.toDataURL().split(',')[1];
    return files;
  });
  for(const [file,data] of Object.entries(files)) await writeFile(file,Buffer.from(data,'base64'));
} finally { await b.close(); }
