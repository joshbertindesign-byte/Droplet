import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {aimPerspective} from './camera.ts'
import {kit} from './ground.js'
import {platforms} from '../Reach/platform.js'
import {cover,scatter} from '../Sedge/cover.js'
import {wardrobe} from '../Regalia/wear.mjs'
import skyURL from '../Rill/basin/air.webp'
import cloudsURL from '../Rill/basin/cloud.webp'
import landURL from './land.webp'
import barkURL from './bark.webp'
import atlasURL from './atlas.webp'
import paintURL from './paint.webp'
import sedgeURL from '../Sedge/Sedge512.png'
import body from '../Tarn/player.glb'
import veil from '../Regalia/bee4.glb'
import straw from '../Regalia/bee2.glb'
import captain from '../Regalia/pirate1.glb'
import lucha from '../Regalia/lucha3.glb'
import fountain from '../Brook/fountain.glb'
import worker from '../Shoal/bee.glb'
window.ready=(async()=>{
const $=s=>document.getElementById(s),gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(),ortho=new T.OrthographicCamera(-480,480,392,-148,1,7000)
gl.setSize(1440,810,false);document.querySelector('main').append(gl.domElement)
const [land,bark,atlas,facade,turf,sky,cloud]=await Promise.all([landURL,barkURL,atlasURL,paintURL,sedgeURL,skyURL,cloudsURL].map(async url=>{let m=await new T.TextureLoader().loadAsync(url);m.colorSpace=T.SRGBColorSpace;return m}))
const [player,bee2,bee4,pirate1,lucha3,basin,bee]=await Promise.all([body,straw,veil,captain,lucha,fountain,worker].map(u=>new GLTFLoader().loadAsync(u)))
const {sin,cos,PI:P,abs,pow,max,min}=Math,tau=2*P
let seed=689,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),r=(a,b)=>a+(b-a)*rand()
const sun=new T.DirectionalLight(0xfff0ca,1.56);sun.position.set(-3,6,4);scene.add(sun,new T.HemisphereLight(0xfff9ed,0xd0bcf9,1.94))
const world=new T.Group();scene.add(world)
function put(o,x=0,y=0,z=0,parent=world){o.position.set(x,y,z);parent.add(o);return o}
function mat(c,opts={}){return new T.MeshStandardMaterial({color:c,side:2,roughness:.91,...opts})}
function basic(c,opts={}){return new T.MeshBasicMaterial({color:c,side:2,...opts})}
function mesh(g,m,...p){return put(new T.Mesh(g,m),...p)}
function canvas(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function gradient(c,x,y,X,Y,...cols){let g=c.createLinearGradient(x,y,X,Y);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
function stroke(c,col,w,...p){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...p.shift());for(let a of p)a.length===2?c.lineTo(...a):c.quadraticCurveTo(...a);c.stroke()}
function sheet(n,k,fn){
 let a=[],uv=[],f=[]
 for(let j=0;j<=k;j++)for(let i=0;i<=n;i++){
 let u=i/n,v=j/k;a.push(...fn(u,v));uv.push(u,v)
 if(i<n&&j<k){let l=j*(n+1)+i;f.push(l,l+1,l+n+2,l,l+n+2,l+n+1)}
 }
 let g=new T.BufferGeometry();g.setIndex(f);g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return g
}
function tube(path,w,m,n=12,h=8,parent=world){
 const g=new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),n,w,h)
 return mesh(g,m,0,0,0,parent)
}
const sphere=new T.SphereGeometry(1,16,10)
function oval(x,y,z,w,h,d,m,parent){let o=mesh(sphere,m,x,y,z,parent);o.scale.set(w,h,d);return o}
const shadeMap=canvas(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#161033ed');g.addColorStop(.58,'#18203994');g.addColorStop(1,'#132c3900');c.fillStyle=g;c.fillRect(0,0,128,128)})
function shadow(x,z,w,d,opacity=.68,y=.7){let o=mesh(new T.PlaneGeometry(w,d),basic('white',{map:shadeMap,transparent:true,depthWrite:false,opacity}),x,y,z);o.rotation.x=-P/2;return o}
const dewMat=mat(0x21d7f5,{roughness:.12}),white=basic(0xffffed),gold=mat(0xffae28),dark=mat(0x432034),stem=mat(0x60982b),mint=mat(0x99cb3c)
function dew(x,y,z,r,parent=world){
 let g=put(new T.Group(),x,y,z,parent)
 oval(0,0,0,r,r*1.12,r,dewMat,g);oval(-.36*r,.52*r,.75*r,r*.19,r*.29,r*.12,white,g)
 oval(.34*r,-.59*r,.73*r,r*.17,r*.08,r*.12,white,g);return g
}
const ground=kit([land]),{run}=platforms(atlas)
put(ground(4100,280,90,1280),-560,0,0)
let patches=scatter(-320,0,3680,495,89,16,.85)
function colony(x,z,size,count=10){
 shadow(x,z,size*3,size*1.6,.48)
 for(let i=0;i<count;i++)patches.push({x:x+r(-size,size),y:0,z:z+r(-size*.37,size*.37),size:r(.53,1.38)*size,type:[0,0,1,2,3][i%5],flip:i%2,yaw:r(-.55,.55),shade:r(.7,1.1)})
}
const skyScene=new T.Scene(),skyCam=new T.OrthographicCamera(-480,480,270,-270,.1,10)
skyCam.position.z=4
let skyPlane=mesh(new T.PlaneGeometry(1170,605),basic('white',{map:sky}),0,0,0,skyScene)
let clouds=mesh(new T.PlaneGeometry(1320,480),basic('white',{map:cloud,transparent:true}),0,61,1,skyScene)
const wash=canvas(8,512,(c,w,h)=>{c.fillStyle=gradient(c,0,0,0,h,'#93f2f75a','#fff3bbd4','#fff6bdfb','#82d5cc','#5ea796');c.fillRect(0,0,w,h)})
mesh(new T.PlaneGeometry(960,540),basic('white',{map:wash,transparent:true,depthWrite:false}),0,0,2,skyScene)
gl.autoClear=false
// Local paint follows the bend from stem to leaf tip.
function green(colors){
 return mat(0xffffff,{map:canvas(384,512,(c,w,h)=>{
 c.fillStyle=gradient(c,0,h,0,0,...colors);c.fillRect(0,0,w,h)
 c.fillStyle=gradient(c,0,0,w,0,'#fffe863d','#063e2d15','#003a317a','#ffff8a0a','#f6ff9d51');c.fillRect(0,0,w,h)
 for(let s of [-1,1]){
 for(let i=0;i<10;i++){
 let y=540-i*48
 stroke(c,'#173d3229',10,[192,y],[192+s*84,y-23,192+s*195,y-106])
 stroke(c,'#f4fb8e82',3,[192,y-6],[192+s*84,y-29,192+s*195,y-112])
 }
 stroke(c,'#eaff7f7d',34,[192,243],[192+s*91,177,192+s*194,193])
 }
 stroke(c,'#ecffa785',9,[192,512],[192,0])
 for(let i=0;i<700;i++){c.fillStyle=i%2?'#ffffff14':'#13253714';c.fillRect(rand()*w,rand()*h,r(1,7),r(1,3))}
 })})
}
let greens=[green(['#064e42','#279537','#8bb920','#d0e63a']),green(['#004945','#047c50','#2eb44b','#93db43']),green(['#314525','#6f9414','#b6d429','#f7e340'])]
function leaf(x,y,z,L,w,a,rise,dip,m,heart=true,tilt=0){
 let g=sheet(10,14,(u,v)=>{
 let t=2*u-1,f=pow(max(0,sin(P*v)),heart?.48:.79)
 let b=t*w*(.008+f*(heart?.51+.92*v:1))
 return [b,rise*v+dip*sin(P*v)+w*(.194*abs(t)+tilt*t)*f,-L*(v+(heart?.17*abs(t)*v**2*f*2:0))]
 })
 let o=mesh(g,m,x,y,z);o.rotation.y=a;return o
}
function blade(x,y,z,L,a,dy,m,side){
 const g=sheet(14,15,(u,v)=>{
 let t=u*2-1, w=.006+.62*sin(P*v)**.46*v**.35
 let d=L*(v+.127*sin(abs(t)*P)*v**3-.105*(1-abs(t))*v**6)
 return [t*w*L,dy*v+L*(.195*sin(P*v)+.09*abs(t)*w+.31*t*w*side-.061*(1-abs(t))*v**4),-d]
 })
 mesh(g,m,x,y,z).rotation.y=a
}
function clover(x,z,h,lean,L,m=0){
 let b=x+lean
 tube([[x,-23,z],[x-lean*.18,h*.31,z+28],[b-lean*.52,h*.8,z-8],[b,h,z]],L*.047,stem)
 tube([[x-3,-1,z+8],[x-lean*.18-4,h*.31,z+37],[b-lean*.52-4,h*.8,z],[b-3,h,z+6]],L*.012,mint)
 for(let i=0;i<3;i++)blade(b,h,z,L,.2+i*tau/3,(-.28+.26*cos(i*3+x))*L,greens[(i+m)%2],i==2?1:-1)
 colony(x,z,L*.31);shadow(x,z,L*2,L*1.4,.42)
}
for(let i=0;i<49;i++){
 let x=r(-640,3580),z=r(-1320,-814),H=r(220,610)
 for(let k=0;k<4;k++)leaf(x,-30,z,r(80,390),r(22,51),r(-2,2),r(.5,1)*H,H*.23,greens[i%3],false)
}
for(let [x,z,h,l,w] of [[-48,-195,466,145,306],[258,-350,362,-146,211],[470,-259,309,58,202],[692,-360,361,143,211],[935,-460,255,74,156],[1872,-431,270,165,186],[2332,-478,360,-110,214],[2850,-240,440,-97,242],[3180,-250,276,-56,225]])clover(x,z,h,l,w)
// Acorns use a common carpentry vocabulary, with a separate cup and shell.
const cap=mat(0xffffff,{map:canvas(1024,256,(c,w,h)=>{
 c.fillStyle='#5d2630';c.fillRect(0,0,w,h)
 for(let j=0;j<6;j++)for(let i=-1;i<17;i++){
 let x=64*i+j%2*32,y=247-46*j
 c.fillStyle=gradient(c,x,y-29,x+7,y+34,'#592031','#ab4724','#dd7a2b','#ffcb55')
 c.beginPath();c.moveTo(x-34,y-36);c.lineTo(x+34,y-36);c.quadraticCurveTo(x+31,y+17,x,y+32);c.quadraticCurveTo(x-32,y+22,x-34,y-36);c.fill();c.strokeStyle='#642331';c.lineWidth=3;c.stroke()
 stroke(c,'#ffbe535f',5,[x-21,y-13],[x-18,y+11,x-4,y+18])
 }
})})
const shell=mat(0xffffff,{map:canvas(512,256,(c,w,h)=>{
 c.fillStyle=gradient(c,0,0,0,h,'#7d2a22','#f5ac41','#eb8128','#783029');c.fillRect(0,0,w,h)
 for(let i=0;i<144;i++){let x=rand()*w;stroke(c,i%3?'#7e251c2c':'#ffdd7554',r(1,5),[x,0],[x+r(-12,12),110,x+r(-6,6),256])}
})})
function crop(x,y,w,h){return basic('white',{map:canvas(w,h,c=>c.drawImage(facade.image,x,y,w,h,0,0,w,h))})}
const door=crop(195,197,294,288),pane=crop(731,189,200,154)
let amber=basic(0xffda5a),rope=mat(0x984a24)
function hut(x,z,S,tilt){
 let body=put(new T.Group(),x,0,z);body.scale.setScalar(S);body.rotation.z=tilt
 function bowl(rows,m){
 mesh(new T.LatheGeometry(rows.map(([a,b])=>new T.Vector2(a,b)),36),m,0,0,0,body)
 }
 bowl([[50,-24],[91,8],[115,56],[121,123],[113,165],[89,186],[1,200]],shell)
 bowl([[99,143],[137,148],[142,164],[129,198],[91,230],[36,249],[1,252]],cap)
 tube([[0,241,0],[5,269,0],[31,285,3]],12,dark,8,9,body)
 oval(0,58,115,48,72,13,dark,body)
 let doorGeo=sheet(16,9,(u,v)=>[(u-.5)*89*(1-.55*v**5),v*115,130-10*(2*u-1)**2])
 mesh(doorGeo,door,0,0,0,body)
 for(let s of [-1,1]){
 let g=put(new T.Group(),s*83,86,85,body);g.rotation.y=.76*s
 oval(0,0,0,27,26,7,dark,g)
 mesh(sheet(16,6,(u,v)=>[(u-.5)*47*(1-.43*(2*v-1)**4),40*v-20,8]),pane,0,0,0,g)
 }
 shadow(x,z,412*S,308*S,.97)
 for(let i=0;i<2;i++)oval(0,4-i*4,137+13*i,51-i*6,8,17,rope,body)
 tube([[-47,0,120],[-43,77,121],[-25,108,124],[0,119,126],[25,108,124],[43,78,121],[47,0,120]],5.4,rope,20,7,body)
 for(let i=0;i<9;i++){
 let a=i*tau/9
 oval(127*sin(a),147,127*cos(a),5,5,5,gold,body)
 }
 for(let s of [-1,1])colony(x+s*106*S,z+61*S,51*S)
}
hut(37,-280,.66,.18);hut(297,-178,1.04,.079);hut(527,-377,.57,-.11)
function lantern(x,y,z){
 tube([[x,y,z],[x,y-23,z]],1.7,dark,2)
 oval(x,y-25,z,11,5,11,rope);oval(x,y-36,z,9,12,9,amber);oval(x,y-47,z,6,3,6,gold)
}
function span(x,y,z,X,Y,Z){
 let p=t=>[x+(X-x)*t,y+(Y-y)*t-32*sin(P*t),z+(Z-z)*t]
 tube([0,.25,.5,.75,1].map(p),2,rope)
 for(let i=1;i<5;i++)lantern(...p(i/5))
}
span(384,155,-132,632,178,-105);span(38,147,-169,205,162,-118)
tube([[632,-5,-105],[632,181,-105],[647,204,-104]],7,rope)
tube([[612,141,-110],[633,179,-106],[668,209,-114]],6,rope)
tube([[626,159,-108],[635,203,-141],[643,210,-155]],5,rope)
for(let i=0;i<4;i++)oval(632,166+i*5,-105,10,3,10,gold)
colony(632,-105,39)
put(basin.scene,734,0,-91);basin.scene.scale.setScalar(1.3);shadow(734,-91,201,135)
const water=mat(0x62f5ff,{roughness:.08})
for(let i=0;i<3;i++)oval(638,219+3*i,-156,10,4,34,rope).rotation.x=.13
function gutter(A,B){
 let p=t=>A.map((x,i)=>x+(B[i]-x)*t)
 mesh(sheet(8,10,(u,v)=>{let [x,y,z]=p(v);return [x,y+13*(u*2-1)**2,z+(u-.5)*56]}),greens[1])
 for(let s of [-1,1])tube([0,.5,1].map(t=>{let [x,y,z]=p(t);return [x,y+12,z+s*27]}),3,mint)
 tube([0,.5,1].map(t=>{let [x,y,z]=p(t);return [x,y+5,z]}),5,water)
}
gutter([508,260,-246],[734,193,-92]);dew(509,279,-246,18)
const drop=dew(734,180,-92,8)
const platformsList=[[854,81,144,'plank'],[1038,160,121,'island'],[1580,89,160,'island'],[1805,155,117,'plank'],[2190,80,118,'island'],[2360,144,180,'plank'],[2600,78,128,'island']]
for(let [x,y,w,style] of platformsList){
 put(run(w,style),x,y,0);shadow(x+w/2,0,w*1.28,72,.35)
 if(style==='plank')for(let k of [x+15,x+w-15])tube([[k,y-9,-12],[k-13,-8,-64]],6,rope)
}
// Meadow
const petal=mat('white',{map:canvas(128,256,(c,w,h)=>{
 c.fillStyle=gradient(c,0,0,0,h,'#fffce6','#ffffee','#ffc44a');c.fillRect(0,0,w,h)
 for(let i=0;i<10;i++)stroke(c,'#ff9c4922',3,[64,256],[r(0,128),115,rand()*128,0])
})})
function daisy(x,z,h,b,R){
 tube([[x,-5,z],[x+b*.23,h*.58,z+35],[x+b,h,z]],R*.076,stem)
 let g=put(new T.Group(),x+b,h,z);g.rotation.set(-.74,r(-.6,.6),.2)
 oval(0,0,0,R*.4,R*.4,R*.24,gold,g)
 for(let j=0;j<14;j++){
 let a=tau*j/14
 let o=mesh(sheet(4,7,(u,v)=>[(u-.5)*R*.345*(.02+sin(v*P)**.43),R*(.18+.88*v),R*(.115*sin(v*P)+.14*cos(a*5)*v+.095*abs(2*u-1))]),petal,0,0,0,g);o.rotation.z=a
 }
 for(let i=0;i<2;i++)leaf(x+b*.12,h*.37,z+24,R*1.43,.34*R,i?1.65:-1.24,R*.38,R*.35,greens[i],false,.42)
 colony(x,z,45)
}
for(let a of [[980,-233,274,96,108],[1140,-338,411,120,86],[1640,-448,202,-93,74],[1942,-246,328,-50,109],[2022,-301,231,57,78],[2858,-245,281,65,64]])daisy(...a)
for(let x of [105,560,886,1060,1285,1745,1844,2140,2290,2745,2930]){
 let z=r(-350,-135)-(x<750?330:0)
 for(let k=0;k<7;k++)leaf(x,-5,z,r(98,221),r(10,21),r(-2,2),r(69,232),r(12,92),greens[k%3],false)
 colony(x,z,66)
}
const wood=mat(0xffffff,{map:bark})
function root(path,w){
 let g=new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p))),36,w,14)
 let uv=g.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i),uv.getX(i)*2)
 mesh(g,wood)
}
bark.wrapT=T.MirroredRepeatWrapping
root([[1782,-172,-385],[2210,95,-368],[2460,327,-295],[2830,367,-321],[3212,714,-409]],139)
root([[2321,200,-376],[2226,120,-213],[2224,29,-164],[2098,-49,-106]],52)
root([[3069,563,-279],[2860,234,-242],[2753,65,-208],[2504,-76,-181]],109)
root([[2190,-70,-152],[2390,-4,-201],[2673,-44,-209]],54)
for(let i=0;i<14;i++){if(i===4||i===6||i===11)continue;
 let x=2217+i*43,h=r(46,144)
 tube([[x,314,-300],[x+8,234,-274],[x-12,259-h,-253]],r(2,5),stem)
 for(let j=0;j<3;j++)leaf(x-11,260-h+33*j,-253,52,23,j%2?1.7:-1.5,-39,17,greens[j],true,.7)
 if(i%3===0)dew(x-12,249-h,-253,9)
}
const red=mat(0xffffff,{map:canvas(512,256,(c,w,h)=>{
 c.fillStyle=gradient(c,0,0,0,h,'#ffae37','#ff5424','#c62531','#6b1335');c.fillRect(0,0,w,h)
 for(let j=0;j<115;j++){let a=j*w/115;stroke(c,'#ffebb620',1+(j%3),[a,125],[a+3,85+j%25])}
})}),cream=mat(0xffdc9d)
function mushroom(x,z,s){
 tube([[x,-6,z],[x+6,41*s,z],[x-7,78*s,z]],17*s,cream)
 oval(x-7,72*s,z,59*s,14*s,57*s,cream)
 oval(x-7,81*s,z,60*s,32*s,58*s,red)
 for(let i=0;i<9;i++){let a=i*2.4,d=i%2?.84:.5;oval(x-7+59*s*d*sin(a),(81+31*Math.sqrt(1-d*d))*s,z+56*s*d*cos(a),8*s,4*s,8*s,white)}
 colony(x,z,34*s)
}
for(let p of [[2030,-92,.61],[2095,-120,1.2],[2650,-112,1.32],[2736,-101,.8],[2804,-136,.45]])mushroom(...p)
const foreground=put(new T.Group(),0,0,0,scene)
for(let x of [19,180,425,813,965,1190,1727,1844,2054,2150,2280,2590,2813,3010]){
 colony(x,69,24)
 for(let j=0;j<3;j++)foreground.add(leaf(x,-4,126,r(44,83),24,r(-2,2),r(13,39),r(6,38),greens[1],true,.42))
}
// Mist-softened hedgerow hides the far cut of the ground.
const hedge=canvas(2048,512,(c,w,h)=>{
 for(let j=0;j<3;j++){
  for(let i=0;i<520;i++){
   let x=rand()*w,y=308+j*58+sin(x*.013+j)*38,L=r(42,145),d=r(-50,50)
   c.fillStyle=gradient(c,0,y-L,0,y,['#77cdae','#63b596','#3ea484'][j],['#42a9a1','#2b887d','#196966'][j])
   c.beginPath();c.moveTo(x,y+80);c.quadraticCurveTo(x-30+d,y-L*.74,x+d,y-L);c.quadraticCurveTo(x+24+d,y-L*.8,x+23,y+80);c.fill()
  }
 }
})
for(let i=-1;i<4;i++)mesh(new T.PlaneGeometry(1510,446),basic('white',{map:hedge,alphaTest:.5}),i*1490,190,-724)
for(let i=0;i<38;i++)colony(r(-400,3300),r(-618,-395),r(63,117),7)
const frontCover=cover(turf,patches.filter(p=>p.z>0));scene.add(frontCover,cover(turf,patches.filter(p=>p.z<=0)))
const pollen=new T.BufferGeometry(),points=[]
for(let i=0;i<880;i++)points.push(r(-500,3500),r(23,555),r(-590,110))
pollen.setAttribute('position',new T.Float32BufferAttribute(points,3))
const motes=new T.Points(pollen,new T.PointsMaterial({color:0xfffbad,size:7,transparent:true,opacity:.76,depthWrite:false}));scene.add(motes)

