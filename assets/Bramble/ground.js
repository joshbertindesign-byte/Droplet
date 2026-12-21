import * as T from 'three'
export function kit([land,bark,leaves]){
 const materials=['Grass','Bank','Slate','Crown'].map((name,i)=>{
 const c=document.createElement('canvas');c.width=c.height=512
 c.getContext('2d').drawImage(land.image,i%2*627+3,(i>>1)*627+3,621,621,0,0,512,512)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.MirroredRepeatWrapping
 return new T.MeshStandardMaterial({name,map,vertexColors:true,side:T.DoubleSide,roughness:1})
 })
 function ground(width,height,front,back,kind='dirt',worldX=0){
 const root=new T.Group(),grass=kind==='dirt',shade=kind==='cave'||kind==='rock'?.45:1
 // Split at the path and the turf line. UV lengths are measured in pixels.
 const buckets=new Map()
 function quad(m,pts,uv,colors){
 if(!buckets.has(m))buckets.set(m,{position:[],uv:[],color:[]})
 const b=buckets.get(m)
 for(let j of [0,1,2,0,2,3]){
 b.position.push(...pts[j]);b.uv.push(...uv[j]);b.color.push(...new T.Color(colors[j]).multiplyScalar(shade).toArray())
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
 let a=levels[b-1],v=levels[b],dirt=grass&&v<=h
 let ids=[[j,a],[j+1,a],[j+1,v],[j,v]]
 quad(dirt?1:2,ids.map(p=>point(...p)),ids.map(([i,y])=>[(i*L/n+(k%2?0:worldX))/245,1-y/(dirt?Math.max(h,100):200)]),[0xffffff,0xffffff,0xe7d5d0,0xe7d5d0])
 }}
 for(let [i,b] of buckets){
 let g=new T.BufferGeometry()
 for(let key in b)g.setAttribute(key,new T.Float32BufferAttribute(b[key],key==='uv'?2:3))
 g.computeVertexNormals();root.add(new T.Mesh(g,materials[i]))
 }
 return root
 }
return ground}
