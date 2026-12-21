import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {PI,sin,cos}=Math,V=T.Vector3
export function makeTree(bark,atlas,id,mid){
 const root=new T.Group(),wood=[]
 root.name='RainwoodDepth'
 bark.colorSpace=atlas.colorSpace=T.SRGBColorSpace
 // Transport a radial frame along each spline. The fourth coordinate is radius.
 function limb(points,n=mid?4:6,steps=mid?3:6){
 const spline=new T.CatmullRomCurve3(points.map(([x,y,z])=>new V(x,y,z)))
 const radii=new T.CatmullRomCurve3(points.map((p,i)=>new V(i,p[3],0)),false,'catmullrom')
 const pos=[],uv=[],colors=[],idx=[]
 let u=new V(0,0,-1)
 for(let i=0;i<=steps;i++){
 const t=i/steps,c=spline.getPoint(t),d=spline.getTangent(t)
 u.addScaledVector(d,-u.dot(d)).normalize()
 const v=new V().crossVectors(d,u),r=Math.max(.05,radii.getPoint(t).y)
 for(let j=0;j<=n;j++){
 let a=2*PI*j/n+.54*t,rr=r*(1+.085*sin(5*a-4*t)+.052*cos(3*a+6*t))
 let p=c.clone().addScaledVector(u,rr*cos(a)).addScaledVector(v,rr*sin(a))
 p.y=Math.max(0,p.y)
 pos.push(...p.toArray());uv.push(j/n,t)
 let m=.51+.49*Math.min(1,p.y/15)*Math.min(1,Math.max(.26,(145-p.y)/70))
 colors.push(m,m*.96,m)
 let b=i*(n+1)+j
 if(i*j)idx.push(b-n-2,b-n-1,b,b-n-2,b,b-1)
 }
 }
 for(let j=1;j<n-1;j++){let b=steps*(n+1);idx.push(0,j+1,j,b,b+j,b+j+1)}
 let g=new T.BufferGeometry()
 for(let [key,a,k] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(a,k))
 g.setIndex(idx);g.computeVertexNormals();wood.push(g)
 }
 const willow=id===1,pine=id===2
 const axis=pine?[[0,0,0,19],[-3,26,1,10],[4,102,4,8],[0,174,-4,6],[10,243,0,1]]:willow?[[0,0,0,25],[9,24,-6,14],[20,56,-15,12],[13,82,-8,14],[-9,114,11,11],[-16,160,9,4]]:[[0,0,0,29],[-8,26,4,18],[-4,48,11,14],[11,83,0,17],[8,112,-12,14],[-13,144,-4,12],[0,177,3,4]]
 limb(axis,mid?6:10,mid?7:14)
 for(let j=0;j<7;j++){
 let a=j*2.4,r=(pine?24:36)+8*sin(3*j)
 const p=(t,y,w)=>[t*r*sin(a+t*.4),y,t*r*cos(a+t*.4),w]
 if(!mid||j%2===0)limb([p(.12,23,8),p(.55,8,7),p(1,0,.35)],mid?3:5,mid?2:4)
 if(!pine){
 let l=willow?2:1.65
 limb([willow?[12,78,-8,8]:[10,79,0,10],p(.68,102,7),p(l,willow?141:123+12*sin(j),5),p(l+.24,willow?136:151,1)])
 }}
 const trunk=new T.Mesh(mergeGeometries(wood),new T.MeshStandardMaterial({map:bark,color:pine?0x967973:willow?0xe4a681:0xd6a079,vertexColors:true}))
 trunk.name='Wood';root.add(trunk)
 const leaves=[]
 function row(k,count,cx,y,cz,r,w,h,tilt,shade,phase){
 for(let j=0;j<count;j++){
 let a=phase+2*PI*j/count,b=sin(a*4+phase),g=new T.PlaneGeometry(w,h*(1+.09*b),mid?2:4,mid?2:3)
 let u=g.attributes.uv,p=g.attributes.position,c=[]
 for(let i=0;i<p.count;i++){
 let x=u.getX(i),v=u.getY(i),f=Math.min(1,shade*(.53+.47*v)*(1+.13*b))
 p.setZ(i,w*.14*sin(PI*x))
 u.setXY(i,((k%2)+.013+.974*(j%2?1-x:x))/2,1-((k>>1)+.012+.976*(1-v))/2)
 c.push(f,f,Math.min(1,f+.045))
 }
 g.rotateZ(.13*b);g.rotateX(-tilt);g.rotateY(a);g.translate(cx+r*sin(a),y+6*b,cz+r*cos(a))
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();leaves.push(g)
 }}
 let n=mid?5:8
 if(pine){
 for(let i=0;i<4;i++)row(2,n,3+i,101+41*i,0,35-8*i,119-i*17,123-i*14,.38,.69+i*.1,i*.83)
 }else if(willow){
 row(1,n+2,-4,102,3,71,81,136,.48,.82,0)
 row(3,n,-6,148,4,55,132,92,.56,.87,.38)
 row(3,5,-16,175,10,15,100,76,.76,1,1)
 }else{
 row(0,n,4,132,-3,66,113,94,.23,.66,.6)
 row(0,n,-6,163,5,53,121,101,.52,.91,.1)
 row(0,5,-15,194,2,19,114,84,.73,1,.4)
 }
 const foliage=new T.Mesh(mergeGeometries(leaves),new T.MeshBasicMaterial({map:atlas,vertexColors:true,side:T.DoubleSide,alphaTest:.42}))
 foliage.name='Foliage';root.add(foliage);return root
}
