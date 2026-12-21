import {testFit} from "./check.js"
import pirate1 from './pirate1.glb'
import pirate2 from './pirate2.glb'
import pirate3 from './pirate3.glb'
import pirate4 from './pirate4.glb'
import pirate5 from './pirate5.glb'
import bee1 from './bee1.glb'
import bee2 from './bee2.glb'
import bee3 from './bee3.glb'
import bee4 from './bee4.glb'
import bee5 from './bee5.glb'
import lucha1 from './lucha1.glb'
import lucha2 from './lucha2.glb'
import lucha3 from './lucha3.glb'
import lucha4 from './lucha4.glb'
import lucha5 from './lucha5.glb'
const urls={pirate1,pirate2,pirate3,pirate4,pirate5,bee1,bee2,bee3,bee4,bee5,lucha1,lucha2,lucha3,lucha4,lucha5}
import {wardrobe,ids} from './wear.mjs'
import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import player from '../Tarn/player.glb'
window.ready=(async()=>{
 const loader=new GLTFLoader(),[base,...list]=await Promise.all([player,...Object.values(urls)].map(url=>loader.loadAsync(url)))
 const assets=Object.fromEntries(ids.map((id,i)=>[id,list[i]]))
 const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),el=gl.domElement,s=new T.Scene(),cam=new T.OrthographicCamera(-10,10,6,-6,.1,80)
 const $=id=>document.getElementById(id)
 document.querySelector('main').append(el)
 s.background=new T.Color(0xcce6e4)
 const sun=new T.DirectionalLight(0xfff6df,1.75);sun.position.set(-4,5,4)
 s.add(sun,new T.HemisphereLight(0xffffff,0xf9ecff,2.04))
 cam.position.z=36
 const grid=document.createElement('canvas');grid.width=grid.height=512
 const ctx=grid.getContext('2d')
 for(let i=0;i<32;i++)for(let j=0;j<32;j++){
  ctx.fillStyle=(i+j)%2?'#f6de78':'#127286';ctx.fillRect(i*16,j*16,16,16)
 }
 const tex=new T.CanvasTexture(grid);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace
 const actors=ids.map((id,i)=>{
  const root=clone(base.scene),o=new T.Group(),mix=new T.AnimationMixer(root),equip=wardrobe(root,assets)
  const body=root.getObjectByName('Droplet');body.frustumCulled=false
  const hat=equip(id),mat=hat.material
  mat.map.anisotropy=4
  const clay=new T.MeshStandardMaterial({color:0xffecd5,alphaMap:null,side:2})
  const wire=new T.MeshBasicMaterial({color:0x193649,wireframe:true,side:2})
  const uv=new T.MeshBasicMaterial({map:tex,side:2})
  for(const m of [clay,uv])if(mat.alphaTest>0){
   const a=document.createElement('canvas');a.width=a.height=512
   const c=a.getContext('2d');c.fillStyle='black';c.fillRect(0,0,512,512)
   c.drawImage(mat.map.image,0,0);c.globalCompositeOperation='source-in'
   const pix=c.getImageData(0,0,512,512)
   const tmp=document.createElement('canvas');tmp.width=tmp.height=512
   const q=tmp.getContext('2d');q.drawImage(mat.map.image,0,0);const src=q.getImageData(0,0,512,512)
   for(let k=0;k<pix.data.length;k+=4)pix.data[k+1]=src.data[k+3]
   c.putImageData(pix,0,0);m.alphaMap=new T.CanvasTexture(a);m.alphaMap.flipY=false;m.alphaTest=.5
  }
  const shade=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x245366,transparent:true,opacity:.13}))
  shade.scale.set(.94,.083,1);shade.position.z=-.2;root.position.y=-1.54;shade.position.y=-1.54
  o.add(shade,root);s.add(o)
  return {id,root,o,mix,hat,equip,body,mats:[mat,clay,wire,uv]}
 })
 let level=0,yaw=.49,tilt=0,zoom=1,paused=false,mirror=false
 const motion=$('motion');base.animations.forEach(c=>motion.add(new Option(c.name,c.name)))
 function play(){actors.forEach(({mix})=>{mix.stopAllAction();mix.clipAction(base.animations[motion.selectedIndex]).reset().play();mix.update(0)})}
 motion.onchange=play;play()
 function layout(W=innerWidth,H=Math.max(260,innerHeight-162)){
  gl.setSize(W,H)
  const cls=$('cls').selectedIndex,cols=level===0?5:1,rows=cls?1:3
  const unit=zoom*Math.min(W/(3.96*cols),H/(3.75*rows))
  cam.left=-W/2/unit;cam.right=-cam.left;cam.top=H/2/unit;cam.bottom=-cam.top;cam.updateProjectionMatrix()
  actors.forEach(({o,id,equip,hat,mats},i)=>{
   let r=Math.floor(i/5),c=i%5
   o.visible=(!cls||cls===r+1)&&(!level||c===Math.max(level-1,0))
   o.position.set(cols===1?0:(c-2)*3.96,rows===1?0:(1-r)*3.75,0)
   equip(level===-1?null:id);hat.material=mats[$('finish').selectedIndex]
  })
  for(let [i,b] of [...$('tiers').children].entries())b.classList.toggle('active',level===i+1)
  $('all').classList.toggle('active',level===0);$('bare').classList.toggle('active',level===-1)
 }
 function draw(dt=0){
  actors.forEach(({o,root,mix})=>{mix.update(dt);o.rotation.x=tilt;root.rotation.y=yaw;o.scale.x=mirror?-1:1})
  gl.render(s,cam)
 }
 if(window.build){
  window.output={}
  for(let [name,y,t,f,w] of [['Clay',.49,.08,1,1200],['Lineup',.49,.08,0,1750],['Front',0,0,0,1400],['Rear',2.83,.27,0,1200],['Side',1.5,.11,0,1200],['Above',.7,.94,0,1200],['Scale',.49,0,0,495],['UV',.43,.13,3,1150],['Wire',.45,.1,2,1150]]){
   yaw=y;tilt=t;$('finish').selectedIndex=f;layout(w,Math.round(w*.57));draw()
   window.output[name+'.png']=el.toDataURL()
  }
  $('finish').selectedIndex=0;zoom=.88
  $("cls").selectedIndex=2;zoom=1;yaw=.49;tilt=.08;layout(1450,278);draw();window.output["Beekeepers.png"]=el.toDataURL();$("cls").selectedIndex=0;zoom=.88
  for(const [clip,t] of [["Run",.21],["Dash",.54],["Carry",.43]]){
   motion.value=clip;play();mirror=clip!=="Carry";layout(1100,627);draw(base.animations[motion.selectedIndex].duration*t);window.output[clip+".png"]=el.toDataURL()
  }
  window.report=testFit(actors,ids,base,s)
  return
 }
 function set(l){level=l;zoom=1;layout()}
 for(let i=1;i<=5;i++){let b=document.createElement('button');b.textContent='Lv '+i;b.onclick=()=>set(i);$('tiers').append(b)}
 $('bare').onclick=()=>set(-1);$('all').onclick=()=>set(0)
 $('cls').onchange=()=>set(level);$('finish').onchange=()=>layout()
 $('pause').onclick=()=>{$('pause').textContent=(paused=!paused)?'Play':'Pause'}
 $('mirror').onclick=()=>{$('mirror').classList.toggle('active',mirror=!mirror)}
 $('reset').onclick=()=>{yaw=.49;tilt=0;zoom=1;layout()}
 window.onkeydown=e=>{if(e.target.tagName!=='SELECT'&&['ArrowRight','ArrowLeft'].includes(e.key))set((Math.max(0,level)+(e.key==='ArrowRight'?5:3))%5+1)}
 window.onresize=()=>layout()
 el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.01;tilt=T.MathUtils.clamp(tilt+e.movementY*.008,-1.45,1.45)}}
 el.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom*Math.exp(-e.deltaY*.001),.4,3);layout()}
 layout();let last=0
 function tick(t){draw(paused?0:Math.min(.05,(t-last)/1000));last=t;requestAnimationFrame(tick)}tick(0)
})()
