import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {PI,sin,cos}=Math,V=T.Vector3
export function makeTree(bark,atlas){
 const root=new T.Group(),wood=[]
 root.name='RainwoodDepth'
 bark.colorSpace=atlas.colorSpace=T.SRGBColorSpace
 // Transport a radial frame along each spline. The fourth coordinate is radius.
 function limb(points,n=5,steps=5){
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
 limb([[0,0,0,29],[-4,14,1,21],[-7,37,4,15],[6,64,0,17],[7,84,-3,15],[-9,108,0,12],[-13,135,3,9],[3,156,1,7],[7,186,-4,3],[13,207,0,.3]],10,14)
 for(let i=0;i<8;i++){
 let a=i*.785+.26,L=46+9*sin(i*4)
 function pt(r,y,w,h){return [-4+r*sin(a+h),y,1+r*cos(a+h),w]}
 limb([[-7+3*sin(a),38+5*sin(i),4+3*cos(a),6],pt(15,17,10,.21),pt(27,7,7.7,.12),pt(L*.85,3,4,-.04),pt(L,0,.1,.06)],5,4)
 }
 const arms=[
 [[5,58,0,11],[22,81,4,10],[49,89,5,7],[63,110,0,5],[80,128,-7,.5]],
 [[44,88,5,5],[49,105,16,4],[45,130,21,.2]],
 [[6,66,0,7],[-17,92,6,9],[-42,98,12,7],[-58,119,17,5],[-79,132,20,.5]],
 [[-37,97,11,5],[-36,112,18,3],[-48,135,25,.1]],
 [[-9,111,1,9],[12,131,0,8],[42,141,-6,6],[51,163,-4,4],[69,179,0,.4]],
 [[-12,126,3,7],[-37,145,-8,6],[-52,164,-14,3],[-60,188,-18,.2]],
 [[-10,135,1,6],[-8,155,23,5],[-25,175,30,.2]],
 [[3,153,1,5],[29,175,-8,4],[34,197,-12,.3]]
 ]
 for(let s of [-1,1]){
 arms.push([[6,64,0,7],[2,85,22*s,8],[-8,94,43*s,6],[2,123,54*s,2],[9,131,58*s,.1]],
 [[-10,118,0,8],[8,134,27*s,6],[21,151,44*s,4],[11,169,39*s,.2]],
 [[0,88,27*s,5],[-21,103,36*s,4],[-38,123,47*s,.2]])
 }
 arms.forEach(a=>limb(a))
 const trunk=new T.Mesh(mergeGeometries(wood),new T.MeshStandardMaterial({map:bark,vertexColors:true,roughness:.89}))
 trunk.name='Bark';root.add(trunk)
 let mat=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide,alphaTest:.43,vertexColors:true})
 const regions=[[630,26,1252,573],[2,638,608,1224],[624,784,1252,1077]]
 function card(k,x,y,z,w,h,angle,shade=1,mirror=false){
 const [l,t,r,b]=regions[k],g=new T.PlaneGeometry(w,h,2,2),uv=g.attributes.uv,p=g.attributes.position,colors=[]
 for(let i=0;i<uv.count;i++){
 const a=uv.getX(i),v=uv.getY(i)
 uv.setXY(i,(l+(mirror?1-a:a)*(r-l))/1254,1-(b-v*(b-t))/1254)
 p.setZ(i,w*.105*sin(a*PI)*sin(v*PI))
 let f=shade*(.6+.4*v)
 colors.push(f,f,Math.min(1,f+.09))
 }
 g.rotateZ(angle);g.rotateX(y>180?-.63:y<15?-.3:.22*sin(x));g.rotateY(.72*sin(x*1.6+z));g.computeVertexNormals();g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const leaf=new T.Mesh(g,mat);leaf.position.set(x*1.1,y,z);leaf.name='Spray_'+root.children.length;leaf.userData.billboard=true;root.add(leaf)
 }
 // Inner shade, radial lower boughs, high tier and sun-facing tips
 card(0,-5,143,-4,136,117,-.18,.38)
 for(let i=0;i<8;i++){
 let a=i*PI/4,x=65*cos(a),z=62*sin(a)
 card(0,x,135+10*sin(i*3.4),z,92,76,-.31+.24*cos(i*5),.52+.16*cos(i),i%3===0)
 }
 for(let i=0;i<6;i++){
 let a=i*PI/3+.17
 card(0,45*cos(a),171+9*sin(i*4),44*sin(a),104,86,-.23+.37*sin(i*5),.88,i%2===1)
 }
 card(0,9,204,-3,119,94,-.05,1)
 card(1,-69,111,28,89,101,.25,.96)
 card(1,73,133,22,79,75,-.14,.89,true)
 card(0,79,155,-3,68,55,-.36,.83)
 card(2,9,133,74,87,42,-.25,.9)
 card(1,-12,119,-69,88,78,-.12,.94)
 card(2,48,167,47,71,36,.09)
 card(2,-43,174,-44,71,35,.16)
 for(let i=0;i<6;i++)card(0,29*cos(i*PI/3),9,29*sin(i*PI/3),32,20,.1,.8,i%2===1)
 return root
}
