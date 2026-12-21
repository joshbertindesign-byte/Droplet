import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import old from '../Estuary/Estuary_LOD0.glb'
import a from './bench.glb'
import b from './door.glb'
import c from './tower.glb'
import d from './fountain.glb'
window.ready=(async()=>{
const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),el=gl.domElement
document.body.append(el)
const loader=new GLTFLoader(),[base,...parts]=(await Promise.all([old,a,b,c,d].map(u=>loader.loadAsync(u)))).map(v=>v.scene)
const keys=['bench','door','tower','fountain'],sets=[parts.map((r,i)=>r.getObjectByName(keys[i])),keys.map(k=>base.getObjectByName(k))]
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,3000)
scene.background=new T.Color(0xbedbdc)
let sun=new T.DirectionalLight(0xfff1da,1.45);sun.position.set(-4,7,4)
scene.add(new T.HemisphereLight(0xfffafa,0xead9ec,2.19),sun)
for(let m of sets.flat()){
 m.material.map.anisotropy=8
 m.userData.mat=m.material
 m.userData.pivot=new T.Box3().setFromObject(m).getCenter(new T.Vector3())
 m.userData.span=new T.Box3().setFromObject(m).getSize(new T.Vector3())
}
let yaw=.42,tilt=.24,zoom=1,actual=false
const model=document.querySelector('#model'),finish=document.querySelector('#finish')
let stage=new T.Group();scene.add(stage)
function draw(W=innerWidth,H=Math.max(240,innerHeight-120),pair=false){
 gl.setSize(W,H);stage.clear()
 let ids=model.selectedIndex?[model.selectedIndex-1]:[0,1,2,3]
 let cell=Math.min(W/ids.length,H/(pair?2:1)),f=finish.selectedIndex
 camera.position.set(0,0,1300);Object.assign(camera,{left:-W/2,right:W/2,top:H/2,bottom:-H/2});camera.updateProjectionMatrix()
 for(let row of pair?[1,0]:[0])ids.forEach((i,k)=>{
 let o=sets[pair?row:+(f===1)][i],g=new T.Group(),{mat,pivot,span}=o.userData
 o.material=f<2?mat:(o.userData[f]??=new T.MeshStandardMaterial({color:f===2?0xffedd1:0x28455c,wireframe:f===3,side:2}))
 g.add(o);o.position.copy(pivot).negate();g.rotation.set(tilt,yaw,0)
 g.scale.setScalar(zoom*(actual?1:cell*.79/Math.max(span.x,span.y)))
 g.position.set((k-(ids.length-1)*.5)*cell,pair?(row-.5)*cell:0,0);stage.add(g)
 })
 gl.render(scene,camera)
}
if(window.build){
 window.output={}
 function snap(key,w,h,pair){draw(w,h,pair);window.output[key+'.png']=el.toDataURL()}
 snap('Pair',1440,720,true);snap('Paint',1600,410);yaw=1.24;tilt=.48;snap('Turn',1280,340);yaw=.33;tilt=.16;actual=true;snap('Scale',880,440,true);return
}
const refresh=()=>draw()
model.onchange=()=>{zoom=1;actual=false;draw()};finish.onchange=refresh;window.onresize=refresh
function set(a,b,s=false){yaw=a;tilt=b;zoom=1;actual=s;draw()}
document.querySelector('#home').onclick=()=>set(.42,.24);document.querySelector('#side').onclick=()=>set(1.57,.12);document.querySelector('#top').onclick=()=>set(.6,1.13);document.querySelector('#size').onclick=()=>set(.33,.16,true)
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.011;tilt=T.MathUtils.clamp(tilt+e.movementY*.011,-1.55,1.55);draw()}}
el.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.2,6);draw()}
window.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();finish.selectedIndex=+!finish.selectedIndex;draw()}}
draw()
})()
