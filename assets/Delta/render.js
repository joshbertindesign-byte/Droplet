import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {model} from './models.js'
import paint from './paint.png'
import atlas from './atlas.png'
window.ready=(async()=>{
let files={},scene=new T.Scene(),gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true}),sun=new T.DirectionalLight(0xfff3db,1.42)
sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfff8ec,0xe2deff,2.32))
let [p,a]=await Promise.all([paint,atlas].map(async url=>(await new T.TextureLoader().loadAsync(url)).image))
function texture(c){let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
let rows=[1,.5].map((k,i)=>{
 let c=document.createElement('canvas');c.width=1254*k;c.height=1690*k;let ctx=c.getContext('2d');ctx.scale(k,k);ctx.fillStyle='white';ctx.fillRect(0,0,1254,1690);ctx.drawImage(p,0,0);ctx.drawImage(a,0,1254,1254,418)
 let mat=new T.MeshStandardMaterial({map:texture(c),side:T.DoubleSide,vertexColors:true})
 return ['house','door','sealed','bench'].map(n=>model(n,mat,i))
})
const cam=new T.OrthographicCamera(-332,332,106,-106,1,3000)
function draw(k,r,h){
 let angle=h*Math.PI/180
 scene.clear();scene.add(sun,new T.HemisphereLight(0xfff8ec,0xe2deff,2.32))
 cam.position.set(0,56+1000*Math.sin(angle),1000*Math.cos(angle));cam.lookAt(0,56,0)
 rows[k].forEach((o,i)=>{o.position.x=[-193,9,153,275][i];o.rotation.y=k===2?0:r;scene.add(o)})
 gl.render(scene,cam)
}
gl.setSize(1328,424,false);draw(0,0,0)
const c=document.createElement('canvas');c.width=1328;c.height=424;c.getContext('2d').drawImage(gl.domElement,0,0)
const far=new T.MeshBasicMaterial({map:texture(c),alphaTest:.45,side:T.DoubleSide})
rows.push(rows[0].map((o,i)=>{
 let w=[234,132,132,96][i],g=new T.PlaneGeometry(w,126),uv=g.attributes.uv
 for(let j=0;j<4;j++)uv.setXY(j,.5+(o.position.x+w*(uv.getX(j)-.5))/664,.5+(126*uv.getY(j)-56)/212)
 g.translate(0,63,0);let m=new T.Mesh(g,far);m.name=o.name;return m
}))
if(window.build&&!window.fast)for(let [k,row] of rows.entries()){
 let group=new T.Group();for(let o of row){o.position.x=0;group.add(o)}
 let bytes=await new GLTFExporter().parseAsync(group,{binary:true})
 files['Delta_LOD'+k+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([bytes]))})
}
scene.background=new T.Color(0xbcdfe4)
gl.setSize(1992,636,false)
if(window.build){
 for(let [s,r,h] of [['Front',0,0],['Angle',.5,15],['Side',1.57,10],['Above',-.54,34]]){draw(0,r,h);files[s+'.png']=gl.domElement.toDataURL()}
 gl.setSize(664,212,false);draw(0,.15,7);files['Scale.png']=gl.domElement.toDataURL()
 window.output=files;return
}
let el=gl.domElement,r=.32,s=document.querySelector('select'),h=document.querySelector('input')
document.querySelector('main').append(el)
function show(){draw(s.selectedIndex,r,+h.value)}
s.onchange=h.oninput=show
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{r=i*Math.PI/2;show()})
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){r+=e.movementX*.014;show()}}
show()
})()
