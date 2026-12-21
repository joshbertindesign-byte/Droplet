import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function platforms(texture){
 texture.colorSpace=T.SRGBColorSpace
 const mat=new T.MeshStandardMaterial({map:texture,vertexColors:true,roughness:.88})
 function block(island,part){
 let pos=[],uv=[],colors=[]
 function face(pts,t,coords,shade=1){
 for(let j=2;j<pts.length;j++)for(let i of [0,j-1,j]){
 pos.push(...pts[i])
 const [u,v]=coords[i]
 uv.push(((t%2)*627+6+615*u)/1254,1-((t>1?592:6)+(t>1?655:572)*v)/1254)
 colors.push(shade,shade,shade)
 }}
 const left=part==='Left'||part==='Solo',right=part==='Right'||part==='Solo'
 let prev
 for(let x of [0,10,20,30,40]){
 let edge=Math.min(left?x:99,right?40-x:99)
 let d=island?29+2*Math.sin(x*Math.PI/20)-(edge===0?10:0):21-(edge===0?4:0)
 let h=island?(edge===0?13:edge===10?25:edge===20?30:edge===30?34:36)+(part==='MiddleB'?[0,-6,-9,-5,0][x/10]:part==='MiddleC'?[0,5,11,3,0][x/10]:part==='Middle'?[0,2,-3,4,0][x/10]:0):15
 let s=island?(edge===0?6:edge===10?3:0):0
 let X=x+(left&&x===0?s:right&&x===40?-s:0)
 // clockwise viewed along +X
 let ring=[[x,0,-d+3],[x,0,d-3],[x,-3,d],[x,-h*.62,d-(island?4:0)],[X,-h,d*(island?.38:.86)],[X,-h,-d*(island?.38:.86)],[x,-h*.62,-d+(island?4:0)],[x,-3,-d]]
 if(prev)for(let k=0;k<8;k++){
 let l=(k+1)%8,points=[prev[k],prev[l],ring[l],ring[k]]
 let t=island?(k===0?2:3):0
 let v=island?[0,0,.13,.61,1,1,.61,.13]:[0,0,.05,.22,.48,.48,.22,.05]
 let coords=points.map(([a,y,z],i)=>[(part==='MiddleB'?1-a/40:a/40),k===0?.5+z/60:k===4?(island?.81+z/72:.5+z/45):v[i===0||i===3?k:l]])
 face(points,t,coords,k===4?.64:1)
 }
 if((x===0&&left)||(x===40&&right)){
 let p=x===0?ring.slice().reverse():ring
 face(p,island?3:0,p.map(([a,y,z])=>[.5+z/(2*d),-y/h*(island?1:.5)]))
 }
 prev=ring
 }
 if(!island){
 for(let center of [...left?[11]:[],...right?[29]:[]]){
 let a=center-7,b=center+7
 let r=[[-20,.35],[20,.35],[22,-2],[22,-14],[19,-16],[-19,-16],[-22,-14],[-22,-2]]
 let line=x=>r.map(([z,y])=>[x,y,z])
 let A=line(a),B=line(b)
 for(let i=0;i<8;i++){
 let j=(i+1)%8
 let u=i===2||i===6?1:.17
 face([A[i],A[j],B[j],B[i]],1,[[0,0],[0,1],[u,1],[u,0]])
 }
 for(let p of [A.reverse(),B])face(p,1,p.map(([x,y,z])=>[.07+z/350,(1-y)/18]))
 }}
 let g=new T.BufferGeometry()
 for(let [name,list,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(name,new T.Float32BufferAttribute(list,n))
 g.computeVertexNormals()
 return g
 }
 const cache=new Map()
 function piece(style,part){
 let key=style+part
 if(!cache.has(key))cache.set(key,block(style==='island',part))
 const mesh=new T.Mesh(cache.get(key),mat);mesh.name=key;return mesh
 }
 function run(w,style='plank'){
 if(!(w>0&&Number.isFinite(w)))throw Error('Expected a positive width')
 let n=Math.max(1,Math.round(w/40)),arr=[]
 for(let i=0;i<n;i++){
 let part=n===1?'Solo':i===0?'Left':i===n-1?'Right':style==='island'?['Middle','MiddleB','MiddleC'][i%3]:'Middle'
 arr.push(piece(style,part).geometry.clone().translate(i*40,0,0))
 }
 return new T.Mesh(mergeGeometries(arr).scale(w/(40*n),1,1),mat)
 }
 return {piece,run}
}
