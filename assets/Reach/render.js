import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {aimPerspective} from './camera.ts'
import {platforms} from './platform.js'
import atlas from './atlas.png'
window.ready=(async()=>{
let img=(await new T.TextureLoader().loadAsync(atlas)).image,c=document.createElement('canvas');c.width=c.height=768;c.getContext('2d').drawImage(img,0,0,768,768)
const {piece,run}=platforms(new T.CanvasTexture(c)),scene=new T.Scene(),cam=new T.PerspectiveCamera(),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
gl.setSize(1320,760,false);scene.background=new T.Color(0xc0e5ee)
let sun=new T.DirectionalLight(0xfff8e9,1.8);sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfffaeb,0xe4cfff,2.2))
let groups=[],files={}
for(let [i,style] of ['plank','island'].entries()){
 let group=new T.Group();scene.add(group);groups.push(group);group.position.y=i?-37:51
 if(window.build&&!window.fast)for(let part of ['Solo','Left','Middle','Right',...(style==='island'?['MiddleB','MiddleC']:[])]){
 let m=piece(style,part)
 let data=await new GLTFExporter().parseAsync(m,{binary:true})
 files[m.name+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([data]))})
 }}
let last
function draw(w,yaw,angle){
 for(let [i,g] of groups.entries()){
 if(w!==last){
 g.children[0]?.geometry.dispose();g.clear()
 let mesh=run(w,i?'island':'plank');mesh.position.x=-w/2;g.add(mesh)}
 g.rotation.y=yaw*Math.PI/180
 }
 last=w;aimPerspective(cam,-165,-95,330,190,22,angle);gl.render(scene,cam)
}
if(window.build){
 for(let [name,w,y,a] of [['Trail',200,15,16],['Below',160,-24,-20],['Side',120,90,12],['Solo',40,32,25],['Custom',213,0,0]]){
 draw(w,y,a);files[name+'.png']=gl.domElement.toDataURL()
 }
 window.output=files;return
}
document.querySelector('main').append(gl.domElement)
const sliders=[...document.querySelectorAll('input')]
function refresh(){document.querySelector('output').value=sliders[0].value+' px';draw(...sliders.map(s=>+s.value))}
sliders.forEach(s=>s.oninput=refresh)
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{sliders[1].value=[15,-24,90][i];sliders[2].value=[16,-20,12][i];refresh()})
refresh()
})()
