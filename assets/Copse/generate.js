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
// Door, rim and windows have depth only where they break the contour.
function threshold(cx,z,width,H,tint){
 const n=pick(6,4,2),m=pick(5,3,2)
 function frame(u,v){
  let a=u*2-1
  return [cx+a*width*(1-.42*v**5),v*H,z-7*a*a-3*v**4]
 }
 patch('door',n,m,frame,tint)
 for(let s of [0,1])patch('bark',1,m,(u,v)=>{
  let [X,Y,Z]=frame(s,v);return [X,Y,Z-52*u]
 },0xb97b54)
 patch('bark',n,1,(u,v)=>{let [X,Y,Z]=frame(u,1);return [X,Y,Z-45*v]},0xc48458)
 if(!lod){
 turn('bark',9,[[width,-6],[width,5],[1,6]],0xe3bd94,(x,y,d)=>[x+cx,y,z+d*.47])
 }
}
function light(x,y,z,R,a=0){
 const n=pick(4,3,2)
 function face(u,v,depth=0){
  let q=2*u-1,t=2*v-1,U=q*R*Math.sqrt(1-.47*t*t),V=t*R*Math.sqrt(1-.47*q*q),D=3*(1-abs(q*t))-depth
  return [x+U*cos(a)+D*sin(a),y+V,z-U*sin(a)+D*cos(a)]
 }
 patch('pane',n,n,face)
 for(let i=0;i<4;i++)patch('bark',n,1,(u,v)=>face(i<2?u:i-2,i<2?i:u,37*v),0xba724b)
}
function shoot(path,R){
 rod('bark',path,v=>R*(1-.23*v),pick(5,3,2),pick(6,4,3),0xa67872)
}
function hood(x,y,z,w,L,a,tint){
 patch('leaf',pick(12,8,4),pick(4,3,2),(u,v)=>{
 let q=u*2-1
 return [x+q*w*(.62+.43*sin(v*P*.68)),y+18*sin(P*v)-18*v-19*q*q+a*q+5*cos(3*P*q)*v,z+L*v-17*q*q-10*cos(3*P*q)*v**2,1-.3*abs(q)]
 },tint)
}
for(lod=0;lod<3;lod++){
 const n=pick(18,12,8)
 // Low, wide silhouette, with a leaf shelter over the doorway.
 turn('shell',n,pick([[96,-14],[136,24],[149,75],[141,123]],[[95,-14],[149,47],[141,123]],[[102,-14],[148,52],[141,123]]),0xffdc99,(x,y,z)=>[x,y,.79*z])
 turn('cup',n,pick([[110,113],[163,111],[172,128],[149,158],[105,183],[50,196],[.5,203]],[[141,107],[174,124],[131,175],[.5,204]],[[174,113],[145,157],[.5,201]]),0xffc3a0,
 (x,y,z)=>[x-6,y+.095*x-.04*z,z*.81])
 shoot([[-9,183,0],[-20,215,4],[-51,226,6]],12)
 if(lod<2)leaf(-24,211,1,73,25,-1.55,2,23,0xcffe79)
 threshold(-12,121,40,94,0xffefd6)
 for(let s of [-1,1])light(109*s,55,86,23,s*.7)
 hood(-9,117,91,75,87,7,0xd0ff84)
 if(lod===0)for(let s of [-1,1])rod('bark',[[-10+s*61,55,97],[-10+s*62,86+7*s,151]],4,1,5)
 finish('burrow')
 // Narrow, leaning shell with a glazed upstairs lookout and a bent peduncle.
 const lean=(x,y,z)=>[x+.00078*y*y-7,y,z]
 turn('shell',n,pick([[63,-17],[87,22],[99,100],[91,187],[77,233]],[[70,-14],[98,107],[76,228]],[[72,-14],[97,98],[78,230]]),0xffcead,lean)
 turn('cup',n,pick([[68,201],[106,205],[114,220],[101,262],[76,294],[38,314],[.6,321]],[[69,201],[114,220],[88,278],[.5,321]],[[114,204],[98,259],[.5,321]]),0xc08887,(x,y,z)=>[x+31+.27*(y-211),y-.21*x,z])
 shoot([[53,306,0],[61,341,-4],[113,361,-1],[156,331,5]],12)
 if(lod<2){
  rod('bark',[[154,333,5],[154,305,5]],2,1,3)
  turn('light',lod?5:8,[[4,267],[16,281],[14,301],[3,309]],0xffffff,(x,y,z)=>[154+x,y,5+z])
 }
 threshold(-6,104,37,99,0xcfffee)
 light(13,160,98,31)
 if(lod<2)for(let s of [-1,1])light(84*s+1,92,58,17,s*.98)
 turn('wax',n,[[94,117],[100,121],[98,128]],0xffbd83,lean)
 // The timber sill widens into a shallow lookout.
 if(lod<2){
  turn('bark',pick(10,7),[[49,111],[53,122],[1,122]],0xc79784,(x,y,z)=>[x+12,y,z*.57+105])
  const rail=t=>[12+50*sin(t),142,105+27*cos(t)]
  rod('wax',[-1.56,-.78,0,.78,1.56].map(rail),3,lod?4:8,4)
  for(let t of [-1.54,-.57,.57,1.54]){
   const [X,Y,Z]=rail(t)
   rod('bark',[[X,117,Z],[X,144,Z]],3,1,4)
  }
 }
 finish('loft')
 // Fallen nut, rotated along the ground with the cup to the left.
 const sideways=(x,y,z)=>[-y,69+x-.108*y,z]
 turn('shell',n,pick([[.8,-189],[52,-153],[87,-100],[101,-30],[99,36],[91,108]],[[1,-187],[78,-122],[101,-28],[90,110]],[[.6,-188],[97,-83],[93,111]]),0xffe7b7,sideways)
 turn('cup',n,pick([[84,63],[105,71],[113,94],[98,136],[67,168],[.6,188]],[[105,67],[111,107],[80,156],[.5,190]],[[111,72],[100,126],[.5,191]]),0xffcca0,sideways)
 shoot([[-174,45,0],[-202,39,0],[-225,60,-4]],11)
 threshold(-7,106,36,95,0xffffc5)
 light(88,73,97,23,.31)
 if(lod<2)rod('bark',[[-44,0,100],[-43,62,101],[-29,92,104],[-8,99,105],[17,92,104],[30,56,101],[29,0,99]],5,lod?7:11,5,0xffdf87)
 if(lod===0){
  for(let a of [-.36,.18,.64])leaf(70,12,90,41,13,-1.45+a,20+38*a,12,0xe7ffab)
 }
 if(lod<2){
  shoot([[46,148,-25],[41,192,-20],[18,216,-18]],7)
  leaf(28,207,-21,91,31,1.36,-4,30,0xd5ff8b)
  leaf(34,202,-18,67,23,-1.57,14,16,0x8cffba)
 }
 finish('fallen')
 // Leaf tip cleft, crease and axial curl are molded into the same surface.
 function leaflet(X,Y,Z,a,L,w,delta,bend,tilt,curl,tint){
  patch('leaf',pick(8,4,4),pick(7,5,3),(u,v)=>{
   let t=2*u-1,q=w*t*(.015+sin(P*.857*v)**.53*v**.32)
   let d=L*(v+.137*sin(P*abs(t))*v**4-.118*(1-abs(t))*v**5-.107*t*t*v**5)
   return [X+q*cos(a)-d*sin(a),Y+delta*v+bend*sin(P*v)+curl*abs(q)+tilt*q,Z-d*cos(a)-q*sin(a),.7+.3*v]
  },tint)
 }
 function stalk(points,r){rod('stem',points,v=>r*(1-.37*v),pick(7,5,3),pick(7,5,3))}
 stalk([[0,-19,0],[32,105,12],[22,263,26],[-43,403,0]],16)
 for(let i=0;i<3;i++)leaflet(-43,403,0,-.25+i*tau/3,244,147,[-56,-26,-92][i],65,[.19,-.26,.31][i],.23,[0xfffb8f,0xeaffbe,0xc2ff89][i])
 if(lod<2){
  rod('stem',[[23,233,23],[83,292,9],[129,285,18]],6,lod?3:5,4)
  for(let j=0;j<3;j++)leaf(129,285,18,82,38,.38+j*tau/3,-21,18,0xf1ff8d)
 }
 finish('parasol')
 stalk([[0,-14,0],[-31,129,0],[-129,224,-8],[-244,242,0]],16)
 for(let i=0;i<3;i++)leaflet(-244,242,0,1.41+i*tau/3,[173,147,130][i],86,[-118,-67,-88][i],45,[.65,-.31,.28][i],.47,0x95ffcb)
 if(!lod)turn('water',8,[[.5,0],[12,7],[13,16],[1,34]],0xffffff,(x,y,z)=>[x-384,y+126,z-23])
 finish('cascade')
 stalk([[0,-13,0],[15,104,-19],[71,183,0]],11)
 for(let i=0;i<4;i++)leaflet(71,183,0,.52+i*P/2,135,67,[74,12,-23,48][i],28,[.06,.57,-.39,.2][i],.36,[0xffff86,0xffed69,0xcdff8b,0xeeff91][i])
 finish('fourleaf')
}
const bin=await new GLTFExporter().parseAsync(kit,{binary:true,onlyVisible:false})
const url=await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(new Blob([bin]))})
window.output={'Copse.glb':url,'Paint.png':map.toDataURL(),'counts.json':'data:application/json;base64,'+btoa(JSON.stringify(budget,null,2))}
})()