// Batch static surfaces by material.
world.updateMatrixWorld(true)
const buckets=new Map()
world.traverse(o=>{
 if(!o.isMesh||o.material.transparent||o.parent===drop)return
 let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
 g.applyMatrix4(o.matrixWorld)
 g.computeBoundingBox()
 let key=o.material.uuid+':'+Math.floor(g.boundingBox.getCenter(new T.Vector3()).x/540)
 if(!buckets.has(key))buckets.set(key,[])
 buckets.get(key).push([o,g])
})
for(let items of buckets.values()){
 if(items.length<3)continue
 const m=items[0][0].material
 let merged=mergeGeometries(items.map(p=>p[1]))
 if(merged){for(let [o] of items)o.removeFromParent();scene.add(new T.Mesh(merged,m))}
}
// Soft pools of shade beneath the shelters leave the gap in sunlight.
for(const [x,z,w,d,a] of [[176,-8,860,420,.48],[634,-38,460,305,.32],[2410,-8,960,339,.58],[2812,-51,470,400,.50],[1040,-118,366,317,.38]])shadow(x,z,w,d,a,1.1)
const runner=put(new T.Group(),510,0,0,scene),rig=put(clone(player.scene),0,0,0,runner)
rig.scale.setScalar(25);rig.rotation.y=.49
let outfit=wardrobe(rig,{bee2,bee4,pirate1,lucha3})
$('outfit').onchange=()=>outfit(['bee2','bee4','pirate1','lucha3'][$('outfit').selectedIndex]);$('outfit').onchange()
const mixer=new T.AnimationMixer(rig),shadowP=shadow(510,0,77,41,.8)
let current
function motion(n){let next=mixer.clipAction(player.animations.find(c=>c.name===n));if(current===next)return;current?.fadeOut(.08);next.reset().fadeIn(current?.08:0).play();current=next}
const swarm=[1002,1480,1910,2460].map((x,i)=>{
 let o=put(clone(bee.scene),x,158,0,scene),m=new T.AnimationMixer(o)
 o.rotation.y=.99;m.clipAction(bee.animations.find(a=>a.name==='Hover')||bee.animations[0]).play()
 return {x,o,m}
})
let x=510,y=0,vx=0,vy=0,time=0,flat=false,tour=false,keys={},standing=true,skip=0,jump=0,pan=510
const stops=[510,1490,2450]
function travel(X){x=pan=+X;runner.scale.x=1;y=vx=vy=0;standing=true;jump=skip=0}
function touring(on){tour=on;$('tour').textContent=tour?'Ⅱ Pause':'▶ Tour';$('tour').classList.toggle('on',tour)}
$('road').oninput=e=>{touring(false);travel(e.target.value)}
Array.from($('stops').children).forEach((b,i)=>b.onclick=()=>{touring(false);travel(stops[i])})
$('tour').onclick=()=>{if(!tour&&x>2890)travel(125);touring(!tour)}
$('flat').onclick=()=>{$('flat').textContent=(flat=!flat)?'Depth view':'Flat view'}
function hide(){document.querySelector('article').classList.toggle('hidden')}
$('hide').onclick=hide
document.querySelector('main').onclick=()=>document.querySelector('article').classList.remove('hidden')
function press(k){touring(false);keys[k]=1;if(k==='Space'||k==='ArrowUp'||k==='KeyW')jump=.12}
window.onkeydown=e=>{if(e.code==='KeyH')hide();if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyA','KeyD','KeyS','KeyW'].includes(e.code))return;e.preventDefault();if(!e.repeat)press(e.code)}
window.onkeyup=e=>keys[e.code]=0;window.onblur=()=>keys={}
Array.from($('touch').children).forEach((b,i)=>{let k=['ArrowLeft','ArrowRight','Space'][i];b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(k)};b.onlostpointercapture=()=>keys[k]=0})
function simulate(dt){
 time+=dt
 let ax=tour?1:(keys.ArrowRight||keys.KeyD||0)-(keys.ArrowLeft||keys.KeyA||0)
 if(tour&&x>=2952)touring(false)
 if(tour&&standing&&platformsList.some(([a,b])=>Math.abs(a-x-61)<4&&b>y&&b-y<123))jump=.12
 vx+=(ax*(tour?175:216)-vx)*min(1,dt*(standing?18:9));x=max(60,min(2960,x+vx*dt))
 if(jump>0&&standing){if((keys.ArrowDown||keys.KeyS)&&y>0)skip=.16;else vy=Math.sqrt(2*1800*125);jump=0}
 skip-=dt;jump-=dt
 let prev=y;vy-=1800*dt;y+=vy*dt
 standing=false;let base=0
 for(let [a,b,w] of platformsList)if(x>a-6&&x<a+w+6&&prev>=b&&skip<=0)base=max(base,b)
 if(y<=base){standing=true;vy=0;y=base}
 motion(standing?abs(vx)>8?'Run':'Idle':vy>0?'Jump':'Fall')
 mixer.update(dt);if(abs(vx)>1)runner.scale.x=Math.sign(vx)
 runner.position.set(x,y,0);shadowP.position.set(x,base+1.6,0);shadowP.material.opacity=.82/(1+(y-base)*.03)
 pan+=(x-pan)*(1-Math.exp(-9*dt))
 for(let [i,{x:a,o,m}] of swarm.entries()){
 let t=time*1.1+i*2;o.position.set(a+72*sin(t),[209,130,234,97][i]+21*sin(2*t),-27);o.scale.x=cos(t)<0?-1:1;m.update(dt)
 }
 drop.position.y=188-78*(time*1.4%1)**2
}
function draw(){
 let cx=max(468,min(2550,pan)),top=429+max(0,y-144)*.51
 let D=aimPerspective(cam,cx-480,-top,960,540,22,15)
 ortho.position.set(cx,top-392,D)
 scene.fog=new T.Fog(0xb0e2db,D+87,D+1130)
 motes.material.size=flat?1.65:7;foreground.visible=!flat;frontCover.visible=!flat;motes.position.set(14*sin(time*.52),13*cos(time*.63),0);clouds.position.x=74-cx*.052-10*sin(time*.08);skyPlane.position.x=24-cx*.015
 gl.clear();gl.render(skyScene,skyCam);gl.clearDepth();gl.render(scene,flat?ortho:cam)
 $('road').value=x;Array.from($('stops').children).forEach((b,i)=>b.classList.toggle('on',i===(x<998?0:x<1998?1:2)))
}
if(window.build){
 window.output={}
 for(let [i,n] of ['Commons','Meadow','Root','Flat'].entries()){
 travel(stops[i%3]);flat=i===3;simulate(1/60);draw()
 window.output[n+'.png']=gl.domElement.toDataURL()
 }
 return
}
if(window.capture){
 gl.setSize(832,468,false);touring(true)
 window.frame=()=>{for(let i=0;i<8;i++)simulate(1/120);draw();return gl.domElement.toDataURL('image/jpeg',.91)}
 window.state=()=>[x,y,standing,flat]
 window.advance=(n)=>{for(let i=0;i<n;i++)simulate(1/120);return window.state()}
 return
}
let last=0
function tick(t){let dt=min(.15,(t-last)/1000);last=t;while(dt>0){simulate(min(1/120,dt));dt-=1/120}draw();requestAnimationFrame(tick)}
tick(1)
})()
