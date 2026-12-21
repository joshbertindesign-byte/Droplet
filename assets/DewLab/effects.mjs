import * as T from 'three'
const {sin,cos,PI,sqrt,max,min,abs}=Math, V=T.Vector3
const tau=PI*2
function paint(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const g=c.getContext('2d')
 const oval=(x,y,a,b,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()}
 const grad=(x,y,X,Y,...colors)=>{let m=g.createLinearGradient(x,y,X,Y);colors.forEach((c,i)=>m.addColorStop(i/(colors.length-1),c));return m}
 fn(g,oval,grad)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const beads=paint(128,128,(g,oval,grad)=>{
 oval(64,65,59,59,'#073152bc')
 oval(64,62,55,56,grad(0,8,22,119,'#c2ffff','#4cd7f7','#1980c2','#17cdeb','#cdffea'))
 oval(64,53,50,44,grad(48,8,67,103,'#2f91c4','#0a6484aa','#00afb416'))
 oval(47,29,16,11,'#f5fffe');oval(24,48,5,6,'#ecffff')
 oval(81,104,14,5,'#fbfff5')
 g.lineWidth=4;g.strokeStyle='#d3ffff';g.beginPath();g.arc(64,62,54,3.3,5.59);g.stroke()
})
const rings=paint(192,192,g=>{
 for(let [radius,a,b,c,w] of [[81,0,tau,'#167898aa',9],[82,0,tau,'#9bfff2',4],[84,.6,2.6,'white',6],[69,3.7,5.5,'#e7ffff',5]]){
 g.beginPath();g.arc(96,96,radius,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
})
import {cycle,sample} from './engine.mjs'
export function effects(scene){
 function batch(texture,cap){
  const geo=new T.PlaneGeometry()
  const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
  material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#ifdef USE_INSTANCING_COLOR\n diffuseColor.a *= vColor.r;\n#endif')}
  const m=new T.InstancedMesh(geo,material,cap)
  m.frustumCulled=false;m.renderOrder=4;m.count=0;scene.add(m)
  m.setColorAt(0,new T.Color(1,1,1))
  return m
 }
 const drops=batch(beads,140),ripples=batch(rings,32),o=new T.Object3D(),p=new V(),q=new V(),col=new T.Color()
 const phases=['Gather','Slide','Hang','Fall','Splash']
 function mark(m,pt,w,h,alpha=1){
  if(w<=.0001)return
  o.position.copy(pt);o.scale.set(w,h,1);o.updateMatrix()
  m.setColorAt(m.count,col.setScalar(alpha))
  m.setMatrixAt(m.count++,o.matrix)
 }
 function draw(camera,paths,states,params,material,focus,xray=false){
  drops.material.depthTest=!xray
  drops.count=ripples.count=0
  const counts=[0,0,0,0,0]
  paths.forEach((path,i)=>{
   if(focus>=0&&focus!==i)return
   let {phase,progress:t,variation}=states[i]
   const {radius:r}=cycle(path,params,material,variation)
   const e=path.points.at(-1)
   counts[phase]++
   o.quaternion.copy(camera.quaternion)
   if(phase===4){
    p.set(e.x,path.landing+.35,e.z)
    o.rotation.set(-PI/2,0,0)
    mark(ripples,p,r*(.7+6*(1-(1-t)**2)),r*(.7+6*(1-(1-t)**2)),1-t*t)
    if(t<.39){
     o.quaternion.copy(camera.quaternion)
     let f=t/.39
     for(let a of [.3,2.7,4.7]){
      q.set(e.x+cos(a)*r*2.65*f,p.y+6*r*f*(1-f),e.z+sin(a)*r*2*f)
      mark(drops,q,r*.7*(1-f),r*(1-f))
     }
    }
    return
   }
   let size=r,stretch=1
   if(phase===0){
    p.copy(path.points[0]);size*=sqrt(t)
   }else if(phase===1){
    sample(path,t*t*(2-t),p);stretch=1+.08*sin(t*PI)
   }else{
    p.copy(e)
    if(phase===2){p.y-=1.32*r*t*t;stretch=1+.34*t*t}
    else {p.y-=Math.max(0,path.fall-.67*r)*t*t+1.32*r;stretch=1.34+.2*sin(PI*t)}
   }
   p.y+=size*.65
   mark(drops,p,2*size/sqrt(stretch),2*size*stretch)
  })
  for(let m of [drops,ripples]){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
  return counts.map((n,i)=>n?phases[i]+' '+n:'').filter(Boolean).join('  ·  ')
 }
 return draw
}
