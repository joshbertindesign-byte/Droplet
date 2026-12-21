// World Y is up. Bake in a static object's oriented frame, with translation removed.
// No UVs, object names, helper curves, camera or vertex ordering needed.
import {Vector3 as V,Box3} from 'three'
export function random(seed){
 let state=seed>>>0
 return ()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
}
// Partition projected triangles into bins. An upward-facing sheet may have either winding.
function sampler(root,box){
 const bins=Array.from({length:32*32},()=>[])
 const cell=(a,axis)=>Math.min(31,Math.max(0,Math.floor(32*(a-box.min[axis])/(box.max[axis]-box.min[axis]))))
 let triangles=0
 root.traverseVisible(mesh=>{
  if(!mesh.isMesh||mesh.userData.dew===false)return
  const {index,attributes:{position:p}}=mesh.geometry
  const verts=Array.from({length:p.count},(_,i)=>new V().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld))
  const at=i=>verts[index?index.getX(i):i]
  for(let i=0;i<(index?.count??p.count);i+=3){
   const a=at(i),b=at(i+1),c=at(i+2),u=b.clone().sub(a),v=c.clone().sub(a)
   const d=u.x*v.z-u.z*v.x
   triangles++
   if(Math.abs(d)<1e-9)continue
   const t={a,u,v,d}
   for(let x=cell(Math.min(a.x,b.x,c.x),'x');x<=cell(Math.max(a.x,b.x,c.x),'x');x++)
    for(let z=cell(Math.min(a.z,b.z,c.z),'z');z<=cell(Math.max(a.z,b.z,c.z),'z');z++)bins[z*32+x].push(t)
  }
 })
 function height(x,z){
  let y=-Infinity
  for(const {a,u,v,d} of bins[cell(x,'x')+32*cell(z,'z')]){
   const s=((x-a.x)*v.z-(z-a.z)*v.x)/d,t=((z-a.z)*u.x-(x-a.x)*u.z)/d
   if(s>=-1e-7&&t>=-1e-7&&s+t<=1.0000001)y=Math.max(y,a.y+s*u.y+t*v.y)
  }
  return y
 }
 return {height,triangles}
}
export function bake(root,{resolution=104,floor=0}={}){
 root.updateWorldMatrix(true,true)
 const box=new Box3().setFromObject(root,true),size=box.getSize(new V()),span=Math.max(size.x,size.z)
 if(!(span>0&&size.x>0&&size.z>0))throw Error('Mesh needs a surface exposed to rain')
 const {height,triangles}=sampler(root,box),step=span/resolution
 const W=Math.ceil(size.x/step)+4,H=Math.ceil(size.z/step)+4
 const nodes=[],grid=Array(W*H),dirs=[]
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(a||b)dirs.push([a+b*W,a,b,Math.hypot(a,b)])
 for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){
  const x=box.min.x+(i-1.5)*step,z=box.min.z+(j-1.5)*step,y=height(x,z)
  if(y>floor+.025*span){
   const id=i+j*W,n={id,p:new V(x,y,z),dist:Infinity,area:0,exit:null}
   nodes.push(n);grid[id]=n
  }
 }
 // Reverse flood from free edges. Every link goes downhill or across a genuinely level area.
 // Uniform grid distance also gives a shortest outlet direction for horizontal wood.
 let queue=[]
 const eps=span*1e-7
 for(const n of nodes){
  for(const [off,a,b,len] of dirs){
   const m=grid[n.id+off],p=n.p
   if(m&&m.p.y>p.y-3*step*len)continue
   const q=new V(p.x+a*step,0,p.z+b*step)
   const hit=height(q.x,q.z)
   const landing=Math.max(floor,hit)
   if(p.y-landing<.058*span)continue
   if(n.exit&&n.exit.cost<=landing+.001*len)continue
   // Locate the last supported point and stop just outside the silhouette.
   let lo=0,hi=1
   for(let k=0;k<9;k++){
    const f=(lo+hi)/2
    if(height(p.x+a*f*step,p.z+b*f*step)>p.y-step*2.8)lo=f
    else hi=f
   }
   const edge=p.clone().lerp(q,lo)
   edge.y=height(edge.x,edge.z)
   if(edge.y>p.y+eps||edge.y-landing<step*2)continue
   q.y=edge.y
   n.exit={edge,q,landing,cost:landing+.001*len}
  }
  if(n.exit){n.dist=0;queue.push(n)}
 }
 for(let i=0;i<queue.length;i++){
  const n=queue[i]
  for(const [off,a,b,len] of dirs){
   const m=grid[n.id+off]
   if(!m||m.dist!==Infinity)continue
   const dh=m.p.y-n.p.y
   if(dh < -eps||dh>step*len*3)continue
   const mid=height(n.p.x+a*step*.5,n.p.z+b*step*.5)
   if(mid<n.p.y-step*.12||mid>m.p.y+step*.12)continue
   m.dist=n.dist+1;queue.push(m)
  }
 }
 const candidates=queue.filter(n=>n.dist>=3)
 function generate(seed=1,limit=14){
  const rand=random(seed),out=[]
  const ranking=candidates.map(n=>[n,rand()*.88+n.dist*.012+.48*(n.p.y-box.min.y)/size.y]).sort((a,b)=>b[1]-a[1])
  for(const [start] of ranking){
   if(out.length===limit)break
   if(out.some(v=>v.points[0].distanceTo(start.p)<span*.081))continue
   const points=[start.p.clone()]
   let n=start,dirX=0,dirZ=0
   while(n.dist>0&&points.length<resolution*2){
    let best=-Infinity,choice
    for(const [off,a,b,len] of dirs){
     const m=grid[n.id+off]
     if(!m||!Number.isFinite(m.dist))continue
     const dy=n.p.y-m.p.y
     if(dy < -eps||dy>3*step*len||m.dist>=n.dist&&dy<step*.025)continue
     const slope=dy/(step*len)
     const score=Math.min(slope,2)*2+.28*(n.dist-m.dist)/len+.36*(dirX*a+dirZ*b)/len+rand()*.065
     if(score<=best)continue
     const h=height(n.p.x+a*step*.5,n.p.z+b*step*.5)
     if(h<m.p.y-.12*step||h>n.p.y+.12*step)continue
     best=score;choice={m,a,b,len}
    }
    if(!choice)break
    const {m,a,b,len}=choice
    n=m;dirX=a/len;dirZ=b/len;points.push(m.p.clone())
   }
   if(!n.exit)continue
   const {edge,q,landing}=n.exit
   if(out.some(v=>v.points.at(-1).distanceTo(q)<span*.064))continue
   // Round the grid turns only when the rounded point remains supported and downhill.
   for(let j=1;j<points.length-1;j++){
    const p=points[j].clone().multiplyScalar(2).add(points[j-1]).add(points[j+1]).multiplyScalar(.25)
    p.y=height(p.x,p.z)
    if(p.y<=points[j-1].y+eps&&p.y>=points[j+1].y-eps&&Math.abs(p.y-points[j].y)<step)points[j]=p
   }
   if(edge.distanceTo(points.at(-1))>eps)points.push(edge.clone())
   if(q.distanceTo(points.at(-1))>eps)points.push(q.clone())
   const lengths=[0]
   for(let j=1;j<points.length;j++)lengths.push(lengths[j-1]+points[j].distanceTo(points[j-1]))
   const length=lengths.at(-1)
   if(length<span*.048)continue
   out.push({points,lengths,length,landing,fall:q.y-landing,grade:Math.max(0,(start.p.y-q.y)/length)})
  }
  return out
 }
 return {generate,step,triangles,samples:nodes.length,reachable:candidates.length,span,height}
}
export function sample(route,t,p=new V()){
 const d=Math.min(1,Math.max(0,t))*route.length
 let j=1
 while(j<route.lengths.length-1&&d>route.lengths[j])j++
 const a=route.lengths[j-1],b=route.lengths[j]
 return p.copy(route.points[j-1]).lerp(route.points[j],(d-a)/(b-a))
}
export const presets={
 leaf:{hold:.9,drag:.8,size:1}, shell:{hold:1.12,drag:1.18,size:.89},
 fungus:{hold:.77,drag:.9,size:.95},stone:{hold:1.3,drag:1.22,size:.82}, timber:{hold:1.18,drag:1.45,size:.8}
}
export function cycle(route,params,material,variant=1){
 const m=presets[material],g=650*params.gravity,h=params.adhesion*m.hold
 const grow=1.7*variant/params.rate*(.6+.4*h)
 const slide=Math.sqrt(2*route.length/(g*(.078+route.grade)))*m.drag*(.67+.63*h)
 const hang=(.12+.79*h)*variant/Math.sqrt(params.gravity)
 const fall=Math.sqrt(2*route.fall/g)
 const durations=[grow,slide,hang,fall,.78]
 return {durations,total:durations.reduce((a,b)=>a+b),radius:params.size*m.size*variant}
}

