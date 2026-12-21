import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {bake,cycle,spawn,simulate,sample,restore} from './engine.mjs'
import {effects} from './effects.mjs'
import bramble from '../Bramble/Bramble.glb'
import land from '../Bramble/land.webp'
import atlas from '../Bramble/atlas.webp'
import canopy from '../Underleaf/canopy.png'
import {kit} from '../Rill/world.js'
import {platforms} from '../Reach/platform.js'
const $=id=>document.getElementById(id)
const V=T.Vector3,PI=Math.PI
const gl=new T.WebGLRenderer({canvas:$('scene'),alpha:true,antialias:true,preserveDrawingBuffer:true})
gl.setClearColor(0x000000,0)
const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,8000)
const light=new T.DirectionalLight(0xfff3cf,1.82)
light.position.set(-3,6,4)
scene.add(light,new T.HemisphereLight(0xfffeed,0xa9d5ef,1.82))
const fx=effects(scene),lines=$('lines'),ctx=lines.getContext('2d')
const target=new V()
let floor,entries=[],asset=0,solver,paths=[],states=[],width,height,aspect,extent,yaw=.32,angle=.54,zoom=1
let playing=true,visible=true,focus=-1,seed=37,material='leaf',triangleTime=0,changes=true
const params={gravity:1,adhesion:1,rate:1,size:6,count:8,tilt:0}
const controls={}
function slider(id,name,min,max,step,formatter,area='params'){
 const label=document.createElement('label')
 label.className='param';label.innerHTML='<div class="between"><span>'+name+'</span><output></output></div><input type="range" aria-label="'+name+'" min="'+min+'" max="'+max+'" step="'+step+'" id="'+id+'">'
 $(area).append(label)
 const input=$(id)
 controls[id]=()=>{
  input.value=params[id]
  label.querySelector('output').value=formatter(params[id])
  input.style.setProperty('--p',100*(params[id]-min)/(max-min)+'%')
 }
 controls[id]()
 input.oninput=()=>{
  params[id]=Number(input.value);controls[id]();changes=true
  if(id==='tilt')recompute()
  if(id==='count')generate()
 }
}
const multiplier=v=>v.toFixed(2)+'×'
slider('gravity','Gravity',.15,3,.05,multiplier)
slider('adhesion','Adhesion',0,3,.05,multiplier)
slider('rate','Condensation',.1,4,.1,multiplier)
slider('size','Drop radius',1,14,.25,v=>v.toFixed(2)+' px')
slider('count','Path budget',1,18,1,String,'geometry')
slider('tilt','Surface tilt',-30,30,1,v=>v+'°','geometry')
function view(){
 const half=extent/2/zoom
 Object.assign(cam,{left:-half*aspect,right:half*aspect,top:half,bottom:-half})
 cam.position.set(Math.sin(yaw)*Math.cos(angle),Math.sin(angle),Math.cos(yaw)*Math.cos(angle)).multiplyScalar(1600).add(target)
 cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld()
}
function resize(){
 width=$('stage').clientWidth;height=$('stage').clientHeight;aspect=width/height
 const scale=Math.min(window.devicePixelRatio||1,1.65)
 gl.setPixelRatio(scale);gl.setSize(width,height,false)
 lines.width=width*scale;lines.height=height*scale;ctx.setTransform(scale,0,0,scale,0,0)
 if(solver)frame()
 changes=true
}
function frame(){
 const b=new T.Box3().setFromObject(entries[asset].root,true),s=b.getSize(new V())
 b.getCenter(target)
 target.y=b.max.y*.5
 const breadth=Math.max(s.x,s.z)
 extent=Math.max((b.max.y+.44*s.z)*1.17,breadth*1.26/aspect,breadth*.79)
 if(asset===4)extent=Math.max(extent,215)
}
function home(){yaw=.32;angle=[.57,.29,.4,.48,.45,.43][asset];zoom=1;changes=true}
function recompute(){
 const {root,lift}=entries[asset]
 root.position.y=0;root.rotation.z=params.tilt*PI/180
 root.position.y=lift-new T.Box3().setFromObject(root,true).min.y
 const t=performance.now()
 solver=bake(root)
 triangleTime=performance.now()-t;frame();generate()
 $('info').textContent=solver.triangles+' triangles  /  '+solver.samples.toLocaleString('en-US')+' samples'
}
function generate(){
 const t=performance.now()
 paths=solver.generate(seed,params.count)
 states=spawn(paths,seed)
 focus=-1
 $('focus').replaceChildren(new Option('All paths',-1),...paths.map((p,i)=>new Option('Path '+(i+1),i)))
 $('tip').textContent=paths.length?entries[asset].tip:'No open downhill route found. Try tilting the surface or using a simpler collision mesh.'
 $('seed').textContent='Seed '+seed+'  ·  '+paths.length+' paths'
 $('time').textContent=(triangleTime+performance.now()-t).toFixed(1)+' ms bake'
 changes=true
}
function choose(i){
 asset=i
 for(let [j,item] of entries.entries()){
  item.root.visible=i===j
  item.button.setAttribute('aria-pressed',i===j)
 }
 const e=entries[i]
 $('material').value=material=e.material
 params.tilt=0;params.size=e.radius
 controls.tilt();controls.size()
 $('tip').textContent=e.tip
 home();recompute()
}
function advance(dt){simulate(paths,states,params,material,dt)}
const pos=new V()
function project(p,raise=0){
 pos.copy(p);pos.y+=raise;pos.project(cam)
 return [(pos.x+1)*width*.5,(1-pos.y)*height*.5]
}
function overlay(){
 ctx.clearRect(0,0,width,height)
 if(!visible)return
 ctx.lineCap='round';ctx.lineJoin='round'
 function dot(p,r,color){ctx.beginPath();ctx.arc(...p,r,0,PI*2);ctx.fillStyle=color;ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle='#072a36';ctx.stroke()}
 function line(arr,color,w){
  ctx.beginPath();ctx.moveTo(...arr[0]);for(let p of arr.slice(1))ctx.lineTo(...p)
  ctx.strokeStyle='#061f2c9c';ctx.lineWidth=w+2;ctx.stroke()
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
 }
 for(let [i,route] of paths.entries()){
  if(focus!==-1&&focus!==i)continue
  const a=route.points.map(p=>project(p,.45))
  const e=route.points.at(-1)
  const end=project(new V(e.x,route.landing,e.z))
  ctx.setLineDash([3,6]);line([a.at(-1),end],'#d4f9ffbe',1.2);ctx.setLineDash([])
  line(a,'#75faff',1.9)
  const m=project(sample(route,.55)),n=project(sample(route,.46)),d=Math.atan2(m[1]-n[1],m[0]-n[0])
  const wing=s=>[m[0]-6*Math.cos(d+s*.55),m[1]-6*Math.sin(d+s*.55)]
  if(Math.hypot(m[0]-n[0],m[1]-n[1])>2)line([wing(-1),m,wing(1)],'#dcffff',1.7)
  dot(a[0],4.1,'#dcff86');dot(a.at(-1),4.1,'#ffc06d')
 }
}
function draw(){
 floor.scale.setScalar(Math.max(solver.span,solver.span*.4+target.y)*1.58/4500)

 if(changes){view();overlay();changes=false}
 $('counts').textContent=fx(cam,paths,states,params,material,focus,visible)
 gl.render(scene,cam)
 const p=paths[focus]
 $('status').textContent=p?'Path '+(focus+1)+'   ·   '+p.length.toFixed(1)+' px slide   ·   '+p.fall.toFixed(1)+' px fall   ·   '+cycle(p,params,material,states[focus].variation).total.toFixed(2)+' s cycle':entries[asset].name+'   /   '+paths.length+' of '+params.count+' requested paths   /   '+(visible?'X-ray guides':'Surface view')
}
function pause(b){playing=b;$('play').textContent=b?'❚❚  Pause':'▶  Play'}
$('play').onclick=()=>pause(!playing)
$('step').onclick=()=>{pause(false);advance(1/30);draw()}
$('material').onchange=e=>{material=e.target.value;changes=true}
$('focus').onchange=e=>{focus=+e.target.value;changes=true}
$('pathsTop').onclick=()=>{visible=!visible;$('pathsTop').setAttribute('aria-pressed',visible);$('pathsTop').textContent=visible?'Hide paths':'Show paths';$('legend').hidden=!visible;changes=true}
$('home').onclick=home
$('game').onclick=()=>{angle=.015;yaw=0;zoom=1;changes=true}
$('above').onclick=()=>{angle=PI/2-.001;yaw=0;zoom=Math.min(1,extent/(solver.span*1.38));changes=true}
$('paths').onclick=()=>{seed++;generate()}
$('reset').onclick=()=>{Object.assign(params,{gravity:1,adhesion:1,rate:1,count:8});seed=37;$('speed').value=1;for(let fn of Object.values(controls))fn();choose(asset);pause(true)}
function data(){
 return {version:1,asset:entries[asset].name,seed,material,settings:{...params},floor:0,frame:'Y up, centered demo coordinates in game pixels',matrix:entries[asset].root.children[0].matrixWorld.toArray(),paths:paths.map((p,i)=>({points:p.points.map(v=>v.toArray()),landing:p.landing,variation:states[i].variation}))}
}
$('export').onclick=()=>{
 const a=document.createElement('a');a.download='dew-'+asset+'-'+seed+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(data(),null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
const el=$('scene')
let startDrag,down=null
function selectGuide(x,y){
 if(!visible)return
 if(focus!==-1){focus=-1}
 else{
  let best=13
  paths.forEach((p,i)=>{
   const points=p.points.map(v=>project(v,.45))
   const end=p.points.at(-1)
   points.push(project(new V(end.x,p.landing,end.z)))
   for(let j=1;j<points.length;j++){
    const [a,b]=points[j-1],[X,Y]=points[j],u=X-a,v=Y-b
    const t=Math.max(0,Math.min(1,((x-a)*u+(y-b)*v)/(u*u+v*v||1)))
    const d=Math.hypot(a+t*u-x,b+t*v-y)
    if(d<best){best=d;focus=i}
   }
  })
 }
 $('focus').value=focus
 changes=true
}
el.onpointerup=e=>{
 if(startDrag&&Math.hypot(e.clientX-startDrag[0],e.clientY-startDrag[1])<4){
  const r=el.getBoundingClientRect();selectGuide(e.clientX-r.left,e.clientY-r.top)
 }
 startDrag=null
}
el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);startDrag=down=[e.clientX,e.clientY]}
el.onlostpointercapture=()=>down=null
el.onpointermove=e=>{
 if(!down)return
 yaw-=(e.clientX-down[0])*.009;angle=Math.max(.01,Math.min(PI*.499,angle+(e.clientY-down[1])*.007))
 down=[e.clientX,e.clientY];changes=true
}
el.onwheel=e=>{e.preventDefault();zoom=Math.max(.55,Math.min(3.8,zoom*Math.exp(-e.deltaY*.001)));changes=true}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 $('open').disabled=true
 try{
  if(file.size>32*1024*1024)throw Error('Use a GLB under 32 MB.')
  const bytes=await file.arrayBuffer()
  if(new DataView(bytes).getUint32(0,true)!==0x46546c67)throw Error('Choose a binary GLB file.')
  const manager=new T.LoadingManager()
  manager.setURLModifier(url=>{
   if(!/^(blob:|data:)/i.test(url))throw Error('Embed textures and buffers in the GLB.')
   return url
  })
  const {scene:model}=await new GLTFLoader(manager).parseAsync(bytes,'')
  let count=0
  model.traverse(o=>{
   if(o.isSkinnedMesh||o.isInstancedMesh||o.isLight||o.morphTargetInfluences?.length)throw Error('Use a static model with transforms applied, without lights, rigs or instancing.')
   if(o.isMesh)count+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
  })
  if(!count||count>50000)throw Error('Use one static prop with up to 50,000 triangles.')
  const box=new T.Box3().setFromObject(model,true),size=box.getSize(new V()),scale=220/Math.max(size.x,size.z,size.y)
  if(!Number.isFinite(scale)||Math.min(size.x,size.z)*scale<1)throw Error('This mesh has no usable top surface.')
  const root=new T.Group()
  model.position.sub(box.getCenter(new V()));root.add(model);root.scale.setScalar(scale)
  const button=document.createElement('button')
  button.textContent='Local GLB';button.title=file.name;button.onclick=()=>choose(5)
  if(entries.length===6){
   const old=entries.pop()
   old.button.remove();scene.remove(old.root)
   old.root.traverse(o=>{if(o.isMesh){
    o.geometry.dispose()
    for(const m of [o.material].flat()){
     for(const v of Object.values(m))if(v?.isTexture)v.dispose()
     m.dispose()
    }
   }})
  }
  $('assets').append(button)
  scene.add(root)
  entries.push({name:file.name,material:'stone',radius:5,lift:32,root,button,tip:'Local preview scaled to 220 px. Select a material and inspect the paths. Only the highest exposed surface is sampled.'})
  choose(5)
 }catch(err){alert('Could not open the prop. '+err.message)}
 finally{$('open').disabled=false}
}

