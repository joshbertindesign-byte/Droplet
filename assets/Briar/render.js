import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {bind} from './drive.js'
const files={}
// Socket UVs run from the buried heel through the bevel (.38 to .83)
// to the dark bore. Each painted panel spans one of the eight facets.
function socketPaint(stone) {
 const canvas = document.createElement('canvas')
 canvas.width = 48
 canvas.height = 256
 const ctx = canvas.getContext('2d')
 // The narrow bevel wraps a long circumference. Match texel density in
 // both directions so mipmaps retain the painted folds at shallow angles.
 ctx.scale(canvas.width/512,1)
 const wash = ctx.createLinearGradient(0,0,512,0)
 const tones = stone
   ? ['#342939','#514656','#8888a1','#4b5879','#303854','#181c30']
   : ['#472819','#774224','#95a337','#427142','#1d4036','#14262a']
 ;[0,.28,.38,.59,.82,1].forEach((stop,i)=>wash.addColorStop(stop,tones[i]))
 ctx.fillStyle = wash
 ctx.fillRect(0,0,512,256)
 function brush(color,path) {
   ctx.fillStyle = color
   ctx.fill(new Path2D(path))
 }
 for(let i=0;i<8;i++) {
   ctx.save()
   ctx.translate(0,32*i)
   ctx.beginPath()
   ctx.rect(0,0,512,32)
   ctx.clip()
   if(stone) {
     // Broken calcite edge, alternating lighter faces and two interrupted cracks.
     brush('#34354e','M104 32L196 0H289L213 11L190 27Z')
     brush(i%2 ? '#7886a0' : '#657592','M185 1L271 4L319 0L390 4L334 22L238 31L191 26Z')
     brush('#9da8ba','M184 2L268 5L226 9L244 14L197 21L184 15Z')
     brush('#ebcfa0','M182 0L216 1L199 7L217 10L201 16L211 21L185 32L175 30L191 20L177 13Z')
     brush('#37405b','M240 32L361 19L395 3L418 0L426 31Z')
     brush('#c4bfd0','M278 30L369 15L382 15L355 21Z')
     if(i%3===1) brush('#262b42','M205 0L278 10L252 12L311 28L236 13L256 9Z')
   } else {
     // Overlapping sepals grow from the woody seam and curl around the socket.
     brush('#38261f','M32 28Q110 4 190 0L268 14Q165 11 111 32Z')
     brush('#b07036','M44 20Q102 1 170 3Q90 10 44 20Z')
     brush('#26442a','M118 32Q195 -9 315 2Q362 4 430 16Q283 38 118 32Z')
     brush(i%2 ? '#789832' : '#628735','M136 29Q224 -14 391 13Q305 25 136 29Z')
     brush('#b8c849','M144 26Q196 1 304 4Q225 8 189 22Z')
     brush('#436737','M168 29Q285 12 391 13Q317 25 168 29Z')
     brush('#d4d565','M170 25Q238 13 359 13Q258 17 170 25Z')
     brush('#8fab3c','M237 20L281 29L251 19ZM302 15L334 24L313 15Z')
   }
   ctx.restore()
 }
 const map = new T.CanvasTexture(canvas)
 map.colorSpace = T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,roughness:.88,side:T.DoubleSide})
}