// State is separate from the immutable baked routes, so clones can have different phases.
export function spawn(paths,seed=37){
 const rand=random(seed+1)
 return paths.map((_,i)=>({phase:[1,0,2,1,3,0,1,2][i%8],progress:.18+.62*rand(),variation:.78+.36*rand()}))
}
export function simulate(paths,states,params,material,seconds){
 for(let [i,s] of states.entries()){
  const {durations}=cycle(paths[i],params,material,s.variation)
  let left=seconds
  while(left>0){
   const remaining=(1-s.progress)*durations[s.phase]
   if(left<remaining){s.progress+=left/durations[s.phase];break}
   left-=remaining;s.phase=(s.phase+1)%5;s.progress=0
  }
 }
}
// Read this demo's exported JSON. Keep all scene distances in the same units.
export function restore(data){
 if(data.version!==1)throw Error('Unsupported dew path version')
 const paths=data.paths.map(({points:xyz,landing})=>{
  const points=xyz.map(a=>new V(...a)),lengths=[0]
  for(let j=1;j<points.length;j++)lengths.push(lengths[j-1]+points[j].distanceTo(points[j-1]))
  const length=lengths.at(-1)
  return {points,landing,length,lengths,fall:points.at(-1).y-landing,grade:Math.max(0,(points[0].y-points.at(-1).y)/length)}
 })
 return {paths,states:spawn(paths,data.seed),params:{...data.settings},material:data.material}
}
