import {combine} from './combine.mjs'
import alternate from './Copse.glb'
import libURL from '../Bramble/Bramble.glb'
import {library,batch} from '../Bramble/place.mjs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {aimPerspective} from '../Bramble/camera.ts'
import {kit} from '../Bramble/ground.js'
import {platforms} from '../Reach/platform.js'
import {cover,scatter} from '../Sedge/cover.js'
import {wardrobe} from '../Regalia/wear.mjs'
import skyURL from '../Rill/basin/air.webp'
import cloudsURL from '../Rill/basin/cloud.webp'
import landURL from '../Bramble/land.webp'
import atlasURL from '../Bramble/atlas.webp'
import sedgeURL from '../Sedge/Sedge512.png'
import body from '../Tarn/player.glb'
import veil from '../Regalia/bee4.glb'
import straw from '../Regalia/bee2.glb'
import captain from '../Regalia/pirate1.glb'
import lucha from '../Regalia/lucha3.glb'
import fountain from '../Brook/fountain.glb'
import worker from '../Shoal/bee.glb'
window.ready=(async()=>{
const $=s=>document.getElementById(s),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(-480,480,392,-148,1,7000)
gl.setSize(1440,810,false);document.querySelector('main').append(gl.domElement)
const [land,atlas,turf,sky,cloud]=await Promise.all([landURL,atlasURL,sedgeURL,skyURL,cloudsURL].map(async url=>{let m=await new T.TextureLoader().loadAsync(url);m.colorSpace=T.SRGBColorSpace;return m}))
const [player,bee2,bee4,pirate1,lucha3,basin,bee]=await Promise.all([body,straw,veil,captain,lucha,fountain,worker].map(u=>new GLTFLoader().loadAsync(u)))
const {sin,cos,PI:P,abs,pow,max,min}=Math,tau=2*P
let seed=689,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),r=(a,b)=>a+(b-a)*rand()
const sun=new T.DirectionalLight(0xfff0ca,1.56);sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfff9ed,0xd0bcf9,1.94))
const world=new T.Group();scene.add(world)
function put(o,x=0,y=0,z=0,parent=world){o.position.set(x,y,z);parent.add(o);return o}
function mat(c,opts={}){return new T.MeshStandardMaterial({color:c,side:2,roughness:.91,...opts})}
function basic(c,opts={}){return new T.MeshBasicMaterial({color:c,side:2,...opts})}
function mesh(g,m,...p){return put(new T.Mesh(g,m),...p)}
function canvas(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function gradient(c,x,y,X,Y,...cols){let g=c.createLinearGradient(x,y,X,Y);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
function stroke(c,col,w,...p){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...p.shift());for(let a of p)a.length===2?c.lineTo(...a):c.quadraticCurveTo(...a);c.stroke()}
const shadeMap=canvas(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#161033ed');g.addColorStop(.58,'#18203994');g.addColorStop(1,'#132c3900');c.fillStyle=g;c.fillRect(0,0,128,128)})
function shadow(x,z,w,d,opacity=.68,y=.7){let o=mesh(new T.PlaneGeometry(w,d),basic('white',{map:shadeMap,transparent:true,depthWrite:false,opacity}),x,y,z);o.rotation.x=-P/2;return o}
const ground=kit([land]),{run}=platforms(atlas)
put(ground(4100,280,90,1280),-560,0,0)
let patches=scatter(-320,0,3680,495,89,16,.85)
function colony(x,z,size,count=10){
 shadow(x,z,size*3,size*1.6,.48)
 for(let i=0;i<count;i++)patches.push({x:x+r(-size,size),y:0,z:z+r(-size*.37,size*.37),size:r(.53,1.38)*size,type:[0,0,1,2,3][i%5],flip:i%2,yaw:r(-.55,.55),shade:r(.7,1.1)})
}
const skyScene=new T.Scene(),skyCam=new T.OrthographicCamera(-480,480,270,-270,.1,10)
skyCam.position.z=4
let skyPlane=mesh(new T.PlaneGeometry(1170,605),basic('white',{map:sky}),0,0,0,skyScene)
let clouds=mesh(new T.PlaneGeometry(1320,480),basic('white',{map:cloud,transparent:true}),0,61,1,skyScene)
const wash=canvas(8,512,(c,w,h)=>{c.fillStyle=gradient(c,0,0,0,h,'#93f2f75a','#fff3bbd4','#fff6bdfb','#82d5cc','#5ea796');c.fillRect(0,0,w,h)})
mesh(new T.PlaneGeometry(960,540),basic('white',{map:wash,transparent:true,depthWrite:false}),0,0,2,skyScene)
gl.autoClear=false
const lib=combine((await new GLTFLoader().loadAsync(libURL)).scene,(await new GLTFLoader().loadAsync(alternate)).scene)
const mat0=lib.source('acorn').material;mat0.map.anisotropy=4
const finishes=[mat0,mat(0xffeed8),basic(0x16334a,{wireframe:true})]
const placements=[],foreground=put(new T.Group(),0,0,0,scene)
function place(key,x,y,z,s=1,rot=0,lean=0){
 let o=new T.Object3D()
 o.position.set(x,y,z);o.rotation.set(0,rot,lean,'YXZ')
 if(typeof s==='number')o.scale.setScalar(s);else o.scale.set(...s)
 o.updateMatrix()
 placements.push({key,level:z< -690?2:z< -330?1:0,matrix:o.matrix})
}
function clover(x,z,h,b,w){
 if(x===258||x===2850)place('parasol',x,0,z,.96,.32)
 else if(x===692||x===2332)place('cascade',x+84,0,z,.88,-.23)
 else if(x===935||x===1872)place('fourleaf',x,0,z,1.16,.2)
 else place('clover',x,0,z,[w/202,h/315,w/202],b<0?2.86:.01)
 colony(x,z,w*.31);shadow(x,z,w*2,w*1.4,.42)
}
for(let i=0;i<49;i++)place('sedge',r(-540,3580),-10,r(-1230,-800),[r(1.6,3),r(1.5,3.6),2],rand()*tau)
for(let [x,z,h,l,w] of [[-48,-195,466,145,306],[258,-350,362,-146,211],[470,-259,309,58,202],[692,-360,361,143,211],[935,-460,255,74,156],[1872,-431,270,165,186],[2332,-478,360,-110,214],[2850,-240,440,-97,242],[3180,-250,276,-56,225]])clover(x,z,h,l,w)
function hut(x,z,S,tilt){
 place(x<180?'loft':x<400?'burrow':'fallen',x,0,z,S,tilt*1.2,tilt*.29)
 shadow(x,z,412*S,308*S,.97)
 for(let s of [-1,1])colony(x+s*99*S,z+83*S,66*S)
}
hut(103,-274,.87,.17);hut(333,-184,.99,.09);hut(574,-310,.74,-.14)
place('lanterns',414,153,-132,[.88,.86,1]);place('lanterns',136,160,-196,[.51,.86,1.7])
place('fork',632,0,-105);colony(632,-105,39)
put(basin.scene,734,0,-91);basin.scene.scale.setScalar(1.3);shadow(734,-91,201,135)
place('gutter',508,260,-246);place('dew',509,279,-246,18)
const drop=put(lib.instance('dew'),734,180,-92,scene);drop.scale.setScalar(8)
const platformsList=[[854,81,144,'plank'],[1038,160,121,'island'],[1580,89,160,'island'],[1805,155,117,'plank'],[2190,80,118,'island'],[2360,144,180,'plank'],[2600,78,128,'island']]
for(let [x,y,w,style] of platformsList){
 put(run(w,style),x,y,0);shadow(x+w/2,0,w*1.28,72,.35)
}
function daisy(x,z,h,b,R){
 place('daisy',x,0,z,[R/100,h/291,R/100],b<0?-.44:.16,-(b-.86*R)/h)
 colony(x,z,45)
}
for(let a of [[980,-233,274,96,108],[1140,-338,411,120,86],[1640,-448,202,-93,74],[1942,-246,328,-50,109],[2022,-301,231,57,78],[2858,-245,281,65,64]])daisy(...a)
for(let x of [105,560,886,1060,1285,1745,1844,2140,2290,2745,2930]){let z=r(-350,-135)-(x<750?330:0)
 place('sedge',x,0,z-142,[1.62,r(.84,1.47),1.45],rand()*tau)
 colony(x,z,66)
}
place('root',2450,0,-300)
for(let i=0;i<9;i++){
 let x=2310+i*46,y=250+45*sin(i*.34),s=r(.63,1.2)
 place('trailingVine',x,y,-246,s)
 if(i%3===0)place('dew',x-9*s,y-163*s,-246+21*s,9)
}
function mushroom(x,z,s){place('toadstool',x,0,z,s);colony(x,z,34*s)}
for(let p of [[2030,-92,.61],[2095,-120,1.2],[2650,-112,1.32],[2736,-101,.8],[2804,-136,.45]])mushroom(...p)
for(let x of [14,108,162,417,781,836,937,1132,1698,1884,1923,2094,2168,2575,2788,2826,3010]){
 colony(x,69,24)
 let o=put(lib.instance('sprout'),x,-3,121,foreground);o.rotation.y=rand()*tau;o.scale.setScalar(.44+.63*(.5+.5*sin(x*.073)))
}
// Mist-softened hedgerow hides the far cut of the ground.
const hedge=canvas(2048,512,(c,w,h)=>{
 for(let j=0;j<3;j++){
  for(let i=0;i<520;i++){
   let x=rand()*w,y=308+j*58+sin(x*.013+j)*38,L=r(42,145),d=r(-50,50)
   c.fillStyle=gradient(c,0,y-L,0,y,['#77cdae','#63b596','#3ea484'][j],['#42a9a1','#2b887d','#196966'][j])
   c.beginPath();c.moveTo(x,y+80);c.quadraticCurveTo(x-30+d,y-L*.74,x+d,y-L);c.quadraticCurveTo(x+24+d,y-L*.8,x+23,y+80);c.fill()
  }
 }
})
for(let i=-1;i<4;i++)mesh(new T.PlaneGeometry(1510,446),basic('white',{map:hedge,alphaTest:.5}),i*1490,190,-724)
for(let i=0;i<38;i++)colony(r(-400,3300),r(-618,-395),r(63,117),7)
const frontCover=cover(turf,patches.filter(p=>p.z>0));scene.add(frontCover,cover(turf,patches.filter(p=>p.z<=0)))
const pollen=new T.BufferGeometry(),points=[]
for(let i=0;i<880;i++)points.push(r(-500,3500),r(23,555),r(-590,110))
pollen.setAttribute('position',new T.Float32BufferAttribute(points,3))
const motes=new T.Points(pollen,new T.PointsMaterial({color:0xfffbad,size:7,transparent:true,opacity:.76,depthWrite:false}));scene.add(motes)

// Soft pools of shade beneath the shelters leave the gap in sunlight.
for(const [x,z,w,d,a] of [[176,-8,860,420,.48],[634,-38,460,305,.32],[2410,-8,960,339,.58],[2812,-51,470,400,.50],[1040,-118,366,317,.38]])shadow(x,z,w,d,a,1.1)
const runner=put(new T.Group(),510,0,0,scene),rig=put(clone(player.scene),0,0,0,runner)
rig.scale.setScalar(25);rig.rotation.y=.49
let outfit=wardrobe(rig,{bee2,bee4,pirate1,lucha3})
$('outfit').onchange=()=>outfit(['bee2','bee4','pirate1','lucha3'][$('outfit').selectedIndex]);$('outfit').onchange()
const mixer=new T.AnimationMixer(rig),shadowP=shadow(510,0,77,41,.8)
let current
function motion(n){let next=mixer.clipAction(player.animations.find(c=>c.name===n));if(current===next)return;current?.fadeOut(.08);next.reset().fadeIn(current?.08:0).play();current=next}
const swarm=[1002,1480,1910,2460].map((x,i)=>{
 let o=put(clone(bee.scene),x,158,0,scene),m=new T.AnimationMixer(o)
 o.rotation.y=.99;m.clipAction(bee.animations.find(a=>a.name==='Hover')||bee.animations[0]).play()
 return {x,o,m}
})
let x=510,y=0,vx=0,vy=0,time=0,flat=false,tour=false,keys={},standing=true,skip=0,jump=0,pan=510
const stops=[510,1490,2450]
function travel(X){x=pan=+X;runner.scale.x=1;y=vx=vy=0;standing=true;jump=skip=0}
function touring(on){tour=on;$('tour').textContent=tour?'Ⅱ Pause':'▶ Tour';$('tour').classList.toggle('on',tour)}
$('road').oninput=e=>{touring(false);travel(e.target.value)}
Array.from($('stops').children).forEach((b,i)=>b.onclick=()=>{touring(false);travel(stops[i])})
$('tour').onclick=()=>{if(!tour&&x>2890)travel(125);touring(!tour)}
$('flat').onclick=()=>{$('flat').textContent=(flat=!flat)?'Depth view':'Flat view'}
function hide(){document.querySelector('article').classList.toggle('hidden')}
$('hide').onclick=hide
document.querySelector('main').onclick=()=>document.querySelector('article').classList.remove('hidden')
function press(k){touring(false);keys[k]=1;if(k==='Space'||k==='ArrowUp'||k==='KeyW')jump=.12}
window.onkeydown=e=>{if(e.code==='KeyH')hide();if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyS','KeyW'].includes(e.code))return;e.preventDefault();if(!e.repeat)press(e.code)}
window.onkeyup=e=>keys[e.code]=0;window.onblur=()=>keys={}
Array.from($('touch').children).forEach((b,i)=>{let k=['ArrowLeft','ArrowRight','Space'][i];b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(k)};b.onlostpointercapture=()=>keys[k]=0})
function simulate(dt){
 time+=dt
 let ax=tour?1:(keys.ArrowRight||keys.KeyD||0)-(keys.ArrowLeft||keys.KeyA||0)
 if(tour&&x>=2952)touring(false)
 if(tour&&standing&&platformsList.some(([a,b])=>Math.abs(a-x-61)<4&&b>y&&b-y<123))jump=.12
 vx+=(ax*(tour?175:216)-vx)*min(1,dt*(standing?18:9));x=max(60,min(2960,x+vx*dt))
 if(jump>0&&standing){if((keys.ArrowDown||keys.KeyS)&&y>0)skip=.16;else vy=Math.sqrt(2*1800*125);jump=0}
 skip-=dt;jump-=dt
 let prev=y;vy-=1800*dt;y+=vy*dt
 standing=false;let base=0
 for(let [a,b,w] of platformsList)if(x>a-6&&x<a+w+6&&prev>=b&&skip<=0)base=max(base,b)
 if(y<=base){standing=true;vy=0;y=base}
 motion(standing?abs(vx)>8?'Run':'Idle':vy>0?'Jump':'Fall')
 mixer.update(dt);if(abs(vx)>1)runner.scale.x=Math.sign(vx)
 runner.position.set(x,y,0);shadowP.position.set(x,base+1.6,0);shadowP.material.opacity=.82/(1+(y-base)*.03)
 pan+=(x-pan)*(1-Math.exp(-9*dt))
 for(let [i,{x:a,o,m}] of swarm.entries()){
 let t=time*1.1+i*2;o.position.set(a+72*sin(t),[209,130,234,97][i]+21*sin(2*t),-27);o.scale.x=cos(t)<0?-1:1;m.update(dt)
 }
 drop.position.y=188-78*(time*1.4%1)**2
}
const review=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.01,12000),turntable=new T.Group()
review.background=new T.Color(0xc4e5df)
review.add(sun.clone(),scene.children[1].clone(),turntable)
eye.position.z=6000
let yaw=.41,tilt=.23,zoom=1,group
for(let key of lib.names)$('inspect').add(new Option(key,key))
function update(){
 if(group){scene.remove(group);group.children.forEach(m=>m.dispose())}
 let i=$('level').selectedIndex-1,finish=finishes[$('view').selectedIndex]
 group=batch(lib,placements.map(p=>({...p,level:i<0?p.level:i})))
 scene.add(group);group.children.forEach(m=>m.material=finish)
 drop.material=finish;foreground.children.forEach(m=>{lib.change(m,'sprout',max(0,i));m.material=finish})
 turntable.clear()
 if($('inspect').selectedIndex){
 touring(false)
 let id=$('inspect').value,obj=lib.instance(id,max(0,i))
 obj.material=finish
 const box=new T.Box3().setFromObject(lib.source(id))
 obj.position.copy(box.getCenter(new T.Vector3())).negate()
 turntable.scale.setScalar(.9/box.getBoundingSphere(new T.Sphere()).radius)
 turntable.add(obj)
 }
}
$('inspect').onchange=()=>{zoom=1;update()}
$('level').onchange=$('view').onchange=update;update()
const el=gl.domElement;el.style.touchAction='none'
el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.01;tilt+=e.movementY*.01}}
el.onwheel=e=>{if($('inspect').selectedIndex){e.preventDefault();zoom=min(4,max(.4,zoom*Math.exp(-.001*e.deltaY)))}}
function back(){if($('inspect').selectedIndex){$('inspect').selectedIndex=0;update()}}
for(let b of [...$('stops').children,$('tour'),$('flat'),$('road')])b.addEventListener('click',back,true)
function draw(){
 if(turntable.children.length){
  eye.left=-16/9/zoom;eye.right=-eye.left;eye.top=1/zoom;eye.bottom=-eye.top;eye.updateProjectionMatrix()
  turntable.rotation.set(tilt,yaw,0)
  gl.clear();gl.render(review,eye);return
 }
 let cx=max(468,min(2550,pan)),top=429+max(0,y-144)*.51
 let D=aimPerspective(cam,cx-480,-top,960,540,22,15)
 ortho.position.set(cx,top-392,D)
 scene.fog=new T.Fog(0xb0e2db,D+87,D+1130)
 motes.material.size=flat?1.65:7;foreground.visible=!flat;frontCover.visible=!flat;motes.position.set(14*sin(time*.52),13*cos(time*.63),0);clouds.position.x=74-cx*.052-10*sin(time*.08);skyPlane.position.x=24-cx*.015
 gl.clear();gl.render(skyScene,skyCam);gl.clearDepth();gl.render(scene,flat?ortho:cam)
 $('road').value=x;Array.from($('stops').children).forEach((b,i)=>b.classList.toggle('on',i===(x<998?0:x<1998?1:2)))
}
if(window.build){
 $("level").selectedIndex=0;window.output={}
 for(let [i,n] of ['Commons','Meadow','Root','Flat'].entries()){
 travel(stops[i%3]);flat=i===3;simulate(1/60);draw()
 window.output[n+'.png']=gl.domElement.toDataURL()
 }
 for(let [n,i] of [['Mid',2],['Far',3]]){
 travel(510);flat=false;$('level').selectedIndex=i;update();simulate(1/60);draw();window.output[n+'.png']=el.toDataURL()
 }
 const sheet=document.createElement('canvas');sheet.width=1500;sheet.height=667
 const ctx=sheet.getContext('2d')
 for(let [title,f] of [['Models',0],['Clay',1],['Wire',2],['Reverse',0],['Above',0],['Profile',0]]){
 $('view').selectedIndex=f;$('level').selectedIndex=1
 for(let [i,key] of ["acorn","burrow","loft","fallen","clover","parasol","cascade","fourleaf"].entries()){
 $('inspect').value=key;update();yaw=key==='root'?.12:.39;tilt=i>3?.58:.16
 if(title==='Profile'){yaw=1.5;tilt=.14}if(title==='Reverse'){yaw=2.72;tilt=.18}if(title==='Above'){yaw=.76;tilt=1.1}
 zoom=i>3?1.05:1.03;draw()
 let x=i%4*375,y=Math.floor(i/4)*333
 ctx.drawImage(el,270,0,900,810,x,y,375,334)
 ctx.fillStyle='#24494b';ctx.font='bold 16px sans-serif';ctx.fillText((i%4===0?'Original · ':'')+key,x+18,y+313)
 }
 window.output[title+'.png']=sheet.toDataURL()
 }
 return
}
if(window.capture){
 gl.setSize(832,468,false);touring(true)
 window.frame=()=>{for(let i=0;i<8;i++)simulate(1/120);draw();return gl.domElement.toDataURL('image/jpeg',.91)}
 window.state=()=>[x,y,standing,flat]
 window.advance=(n)=>{for(let i=0;i<n;i++)simulate(1/120);return window.state()}
 return
}
let last=0
function tick(t){let dt=min(.15,(t-last)/1000);last=t;while(dt>0){simulate(min(1/120,dt));dt-=1/120}draw();requestAnimationFrame(tick)}
tick(1)
})()
