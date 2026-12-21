import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import obj0 from './boss.glb'
import stone from '../Eddy/boulder.glb'
import obj2 from '../Shoal/bat.glb'
import obj3 from '../Shoal/swift.glb'
import obj4 from '../Shoal/brood.glb'
window.ready=(async()=>{
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),s=new T.Scene(),cam=new T.OrthographicCamera(-3,3,1,-1,.01,100),sun=new T.DirectionalLight(0xfff0d8,1.91)
sun.position.set(-3,5,4);s.add(sun,new T.HemisphereLight(0xfffafa,0xffe4e7,1.88));s.background=new T.Color(0xbddcdd)
let cv=document.createElement('canvas');cv.width=cv.height=512;let ctx=cv.getContext('2d')
for(let i=0;i<32;i++)for(let j=0;j<32;j++){ctx.fillStyle=(i+j)%2?'#2c6975':'#fff0bb';ctx.fillRect(i*16,j*16,16,16)}
let map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
let mats=[null,new T.MeshStandardMaterial({color:0xf0d4ad}),new T.MeshBasicMaterial({map}),new T.MeshBasicMaterial({color:0x174055,wireframe:true})]
mats.push(new T.MeshBasicMaterial({color:0x20162c,side:T.DoubleSide}));mats.forEach(m=>{if(m)m.side=T.DoubleSide});let mixers=[],actions=[]
let rock=(await new GLTFLoader().loadAsync(stone)).scene;rock.scale.setScalar(.25);rock.position.set(0,-15.5,10);rock.visible=false;
let objects=await Promise.all([obj0,obj2,obj3,obj4].map(async (url,i)=>{
 let asset=await new GLTFLoader().loadAsync(url),o=asset.scene,box=new T.Box3().setFromObject(o),d=box.getSize(new T.Vector3()),root=new T.Group()
 mixers[i]=new T.AnimationMixer(o);actions[i]={};for(let c of asset.animations)actions[i][c.name]=mixers[i].clipAction(c)
 if(!i)o.add(rock);o.position.sub(box.getCenter(new T.Vector3()));root.add(o);s.add(root);root.userData.factor=(i?1.65:4.58)/Math.max(d.x,d.y,d.z)
 o.traverse(m=>{if(m.isMesh)m.paint=m.material});return root
}))
let out=window.output={},el=gl.domElement
document.querySelector('main').append(el)
function draw(yaw=.52,tilt=14,m=0,k=-1,scale=false){
 let all=k<0,w=all?3.2:1.55,angle=tilt*Math.PI/180
 cam.top=all?2.4:1.15;cam.bottom=-cam.top;cam.left=-w;cam.right=w;cam.updateProjectionMatrix();cam.position.set(0,10*Math.sin(angle),10*Math.cos(angle));cam.lookAt(0,0,0)
 objects.forEach((o,i)=>{o.visible=all||k===i;let j=i
 let yy=all?(i?-1.68:.54):0
 o.position.set(all?(i?(i-2)*2.08:0):0,yy*Math.cos(angle),-yy*Math.sin(angle));o.rotation.y=yaw+0;o.scale.setScalar(scale?(i===0?4:1)/75:o.userData.factor*(all?1:(i?1.46:.58)));o.traverse(msh=>{if(msh.isMesh)msh.material=mats[m]||msh.paint})});gl.render(s,cam)
}
if(window.build){
 for(let [n,y,h,m] of [['Clay',.57,16,1],['UV',.53,14,2],['Angle',.29,10,0],['Front',0,0,0],['Queen',.21,6,0],['Silhouette',0,0,4],['Back',2.67,22,0],['Profile',1.57,16,0],['SmallSide',1.22,18,0],['SmallFront',0,0,0],['Scale',.36,10,0]]){
 let W=(n==='Scale'||n.startsWith('Small'))?480:1280;gl.setSize(W,W*.75,false);draw(y,h,m,n==="Queen"?0:-1,W===480);out[n+'.png']=el.toDataURL()
 }return
}
let yaw=.22,auto=false
function show(){let k=which.selectedIndex-1;if(el.width!==(k<0?1280:1080))gl.setSize(k<0?1280:1080,k<0?960:800,false);el.style.width=k<0?'min(100%,86vh)':'min(100%,84vh)';draw(yaw,+elev.value,mode.selectedIndex,k)}
which.onchange=mode.onchange=elev.oninput=show
document.getElementById('front').onclick=()=>{yaw=0;elev.value=0;show()}
rear.onclick=()=>{yaw=Math.PI;show()}
angle.onclick=()=>{yaw=.47;elev.value=18;show()}
let motion=document.getElementById('motion')
function run(){
 let k=which.selectedIndex-1
 rock.visible=motion.value==="CarryRock";mixers.forEach((mix,i)=>{mix.stopAllAction();let a=actions[i][motion.value==='Game'?'Hover':motion.value];if(a&&(k<0||i===k))a.reset().play()});show()
}
which.onchange=()=>{let k=which.selectedIndex-1;motion.replaceChildren(...['Game','Still pose',...Object.keys(actions[Math.max(0,k)])].map(n=>new Option(n,n)));run()}
motion.onchange=run;which.onchange()
let last=0;function animate(t){if(motion.value!=='Still pose'){mixers.forEach(m=>m.update(Math.min(.06,(t-last)/1000)));show()}last=t;requestAnimationFrame(animate)}
requestAnimationFrame(animate)
let then=0;function tick(t){if(auto){yaw+=Math.min(.05,(t-then)*.0007);then=t;show();requestAnimationFrame(tick)}}
spin.onclick=()=>{auto=!auto;spin.textContent=auto?'Pause':'Spin';if(auto)requestAnimationFrame(tick)}
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.012;elev.value=+elev.value+e.movementY*.3;show()}}
show()
})()
