import * as T from 'three'
import {makeTree} from './tree.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function kit([land,bark,leaves]){
 const materials=['Grass','Bank','Slate','Crown'].map((name,i)=>{
 const c=document.createElement('canvas');c.width=c.height=512
 c.getContext('2d').drawImage(land.image,i%2*627+3,(i>>1)*627+3,621,621,0,0,512,512)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping
 return new T.MeshStandardMaterial({name,map,vertexColors:true,side:T.DoubleSide,roughness:1})
 })
 function ground(width,height,front,back,kind='dirt',worldX=0,worldTop=0){
 const root=new T.Group(),grass=kind==='dirt',shade=kind==='cave'||kind==='rock'?.45:1
 // Split at the path and the turf line. UV lengths are measured in pixels.
 const buckets=new Map()
 function quad(m,pts,uv,colors,bankHeight){
 if(!buckets.has(m))buckets.set(m,{position:[],uv:[],color:[]})
 const b=buckets.get(m)
 for(let j of [0,1,2,0,2,3]){
 b.position.push(...pts[j]);b.uv.push(...uv[j]);b.color.push(...new T.Color(colors[j]).multiplyScalar(shade).toArray())
 if (bankHeight !== undefined) {
   b.bankLayer ??= []
   b.bankLayer.push(-pts[j][1], bankHeight)
 }
 }}
 let zs=[-back,-Math.min(34,back),-16,0,Math.min(front,17),front].filter((v,j,a)=>j===0||v>a[j-1])
 const tone=z=>Math.abs(z)<=17&&grass?0xffce83:z< -60?0x62adac:0xffffff
 const corners=[[0,front],[width,front],[width,-back],[0,-back]]
 for(let j=1;j<zs.length;j++){
 let pts=[[0,zs[j]],[width,zs[j]],[width,zs[j-1]],[0,zs[j-1]]]
 quad(grass?0:2,pts.map(([x,z])=>[x,0,z]),pts.map(([x,z])=>[(x+worldX)/220,z/220]),pts.map(p=>tone(p[1])))
 }
 let bottom=corners.map(([x,z])=>[x,-height,z])
 quad(2,bottom.reverse(),bottom.map(([x,y,z])=>[x/200,z/200]),Array(4).fill(0x787898))
 for(let k=0;k<4;k++){
 let [x,z]=corners[k],[X,Z]=corners[(k+1)%4],L=Math.hypot(X-x,Z-z)
 const n=Math.ceil(L/64),h=Math.min(height,205)
 const levels=[0,.14*h,.46*h,h,...height>h?[height]:[]]
 function point(j,v){
 let t=j/n,p=j&&j<n&&v>0&&v<h?(v===levels[1]?5:-3)*(1+.5*Math.sin(7*j)):0
 return [x+t*(X-x)-(Z-z)*p/L,-v,z+t*(Z-z)+(X-x)*p/L]
 }
 for(let j=0;j<n;j++)for(let b=1;b<levels.length;b++){
 let a=levels[b-1],v=levels[b]
 let ids=[[j,a],[j+1,a],[j+1,v],[j,v]]
 const pts=ids.map(p=>point(...p))
 // Exposed slate keeps its paint phase across neighbouring cliff pieces and steps.
 const uv=pts.map(([px,py,pz])=>[(k%2?pz:px+worldX)/245,grass?1+py/Math.max(h,100):1+(py-worldTop)/200])
 quad(grass?1:2,pts,uv,Array(4).fill(0xffffff),grass?h:undefined)
 }}
 for(let [i,b] of buckets){
 let g=new T.BufferGeometry()
 for(let key in b)g.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'||key==='bankLayer'?2:3))
 g.computeVertexNormals();root.add(new T.Mesh(g,materials[i]))
 }
 return root
 }
 function cluster(items,i){
 let gs=items.map(([x,y,z,w,h,d,a=0])=>{
 let g=new T.SphereGeometry(1,8,5).toNonIndexed(),p=g.attributes.position,c=[]
 for(let j=0;j<p.count;j++){
 const Y=p.getY(j),r=1+.1*Math.sin(4*p.getX(j)+3*Y+5*p.getZ(j))
 p.setXYZ(j,p.getX(j)*r,Y,p.getZ(j)*r)
 let f=.65+.32*Y;c.push(f,f,f+.025)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.scale(w,h,d);g.rotateZ(a);g.translate(x,y,z);g.computeVertexNormals();return g
 })
 return new T.Mesh(mergeGeometries(gs),materials[i])
 }
 const tree=makeTree(bark,leaves)
 const core=cluster([[-48,140,0,47,31,45,-.18],[48,149,0,44,32,44,.25],[0,174,0,54,40,54]],3)
 core.name='Canopy';tree.add(core)
 function shrub(){
 const out=new T.Group()
 for(let j=0;j<5;j++){
 let card=tree.children[1].clone();card.position.set(15*Math.sin(j*2),13+4*(j%2),12*Math.cos(j*2))
 card.rotation.set(-.28,.7*Math.sin(j*2),.34*Math.cos(j));card.scale.setScalar(.34);card.geometry=card.geometry.clone();let c=card.geometry.attributes.color;for(let v=0;v<c.array.length;v++)c.array[v]=Math.min(1,c.array[v]*2);out.add(card)
 }
 return out
 }
 const bank=cluster([[0,23,0,61,32,40,.23],[48,11,8,29,21,26],[-44,10,22,27,19,21]],2)
 const stack=cluster([[0,57,0,52,86,53,-.26],[52,29,5,35,54,41,-.45],[-29,25,10,46,44,40]],2)
 stack.add(cluster([[21,133,0,37,17,39,-.19],[67,77,4,21,9,23]],0))
 return {ground,tree,bank,stack,shrub:shrub(),surfaceMaterial:kind=>materials[kind==='dirt'?0:2]}
}
