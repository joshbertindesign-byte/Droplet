import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import a from './crate.glb'
import b from './sack.glb'
import c from './cannon.glb'
window.ready=(async()=>{
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-3,3,1,-1,.01,100),sun=new T.DirectionalLight(0xfff0d8,1.91)
sun.position.set(-3,5,4);s.add(sun,new T.HemisphereLight(0xfffafa,0xffe4e7,1.88));s.background=new T.Color(0xbddcdd)
let cv=document.createElement('canvas');cv.width=cv.height=512;let ctx=cv.getContext('2d')
for(let i=0;i<32;i++)for(let j=0;j<32;j++){ctx.fillStyle=(i+j)%2?'#2c6975':'#fff0bb';ctx.fillRect(i*16,j*16,16,16)}
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
let mats=[null,new T.MeshStandardMaterial({color:0xf0d4ad}),new T.MeshBasicMaterial({map}),new T.MeshBasicMaterial({color:0x174055,wireframe:true})]
let objects=await Promise.all([a,b,c].map(async (url,i)=>{
 let o=(await new GLTFLoader().loadAsync(url)).scene,box=new T.Box3().setFromObject(o),d=box.getSize(new T.Vector3()),root=new T.Group()
 o.position.sub(box.getCenter(new T.Vector3()));root.add(o);s.add(root);root.userData.factor=[1.24,1.49,1.91][i]/Math.max(d.x,d.y,d.z)
 o.traverse(m=>{if(m.isMesh)m.paint=m.material});return root
}))
let out=window.output={},el=gl.domElement
document.querySelector('main').append(el)
function draw(yaw=.52,tilt=14,m=0,k=-1,scale=false){
 let all=k<0,w=all?3:1.35,angle=tilt*Math.PI/180
 cam.left=-w;cam.right=w;cam.updateProjectionMatrix();cam.position.set(0,10*Math.sin(angle),10*Math.cos(angle));cam.lookAt(0,0,0)
 objects.forEach((o,i)=>{o.visible=all||k===i;o.position.x=all?(i-1)*2:0;o.rotation.y=yaw;o.scale.setScalar(scale?1/60:o.userData.factor*(all?1:1.08));o.traverse(msh=>{if(msh.isMesh)msh.material=mats[m]||msh.paint})});gl.render(s,cam)
}
if(window.build){
 for(let [n,y,h,m] of [['Clay',.57,16,1],['UV',.53,14,2],['Muzzle',-.79,21,0],['Angle',.53,14,0],['Front',0,0,0],['Back',2.67,22,0],['Profile',1.57,16,0],['SmallSide',1.22,18,0],['SmallFront',0,0,0],['Scale',.36,10,0]]){
 let W=(n==='Scale'||n.startsWith('Small'))?360:1620;gl.setSize(W,W/3,false);draw(y,h,m,-1,W===360);out[n+'.png']=el.toDataURL()
 }return
}
let yaw=.53,auto=false
function show(){let k=which.selectedIndex-1;gl.setSize(k<0?1620:1080,k<0?540:800,false);el.style.width=k<0?'100%':'min(100%,84vh)';draw(yaw,+elev.value,mode.selectedIndex,k)}
which.onchange=mode.onchange=elev.oninput=show
document.getElementById('front').onclick=()=>{yaw=0;elev.value=0;show()}
rear.onclick=()=>{yaw=Math.PI;show()}
angle.onclick=()=>{yaw=.53;elev.value=14;show()}
let then=0;function tick(t){if(auto){yaw+=Math.min(.05,(t-then)*.0007);then=t;show();requestAnimationFrame(tick)}}
spin.onclick=()=>{auto=!auto;spin.textContent=auto?'Pause':'Spin';if(auto)requestAnimationFrame(tick)}
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.012;elev.value=+elev.value+e.movementY*.3;show()}}
show()
})()
