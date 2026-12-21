import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {aimPerspective} from './render3d/camera.ts'
import {Sky3D,loadSky} from './render3d/sky3d.ts'
import {kit} from './world.js'
import land from './land.png'
import bark from './bark.png'
import leaves from './atlas.png'
import lucha from './refs/lucha.glb'
import barrel from './refs/barrel.glb'
import chest from './refs/chest1.glb'
window.ready=(async()=>{
const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera()
gl.setSize(1440,810,false);gl.autoClear=false
await loadSky()
const sky=new Sky3D(),world=kit(await Promise.all([land,bark,leaves].map(u=>new T.TextureLoader().loadAsync(u))))
const {ground,tree,shrub,bank,stack}=world,files={}
if(window.build&&!window.fast){
 for(let [name,o] of Object.entries({RainwoodDepth:tree,Fern:shrub,Shore:bank,Needle:stack,Meadow:ground(320,200,90,700),Slate:ground(240,120,90,300,'stone'),Cavern:ground(240,160,90,200,'cave'),Shelf:ground(160,40,35,60)})){
 let data=await new GLTFExporter().parseAsync(o,{binary:true})
 files[name+'.glb']=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([data]))})
 }}
let rows=[],terrain=new T.Group()
scene.add(terrain,new T.HemisphereLight(0xfffbeb,0xc3beff,1.91))
let sun=new T.DirectionalLight(0xfff2da,1.95);sun.position.set(-3,6,4);scene.add(sun)
function place(o,x,y,z,k=1,yaw=0){
 let m=o.clone();m.position.set(x,y,z);m.rotation.y=yaw;m.scale.setScalar(k);scene.add(m)
 if(z<0)rows.push([m,z])
 return m
}
const ridge=ground(4800,900,0,1700);ridge.position.set(-1400,-148,-705);scene.add(ridge)
for(let i=-3;i<15;i++){
 place(i%3?stack:tree,i*188,-148,-1060-100*Math.sin(i),1.36+.53*Math.sin(i*6.54),i*.68)
}
for(let [x,y,z,k] of [[125,0,-208,1.36],[430,0,-493,.77],[1010,0,-300,1.22],[1350,0,-440,.85],[1703,0,-180,1.44]]){
 place(tree,x,y,z,k,x*.014)
 place(bank,x+88,y,z+35,.84)
}
for(let i=0;i<36;i++){
 let x=i*55+30*Math.sin(i)
 if(x>650&&x<900||x>1130&&x<1280)continue
 place(i%6?shrub:bank,x,0,-70-40*(1+Math.sin(i*13)),.49+.3*Math.cos(i*7))
}
for(let i=0;i<40;i++){let x=47*i+15*Math.sin(i);if(x>600&&x<935||x>1070&&x<1340)continue;place(i%4?shrub:bank,x,0,-290-220*Math.sin(i*11.53)**2,.8+.46*Math.sin(i*3.7),i*.36)}
for(let [url,x,y,k,a] of [[lucha,448,0,25,.49],[barrel,312,0,1.15,-.3],[chest,769,80,1.35,-.55]]){
 let o=(await new GLTFLoader().loadAsync(url)).scene
 o.position.set(x,y,0);o.rotation.y=a;o.scale.setScalar(k);scene.add(o)
 const s=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x282433,transparent:true,opacity:.3}))
 s.rotation.x=-Math.PI/2;s.scale.set(28,14,1);s.position.set(x,y+1,0);scene.add(s)
}
let old=-1
function draw(x=0,fov=22,angle=15,front=90,spread=1.2){
 if(old!==front){
 terrain.traverse(m=>{if(!m.userData.billboard)m.geometry?.dispose()});terrain.clear();old=front
 for(let [a,y,w,h,b,type] of [[-540,0,1190,400,700],[650,80,240,480,300,'stone'],[890,0,240,400,700],[1280,0,1200,400,700],[1140,91,130,48,70],[1510,142,190,46,90]]){
 let g=ground(w,h,h<50?Math.min(front,40):front,b,type,a);g.position.set(a,y,0);terrain.add(g);if(!type&&h>50&&front>38)for(let j=22;j<w-22;j+=65+20*Math.cos(j)){let m=shrub.clone();m.scale.setScalar(.24+.13*Math.sin(j));m.position.set(a+j,y,front-9);terrain.add(m)}
 }}
 for(let [m,z] of rows)m.position.z=z< -900?Math.max(-2250,Math.min(-805,z*spread)):Math.max(-628,z*spread)
 let D=aimPerspective(cam,x,-376,960,540,fov,angle)
 scene.fog=new T.Fog(0xb8dcef,D+130,D+1900)
 sky.draw(x,0,960,540,900,1,'field');gl.clear();gl.render(sky.scene,sky.camera);gl.clearDepth();gl.render(scene,cam)
}
const presets={Trail:[0,22,15,90,1.2],High:[100,32,32,155,1],Low:[920,26,-17,30,1]}
if(window.build){
 for(let key in presets){draw(...presets[key]);files[key+'.png']=gl.domElement.toDataURL()}
 window.output=files;return
}
let el=gl.domElement;document.querySelector('main').append(el)
const controls=['Travel','Lens °','Angle °','Activity plane px','Scenery ×'].map((title,i)=>{
 let l=document.createElement('label'),input=document.createElement('input'),s=document.createElement('span')
 l.append(title+' ',s,input);document.querySelector('footer').append(l)
 input.type='range';input.min=[0,1,-20,0,0][i];input.max=[960,60,45,200,3][i];input.step=i===4?.1:1;input.oninput=refresh;return [input,s]
})
function refresh(){draw(...controls.map(([i,s])=>+(s.textContent=i.value)))}
function set(v){controls.forEach(([i],j)=>i.value=v[j]);refresh()}
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>set(Object.values(presets)[i]))
el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){controls[0][0].value-=e.movementX*960/el.clientWidth;refresh()}}
set(presets.Trail)
})()
