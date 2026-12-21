import * as T from 'three'
import {cover,scatter} from './cover.js'
import {aimPerspective} from './camera.ts'
import land from './land.png'
import atlas from './cover.png'
window.ready=(async()=>{
let [tex,soil]=await Promise.all([atlas,land].map(u=>new T.TextureLoader().loadAsync(u)))
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam=new T.PerspectiveCamera(),scene=new T.Scene()
gl.setSize(1200,540,false);scene.background=new T.Color(0xc9e8eb)
let c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(tex.image,0,0,512,512)
let small=new T.CanvasTexture(c),files={'Sedge512.png':c.toDataURL()}
let floor=new T.Group()
for(let i=0;i<2;i++){
 let a=document.createElement('canvas');a.width=a.height=512;a.getContext('2d').drawImage(soil.image,627*i+4,4,619,619,0,0,512,512)
 let m=new T.CanvasTexture(a);m.colorSpace=T.SRGBColorSpace;m.wrapS=m.wrapT=T.MirroredRepeatWrapping;m.repeat.set(8,i?1:3)
 let mesh=new T.Mesh(new T.PlaneGeometry(1600,i?170:610),new T.MeshBasicMaterial({map:m,color:i?0xffffff:0xc3e1ce}))
 mesh.position.set(0,i?-85:0,i?110:-195);if(!i)mesh.rotation.x=-Math.PI/2;floor.add(mesh)
}
let last,batch
function draw(angle,density,sheet=false){
 if(batch){scene.remove(batch);batch.geometry.dispose();batch.material.dispose()}
 let items=sheet?[0,1,2,3].map((type,i)=>({type,x:(i-1.5)*150,y:0,z:0,size:132})):scatter(-400,0,800,500,110,7,density)
 batch=cover(small,items)
 scene.add(batch);aimPerspective(cam,-300,sheet?-162:-178,600,270,22,angle)
 scene.fog=new T.Fog(0xb9e1ec,cam.position.z+80,cam.position.z+690)
 gl.render(scene,cam)
 document.querySelector('output')?.replaceChildren(items.length+' clumps / '+2*items.length+' triangles / '+(gl.info.render.calls-2)+' cover draws')
}
if(window.build){
 draw(5,1,true);files['Types.png']=gl.domElement.toDataURL()
 scene.add(floor);draw(18,1);files['Bank.png']=gl.domElement.toDataURL()
 console.log(gl.info.render.calls,gl.info.render.triangles)
 window.output=files;return
}
document.querySelector('main').append(gl.domElement);scene.add(floor)
let inputs=[...document.querySelectorAll('input')]
function refresh(){draw(...inputs.map(i=>+i.value))}
inputs.forEach(i=>i.oninput=refresh);refresh()
})()
