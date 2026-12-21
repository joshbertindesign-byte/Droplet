import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {makeTree} from './tree.js'
import bark from './bark.png'
import atlas from './sprays.png'
window.ready=(async()=>{
const gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),sun=new T.DirectionalLight(0xfff2db,2)
sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfffbef,0xc0caff,2))
const images=await Promise.all([bark,atlas].map(x=>new T.TextureLoader().loadAsync(x)))
function tex(img,size){
 let c=document.createElement('canvas');c.width=c.height=size;c.getContext('2d').drawImage(img.image,0,0,size,size)
 let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;return m
}
const trees=[[],[],[]],files={},names=['Rainwood','RibbonWillow','SpringCedar']
for(let k=0;k<2;k++){
 let b=tex(images[0],k?128:512),a=tex(images[1],k?512:1024)
 names.forEach((name,i)=>trees[k].push(makeTree(b,a,i,k)))
}
gl.setSize(256,256,false)
const bake=new T.OrthographicCamera(-150,150,298,-2,1,800);bake.position.z=500
for(let tree of trees[0]){
 let c=document.createElement('canvas');c.width=512;c.height=256
 scene.add(tree)
 let parts=[0,1].map(j=>{
 tree.rotation.y=Math.PI*j/2;gl.render(scene,bake);c.getContext('2d').drawImage(gl.domElement,256*j,0)
 let g=new T.PlaneGeometry(300,300),u=g.attributes.uv
 for(let i=0;i<4;i++)u.setX(i,(j+u.getX(i))/2)
 g.translate(0,148,0);g.rotateY(-j*Math.PI/2);return g
 })
 scene.remove(tree);tree.rotation.y=0
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 let group=new T.Group();group.add(new T.Mesh(mergeGeometries(parts),new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.36})));trees[2].push(group)
}
for(let [k,row] of trees.entries())for(let [i,o] of row.entries()){
 o.name=names[i]+'_LOD'+k
 if(window.build&&!window.fast){
 let data=await new GLTFExporter().parseAsync(o,{binary:true})
 files[o.name+'.glb']=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([data]))})
 }
 scene.add(o);o.position.x=(i-1)*290
}
scene.background=new T.Color(0xcce7ea)
gl.setSize(1440,520,false)
const cam=new T.OrthographicCamera(-450,450,162.5,-162.5,1,1800)
function draw(k,a,e){
 let r=e*Math.PI/180;cam.position.set(0,131+900*Math.sin(r),900*Math.cos(r));cam.lookAt(0,131,0)
 trees.forEach((row,l)=>row.forEach(o=>{o.visible=k===l;o.rotation.y=a}))
 gl.render(scene,cam)
}
if(window.build){
 for(let [name,k,a,e] of [['Front',0,0,6],['Side',0,90,6],['High',0,45,38],['Middle',1,90,6],['Far',2,90,6]]){
 draw(k,a*Math.PI/180,e);files[name+'.png']=gl.domElement.toDataURL()
 }
 window.turn=a=>{gl.setSize(720,260,false);draw(0,a,12);return gl.domElement.toDataURL()}
 window.output=files;return
}
const el=gl.domElement;document.querySelector('main').append(el)
let a=0,spin=false
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===2)spin=!spin;else{spin=false;a=i*Math.PI/2}})
el.onpointerdown=e=>{spin=false;el.setPointerCapture(e.pointerId)}
el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))a+=e.movementX*.014}
gl.setAnimationLoop(()=>{if(spin)a+=.012;draw(document.querySelector('select').selectedIndex,a,+document.querySelector('input').value)})
})()
