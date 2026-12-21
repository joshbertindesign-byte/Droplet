import {wardrobe} from './wear.mjs'
import pirate from './pirate.glb'
import bee from './beekeeper.glb'
import mask from './luchador.glb'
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
const gear=await Promise.all([pirate,bee,mask].map(x=>new GLTFLoader().loadAsync(x)))
const actors=[0,1,2].map(i=>{
 let o=clone(asset.scene),m=o.getObjectByName('Droplet'),mix=new T.AnimationMixer(o)
 m.frustumCulled=false;m.material=m.material.clone()
 const shade=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x30556b,transparent:true,opacity:.18}));shade.scale.set(.94,.102,1)
 s.add(shade,o)
 return {o,m,mix,wear:wardrobe(o,gear),shade}
})
const $=id=>document.getElementById(id)
let menu=$('motion')
asset.animations.forEach(c=>menu.add(new Option(c.name,c.name)))
function play(){actors.forEach(({mix})=>{mix.stopAllAction();mix.clipAction(asset.animations[menu.selectedIndex]).reset().play();mix.update(0)})}
menu.onchange=play
function draw(dt=0){
 const all=mode===4,w=all?5.42:2.85
 cam.left=-w;cam.right=w;cam.top=w/1.5;cam.bottom=-cam.top;cam.updateProjectionMatrix()
 cam.position.set(0,1.4+10*Math.sin(tilt),10*Math.cos(tilt));cam.lookAt(0,1.4,0)
 actors.forEach(({o,mix,wear,shade},i)=>{
  mix.update(dt);o.visible=shade.visible=!i||all
  o.position.x=shade.position.x=all?(i-1)*3.5:0
  o.rotation.y=yaw;wear(all?i:mode)
 })
 gl.render(s,cam)
}
play()
window.output={}
if(window.build){
 for(let [name,m,y,t] of [['Compare',4,.49,.06],['Front',4,0,0],['Rear',4,2.85,.28],['Profile',4,1.48,.14],['Pirate',0,.49,.06],['Beekeeper',1,.49,.06],['Luchador',2,.49,.06]]){
 mode=m;yaw=y;tilt=t;draw();window.output[name+'.png']=el.toDataURL()
 }return
}
function select(i){mode=(i+5)%5;Array.from($('items').children).forEach((b,j)=>b.classList.toggle('active',mode===j))}
;['Pirate','Beekeeper','Luchador','Bare','Compare'].forEach((title,i)=>{let b=document.createElement('button');b.textContent=title;b.onclick=()=>select(i);$('items').append(b)})
select(0)
$('prev').onclick=()=>select(mode-1);$('next').onclick=()=>select(mode+1)
window.onkeydown=e=>{if(e.target!==menu&&e.key.startsWith('Arrow'))select(mode+(e.key==='ArrowLeft'?-1:1))}
$('wire').onclick=()=>{gl.wire=!gl.wire;[...gear,asset].forEach(a=>a.scene.traverse(o=>{if(o.material)o.material.wireframe=gl.wire}));actors.forEach(({m})=>m.material.wireframe=gl.wire)}
$('pause').onclick=()=>{$('pause').textContent=(paused=!paused)?'Play':'Pause'}
$('resetPose').onclick=()=>{yaw=.49;tilt=.06}
el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.01;tilt=T.MathUtils.clamp(tilt+e.movementY*.008,-1.4,1.4)}}
let last=0;function tick(t){draw(paused?0:Math.min(.05,(t-last)/1000));last=t;requestAnimationFrame(tick)}tick(0)
})()