function bladePaint(stone){
 let c=document.createElement('canvas');c.width=512;c.height=256
 let ctx=c.getContext('2d')
 const fill=(path,col)=>{ctx.fillStyle=col;ctx.fill(new Path2D(path))}
 let g=ctx.createLinearGradient(0,0,512,0)
 const palette=stone?['#1e2252','#375699','#159dda','#8affff','#fffde4']:['#421439','#af1135','#ff4431','#ff9952','#fff4ad']
 palette.forEach((v,i)=>g.addColorStop(i/4,v));ctx.fillStyle=g;ctx.fillRect(0,0,512,256)
 for(let j=0;j<4;j++){
 ctx.save();ctx.translate(0,64*j)
 fill('M0 4 Q160 5 245 29 L510 34 Q180 40 0 63Z','#180c393d')
 fill('M0 0 Q135 24 291 16 L480 11 Q175 5 0 0Z','#ffffdfa1')
 fill(stone?'M8 63L120 0H143L30 63ZM154 63L260 0H274L173 63Z':'M0 58Q74 8 267 28Q100 28 0 58M0 31Q50 12 126 22Q76 9 0 13Z','#ffec996b')
 fill('M94 51L152 43 115 52 216 49 99 57Z','#24082d66')
 fill('M295 24L379 21 327 24 310 30Z','#fffdea')
 ctx.restore()
 }
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,roughness:.7,side:T.DoubleSide})
}
function make(stone){
 let root=new T.Group();root.name=stone?'Frost':'Briar'
 function part(name,rings,mat,origin){
 let p=[],uv=[],n=8
 for(let y of [9,-9]){
 let prev
 rings.forEach(([x,r,dy,u],i)=>{
 let next=Array.from({length:n},(_,j)=>{
 let a=j*Math.PI/4
 return [x,y+dy+r*Math.cos(a),r*Math.sin(a)*(stone?1:1.12)]})
 if(i)for(let j=0;j<n;j++){
 let k=(j+1)%n
 for(let [row,index] of [[0,j],[0,j+1],[1,j+1],[0,j],[1,j+1],[1,j]]){
 p.push(...(row?next:prev)[index%n]);uv.push(row?u:rings[i-1][3],index/n)
 }}
 prev=next
 })
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
 let m=new T.Mesh(g,mat);m.name=name;m.position.x=origin;root.add(m)
 }
 part('Socket',[[-2,7,0,0],[.4,8.7,0,.38],[2,7.7,0,.83],[2,0,0,1]],socketPaint(stone),0)
 part('Signal',[[1.8,7.8,0,0],[2.3,7.35,0,.4],[2.35,5.8,0,1]],new T.MeshStandardMaterial({side:T.DoubleSide}),0)
 part('Blades',[[0,6.5,0,0],[5,5,stone?.3:-.6,.32],[12,2.5,stone?.8:.3,.66],[18,0,stone?1.4:4,1]],bladePaint(stone),2)
 const times=[0,.35,3,3.35,6]
 const clips=[new T.AnimationClip('Cycle',6,[new T.VectorKeyframeTrack('Blades.scale',times,[0,1,1,0,0].flatMap(e=>[(1+17*e)/18,1,1]))])]
 return {root,clips}
}
window.ready=(async()=>{
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam=new T.OrthographicCamera(-79,79,44,-44,1,900),scene=new T.Scene()
gl.setSize(960,536,false);scene.background=new T.Color(0xbadfe7)
let sun=new T.DirectionalLight(0xfff7de,1.9);sun.position.set(3,6,4);scene.add(sun,new T.HemisphereLight(0xfffbec,0xaaa2ff,2))
let updates=[]
for(let stone of [false,true]){
 let {root,clips}=make(stone)
 if(window.build){
 let bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations:clips})
 files[root.name+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([bytes]))})
 }
 let pivot=new T.Group();scene.add(pivot);pivot.position.x=stone?27:-42
 let wall=new T.Mesh(new T.BoxGeometry(8,42,22),new T.MeshStandardMaterial({color:stone?0x555774:0x70452e}));wall.position.x=-4;pivot.add(wall,root)
 updates.push([pivot,bind(root,stone)])
}
function draw(t,yaw=24,a=15){
 let e=t<.35?t/.35:t<3?1:t<3.35?1-(t-3)/.35:0
 for(let [p,update] of updates){p.rotation.y=-yaw*Math.PI/180;update(e,t>5.2,t)}
 cam.position.set(0,300*Math.sin(a*Math.PI/180),300*Math.cos(a*Math.PI/180));cam.lookAt(0,0,0);gl.render(scene,cam)
}
if(window.build){
 draw(1);files['Pair.png']=gl.domElement.toDataURL();gl.setSize(560,312,false)
 window.frame=t=>{draw(t);return gl.domElement.toDataURL()};window.output=files
}else{
 document.querySelector('main').append(gl.domElement)
 let running=true,last=0,t=4.8,$=id=>document.getElementById(id)
 $('play').onclick=()=>{$('play').textContent=(running=!running)?'Pause':'Play'}
 $('time').oninput=()=>{running=false;$('play').textContent='Play';t=+$('time').value}
 gl.setAnimationLoop(ms=>{if(running){t=(t+(ms-last)/1000)%6;$('time').value=t}last=ms;draw(t,+$('yaw').value,+$('angle').value)})
}
})()
