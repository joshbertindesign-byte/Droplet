import {rainGarden} from './water.js'
import {routes} from './routes.js'
import {bind} from '../Briar/drive.js'
import thorn from '../Briar/Briar.glb'
import frost from '../Briar/Frost.glb'
import {OVERWORLD} from './overworld.ts'
import {CAVE} from './cave.ts'
import {zones} from './zones.js'
import est from '../Estuary/Estuary_LOD1.glb'
import stalURL from '../Tributary/stal.glb'
import crystURL from '../Tributary/cryst.glb'
import spireURL from '../Tributary/stalagmite.glb'
import anvilURL from '../Brook/bench.glb'
import blue from '../Tributary/crystal.glb'
import red from '../Tributary/heart.glb'
import feath from '../Tributary/feather.glb'
import caveURL from '../Rill/basin/cave.webp'
import {combine} from '../Copse/combine.mjs'
import alternate from '../Copse/Copse.glb'
import libURL from '../Bramble/Bramble.glb'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {kit} from '../Rill/world.js'
import {platforms} from '../Reach/platform.js'
import {cover} from '../Sedge/cover.js'
import {wardrobe} from '../Regalia/wear.mjs'
import skyURL from '../Rill/basin/air.webp'
import cloudsURL from '../Rill/basin/cloud.webp'
import landURL from '../Bramble/land.webp'
import atlasURL from '../Bramble/atlas.webp'
import sedgeURL from '../Sedge/Sedge512.png'
import body from '../Tarn/player.glb'
import straw from '../Regalia/bee2.glb'
import fountain from '../Brook/fountain.glb'
window.ready=(async()=>{
const $=s=>document.getElementById(s),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(-480,480,392,-148,1,7000)
gl.setSize(window.res||1440,(window.res||1440)*9/16,false);document.querySelector('main').append(gl.domElement)
const [land,atlas,turf,sky,cloud]=await Promise.all([landURL,atlasURL,sedgeURL,skyURL,cloudsURL].map(async url=>{let m=await new T.TextureLoader().loadAsync(url);m.colorSpace=T.SRGBColorSpace;return m}))
const [player,bee2,fixtures,stal,cryst,spire,basin,anvil,...relics]=await Promise.all([body,straw,est,stalURL,crystURL,spireURL,fountain,anvilURL,blue,red,feath].map(u=>new GLTFLoader().loadAsync(u)))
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
const skyScene=new T.Scene(),skyCam=new T.OrthographicCamera(-480,480,270,-270,.1,10)
skyCam.position.z=4
let skyPlane=mesh(new T.PlaneGeometry(1170,605),basic('white',{map:sky}),0,0,0,skyScene)
let clouds=mesh(new T.PlaneGeometry(1320,480),basic('white',{map:cloud,transparent:true}),0,61,1,skyScene)
const wash=canvas(8,512,(c,w,h)=>{c.fillStyle=gradient(c,0,0,0,h,'#93f2f75a','#fff3bbd4','#fff6bdfb','#82d5cc','#5ea796');c.fillRect(0,0,w,h)})
mesh(new T.PlaneGeometry(960,540),basic('white',{map:wash,transparent:true,depthWrite:false}),0,0,2,skyScene)
gl.autoClear=false
const lib=combine((await new GLTFLoader().loadAsync(libURL)).scene,(await new GLTFLoader().loadAsync(alternate)).scene)
const mat0=lib.source('acorn').material;mat0.map.anisotropy=4
const caveSky=await new T.TextureLoader().loadAsync(caveURL);caveSky.colorSpace=T.SRGBColorSpace
const art=kit([land,atlas,turf]),{run}=platforms(atlas)
const spikes=await Promise.all([thorn,frost].map(u=>new GLTFLoader().loadAsync(u)))
const all=[...OVERWORLD.zones,...CAVE.zones]
const rig=clone(player.scene);rig.scale.setScalar(25);rig.rotation.y=.5;wardrobe(rig,{bee2})('bee2')
const size=gl.getSize(new T.Vector2())
const cache=new T.WebGLRenderTarget(size.x,size.y,{depthTexture:new T.DepthTexture(size.x,size.y),samples:2})
cache.texture.colorSpace=T.SRGBColorSpace
const full=new T.Scene(),copy=new T.ShaderMaterial({
 uniforms:{colorMap:{value:cache.texture},depthMap:{value:cache.depthTexture}},
 depthFunc:T.AlwaysDepth,
 vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D colorMap,depthMap;
 varying vec2 v;
 void main(){gl_FragColor=texture2D(colorMap,v);gl_FragDepth=texture2D(depthMap,v).r;
 #include <colorspace_fragment>
 }`
})
full.add(new T.Mesh(new T.PlaneGeometry(2,2),copy))
let stamp='',visibleTriangles=0,frameId=0
let selected=1,pan=0,garden,time=1.2
const blueWash=canvas(8,512,(c,w,h)=>{c.fillStyle=gradient(c,0,0,0,h,'#13296966','#105d9842','#44c1c47a','#13708fda','#074b5c');c.fillRect(0,0,w,h)})
const hemi=scene.children[1]
const waterNotes=[
 'Water gathers in the curled clover tips, then drains through two cuts in the grass.',
 'A leaf gutter carries runoff to the fountain. Follow the overflow to the edge of the bank.',
 'The underside of the root stays wet. Watch the vine tips and the mushroom caps.',
 'The pooled verge frames a pocket of warm, dry ground between the shelters.',
 'A cool trickle in the rocks feeds a wide, shallow pool below the ledges.',
 'Long drops fall clear of the islands. The gaps stay open against the sky.',
 'A shallow film between the stones catches the changing sky.',
 'One narrow spill marks a mostly dry stretch of fractured rock.',
 'The last green tendrils drip into the shadow of the root.',
 'Reflections collect at the foot of the crystals.',
 'Water rolls off the mineral teeth into the pool below.',
 'Hanging fibers collect beads high above the route.',
 'Water collects at the two edges, leaving the center of the chamber quiet.']

function load(i){
 frameId++;selected=i;seed=345+i
 if(garden)scene.remove(garden.root);garden?.dispose();garden=rainGarden()
 const wet=$('wet').checked, sources=[]

 world.traverse(o=>{
  if(o.material?.userData?.damp)o.material.dispose();if(o.isMesh&&o.geometry.userData.temporary)o.geometry.dispose()
 })
 world.clear()
 const [cx,cy,label,summary]=zones[i],cave=i>=8,area=cave?CAVE:OVERWORLD,grid=area.grid.trim().split('\n')
 $('zone').value=i;$('label').textContent=label;$('desc').textContent=wet?waterNotes[i]:summary
 $('loc').textContent=(cave?'CAVE':'OVERWORLD')+'  /  '+cx+' × '+cy
 skyPlane.material.map=cave?caveSky:sky;clouds.visible=skyScene.children[2].visible=!cave
 sun.color.set(cave?[0xb7ede6,0x87cbff,0x9cafff,0xca9cff,0xffbd92][i-8]:0xfff0ca)
 skyScene.children[2].material.map=wet?blueWash:wash
 skyPlane.material.color.set(wet?(cave?0x9bbde2:0xa5d3ff):0xffffff)
 clouds.material.color.set(wet?0x91c4f1:0xffffff)
 sun.intensity=wet?1.29:1.56
 hemi.color.set(wet?0xb6dafa:0xfff9ed);hemi.groundColor.set(wet?0x726db4:0xd0bcf9)
 mat0.roughness=wet?.47:.91
 const floor=x=>{let a=grid.flatMap((s,j)=>'#%&+^'.includes(s[Math.floor(x/40)]||' ')?[j*40]:[]);return cy-(a.find(y=>y>=cy-220)??cy)}
 function prop(k,x,y,z,s=1,yaw=0,tilt=0){
  let o=typeof k==='string'?lib.instance(k,z<-700?2:z<-350||wet&&['sedge','daisy','root','toadstool','parasol','cascade','fourleaf','burrow','fallen','acorn','loft'].includes(k)?1:0):k.clone()
  if(wet&&z>=-500)sources.push([o,k===stal.scene?'stal':k])
  put(o,x-cx,y,z);o.rotation.set(0,yaw,tilt,'YXZ')
  if(typeof s==='number')o.scale.setScalar(s);else o.scale.set(...s)
  return o
 }
 function fit(k,x,y,z,w,h,d){
  let o=prop(k,x,y,z),box=new T.Box3().setFromObject(o),v=box.getSize(new T.Vector3())
  o.scale.set(w/v.x,h/v.y,d/v.z);o.position.y-=(box.min.y-y)*o.scale.y
  return o
 }
 function leaf(x,y,z,w,h,d,tilt=0){
  const g=new T.PlaneGeometry(1,1,4,5),{position:p,uv}=g.attributes
  for(let j=0;j<p.count;j++){
   let u=uv.getX(j),v=uv.getY(j),a=u*2-1
   p.setXYZ(j,w*a*(.17+.85*sin(P*v)**.6)/2,h*(sin(v*P*.91)-.26*a*a-.1*v),d*(v-.5)+6*a*a)
   uv.setXY(j,(6+308*u)/1536,1-(6+404*(1-v))/1024)
  }
  g.userData.temporary=true;g.computeVertexNormals()
  mesh(g,mat('white',{map:mat0.map}),x-cx,y,z).rotation.z=tilt
 }
 const groundCover=[]
 for(let [row,line] of grid.entries()){
  let y=cy-row*40
  if(y< -310||y>570||cave&&y!==0)continue
  for(let m of line.matchAll(/#+|%+|&+|\++|\^+/g)){
   let x=m.index*40,w=m[0].length*40,t=m[0][0]
   if(x>cx+1200||x+w<cx-1200)continue
   let prev=grid[row-1]||''
   for(let a=x;a<x+w;){
    if('#%&+^'.includes(prev[a/40]||' ')){a+=40;continue}
    let b=a+40
    while(b<x+w&&!'#%&+^'.includes(prev[b/40]||' '))b+=40
    if(b>cx-1250&&a<cx+1250){
     let kind=t==='#'?'dirt':cave?'cave':'stone'
     let h=40;while(h<700&&'#%&+^'.includes(grid[row+h/40]?.[a/40]||' '))h+=40
     if(t!=='+'&&t!=='^')put(art.ground(b-a,h,74,cave?580:1060,kind,a),a-cx,y,0)
     if(t==='^'){
      put(art.ground(b-a,h,42,56,kind,a),a-cx,y,0)
      for(let dy=0;dy<h;dy+=40)for(let side of [-1,1]){
       if(grid[row+dy/40]?.[a/40+side]!=='.')continue
       let stone=i===4||i===7
       const spike=prop(spikes[+stone].scene,side>0?b:a,y-dy-20,0,[side,1,1])
       bind(spike,stone)(1,false,0)
      }
     }
     if(t==='#'&&b-a>450)for(let n=0;n<9;n++)prop('sedge',a+(b-a)*n/8,y,-680,r(.7,1.3),n)

     if(kind==='dirt')for(let j=max(a,cx-900);j<min(b,cx+900);j+=r(44,128)){
      for(let n=0;n<9;n++)groundCover.push({x:j-cx+r(-30,30),y,z:n<2?61:r(-235,-42),size:r(14,40),type:n%4,yaw:r(-.4,.4)})
     }
    }
    a=b
   }
  }
 }
 if(groundCover.length){
  let clumps=cover(turf,wet?groundCover.filter((p,n)=>n%4!==0):groundCover)
  if(wet)clumps.material.color.set(0x75b69c)
  world.add(clumps)
 }
 if(cave){
  put(art.ground(3000,450,62,600,'cave'),-1500,-80,-6)
  for(let j=0;j<11;j++){
   let x=cx-700+j*136, v=r(.37,.83)
   prop(art.bank,x,0,-513,[1.92,v*2,1.6],j)
  }
 }
 if(cave)put(art.ground(2300,80,50,960,'cave'),-1150,cy-[80,440,1040,1640,2240][i-8]+80,0)
 for(let {x,y,w,style} of area.ledges)if(abs(x+w/2-cx)<880&&abs(y-cy)<450){
  let o=put(run(w,style==='island'?'island':'plank'),x-cx,cy-y,0)
  if(wet&&style==='island'){
   for(let j of [.23,.71]){
    const a=x-cx+w*j,b=cy-y
    garden.track([new T.Vector3(a-6,b-10,29),new T.Vector3(a,b-23,24),new T.Vector3(a+4,b-35,12)],i===5?-380:floor(cx+a),5.5,(j+x*.032)%1,3.1+j)
   }
  }
  if(style==='roof'){o.scale.y=.82;o.scale.z=1.45}
 }
 for(let o of area.objects){
  let {x,y,w,s=1}=o,k=o.t||o.kind; y=cy-y
  if(abs(x-cx)>850||abs(y)>490)continue
  if(k==='house'){
   fit(({1640:'burrow',1960:'acorn',2300:'fallen'})[x],x+w/2,y,-85,w*.98,x===2300?145:133,153)
   shadow(x+w/2-cx,-84,w*1.6,208,.82)
  }else if(k==='tree'){
   if(i>2)continue
   let choice={160:'parasol',520:'daisy',860:'fourleaf',1180:'daisy',1440:'cascade',2760:'clover',3100:'toadstool',3480:'sedge',3820:'cascade',4180:'sedge'}
   prop(choice[x],x,y,-235,s,x%3*.3)
  }else if(k==='rock')prop(art.bank,x,y,-88,s)
  else if(k==='stal'||k==='cryst')prop(k==='stal'?stal.scene:cryst.scene,x,y,-95,s)
  else if(k==='relicspot')prop(relics[['crystal','heart','feather'].indexOf(o.relic)].scene,x,35,0)
  else if(k==='gate')Array.from({length:6},(_,j)=>prop(fixtures.scene.getObjectByName('gate'),x+20+40*(j%3),y-40-40*Math.floor(j/3),0))
  else if(k==='bench'||k==='fountain')prop(k==='bench'?anvil.scene:basin.scene,x,y,-41)
  else if(['door','bank','lamp','sign','tent','fire','post','tower','flag','altar'].includes(k)){
   let model=fixtures.scene.getObjectByName(k==='tent'&&x===4680?'tent2':k)
   prop(model,x,y,k==='tent'?-114:-55)
   if(k==='sign'||k==='post'){
    const marker=(name,Y,width)=>{
     const ink=canvas(512,96,c=>{c.fillStyle='#402321';c.textAlign='center';c.font='bold 55px Georgia';c.fillText(name,256,67,490)})
     mesh(new T.PlaneGeometry(width,24),basic('white',{map:ink,transparent:true,depthWrite:false}),x-cx,y+Y,-30)
    }
    if(k==='sign')marker(o.txt,69,126)
   }
   if(k==='tent')leaf(x,y+64,-142,172,52,129,x===4470?.12:-.16)
   if(k==='bank')leaf(x,y+65,-62,115,32,110)
   if(k==='tower')leaf(x,y+156,-76,148,42,112,-.13)
  }
 }
 if(i===4||i===6||i===7){
  for(let j=0;j<11;j++)prop(art.stack,cx-940+j*193,-27,-870,[2.3,r(.65,1.5),2.1],j)
 }
 if(i<4||i===6){
  for(let j=0;j<8;j++){
   let x=cx-930+j*258+r(-79,79)
   prop(i===6?'daisy':j%3?'sedge':'parasol',x,floor(x)-65,r(-1020,-770),r(1.4,2.25),j%3,-.2)
  }
 }
 if(wet&&i<4){
  for(let j=0;j<5;j++){
   const x=cx-835+410*j
   prop('sedge',x,floor(x)-12,-694,[2.6,.78+.38*cos(3*j),2.3],j*.2)
  }
 
  for(let j=0;j<14;j++){
   let x=cx-1130+j*173
   prop(j%4===1?'fourleaf':'sedge',x,floor(x)-29,-935,[1.3,1.05+.5*cos(j*4),1.1],j*.4)
  }
 }
 if(i===0){
  for(let [x,s] of [[301,.57],[388,.89],[935,.56],[990,.77],[1108,1.2]])prop('daisy',x,floor(x),-385,s,r(-.6,.5),r(-.4,.5))
  prop('cascade',1260,0,-229,1)
 }
 if(i===1){
  prop('parasol',1670,0,-450,1.4);prop('cascade',2640,0,-350,1.1)
  prop('gutter',1964,206,-210);prop('fork',2088,0,-69,.78)
  if(!wet)prop('dew',2190,122,-56,8)
  prop('loft',1850,0,-500,.8)
  prop('lanterns',1665,156,-235,.83)
 }
 if(i===2||i===8){
  prop('root',cx,0,-320,i===8?.82:1.15)
  for(let j=0;j<5;j++)prop('trailingVine',cx-130+j*54,i===8?215:293,-272,r(.56,1.05))
  for(let d of [-331,-273,201,239,310])prop('toadstool',cx+d,floor(cx+d),-124,r(.58,1.24))
 }
 if(i===3){prop('cascade',4930,0,-330,1.3);prop('parasol',4280,0,-402,1.22);prop('lanterns',4440,155,-172,1.08)}
 if(i===5||i===6){
  for(let d of [-484,-403,256,327,386])prop('sedge',cx+d,-560,-575,[1.6,4.6,1.2],.4,-.39)
  prop('daisy',cx-575,-336,-330,2.03,.2,-.37)
 }
 if(i===4||i===7){
  for(let d of [-574,-394,-302,245,478,518]){
   prop(art.stack,cx+d,0,-360,[1.73,r(1,3),1.75],r(-.3,.3))
   prop(art.bank,cx+d-77,0,-158,1.5)
  }
  if(i===4){prop('cascade',cx-190,0,-197,.85);prop('sprout',cx-202,0,-120,.9);if(!wet)prop('dew',cx-291,86,-142,8)}
  else prop('root',cx+101,-109,-625,1.65)
 }
 if(i===8)prop('sprout',cx-184,0,-143,.8)
 if(i===9){
  for(let [d,k] of [[-392,2.3],[-266,3.7],[-160,1.8],[320,1.9]])prop(cryst.scene,cx+d,0,-311,k)
  prop('root',cx-453,-70,-441,1.09)
 }
 if(i===11){
  for(let j=0;j<10;j++){
   let x=cx-445+j*56,h=140+138*(.5+.5*cos(j*.89))
   fit(stal.scene,x,520-h,-197,80,h,72)
   if(j%2)prop('trailingVine',x,530-h,-167,.7)
  }
 }
 if(i===12){
  for(let d of [-481,453])prop(cryst.scene,cx+d,0,-345,4)
  prop('root',cx,-100,-551,1.94)
 }
 if(i>=9){
  for(let d of [[-455,320],[168,216,255,361],[-409,383],[-450,-404,441,490]][i-9]){
   prop(spire.scene,cx+d,0,-336,[1.4,r(1,3),1.5])
   prop(stal.scene,cx+d,(i===12?480:520),-408,[1.4,r(2,i===11?5:3.2),1.6])
  }
  for(let d of [[-321,330],[202],[342],[-315,341]][i-9]){
   prop(cryst.scene,cx+d,0,-173,i===12?2.3:1.3)
   put(new T.PointLight([0x59fbff,0xff9447,0xcc70ff,0xf77e61][i-9],45500,300),d,73,-85)
  }
  if(i===10)for(let j=0;j<4;j++){
   let x=cx-230+j*58,h=r(230,348)
   fit(stal.scene,x,520-h,-244,60,h,75);if(!wet)prop('dew',x,496-h,-244,8)
  }
 }
 if(wet){
  let top=x=>floor(x+cx)
  for(let [o,key] of sources)if(typeof key==='string'&&abs(o.position.x)<930)garden.receive(o,key,top)
  routes(garden,i,top)
  garden.finish();scene.add(garden.root)
  for(let o of world.children)if(o.isGroup&&o.children[0]?.material?.name==='Grass'){
   for(let child of o.children){
    child.material=child.material.clone();child.material.userData.damp=true
    child.material.color.set(child.material.name==='Grass'?0x67c69d:0xa896ae)
   }
  }
 }
 let px=i===5?5875:i===1?1875:i===2?3366:cx,py=i===5?190:floor(px)
 put(rig,px-cx,py,0);shadow(px-cx,0,75,46,.84,py+1)
 draw()
}
// Static review camera. Keep the model depth buffer for occlusion of the animated water.
function draw(){
 if($('wet').checked)garden.update(time)

 let flat=$('flat').checked,angle=flat?0:+$('pitch').value*P/180,D=1390,c=flat?ortho:cam
 if(!flat){cam.fov=22;cam.aspect=16/9;cam.near=1;cam.far=5000;cam.updateProjectionMatrix()}
 let y=(flat?0:122)+(selected>=9?68:0)
 c.position.set(pan,y+D*sin(angle),D*cos(angle));c.lookAt(pan,y,0)
 scene.fog=new T.Fog(selected>=8?0x302e58:$('wet').checked?0x3c94a7:0xb0e2db,D+90,D+(selected>=8?720:1060))
 let next=[frameId,flat,angle,pan].join('/')
 if(next!==stamp){
  garden.root.visible=false
  gl.setRenderTarget(cache);gl.clear();gl.render(skyScene,skyCam);gl.clearDepth();gl.render(scene,c)
  visibleTriangles=gl.info.render.triangles
  garden.root.visible=true;gl.setRenderTarget(null)
  stamp=next
 }
 gl.clear();gl.render(full,skyCam)
 if($('wet').checked)gl.render(garden.root,c)
}
all.forEach((a,i)=>$('zone').add(new Option(String(i+1).padStart(2,'0')+'   '+a.name,i)))
$('zone').onchange=e=>{pan=0;load(+e.target.value)}
$('prev').onclick=()=>{pan=0;load((selected+12)%13)};$('next').onclick=()=>{pan=0;load((selected+1)%13)}
$('flat').onchange=$('pitch').oninput=draw
let down
gl.domElement.onpointerdown=e=>{down=e.clientX;gl.domElement.setPointerCapture(e.pointerId)}
gl.domElement.onpointermove=e=>{if(down==null)return;pan=max(-250,min(250,pan+(down-e.clientX)*960/gl.domElement.clientWidth));down=e.clientX;draw()}
gl.domElement.onlostpointercapture=()=>down=null
window.load=load;load(0)
 $('wet').onchange=()=>load(selected)
 $('pause').onclick=()=>{$('pause').textContent=$('pause').textContent==='Pause'?'Play':'Pause'}
 let last=performance.now()
 function animate(now){
  if($('pause').textContent==='Pause'&&$('wet').checked&&!document.hidden){time+=min(.1,(now-last)*.001);draw()}
  last=now;requestAnimationFrame(animate)
 }
 window.tally=()=>({triangles:visibleTriangles+gl.info.render.triangles,drops:garden.root.children[0].count,ripples:garden.root.children[1].count});window.seek=t=>{time=t;draw()}
 if(!window.capture)requestAnimationFrame(animate)

})()
