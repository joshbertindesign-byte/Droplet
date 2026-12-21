import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
window.ready=(async()=>{
const tau=Math.PI*2,navy='#332335',gold='#ffb73f',ivory='#ffe3a1',jade='#009e99',deep='#094358',red='#a12f20'
function surface(w,h,paint){
 let c=document.createElement('canvas');c.width=w;c.height=h;let g=c.getContext('2d')
 function box(x,y,a,b,col){g.fillStyle=col;g.fillRect(x,y,a,b)}
 function oval(x,y,a,b,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()}
 function path(s,col,l=0){g.fillStyle=g.strokeStyle=col;g.lineWidth=l;if(l)g.stroke(new Path2D(s));else g.fill(new Path2D(s))}
 paint(g,box,oval,path)
 let m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4
 return m
}
const clay=surface(2048,768,(g,B,E,P)=>{
 let grad=g.createLinearGradient(0,0,0,768)
 ;['#6e2632','#a93117','#ffa74b','#ffbe6b','#f6783c','#9e3024','#531e32'].forEach((v,i)=>grad.addColorStop(i/6,v))
 B(0,0,2048,768,grad)
 function band(y,h,c){B(0,y,2048,h,c)}
 for(let [y,h,c] of [[0,90,deep],[25,52,jade],[27,7,'#85f6c9'],[76,7,gold],[91,20,navy],[107,6,ivory],[132,85,red],[137,72,deep],[139,5,gold],[203,5,gold],[221,6,ivory],[504,7,ivory],[520,148,navy],[530,128,jade],[535,117,deep],[676,9,gold]])band(y,h,c)
 for(let i=0;i<32;i++){
 g.save();g.translate(i*64,0)
 P('M3 150H61L32 192Z',i%2?jade:ivory);P('M19 150H45L32 168Z',deep)
 E(0,188,6,6,gold)
 if(i%2===0){
 P('M0 632H20V602H42V567H108V611H75V591',ivory,13)
 P('M0 546H22V571H0Z M59 633H119V649H59Z',jade)
 E(40,48,6,6,ivory)
 }
 g.restore()
 }
 for(let i=0;i<=16;i++){
 if(Math.abs(i-8)<2)continue
 g.save();g.translate(i*128,364)
 P('M0 -110L58 0 0 110 -58 0Z',red);P('M0 -90L48 0 0 90 -48 0Z',gold);P('M0 -71L38 0 0 71 -38 0Z',deep)
 P('M0 -46Q50 24 0 36Q-50 24 0 -46',jade);E(-8,10,6,9,ivory)
 g.restore()
 }
 for(let s of [-1,1]){
 g.save();g.translate(1024,0);g.scale(s,1)
 E(81,366,89,103,'#d75a2c')
 E(81,359,87,102,'#fff0bd')
 E(79,366,34,53,'#190f21')
 P('M24 344 Q77 336 144 307 L126 282 57 277Z','#fff0bd')
 g.lineCap='round'
 P(s===1?'M28 340 Q80 337 137 308':'M28 342 Q93 329 140 295','#58212a',21)
 P('M42 311 Q84 305 121 282','#ed9d48',7)
 E(141,422,30,15,'#ff7955')
 for(let i=0;i<3;i++)E(130+i*10,417,2.8,3.8,ivory)
 g.restore()
 }
 P('M1024 224L1062 255 1024 302 986 255Z',deep);P('M1024 232L1048 255 1024 284 1000 255Z',jade)
 g.lineCap='round'
 P('M985 442 Q1003 416 1026 420 Q1045 420 1060 435',navy,12)
 P('M1011 452 Q1025 448 1039 452',red,6)
 let seed=2,R=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<65000;i++)E(R()*2048,R()*768,R()*2+.2,R()*1.7+.2,R()<.5?'#661a181a':'#fff8be20')
})
let scene=new T.Scene(),cam=new T.OrthographicCamera(-3,3,1.8,-1.8,.1,100)
let gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});gl.setSize(1200,720);document.querySelector('main').append(gl.domElement)
scene.background=new T.Color('#bee6dd')
scene.add(new T.HemisphereLight(0xfff8ed,0xffc6bc,1.74))
for(let [x,y,z,i] of [[-4,6,4,2.15],[3,4,-4,2.4]]){let l=new T.DirectionalLight(0xfff6e7,i);l.position.set(x,y,z);scene.add(l)}
function mesh(p,n,g,c,x=0,y=0,z=0){
 let m=new T.Mesh(g,c.isMaterial?c:new T.MeshStandardMaterial(c.isTexture?{map:c}:{color:c}));m.name=n;p.add(m);m.position.set(x,y,z);return m
}
function lathe(p,n,profile,c,N=40){
 let g=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),N,-Math.PI)
 if(c===clay)for(let i=0;i<g.attributes.uv.count;i++)g.attributes.uv.setY(i,1-profile[i%profile.length][2]/768)
 return mesh(p,n,g,c)
}
let boss=new T.Group();scene.add(boss);boss.name='Reservoir'
lathe(boss,'Burnished clay',[[0,0,767],[.39,0,755],[.6,.052,719],[.83,.17,666],[1.04,.36,590],[1.19,.6,508],[1.26,.88,420],[1.26,1.14,332],[1.19,1.4,250],[1.035,1.62,183],[.8,1.78,128],[.68,1.86,110],[.67,1.94,92],[.785,1.97,79],[.82,2.035,61],[.795,2.11,32],[.74,2.14,20],[.647,2.13,10],[.605,2.06,5],[.59,1.8,3],[0,1.77,2]],clay)
const rise=.21
for(let side of [-1,1]){
 const pts=[[.86,1.67,.02],[1.19,1.72,.06],[1.51,1.55,.13],[1.54,1.26,.16],[1.38,.99,.18],[1.18,.83,.19]].map(([x,y,z])=>new T.Vector3(side*x,y,z))
 let curve=new T.CatmullRomCurve3(pts)
 let glaze=surface(512,64,(g,B)=>{
 B(0,0,512,64,'#0ba49d')
 for(let i of [36,364]){B(i,0,90,64,deep);B(i+6,0,78,64,gold);B(i+22,0,46,64,red);B(i+33,0,24,64,ivory)}
 })
 mesh(boss,'Loop',new T.TubeGeometry(curve,16,.129,8,false),glaze)
 for(let z of [-1,1]){
 let foot=lathe(boss,'Foot',[[0,0],[.166,0],[.209,.048],[.212,.126],[.184,.24],[.23,.44],[0,.46]],surface(32,128,(g,B)=>{
 B(0,0,32,128,'#eb7136');B(0,65,32,63,deep);B(0,76,32,31,jade);B(0,61,32,9,gold)
 }),12)
 foot.position.set(side*.567,-rise,z*.47);foot.rotation.z=side*.12
 }
}
let water=surface(512,512,(g,B,E,P)=>{E(256,256,370,370,deep);E(256,256,251,251,'#02babe');E(256,256,226,226,'#55edee');E(256,256,216,216,'#13d5ee');E(256,256,154,154,'#00abc9');E(205,189,64,18,'#bfffff');E(371,350,30,9,'#efffff')})
let pool=mesh(boss,'Spring',new T.CircleGeometry(.61,40),water,0,2.075);pool.rotation.x=-Math.PI/2
function blob(p,n,c,x,y,z,w,h,d=w){let m=mesh(p,n,new T.SphereGeometry(1,12,9),c,x,y,z);m.scale.set(w,h,d);return m}
let plume=new T.Group();boss.add(plume);plume.name='Overflow';plume.position.y=2.07
for(let s of [-1,1]){
 let curve=new T.CatmullRomCurve3([new T.Vector3(0,-.02,0),new T.Vector3(.12*s,.29,.04),new T.Vector3(.32*s,.39,.02),new T.Vector3(.45*s,.32,.03)])
 mesh(plume,'Spill',new T.TubeGeometry(curve,9,.046,6,false),'#30dbef')
 blob(plume,'Mist','#6bfaff',.49*s,.22,.05,.052,.075)
}
lathe(plume,'Jet',[[.18,0],[.1,.12],[.054,.39],[.09,.46],[.065,.54],[.012,.61],[0,.62]],'#2de0ef',14)
blob(plume,'Bead','#55ecff',0,.74,0,.079,.095)
function minion(){
 let m=new T.Group();m.name='Pip'
 lathe(m,'Glaze',[[0,0],[.1,0],[.19,.07],[.218,.185],[.196,.29],[.12,.35],[.1,.38]],'#12c4cc',20)
 lathe(m,'Lip',[[.1,.37],[.145,.39],[.14,.425],[.1,.438],[.087,.41],[0,.4]],gold,20)
 for(let s of [-1,1])blob(m,'Eye','#150e21',s*.075,.201,.2,.023,.045,.016)
 blob(m,'Bubble','#58edff',0,.475,0,.052,.069)
 scene.add(m);return m
}
let root=new T.Group();root.name='Reservoir';boss.name='Pottery';scene.add(root);root.add(boss);boss.position.y=rise
let a=minion(),b=minion();a.position.x=-2.1;b.position.x=2.14;b.rotation.y=-.43
for(let [x,r] of [[0,1.28],[-2.1,.28],[2.14,.28]]){
 let g=mesh(scene,'Shadow',new T.CircleGeometry(r,48),new T.MeshBasicMaterial({color:0x80beb5}),x,-.02);g.rotation.x=-Math.PI/2
}
let yaw=-.19,h=13,hits=0,start=null
function draw(time=0){
 let t=start===null?-1:(time-start)/1000
 if(t>=1.35){hits++;start=null;t=-1;score.textContent=hits===3?'Spring released':(3-hits)+' hits left';toss.textContent=hits===3?'Play again':'Throw minion'}
 let u=Math.min(1,Math.max(0,t/.7)),v=Math.max(0,t-.7),impact=Math.sin(v*17)*Math.exp(-6*v)
 let level=hits+Math.min(1,v*3)
 root.rotation.set(0,yaw,-impact*.18,'ZXY');root.position.y=Math.abs(impact)*.13
 plume.scale.y=Math.max(.001,1-level/3+impact*.55);plume.visible=level<3
 pool.position.y=2.075-.084*level;pool.scale.setScalar(1-level*.013)
 a.visible=t<.7;a.position.set(-2.1+1.96*u,2.11*u+5.1*u*(1-u),0);a.rotation.z=-tau*u
 let e=h*Math.PI/180;cam.position.set(0,1.46+10*Math.sin(e),10*Math.cos(e));cam.lookAt(0,1.46,0)
 gl.render(scene,cam);if(start!==null&&!window.build)requestAnimationFrame(draw)
}
const $=id=>document.getElementById(id),toss=$('toss'),score=$('score'),tilt=$('tilt')
toss.onclick=()=>{if(start!==null)return;if(hits===3){hits=0;score.textContent='3 hits left';toss.textContent='Throw minion';draw();return}start=performance.now();draw(start)}
tilt.oninput=()=>{h=+tilt.value;if(start===null)draw()}
$('reset').onclick=()=>{yaw=-.19;tilt.value=h=13;if(start===null)draw()}
$('flat').onclick=()=>{yaw=0;tilt.value=h=0;if(start===null)draw()}
let el=gl.domElement;el.onpointerdown=e=>el.setPointerCapture(e.pointerId);el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId)){yaw+=e.movementX*.014;if(start===null)draw()}}
draw()
if(window.build){
 let out=window.output={'Preview.png':el.toDataURL()}
 for(let o of [root,a]){
 let copy=o.clone();copy.position.set(0,0,0);copy.rotation.set(0,0,0)
 let bytes=await new GLTFExporter().parseAsync(copy,{binary:true})
 out[o.name+'.glb']=await new Promise(ok=>{let r=new FileReader();r.onload=()=>ok(r.result);r.readAsDataURL(new Blob([bytes]))})
 }
 $('flat').click();out['Front.png']=el.toDataURL()
}
})()
