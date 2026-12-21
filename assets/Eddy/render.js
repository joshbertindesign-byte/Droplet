import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import obj0 from './ball.glb'
import obj1 from './hot.glb'
import obj2 from './shadow.glb'
import obj3 from './spiked.glb'
import obj4 from './grape.glb'
import obj5 from './boulder.glb'
import obj6 from './token.glb'
import obj7 from './corpse.glb'
import obj8 from './pickup0.glb'
import obj9 from './pickup1.glb'
import obj10 from './pickup2.glb'
window.ready=(async()=>{
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-3,3,1,-1,.01,100),sun=new T.DirectionalLight(0xfff0d8,1.91)
sun.position.set(-3,5,4);s.add(sun,new T.HemisphereLight(0xfffafa,0xffe4e7,1.88));s.background=new T.Color(0xbddcdd)
let cv=document.createElement('canvas');cv.width=cv.height=512;let ctx=cv.getContext('2d')
for(let i=0;i<32;i++)for(let j=0;j<32;j++){ctx.fillStyle=(i+j)%2?'#2c6975':'#fff0bb';ctx.fillRect(i*16,j*16,16,16)}
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
let mats=[null,new T.MeshStandardMaterial({color:0xf0d4ad}),new T.MeshBasicMaterial({map}),new T.MeshBasicMaterial({color:0x174055,wireframe:true})]
let mixer,actions={}
let objects=await Promise.all([obj0,obj1,obj2,obj3,obj4,obj5,obj6,obj7,obj8,obj9,obj10].map(async (url,i)=>{
 let asset=await new GLTFLoader().loadAsync(url),o=asset.scene,box=new T.Box3().setFromObject(o),d=box.getSize(new T.Vector3()),root=new T.Group()
 if(i===7){mixer=new T.AnimationMixer(o);for(let c of asset.animations)actions[c.name]=mixer.clipAction(c)}
 o.position.sub(box.getCenter(new T.Vector3()));root.add(o);s.add(root);root.userData.factor=1.55/Math.max(d.x,d.y,d.z)
 o.traverse(m=>{if(m.isMesh)m.paint=m.material});return root
}))
let out=window.output={},el=gl.domElement
document.querySelector('main').append(el)
function draw(yaw=.52,tilt=14,m=0,k=-1,scale=false){
 let all=k<0,w=all?4:1.35,angle=tilt*Math.PI/180
 cam.top=all?3:1;cam.bottom=-cam.top;cam.left=-w;cam.right=w;cam.updateProjectionMatrix();cam.position.set(0,10*Math.sin(angle),10*Math.cos(angle));cam.lookAt(0,0,0)
 objects.forEach((o,i)=>{o.visible=all||k===i;let j=i
 let yy=all?2-2*Math.floor(j/4):0
 o.position.set(all?(j%4)*2-3+(i>=8?1:0):0,yy*Math.cos(angle),-yy*Math.sin(angle));o.rotation.y=yaw;o.scale.setScalar(scale?(i===4?8/19:1)/60:o.userData.factor*(all?1:1.08));o.traverse(msh=>{if(msh.isMesh)msh.material=mats[m]||msh.paint})});gl.render(s,cam)
}
if(window.build){
 for(let [n,y,h,m] of [['Clay',.57,16,1],['UV',.53,14,2],['Angle',.53,14,0],['Front',0,0,0],['Back',2.67,22,0],['Profile',1.57,16,0],['SmallSide',1.22,18,0],['SmallFront',0,0,0],['Scale',.36,10,0]]){
 let W=(n==='Scale'||n.startsWith('Small'))?480:1280;gl.setSize(W,W*.75,false);draw(y,h,m,-1,W===480);out[n+'.png']=el.toDataURL()
 }return
}
let yaw=.53,auto=false
function show(){let k=which.selectedIndex-1;if(el.width!==(k<0?1280:1080))gl.setSize(k<0?1280:1080,k<0?960:800,false);el.style.width=k<0?'min(100%,86vh)':'min(100%,84vh)';draw(yaw,+elev.value,mode.selectedIndex,k)}
which.onchange=mode.onchange=elev.oninput=show
document.getElementById('front').onclick=()=>{yaw=0;elev.value=0;show()}
rear.onclick=()=>{yaw=Math.PI;show()}
angle.onclick=()=>{yaw=.53;elev.value=14;show()}
let motion=document.getElementById('motion')
motion.onchange=()=>{mixer.stopAllAction();let a=actions[motion.value];if(a){which.selectedIndex=8;a.reset().play()}show()}
let last=0;function animate(t){if(which.selectedIndex===8&&actions[motion.value]){mixer.update(Math.min(.06,(t-last)/1000));show()}last=t;requestAnimationFrame(animate)}
requestAnimationFrame(animate)
let then=0;function tick(t){if(auto){yaw+=Math.min(.05,(t-then)*.0007);then=t;show();requestAnimationFrame(tick)}}
spin.onclick=()=>{auto=!auto;spin.textContent=auto?'Pause':'Spin';if(auto)requestAnimationFrame(tick)}
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.012;elev.value=+elev.value+e.movementY*.3;show()}}
show()
})()