window.ready=(async()=>{
 $('art').style.backgroundImage='url('+canopy+')'
 const [lib,grass,map]=await Promise.all([new GLTFLoader().loadAsync(bramble),...([land,atlas].map(async u=>{let m=await new T.TextureLoader().loadAsync(u);m.colorSpace=T.SRGBColorSpace;return m}))])
 const rock=kit([grass,map,map]).stack
 const plank=platforms(map).run(200,'plank')
 const get=k=>lib.scene.getObjectByName(k+'_L0')
 const defs=[
 ['Clover',get('clover'),'leaf',10,0,'Thin leaves expose several lips. Orbit above the canopy to see how the creases split the routes.'],
 ['Acorn house',get('acorn'),'shell',7,0,'The cap shades the walls below. Watch for short runs along the overlapping scales.'],
 ['Mushroom',get('toadstool'),'fungus',4,0,'The curved cap sends beads outward. Isolate a path to watch the bead hang at the rim.'],
 ['Rock',rock,'stone',4,0,'The first lower shelf can intercept a fall. Closed depressions have no outlet and are skipped.'],
 ['Wooden plank',plank,'timber',4,75,'Level timber uses the shortest open outlet. Tilt it to reveal the effect of gravity.']]
 const thumb=new T.WebGLRenderer({alpha:true,antialias:true})
 thumb.setSize(116,96);thumb.setClearColor(0,0)
 for(let [name,obj,mat,radius,lift] of defs){
  const root=new T.Group(),box=new T.Box3().setFromObject(obj,true),center=box.getCenter(new V()),sz=box.getSize(new V())
  obj.position.sub(center);root.add(obj);scene.add(root)
  const button=document.createElement('button'),img=new Image()
  const a=new T.OrthographicCamera(-1,1,1,-1,.1,5000),half=Math.max(sz.x*.49,sz.y*.57+sz.z*.16,sz.z*.47)
  Object.assign(a,{left:-half*1.21,right:half*1.21,top:half,bottom:-half})
  a.position.set(270,540,1200);a.lookAt(0,0,0);a.updateProjectionMatrix()
  thumb.render(scene,a);img.src=thumb.domElement.toDataURL();img.alt=''
  button.append(img,document.createTextNode(name));$('assets').append(button)
  root.visible=false
  let j=entries.length
  entries.push({name,root,material:mat,radius,lift,button,tip:defs[j][5]})
  button.onclick=()=>choose(j)
 }
 thumb.dispose()
 floor=new T.Mesh(new T.PlaneGeometry(4500,4500),new T.ShadowMaterial({opacity:0}))
 floor.rotation.x=-PI/2;scene.add(floor)
 const tex=document.createElement('canvas');tex.width=tex.height=256
 const c=tex.getContext('2d'),gradient=c.createRadialGradient(128,128,0,128,128,128)
 gradient.addColorStop(0,'#001516bc');gradient.addColorStop(.32,'#134344a1');gradient.addColorStop(1,'#16474800')
 c.fillStyle=gradient;c.fillRect(0,0,256,256)
 for(let i=0;i<3;i++){c.strokeStyle='#adeadd3d';c.lineWidth=.55;c.beginPath();c.arc(128,128,57+i*23,0,PI*2);c.stroke()}
 floor.material=new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false})
 floor.position.y=-.1;floor.renderOrder=-2
 resize();choose(0)
 new ResizeObserver(resize).observe($('stage'))
 $('message').hidden=true
 window.lab={choose,data,draw,advance,restore,states:()=>states,verify:()=>paths.map(p=>({length:p.length,fall:p.fall,rise:Math.max(...p.points.slice(1).map((q,j)=>q.y-p.points[j].y))}))}
 let last=performance.now()
 function tick(t){
  const dt=Math.min(.18,(t-last)*.001);last=t
  if(playing&&!document.hidden)advance(dt*Number($('speed').value))
  if(playing||changes||window.capture)draw()
  if(!window.capture)requestAnimationFrame(tick)
 }
 tick(last)
})().catch(e=>{$('message').textContent=e.message;throw e})
