import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import url from './player.glb'
window.ready=(async()=>{
const asset=await new GLTFLoader().loadAsync(url), gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-3,3,2,-2,.1,40)
gl.setSize(1260,840,false)
let el=gl.domElement
document.querySelector('main').append(el)
s.background=new T.Color(0xd1e9e6)
let l=new T.DirectionalLight(0xfff6df,1.75);l.position.set(-4,5,4);s.add(l,new T.HemisphereLight(0xffffff,0xf9ecff,2.04))
let yaw=.49,tilt=.06,mode=0,fit=false,paused=false
const actors=[0,1].map(i=>{
 let o=clone(asset.scene),m=o.getObjectByName('Droplet'),mix=new T.AnimationMixer(o)
 m.frustumCulled=false;m.material=m.material.clone()
 let ring=new T.Mesh(new T.TorusGeometry(.69,.014,6,64),new T.MeshBasicMaterial({color:0xff7720}))
 ring.rotation.x=Math.PI/2;o.getObjectByName('HatMount').add(ring)
 const shade=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x30556b,transparent:true,opacity:.18}));shade.scale.set(.94,.102,1)
 s.add(shade,o)
 return {o,m,mix,ring,shade}
})
const $=id=>document.getElementById(id)
let menu=$('motion')
asset.animations.forEach(c=>menu.add(new Option(c.name,c.name)))
function play(){actors.forEach(({mix})=>{mix.stopAllAction();mix.clipAction(asset.animations[menu.selectedIndex]).reset().play();mix.update(0)})}
menu.onchange=play
function draw(dt=0){
 let w=mode===2?3.56:2.66
 cam.left=-w;cam.right=w;cam.top=w/1.5;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 cam.position.set(0,1.31+10*Math.sin(tilt),10*Math.cos(tilt));cam.lookAt(0,1.31,0)
 actors.forEach(({o,m,mix,ring,shade},i)=>{
  mix.update(dt);o.visible=shade.visible=!i||mode===2
  o.position.x=shade.position.x=mode===2?(i?1.71:-1.71):0
  o.rotation.y=yaw;ring.visible=fit
  m.morphTargetInfluences[0]=mode===2?i:mode
 })
 gl.render(s,cam)
}
play()
window.output={}
if(window.build){
 for(let [name,m,y,t,g] of [['Compare',2,.49,.04,false],['Front',0,0,0,false],['Profile',2,1.34,.15,false],['Fit',2,.45,.52,true],['Rear',2,2.85,.18,false]]){
 mode=m;yaw=y;tilt=t;fit=g;draw();window.output[name+'.png']=el.toDataURL()
 }return
}
;['out','cap','pair'].forEach((id,i)=>$(id).onclick=()=>{mode=i;['out','cap','pair'].forEach((k,j)=>$(k).classList.toggle('active',i===j))})
$('guide').onclick=()=>{$('guide').classList.toggle('active',fit=!fit)}
$('wire').onclick=()=>actors.forEach(({m})=>m.material.wireframe=!m.material.wireframe)
$('pause').onclick=()=>{$('pause').textContent=(paused=!paused)?'Play':'Pause'}
$('resetPose').onclick=()=>{yaw=.49;tilt=.06}
el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.01;tilt=T.MathUtils.clamp(tilt+e.movementY*.008,-1.4,1.4)}}
let last=0;function tick(t){draw(paused?0:Math.min(.05,(t-last)/1000));last=t;requestAnimationFrame(tick)}tick(0)
})()
