import flower from './flowers.png'
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {model} from './models.js'
import paint from './paint.png'
import atlas from './atlas.png'
window.ready=(async()=>{
let files={},scene=new T.Scene(),gl=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true}),sun=new T.DirectionalLight(0xfff3db,1.42)
sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfff8ec,0xe2deff,2.32))
let [p,a]=await Promise.all([paint,atlas].map(async url=>(await new T.TextureLoader().loadAsync(url)).image))
function texture(c){let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}
let art=(await new T.TextureLoader().loadAsync(flower)).image
const fc=document.createElement('canvas');fc.width=384;fc.height=128;fc.getContext('2d').drawImage(art,0,0,384,128)
files['FlowerCard.png']=fc.toDataURL()
let rows=[1,.5].map((k,i)=>{
 let c=document.createElement('canvas');c.width=1254*k;c.height=1690*k;let ctx=c.getContext('2d');ctx.scale(k,k);ctx.fillStyle='white';ctx.fillRect(0,0,1254,1690);ctx.drawImage(p,0,0);ctx.drawImage(a,0,1254,1254,418)
 // Pack the spout into unused atlas space. Transparent gutters protect mip levels.
 ctx.save()
 ctx.clearRect(0,544,189,218)
 ctx.translate(-1020,362)
 ctx.clip(new Path2D('M1040 246 Q1044 224 1070 216 L1118 201 L1112 229 Q1112 242 1130 245 Q1181 247 1186 293 L1175 306 L1175 382 L1160 382 L1160 305 L1150 303 Q1146 277 1124 278 Q1090 279 1084 269 Q1069 294 1047 275 Z'))
 ctx.drawImage(p,0,0);ctx.restore()
 if(!i){ctx.save();ctx.clearRect(0,783,150,446);ctx.translate(140,800);ctx.rotate(Math.PI/2);ctx.drawImage(fc,0,0,384,128);ctx.restore()}
 let mat=new T.MeshStandardMaterial({map:texture(c),alphaTest:.42,side:T.DoubleSide,vertexColors:true})
 return ['house','door','sealed','bench'].map(n=>model(n,mat,i))
})
const names=['bank','tower','tent','fountain','altar','pedestal','lamp','flag','sign','post','fire','gate','cavedoor','rubble','tent2']
const raw=(await new T.TextureLoader().loadAsync(sheet)).image
for(let [k,row] of rows.entries()){
 for(let i of [2,3]){
 let o=row[0].clone();o.geometry=o.geometry.clone();o.name='house'+i
 let pos=o.geometry.attributes.position,uv=o.geometry.attributes.uv,col=o.geometry.attributes.color
 for(let j=0;j<pos.count;j++){
 let x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
 if(i===2)pos.setX(j,-x)
 if(y>89&&uv.getY(j)<.177&&uv.getY(j)>.09&&uv.getX(j)<.329)uv.setX(j,uv.getX(j)+(i-1)/3)
 if(y>79&&z>60&&uv.getY(j)>.65)col.setXYZ(j,...(i===2?[.4,1,1]:[1,.58,.26]))
 }
 row.push(o)
 }
 row.push(...make(raw,k,names))
}
const cam=new T.OrthographicCamera(-100,100,100,-100,1,3000)
const sizes=rows[0].map(o=>{let b=new T.Box3().setFromObject(o);return [b.getCenter(new T.Vector3()),b.getSize(new T.Vector3())]})
function draw(k,r,h,index=-1,bake=false){
 const cols=index<0? (bake?7:5):1,n=index<0?Math.ceil(21/cols):1,angle=h*Math.PI/180
 scene.clear();scene.add(sun,new T.HemisphereLight(0xfff8ec,0xe2deff,2.32))
 cam.position.set(0,1000*Math.sin(angle),1000*Math.cos(angle));cam.lookAt(0,0,0)
 Object.assign(cam,{left:-100*cols,right:100*cols,top:n*100,bottom:-100*n});cam.updateProjectionMatrix()
 rows[k].forEach((src,i)=>{
 if(index>=0&&index!==i)return
 let o=src.clone(),[center,d]=sizes[i],j=index<0?i:0,g=new T.Group()
 o.position.copy(center).negate();g.add(o);g.scale.setScalar((bake?182:172)/Math.max(d.x,d.y,d.z));g.rotation.y=k===2?0:r
 let y=(n-1-2*Math.floor(j/cols))*100
 g.position.set((2*(j%cols)+1-cols)*100,y*Math.cos(angle),-y*Math.sin(angle));scene.add(g)
 })
 gl.render(scene,cam)
}
gl.setSize(1792,768,false);draw(0,0,0,-1,true)
let c=document.createElement('canvas');c.width=1792;c.height=768;c.getContext('2d').drawImage(gl.domElement,0,0)
let far=new T.MeshBasicMaterial({map:texture(c),alphaTest:.45,side:T.DoubleSide})
rows.push(rows[0].map((o,i)=>{
 let [p,d]=sizes[i],w=Math.max(d.x,d.y,d.z)*200/182,g=new T.PlaneGeometry(w,w),uv=g.attributes.uv
 for(let j=0;j<4;j++)uv.setXY(j,(i%7+uv.getX(j))/7,(2-Math.floor(i/7)+uv.getY(j))/3)
 g.translate(...p.toArray());let m=new T.Mesh(g,far);m.name=o.name;return m
}))
if(window.build&&!window.fast)for(let [k,row] of rows.entries()){
 let group=new T.Group();group.add(...row)
 let bytes=await new GLTFExporter().parseAsync(group,{binary:true})
 files['Estuary_LOD'+k+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([bytes]))})
}
scene.background=new T.Color(0xbcdfe4)
gl.setSize(1500,1500,false)
if(window.build){
 for(let [s,r,h,k] of [['Front',0,0,0],['Angle',.52,16,0],['Side',1.57,12,0],['Above',-.54,34,0],['Mid',.42,15,1],['Far',0,0,2]]){draw(k,r,h);files[s+'.png']=gl.domElement.toDataURL()}
 window.output=files;return
}
let el=gl.domElement,r=.32,s=document.querySelectorAll('select')[1],h=document.querySelector('input'),pick=document.querySelector('#pick')
rows[0].forEach(o=>pick.add(new Option(o.name)))
document.querySelector('main').append(el)
function show(){draw(s.selectedIndex,r,+h.value,pick.selectedIndex-1)}
pick.onchange=s.onchange=h.oninput=show
document.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{r=i*Math.PI/2;show()})
el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){r+=e.movementX*.014;show()}}
show()
})()
import sheet from './sheet.png'
import {make} from './props.js'
