import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import atlas from './atlas.png'
import {follow} from './drive.js'
function make(name,img){
 let rare=name.startsWith('Rare'),open=name.endsWith('Open'),sealed=name==='Sealed'
 const canvas=document.createElement('canvas');canvas.width=384;canvas.height=800
 const c=canvas.getContext('2d')
 c.drawImage(img,rare?631:4,0,619,1254,0,0,384,768)
 c.fillStyle='white';c.fillRect(0,768,384,32)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const pos=[],uv=[],colors=[],mx=[],mz=[],tau=Math.PI*2
 function tri(points,col,coords,fade=1){
 points.forEach(([x,y,z],j)=>{
 pos.push(x,y,z);uv.push(...(coords?coords[j]:[.5,.02]));colors.push(...new T.Color(col).toArray())
 let a=-.51*Math.min(1,y/15)*fade
 mx.push(0,a*x,0);mz.push(0,a*z,0)
 })}
 const n=18, sector=n/6
 let levels=sealed?[[0,0],[29,0],[30,3],[23,7],[0,8]]:[[0,0],[33,0],[34,5],[30,12],[24,17],[20,18],...open?[[18,17],[15,8],[0,5]]:[[14,24],[0,27]]]
 function point(i,j){
 let [r,y]=levels[i],a=tau*j/n
 // A ragged toe meets the ground. Keep the lip circular for the seal ring.
 if(i===1)r+=(rare?1:3)*(1+Math.sin(a*7+.5))
 if(i===2)r+=1.4*Math.sin(a*5)
 return [r*Math.sin(a),y+(r&&y?Math.sin(a*5+i*.32)*.65:0),r*Math.cos(a)]
 }
 for(let i=1;i<levels.length;i++)for(let j=0;j<n;j++){
 let corners=[[i-1,j],[i-1,j+1],[i,j+1],[i,j]]
 for(let ids of [[0,1,2],[0,2,3]]){
 if(i===1&&ids[1]===1||i===levels.length-1&&ids[1]===2)continue
 let q=ids.map(k=>corners[k]),pts=q.map(([a,b])=>point(a,b))
 let top=sealed?i>=4:i>5,inside=open&&i>=6
 let coords=q.map(([a,b],k)=>{
 let [x,y,z]=pts[k],u=(b%sector)/sector
 if(Math.floor(j/sector)%2)u=1-u
 if(b%sector===0&&b>j)u=1-u
 return top?[.5+x/50,.28-z/108]:[.012+.976*u,.53+.455*y/(sealed?8:19)]
 })
 tri(pts,inside?(i===6?(rare?0xbc5efa:0xffad45):i===7?0x29112a:0x100c23):i===1?0x4a3040:0xffffff,inside?null:coords,sealed?0:1)
 }}
 // Extend broken roots from the woven wall onto the floor. A folded
 // ridge catches the light while the two edges sink into the soil.
 const radius=sealed?29:33
 function local(angle,distance,side,height){
   const x=Math.sin(angle),z=Math.cos(angle)
   return [distance*x+side*z,height,distance*z-side*x]
 }
 const earth=rare?0xaf9ebf:0xd6ac85
 for(const [angle,length,bend] of [[-.98,12,-3],[.48,9,3],[1.56,13,2],[2.7,10,-3],[4.28,11,3]]){
   const point=(d,s,y)=>local(angle,radius+d,s,y)
   const end=rare?Math.min(length,4):length
   const left=point(-5,-4,2),right=point(-5,4,2)
   const ridge=point(-5,0,sealed?5:9)
   const elbow=point(end*.6,bend,3)
   const tip=point(end,bend*.6,.25)
   const l=point(end*.5,bend-3,.25),r=point(end*.5,bend+3,.25)
   const rootFace=(a,b,c,uv)=>tri([a,b,c],earth,uv,0)
   rootFace(left,ridge,l,[[.1,.68],[.1,.78],[.45,.68]])
   rootFace(ridge,elbow,l,[[.1,.78],[.45,.78],[.45,.68]])
   rootFace(ridge,right,elbow,[[.1,.78],[.1,.88],[.45,.78]])
   rootFace(right,r,elbow,[[.1,.88],[.45,.88],[.45,.78]])
   rootFace(l,elbow,tip,[[.45,.68],[.45,.78],[.66,.78]])
   rootFace(elbow,r,tip,[[.45,.78],[.45,.88],[.66,.78]])
 }
 // Low fragments of the cracked crust stay grounded during camera morphs.
 for(const [angle,offset,size] of [[-1.42,5,5],[-1.25,10,2.6],[-.64,4,3.3],[.12,7,2.6],[.88,5,5.8],[1.17,10,2.4],[2.1,4,4],[3.6,7,3]]){
   const distance=radius+(rare?offset*.28:offset)
   const point=(d,s,y)=>local(angle,distance+d*size,s*size,y*size)
   const base=[point(-.8,-.6,0),point(-.7,.9,0),point(.6,1,0),point(.65,-.9,0)]
   const peak=point(-.2,.16,1.06)
   for(let j=0;j<4;j++){
     const u=.12+j*.17
     tri([base[j],base[(j+1)%4],peak],earth,[[u,.19],[u+.16,.19],[u+.05,.35]],0)
   }
 }
 function tip(a,r,y,h,w,lean,leaf){
 let p=(d,t,b)=>[(r+d)*Math.sin(a)+b*Math.cos(a),y+t,(r+d)*Math.cos(a)-b*Math.sin(a)]
 let A=p(0,0,0),B=p(lean,h,0),v=[p(lean*.5,h*.43,w),p(lean*.68,h*.3,0),p(lean*.5,h*.43,-w),p(lean*.3,h*.57,0)]
 let palette=leaf?[0x40832a,0x589c22,0xaace20,0xe2fa59]:[0x5e27bc,0x9747fa,0xe893ff,0xffdeff]
 for(let j=0;j<4;j++){
 tri([A,v[j],v[(j+1)%4]],palette[j],null,sealed?0:1)
 tri([B,v[(j+1)%4],v[j]],palette[(j+1)%4],null,sealed?0:1)
 }}
 if(sealed){for(let j=0;j<5;j++)tip(j*2.4,0,7,15+7*Math.sin(j*3.6),6,15,true)}
 else for(let a of [.9,3,4.55]){
 tip(a,26,10,rare?17:8,rare?4:5,rare?5:11,!rare)
 tip(a+.25,27,9,rare?10:6,3,8,!rare)
 }
 let g=new T.BufferGeometry()
 for(let [k,v,s] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,s))
 g.computeVertexNormals()
 if(!sealed)g.morphAttributes.position=[mz,mx].map(v=>new T.Float32BufferAttribute(v,3))
 g.morphTargetsRelative=true
 let mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide,roughness:1}))
 mesh.name=name
 if(!sealed)mesh.morphTargetInfluences[0]=1
 return mesh
}
window.ready=(async()=>{
 const img=(await new T.TextureLoader().loadAsync(atlas)).image
 const scene=new T.Scene(),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam=new T.OrthographicCamera(-240,240,61,-61,1,1800),sun=new T.DirectionalLight(0xfff3d2,2)
 gl.setSize(1440,366,false);scene.background=new T.Color(0xbadfe5)
 sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfffcfe,0xe0deff,2))
 const files={},models=[]
 for(let name of ['Rumble','Open','RareRumble','RareOpen','Sealed']){
 let m=make(name,img)
 if(window.build){
 const bytes=await new GLTFExporter().parseAsync(m,{binary:true})
 files[name+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([bytes]))})
 }
 m.position.x=[-193,-108,-8,98,193][models.length];models.push(m);scene.add(m)
 if(name.startsWith('Rare'))m.scale.setScalar(1.35)
 }
 let v=new T.Vector3()
 function draw(deg,yaw){
 let a=deg*Math.PI/180
 cam.position.set(0,15+800*Math.sin(a),800*Math.cos(a));cam.lookAt(0,15,0)
 for(let m of models){m.rotation.y=yaw;if(m.morphTargetInfluences)follow(m,cam,v)}
 gl.render(scene,cam)
 }
 if(window.build){
 for(let [s,a] of Object.entries({Front:0,Trail:18,High:45,Top:90})){draw(a,0);files[s+'.png']=gl.domElement.toDataURL()}
 window.output=files;return
 }
 let el=gl.domElement,slider=document.querySelector('input'),yaw=0
 document.querySelector('main').append(el)
 function refresh(){draw(+slider.value,yaw)}
 slider.oninput=refresh
 document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{slider.value=[0,18,90][i];refresh()})
 el.onpointerdown=e=>el.setPointerCapture(e.pointerId)
 el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.014;refresh()}}
 refresh()
})()
