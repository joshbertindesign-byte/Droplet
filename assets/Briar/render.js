import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {bind} from './drive.js'
const files={}
function paint(stone,base){
 let c=document.createElement('canvas');c.width=512;c.height=256
 let ctx=c.getContext('2d')
 const fill=(path,col)=>{ctx.fillStyle=col;ctx.fill(new Path2D(path))}
 let g=ctx.createLinearGradient(0,0,512,0)
 const palette=base?(stone?['#172344','#537499','#263260','#90b2c4','#272442']:['#102838','#349477','#164548','#9fcb41','#224637']):stone?['#1e2252','#375699','#159dda','#8affff','#fffde4']:['#421439','#af1135','#ff4431','#ff9952','#fff4ad']
 palette.forEach((v,i)=>g.addColorStop(i/4,v));ctx.fillStyle=g;ctx.fillRect(0,0,512,256)
 for(let j=0;j<4;j++){
 ctx.save();ctx.translate(0,64*j)
 fill('M0 4 Q160 5 245 29 L510 34 Q180 40 0 63Z','#180c393d')
 fill('M0 0 Q135 24 291 16 L480 11 Q175 5 0 0Z','#ffffdfa1')
 if(base){
 fill('M50 0 L190 32 50 64 138 64 300 32 138 0Z','#071d3299')
 fill('M114 0 L237 32 114 64 146 64 275 32 146 0Z','#ffca52')
 fill('M303 33 L354 15 406 33 354 49Z','#132337')
 fill('M315 32 L354 18 388 32 354 39Z','#fff3ac')
 }else{
 fill(stone?'M8 63L120 0H143L30 63ZM154 63L260 0H274L173 63Z':'M0 58Q74 8 267 28Q100 28 0 58M0 31Q50 12 126 22Q76 9 0 13Z','#ffec996b')
 fill('M94 51L152 43 115 52 216 49 99 57Z','#24082d66')
 fill('M295 24L379 21 327 24 310 30Z','#fffdea')
 }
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
 part('Socket',[[-2,7,0,0],[.4,8.7,0,.38],[2,7.7,0,.83],[2,0,0,1]],paint(stone,true),0)
 part('Signal',[[1.8,7.8,0,0],[2.3,7.35,0,.4],[2.35,5.8,0,1]],new T.MeshStandardMaterial({side:T.DoubleSide}),0)
 part('Blades',[[0,6.5,0,0],[5,5,stone?.3:-.6,.32],[12,2.5,stone?.8:.3,.66],[18,0,stone?1.4:4,1]],paint(stone,false),2)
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
 let wall=new T.Mesh(new T.BoxGeometry(8,42,22),paint(stone,true));wall.position.x=-4;pivot.add(wall,root)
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
