import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import woodURL from './bark.webp'
import village from './paint.webp'
window.ready=(async()=>{
const [bark,house]=await Promise.all([woodURL,village].map(async url=>(await new T.TextureLoader().loadAsync(url)).image))
const {sin,cos,PI:P,abs,max,min}=Math,tau=2*P
let seed=3081,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),r=(a,b)=>a+(b-a)*rand()
const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=1024
const atlas=canvas.getContext('2d'),tiles={}
function tile(id,x,y,w,h,draw){
 let a=document.createElement('canvas');a.width=w;a.height=h
 let c=a.getContext('2d')
 function fill(...cols){let g=c.createLinearGradient(0,0,0,h);cols.forEach((v,i)=>g.addColorStop(i/max(1,cols.length-1),v));c.fillStyle=g;c.fillRect(0,0,w,h)}
 function line(col,width,...path){c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(...path.shift());for(let p of path)p.length===2?c.lineTo(...p):c.quadraticCurveTo(...p);c.stroke()}
 function dot(x,y,W,H,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,W,H,0,0,tau);c.fill()}
 draw(c,w,h,fill,line,dot)
 for(let i=0;i<w*h/35;i++){c.fillStyle=rand()<.5?'#fff8ba10':'#3c14200e';c.fillRect(rand()*w,rand()*h,r(1,4),r(1,2))}
 // Extend all edges into six pixels of gutter.
 for(let i of [-1,0,1])for(let j of [-1,0,1]){
 const region=(i,n)=>i===0?[0,n,6,n-12]:[i>0?n-1:0,1,i>0?n-6:0,6]
 let [a0,b0,a1,b1]=region(i,w),[c0,d0,c1,d1]=region(j,h)
 atlas.drawImage(a,a0,c0,b0,d0,x+a1,y+c1,b1,d1)
 }
 tiles[id]=[x+6,y+6,w-12,h-12]
}
tile('leaf',0,0,320,416,(c,w,h,fill,line,dot)=>{
 fill('#cee440','#75b42a','#329436','#0a583c','#063437')
 let shade=c.createLinearGradient(0,0,w,0)
 for(let [a,b] of [[0,'#ffee6a8c'],[.43,'#03593316'],[.5,'#013d368b'],[.55,'#fffaa72d'],[1,'#bafd6559']])shade.addColorStop(a,b)
 c.fillStyle=shade;c.fillRect(0,0,w,h)
 for(let s of [-1,1]){
 for(let i=0;i<9;i++){
 let y=90+i*42
 line('#104e3b46',8,[160,y],[160+99*s,y-14,160+167*s,y-86])
 line('#ebff857f',3,[160,y-4],[160+99*s,y-18,160+167*s,y-90])
 for(let j=0;j<3;j++)line('#edff952c',2,[160+60*s,y-26],[160+(95+j*17)*s,y-46-j*10])
 }
 line('#ecffa75c',40,[160,198],[160+79*s,125,160+175*s,144])
 line('#fbff9c96',4,[160,176],[160+78*s,106,160+172*s,124])
 for(let i=0;i<45;i++)dot(160+r(98,160)*s,r(12,369),r(1,4),r(1,6),'#ecf97438')
 }
 line('#e0ff916b',9,[160,420],[160,0]);line('#e0ff91',2,[162,420],[162,0])
})
tile('stem',320,0,96,416,(c,w,h,fill,line)=>{
 fill('#70ac2e','#83a924','#52832b','#19503d')
 for(let i=0;i<19;i++)line(i%2?'#f9ec5f32':'#13453c41',i%4+1,[i*5,0],[i*5+7,121,i*5,416])
})
tile('petal',416,0,160,256,(c,w,h,fill,line)=>{
 fill('#fff9d4','#fffefa','#fff6ce','#ffcc61','#cf6414')
 for(let i=0;i<24;i++)line(i%2?'#f2a15232':'#fffde99d',r(1,4),[80,h],[i*6,132,i*7,0])
})
tile('pollen',416,256,160,160,(c,w,h,fill,line,dot)=>{
 fill('#ffe862','#fec32b','#e7790d','#a23712')
 for(let j=0;j<110;j++){let x=rand()*w,y=rand()*h;dot(x,y,4,6,'#b641135a');dot(x,y-2,3,3,'#fff682ac')}
})
tile('bark',0,416,576,608,(c,w,h,fill)=>{c.drawImage(bark,0,0,w,h);fill('#42162e48','#fcce541c','#59202448')})
tile('cup',576,0,960,236,(c,w,h,fill,line,dot)=>{
 fill('#66273a','#943713')
 for(let j=0;j<5;j++)for(let i=-1;i<=16;i++){
 let x=i*60+30*(j%2),y=204-48*j
 let g=c.createLinearGradient(x-12,y-35,x+8,y+36)
 for(let [u,col] of [[0,'#64212b'],[.35,'#973819'],[.76,'#e0731e'],[.95,'#ffa832'],[1,'#ffc74d']])g.addColorStop(u,col)
 c.fillStyle=g;c.beginPath();c.moveTo(x-33,y-42);c.lineTo(x+33,y-42);c.quadraticCurveTo(x+31,y+23,x,y+34);c.quadraticCurveTo(x-27,y+26,x-33,y-42);c.fill();c.strokeStyle='#632433';c.lineWidth=4;c.stroke()
 line('#ffda746e',4,[x-22,y-15],[x-22,y+11,x-5,y+21])
 for(let k=0;k<5;k++)line('#95362141',2,[x+r(-22,21),y-23],[x+r(-4,4),y+19])
 }
})
tile('shell',576,236,960,252,(c,w,h,fill,line,dot)=>{
 fill('#511329','#9e431c','#ef9936','#f5b245','#b05b23','#512134')
 for(let i=0;i<240;i++){let x=r(0,w);line(i%3?'#66231938':'#fff5a943',r(1,6),[x,0],[x+r(-18,18),127,x,h])}
 for(let x=0;x<=960;x+=80){
 line('#66221f61',6,[x,0],[x+5,158,x,h]);line('#ffab456e',3,[x+4,0],[x+9,158,x+4,h])
 dot(x+39,66,8,10,'#763025');dot(x+39,63,7,8,'#fda522');dot(x+37,60,3,3,'#ffeaa1')
 }
})
tile('door',576,488,256,312,(c,w,h,fill,line,dot)=>{
 c.drawImage(house,195,197,294,288,0,0,w,h)
 line('#54212c',20,[3,h],[3,134],[4,14,128,5],[252,14,253,134],[253,h])
 line('#d4782e',7,[9,h],[9,134],[10,23,128,12],[246,23,247,134],[247,h])
})
tile('pane',832,488,192,184,(c,w,h,fill,line,dot)=>{
 fill('#49203a');dot(96,92,95,91,'#8b411b');dot(96,92,85,81,'#4a1521')
 c.save();c.beginPath();c.ellipse(96,92,76,73,0,0,tau);c.clip();c.drawImage(house,731,189,200,154,14,12,164,160);c.restore()
 for(let i=0;i<8;i++)dot(96+88*sin(i*P/4),92+84*cos(i*P/4),4,4,'#ffcc61')
})
tile('wax',832,672,192,128,(c,w,h,fill)=>fill('#ffec82','#ffab23','#ad4116','#75301b'))
tile('fungus',1024,488,512,248,(c,w,h,fill,line,dot)=>{
 fill('#ffab32','#ff5930','#e52e32','#b6132e','#521b31')
 for(let i=0;i<84;i++)line('#ffe44133',2,[i*6,h],[i*6+r(-3,4),r(170,238)])
 for(let i=0;i<18;i++){
 let y=i%2?155:87,x=i*w/18
 dot(x,y+5,10,17,'#b12a2855');dot(x,y,i%2?8:13,17,'#fff0bc');dot(x-3,y-5,4,6,'#fffbea')
 }
})
tile('gill',1024,736,512,128,(c,w,h,fill,line)=>{
 fill('#a34321','#ffcc7c','#fff4be','#ef9f49')
 for(let x=0;x<w;x+=8)line('#a953234a',3,[x,0],[x,h])
})
tile('water',576,800,448,224,(c,w,h,fill,line,dot)=>{
 fill('#256583','#02bad2','#8afffe','#1089c0')
 for(let i=0;i<80;i++){let x=r(0,w),y=r(0,h);line('#cbffff6a',r(1,5),[x,y],[x+30,y+3,x+60,y])}
 dot(163,60,30,17,'#ffffef');dot(202,82,8,6,'#fff')
})
tile('light',1024,864,512,160,(c,w,h,fill,line)=>{
 fill('#8a2c18','#ff9414','#fff68a','#fff6a7','#ffb219','#a23818')
 for(let x=0;x<=w;x+=64)line('#b5511a90',7,[x,0],[x,h])
})
const map=document.createElement('canvas');map.width=map.height=1024
const ctx=map.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,1024,1024)
const tex=new T.CanvasTexture(map);tex.colorSpace=T.SRGBColorSpace
const material=new T.MeshStandardMaterial({name:'Bramble',map:tex,roughness:.91,vertexColors:true,side:2})
const kit=new T.Scene(),budget={}
let pts=[],faces=[],uv=[],colors=[],lod=0
const pick=(...a)=>a[lod]
function patch(tile,n,m,fn,tint=0xffffff,unwrap=(u,v)=>[u,v]){
 const [x,y,w,h]=tiles[tile],offset=pts.length/3,base=new T.Color(tint)
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
 let u=i/n,v=j/m,[a,b,c,shade=1]=fn(u,v),[U,V]=unwrap(u,v)
 pts.push(a,b,c);uv.push((x+w*U)/1536,1-(y+h*(1-V))/1024)
 colors.push(base.r*shade,base.g*shade,base.b*shade)
 if(i<n&&j<m){let k=offset+j*(n+1)+i;faces.push(k,k+1,k+n+2,k,k+n+2,k+n+1)}
 }
}
function finish(key){
 let g=new T.BufferGeometry()
 for(let [k,ar,n] of [['position',pts,3],['uv',uv,2],['color',colors,3]])g.setAttribute(k,new T.Float32BufferAttribute(ar,n))
 g.setIndex(faces);g.computeVertexNormals()
 const mesh=new T.Mesh(g,material);mesh.name=key+'_L'+lod
 kit.add(mesh);(budget[key]??=[]).push(faces.length/3)
 pts=[];uv=[];colors=[];faces=[]
}
function turn(tile,n,rows,tint,trans=(x,y,z)=>[x,y,z]){
 patch(tile,n,rows.length-1,(u,v)=>{
 let [radius,y,x=0,z=0,f=1]=rows[Math.round(v*(rows.length-1))],a=(u-.5)*tau
 return [...trans(x+radius*sin(a),y,z+radius*cos(a)),f]
 },tint)
}
function rod(tile,points,radius,n,s,tint=0xffffff,repeats=1){
 let line=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)))
 const f=line.computeFrenetFrames(n,false)
 patch(tile,s,n,(u,v)=>{
 let i=Math.round(v*n),a=tau*u,R=typeof radius==='function'?radius(v):radius
 let p=line.getPointAt(v).addScaledVector(f.normals[i],cos(a)*R).addScaledVector(f.binormals[i],sin(a)*R)
 return [p.x,p.y,p.z,.86+.14*cos(2*a)]
 },tint,(u,v)=>[u,1-abs(1-((v*repeats)%2))])
}
function leaf(x,y,z,l,w,a,rise,bend,tint=0xffffff,n=pick(2,2,1),m=pick(4,2,2)){
 patch('leaf',n,m,(u,v)=>{
 let t=2*u-1,f=sin(P*v)**.67,q=t*w*(.038+f),d=l*v
 return [x+q*cos(a)-d*sin(a),y+rise*v+bend*f+w*f*(.25*abs(t)+.38*t),z-q*sin(a)-d*cos(a),.77+.23*v]
 },tint)
}
for(lod=0;lod<3;lod++){
 const N=pick(20,12,8)
 turn('shell',N,pick([[72,-16],[97,6],[116,54],[121,116],[112,157]],[[74,-16],[117,46],[121,115],[112,157]],[[80,-16],[124,62],[116,157]]))
 turn('cup',N,pick([[96,140],[138,146],[142,165],[128,199],[91,232],[36,249],[.4,252]],[[99,142],[142,151],[132,193],[88,233],[.4,254]],[[144,144],[129,202],[.4,260]]))
 rod('bark',[[0,239,0],[5,269,0],[31,285,3]],13,pick(4,2,2),pick(7,5,3),0x9c7788)
 const doorFace=(u,v)=>{
 const x=u*2-1
 return [x*(47-18*v**5),v*119,128-9*x*x-6*v**5]
 }
 const du=pick(6,4,2),dv=pick(5,3,2)
 patch('door',du,dv,doorFace)
 // Set the sides of the door into the curved wall, including above the lintel.
 for(let side of [0,1])patch('bark',1,dv,(u,v)=>{
  let [x,y,z]=doorFace(side,v)
  return [x,y,z-60*u]
 },0xb47e6e)
 patch('bark',du,1,(u,v)=>{
  let [x,y,z]=doorFace(u,1)
  return [x,y,z-31*v]
 },0xbd8b68)
 if(!lod){
 rod('bark',[[-46,-4,116],[-46,73,118],[-31,110,119],[0,122,120],[31,110,119],[46,73,118],[46,-4,116]],6,10,5)
 turn('bark',10,[[48,-5],[47,6],[.25,6]],0xffdcbb,(x,y,z)=>[x,y,133+z*.48])
 }
 for(let s of [-1,1]){
 const windowFace=(u,v)=>{
 let q=u*2-1,t=v*2-1,a=s*.86+.237*q*Math.sqrt(1-.48*t*t),Y=t*28*Math.sqrt(1-.48*q*q),R=124+Y*.066+3*(1-abs(q*t))+(lod===2?5:0)
 return [sin(a)*R,83+Y,cos(a)*R]
 }
 let res=pick(5,3,2)
 patch('pane',res,res,windowFace)
 for(let edge=0;edge<4;edge++)patch('bark',res,1,(u,v)=>{
  const [x,y,z]=windowFace(edge<2?u:edge-2,edge<2?edge:u)
  return [x*(1-.17*v),y,z*(1-.17*v)]
 },0xb96638)
 }
 finish('acorn')
 rod('stem',[[0,-16,0],[-15,111,26],[18,261,-12],[56,315,0]],v=>14-4*v,pick(6,4,3),pick(7,5,3))
 for(let k=0;k<3;k++){
 let a=.22+k*tau/3,tilt=[.18,-.26,.39][k]
 patch('leaf',pick(8,4,4),pick(7,5,2),(u,v)=>{
 let t=2*u-1,q=t*120*(.02+sin(P*.855*v)**.52*v**.34)
 let d=201*(v+.169*sin(P*abs(t))*v**4-.128*(1-abs(t))*v**5-.12*t*t*v**5)
 return [56+q*cos(a)-d*sin(a),315+[5,-93,-54][k]*v+48*sin(P*v)+abs(q)*.18+q*tilt,-d*cos(a)-q*sin(a),.73+.27*v]
 },[0xefffaa,0xfaffed,0xb2ffe0][k])
 }
 finish('clover')
 rod('stem',[[0,-5,0],[18,163,30],[86,291,0]],8,pick(6,4,3),pick(6,4,3))
 const rot=new T.Matrix4().makeRotationX(-.76)
 function bloom(x,y,z){let p=new T.Vector3(x,y,z).applyMatrix4(rot);return [p.x+86,p.y+291,p.z]}
 for(let j=0;j<pick(14,12,10);j++){
 const a=tau*j/pick(14,12,10),d=1+.055*sin(19*j)
 patch('petal',pick(2,1,1),pick(4,3,2),(u,v)=>{
 let q=(u-.5)*33*(.43+sin(P*v)**.57),l=(16+95*v)*d-7*abs(u*2-1)*v**5
 return bloom(q*cos(a)+l*sin(a),l*cos(a)-q*sin(a),13*sin(P*v)+16*cos(a*5)*v+5*abs(2*u-1))
 })
 }
 turn('pollen',pick(14,9,6),pick([[6,-20],[36,-11],[41,3],[32,19],[.2,26]],[[21,-12],[40,3],[.2,26]],[[35,-4],[.2,26]]),0xffffff,(x,y,z)=>bloom(x,-z,y))
 for(let s of [-1,1])leaf(13,107,25,135,35,s*1.54,34,39)
 finish('daisy')
 turn('gill',pick(9,6,4),[[20,-8],[15,34,6],[16,76,-6]])
 turn('gill',pick(14,9,6),[[11,54,-5],[58,74,-7]])
 turn('fungus',pick(14,9,6),pick([[56,70,-7],[61,83,-8],[52,103,-12],[31,115,-16],[.25,117,-19]],[[57,71,-7],[60,87,-8],[41,111,-12],[.25,117,-19]],[[60,73,-7],[44,107,-10],[.25,117,-19]]))
 finish('toadstool')
 for(let j=0;j<pick(6,5,3);j++)leaf(0,-4,0,65+16*cos(j*5),13,j*2.42,112+62*cos(j*3),40,j%2?0xeeffaf:0xb5fff8,pick(2,1,1),pick(4,3,2))
 finish('sedge')
 for(let j=0;j<3;j++)leaf(0,-4,0,70,28,j*2.3,29+9*sin(j),19,0xbfffbd)
 finish('sprout')
 // One continuous bark arch and three buttresses. Origin below the passage.
 const rt=(path,w,n,s,rep)=>rod('bark',path.map(([x,y,z])=>[x-2450,y,z+300]),v=>w*(1+.095*sin(v*11)),n,s,0xe3beab,rep)
 rt([[1782,-172,-385],[2210,95,-368],[2460,327,-295],[2830,367,-321],[3212,714,-409]],139,pick(16,10,6),pick(10,7,5),2)
 rt([[2321,200,-376],[2226,120,-213],[2224,29,-164],[2098,-49,-106]],52,pick(8,5,3),pick(7,5,4),1)
 rt([[3069,563,-279],[2860,234,-242],[2753,65,-208],[2504,-76,-181]],109,pick(10,6,4),pick(9,6,5),1)
 if(lod<2)rt([[2190,-70,-152],[2390,-4,-201],[2673,-44,-209]],54,lod?4:6,lod?5:7,1)
 finish('root')
 rod('stem',[[0,0,0],[5,-77,9],[-9,-163,21]],3,pick(5,3,2),pick(4,3,3))
 for(let i=0;i<pick(4,3,2);i++)leaf([5,3,-1,-6][i],-69-i*26,9+i*3.5,48,21,i%2?1.8:-1.5,-37,15)
 finish('trailingVine')
 function sag(t){return 13*t-32*sin(P*t)}
 rod('bark',Array.from({length:11},(_,i)=>[24.8*i,sag(i/10),2.7*i]),1.64,lod?6:10,3)
 for(let j=1;j<5;j++){
 let v=j/5,x=248*v,y=sag(v),z=27*v
 patch('bark',1,1,(u,t)=>[x-1.5+3*u,y+1-26*t,z+(u-.5)*2])
 turn('light',pick(7,5,4),lod===0?[[3,-48],[10,-42],[11,-32],[8,-26],[1,-23]]:[[3,-46],[11,-36],[5,-23]],0xffffff,(a,b,c)=>[x+a,y+b,z+c])
 }
 finish('lanterns')
 rod('bark',[[0,-7,0],[0,173,0],[6,225,-52]],7,pick(6,4,3),pick(7,5,4))
 rod('bark',[[-19,139,-4],[0,177,-2],[34,209,-9]],5,3,4)
 turn('wax',6,[[9,158],[10,174]])
 finish('fork')
 patch('leaf',pick(6,4,2),3,(u,v)=>[226*v,13*(2*u-1)**2-67*v,154*v+56*(u-.5)])
 patch('water',2,2,(u,v)=>[226*v,6-67*v-3*abs(2*u-1),154*v+18*(u-.5)])
 for(let s of [-1,1])rod('stem',[[0,12,s*27],[226,-55,154+s*27]],3,1,lod?3:5)
 finish('gutter')
 turn('water',pick(10,7,5),lod===0?[[.02,-1],[.78,-.66],[1,0],[.84,.66],[.02,1.14]]:[[.02,-1],[1,0],[.02,1.14]])
 finish('dew')
}
const bin=await new GLTFExporter().parseAsync(kit,{binary:true,onlyVisible:false})
const url=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([bin]))})
window.output={'Bramble.glb':url,'Paint.png':map.toDataURL(),'counts.json':'data:application/json;base64,'+btoa(JSON.stringify(budget,null,2))}
})()
