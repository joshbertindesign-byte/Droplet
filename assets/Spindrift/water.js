import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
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
})
const rings=paint(192,192,g=>{
 for(let [radius,a,b,c,w] of [[81,0,tau,'#167898aa',9],[82,0,tau,'#9bfff2',4],[84,.6,2.6,'white',6],[69,3.7,5.5,'#e7ffff',5]]){
 g.beginPath();g.arc(96,96,radius,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke()}
})
const pools=[0,1,2].map(k=>paint(512,256,(g,oval,grad)=>{
 const edge=(scale,dy,col)=>{
  g.beginPath()
  for(let j=0;j<=160;j++){
   let a=tau*j/160,f=scale*(.88+.072*sin(4*a+k)+.068*sin(7*a+2*k)+.029*sin(15*a+.5)+.023*cos(22*a+k))
   g.lineTo(256+227*cos(a)*f,125+dy+103*sin(a)*f)
  }g.closePath();g.fillStyle=col;g.fill()
 }
 edge(1.08,6,'#0037427a');edge(1.04,3,'#267560cd');edge(1,0,'#93d8a3');edge(.988,0,'#095951')
 edge(.984,5,grad(0,30,0,221,'#084354','#0d6c80','#217d96','#51c1c4','#1597aa','#0f8696'))
 g.save();g.clip()
 for(let j=0;j<33;j++){
  let x=26+(j*93)%467,y=44+sin(j*6.1)*22
  g.fillStyle='#073f5188';g.beginPath();g.moveTo(x-18,0);g.lineTo(x+10,0);g.lineTo(x+30*cos(j),y+55+37*cos(j*7));g.fill()
 }
 for(let j=0;j<54;j++)oval(35+(j*97)%457,51+(j*37)%165,3+18*(1+cos(j)),1.6+j%3,['#efffff9a','#198aa870','#a0ffeb9a'][j%3])
 g.restore()
}))
const flow=paint(128,256,(g,oval,grad)=>{
 g.fillStyle=grad(0,0,128,0,'#214b7699','#55c1d6','#199fc8','#47bdd1','#179fc6','#71d4db','#103c5699');g.fillRect(0,0,128,256)
 for(let j=0;j<27;j++)for(let k=-1;k<=1;k++)oval(8+j*31%112,j*139%256+k*256,1+j%4,5+(j*13)%31,j%3?'#b8ffef8e':'#ffffffdb')
})
flow.wrapT=T.RepeatWrapping
const base=map=>new T.MeshBasicMaterial({map,transparent:true,side:2,depthWrite:false,forceSinglePass:true})
const waterMat=base(flow),poolMats=pools.map(base)
const quad=new T.PlaneGeometry()
const flat=quad.clone().rotateX(-PI/2)
const tmp=new T.Object3D()
export function rainGarden(){
 const root=new T.Group(),ribbons=[],beds=[[],[],[]],jobs=[]
 const drops=new T.InstancedMesh(quad,base(beads),384),ripples=new T.InstancedMesh(flat,base(rings),128)
 for(let o of [drops,ripples]){o.count=0;o.frustumCulled=false;o.renderOrder=5;root.add(o)}
 function stamp(o,x,y,z,w,h,angle=0){
  tmp.position.set(x,y,z);tmp.rotation.set(0,0,angle);tmp.scale.set(w,o===drops?h:1,o===drops?1:h)
  tmp.updateMatrix();o.setMatrixAt(o.count++,tmp.matrix)
 }
 const bead=(x,y,z,r,f=1)=>stamp(drops,x,y,z,2*r/sqrt(f),2*r*f)
 function splash(x,y,z,t,s){
  if(t<0||t>=1)return
  const size=(.25+sqrt(t))*s
  if(t<.83)stamp(ripples,x,y+1.5,z,size,size)
  if(t>.26&&t<.93)stamp(ripples,x,y+1.7,z,(t-.26)*s,(t-.26)*s)
  if(t<.33)for(let j=0;j<4;j++){
   const v=t*3
   bead(x+cos(j*2.4)*s*.31*v,y+v*(1-v)*s*(.64+.17*j),z+sin(j*2.4)*s*.19*v,s*.062*(1-v),1.28)
  }
 }
 function pool(x,y,z,w,d,k=0){
  beds[k].push(flat.clone().scale(w,1,d).translate(x,y+1,z))
  jobs.push(t=>splash(x+w*.16,y+1,z,(t/3.6+x*.02+80)%1,min(45,d*.52)))
 }
 function stream(points){
  const dense=[points[0]]
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(a[2]-b[2],a[0]-b[0])/10)
   for(let j=1;j<=max(n,1);j++){
    let v=j/max(n,1),q=a.map((e,h)=>e+(b[h]-e)*v)
    if(q[2]<72&&abs(b[1]-a[1])<2){q[0]+=sin(v*PI)*sin(i*7)*q[3]*.25;q[3]*=1+.17*sin(v*PI*2)}
    dense.push(q)
   }
  }
  points=dense
  const p=[],uv=[],ids=[]
  let travel=0
  for(let j=0;j<points.length;j++){
   let [x,y,z,w]=points[j]
   if(j)travel+=new V(x,y,z).distanceTo(new V(...points[j-1]))
   for(let side of [-1,1]){
    const left=points[max(0,j-1)],right=points[min(j+1,points.length-1)]
    const dx=right[0]-left[0],dz=right[2]-left[2],length=Math.hypot(dx,dz)
    const bend=z<70&&abs(left[1]-right[1])<3&&length>.001
    const flip=dz<0?-1:1
    p.push(x+side*w*.5*(bend?flip*dz/length:1),y,z-(bend?side*flip*w*.5*dx/length:0))
    uv.push(side>0?1:0,-travel/92)
   }
   let a=2*j
   if(j)ids.push(a-2,a-1,a,a,a-1,a+1)
  }
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);ribbons.push(g)
 }
 function track(points,ground,r,phase,period=4){
  const a=points.at(-1),height=a.y-ground
  if(height<14||abs(a.x)>760)return
  const path=new T.CatmullRomCurve3(points),q=new V(),flight=sqrt(2*height/970),start=period-flight-.54
  jobs.push(time=>{
   let t=(time+phase*period)%period
   let v=min(1,t/(start*.82)),s=r*(.63+.37*min(1,t/start))
   path.getPoint(v*v,q)
   if(t<start)bead(q.x,q.y-s*max(0,(v-.93)*12),q.z,s,1+.25*v)
   else if(t<start+flight){let f=(t-start)/flight;bead(a.x,a.y-height*f*f,a.z,r,1.53-.31*f)}
   else splash(a.x,ground+1,a.z,(t-start-flight)/.54,r*5.2)
   if(t>start*.58&&t<start+.15){path.getPoint(.22+.61*(t-start*.58)/(start*.42+.15),q);bead(q.x,q.y,q.z,r*.37)}
  })
 }
 function receive(mesh,key,floor){
  mesh.updateMatrixWorld()
  if(!mesh.geometry)mesh=mesh.getObjectByProperty("isMesh",true)
  if(!mesh)return
  const geo=mesh.geometry,p=geo.attributes.position
  const point=id=>new V().fromBufferAttribute(p,id).applyMatrix4(mesh.matrixWorld)
  const phase=abs(sin(mesh.position.x*.011))
  // Walk the center crease of the actual indexed leaf patches, from crest to lip.
  if(['cascade','fourleaf','parasol','clover'].includes(key)){
   let u=geo.attributes.uv,edges=[]
   for(let j=0;j<u.count;j++)if(u.getX(j)<.21&&abs(u.getY(j)-(1-410/1024))<.001&&u.getX(j)<.01)edges.push(j)
   for(let [k,id] of edges.slice(0,key==='fourleaf'?4:3).entries()){
    let stride=1;while(u.getX(id+stride)>u.getX(id+stride-1))stride++
    let route=[]
    for(let j=id+(stride>>1);j<p.count&&u.getX(j)<.21;j+=stride){
     let a=point(j);a.y+=3;a.z+=4;route.push(a)
     if(u.getY(j)>.99)break
    }
    if(route.length<3)continue
    let top=route.reduce((m,v,j)=>v.y>route[m].y?j:m,0)
    route=route.slice(top)
    if(route.length<2)continue
    const tip=route.at(-1)
    if(tip.z>70)continue
    track(route,floor(tip.x),k===1?9:7,(phase+k*.37)%1,3.3+.63*k)
    let a=point(id+stride*(top+1)+1)
    jobs.push(()=>bead(a.x,a.y+4,a.z+3,3.6))
   }
  }else if(key==='trailingVine'){
   const a=new V(-9,-163,21).applyMatrix4(mesh.matrixWorld)
   track([new V(0,0,4).applyMatrix4(mesh.matrixWorld),new V(5,-77,14).applyMatrix4(mesh.matrixWorld),a],floor(a.x),5,phase,3.2+phase)
  }else if(key==='toadstool'||key==='daisy'||key==='stal'){
   let bounds=new T.Box3().setFromObject(mesh)
   let end=point(0)
   for(let j=1;j<p.count;j++){let a=point(j);if(key==='toadstool'?a.z>end.z:key==='stal'?a.y<end.y:a.y>bounds.max.y-201&&a.y<end.y)end=a}
   if(key==='daisy'){
    end=new V(86,291,0).applyMatrix4(mesh.matrixWorld)
    for(let j=0;j<p.count;j++){let a=point(j);if(a.y<end.y&&a.y>new V(0,169,0).applyMatrix4(mesh.matrixWorld).y)end=a}
   }
   const b=end.clone();b.y+=key==='toadstool'?24:9
   if(key==='toadstool')b.z-=13
   track([b,end],floor(end.x),5.6,phase,4.4)
  }
 }
 function spill(x,y,z,width){
   jobs.push(t=>{
    for(let j=0;j<6;j++){
     let f=(t*1.32+j*.317)%1
     bead(x+cos(j*6.6)*width*(.25+.44*f)+3*f,y-3-190*f*f,z+8+9*f,width*.086*(1-f*.54),1+f*1.7)
    }
   })
  }
 function finish(){
  for(let [k,list] of [...beds,ribbons].entries())if(list.length){
   let o=new T.Mesh(mergeGeometries(list),k===3?waterMat:poolMats[k]);o.renderOrder=k===3?3:1;root.add(o)
  }
 }
 return {root,receive,pool,stream,track,finish,spill,
 mist(x,y,z,width){jobs.push(t=>{for(let j=0;j<6;j++){let f=(t*1.9+j*.31)%1;bead(x+width*.68*cos(3*j)*f,y+width*(.13+f*(1-f)*1.9),z+2,width*.15*(1-f)+.55)}})},
 update(time){
  flow.offset.y=time*.94
  drops.count=ripples.count=0
  for(let job of jobs)job(time)
  for(let o of [drops,ripples])o.instanceMatrix.needsUpdate=true
 },
 dispose(){root.children.forEach(o=>{if(o.isInstancedMesh){o.dispose();o.material.dispose()}else o.geometry.dispose()})}}
}
