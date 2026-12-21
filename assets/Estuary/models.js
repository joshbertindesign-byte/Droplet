import * as T from 'three'
const wood=[842,6,1248,412],green=[5,425,411,831],wall=[426,6,827,410],metal=[425,842,827,1248]
export function model(name,material,mid){
 let pos=[],uv=[],colors=[]
 function face(pts,tex,coords,shade=1){
 const col=new T.Color(typeof tex==='string'?tex:0xffffff).multiplyScalar(shade)
 for(let i=2;i<pts.length;i++)for(let k of [0,i-1,i]){
 pos.push(...pts[k]);colors.push(...col.toArray())
 if(tex==='paint'){let [a,b]=coords[k];uv.push(a/1254,1-b/1690)}
 else if(Array.isArray(tex)){
 let [u,v]=coords?.[k]||[[0,1],[1,1],[1,0],[0,0]][k]
 uv.push((tex[0]+u*(tex[2]-tex[0]))/1254,1-(1254+(tex[1]+v*(tex[3]-tex[1]))/3)/1690)
 }else uv.push(.5,.005)
 }}
 const house=name==='house'
 function xyz([x,y],z){return house?[(x-625)*.185,(500-y)*116/446,z]:[(x-623)*.13,(1214-y)*.16,z]}
 function panel(outline,depth,back,side,bevel=0){
 if(mid)bevel=0;let n=outline.length,front=outline.map(([x,y,z])=>xyz([x,y],z??depth))
 let bounds=outline.map(p=>new T.Vector2(...p))
 let cx=front.reduce((s,p)=>s+p[0],0)/n,cy=front.reduce((s,p)=>s+p[1],0)/n
 let rear=front.map(([x,y])=>[x,y,back])
 let outer=front.map(([x,y,z])=>[x+bevel*(x-cx)*.05,y+bevel*(y-cy)*.05,z-bevel*2])
 for(let tri of T.ShapeUtils.triangulateShape(bounds,[])){
 face(tri.map(i=>front[i]),'paint',tri.map(i=>outline[i]))
 if(back!==null&&(!mid||!house))face(tri.map(i=>rear[i]).reverse(),typeof side==='string'?side:'#644031')
 }
 if(back===null)return
 for(let j=0;j<n;j++){
 let k=(j+1)%n
 if(bevel)face([front[j],front[k],outer[k],outer[j]],side,null,.88)
 face([outer[j],outer[k],rear[k],rear[j]],side,null,.76)
 }}
 function box(x,y,z,w,h,d,col,angle=0,front=col){
 function line(s){return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2*Math.cos(angle)-j*h/2*Math.sin(angle),y+i*w/2*Math.sin(angle)+j*h/2*Math.cos(angle),z+s*d/2])}
 let a=line(-1),b=line(1);face(b,front);face(a.slice().reverse(),col)
 for(let j=0;j<4;j++){let k=(j+1)%4;face([a[j],a[k],b[k],b[j]],col,null,[.42,.75,1,.7][j])}
 }
 if(house){
 // Structural shell and a recessed entrance, in facade coordinates
 let corners=[[-92,45],[-76,57],[70,57],[84,42],[83,-38],[64,-52],[-70,-52],[-91,-36]]
 let a=corners.map(([x,z])=>[x,0,z]),b=corners.map(([x,z])=>[x*.94,103,z])
 for(let i=0;i<8;i++){let j=(i+1)%8;if(i!==1)face([a[i],a[j],b[j],b[i]],i===3||i===7?wall:wood)}
 face(a,'#562b25')
 panel([[105,255],[226,147],[361,114],[639,178],[867,111],[1070,187],[1052,291],[1093,437],[1090,493],[58,493],[57,407],[106,304]],57,45,'#8e492d')
 panel([[177,479],[190,318],[222,248],[277,193],[343,169],[422,170],[490,212],[534,294],[545,455],[490,493],[256,494]],60,55,'#713221')
 if(!mid){
 panel([[218,451],[227,295],[266,242],[327,206],[393,198],[451,223],[501,278],[516,438],[484,444],[486,315],[460,257],[413,219],[344,218],[282,249],[241,305],[240,449]],65,59,'#8f4b24')
 panel([[676,312],[680,238],[721,181],[794,154],[870,159],[932,205],[958,276],[946,357],[704,361]],61,54,'#713621')
 }
 if(!mid){box(34.5,33,63,58,23,12,"#632e19");box(34.5,36,69,58,15,18,wood,0,[845,10,1240,106])}
 if(!mid){
 // Three facets across the planter and two transverse sprays.
 function petals(x,z,X,Z,u,v,h,d){
 face([[x,42,z],[X,42,Z],[X,42+h,Z+d],[x,42+h,z+d]],'paint',
 [[12,800+384*u],[12,800+384*v],[140,800+384*v],[140,800+384*u]])
 }
 petals(5,63,24,73,0,.33,20,3)
 petals(24,73,45,73,.33,.67,20,3)
 petals(45,73,64,63,.67,1,20,3)
 petals(14,60,20,77,.33,.67,14,0)
 petals(55,60,49,77,.33,.67,14,0)
 }
 for(let x of [22,165,530,945]){
 let w=x===165?94:132
 panel([[x,497],[x+12,449],[x+32,433],[x+w-23,436],[x+w,496]],66,40,'#826269')
 }
 box(0,112,0,200,8,122,green)
 box(0,102,0,193,12,120,'#446512')
 for(let sign of [-1,1]){
 for(let j=0;j<4;j++){
 let z=-45+j*30
 let tip=sign*(mid?105:109)
 let P=[[sign*99,114,z-15],[sign*99,114,z+15],[sign*104,104,z+18],[tip,94+4*Math.cos(j),z+2],[sign*104,104,z-18]]
 face(P,green,[[0,0],[1,0],[1,.31],[.5,.62],[0,.31]])
 }}
 
 box(0,96,0,195,6,125,'#60301d')
 // Curled sheets, only front edge relief and return folds
 let leaf=(points)=>panel(points,72,null,'#457428')
 leaf([[94,198,61],[225,153,65],[193,222,74],[150,264,82],[95,287,85],[34,278,80],[75,253,71]])
 leaf([[844,101,62],[1059,78,60],[1149,121,69],[1192,108,74],[1200,78,77],[1175,70,79],[1164,94,83],[1152,76,84],[1178,54,88],[1216,65,85],[1230,101,82],[1216,143,77],[1181,177,74],[1095,194,78],[977,163,78]])
 leaf([[177,78,60],[373,75,61],[258,124,70],[169,189,80],[103,210,83],[53,201,82],[16,165,77],[12,119,75],[36,77,79],[70,61,82],[96,75,86],[90,96,89],[76,94,86],[81,78,82],[60,85,77],[55,108,74],[111,119,71]])
 leaf([[319,79,61],[621,76,62],[634,226,79],[595,244,80],[531,235,81],[455,174,76],[382,133,75],[315,130,75],[241,153,77],[199,179,86],[224,132,78]])
 leaf([[748,74,63],[929,76,61],[962,126,72],[1045,158,77],[1127,174,82],[1097,202,85],[1012,214,87],[930,198,83],[853,149,79],[752,147,75]])
 leaf([[479,78,63],[910,75,62],[892,119,74],[832,151,78],[764,148,81],[727,189,89],[667,215,92],[605,213,91],[542,188,85],[503,151,76]])
 panel([[175,54],[1075,54],[1072,80],[178,80]],65,60,'#456c18')
 // Fixed sheet spanning eave to vessel. Stream centered at x=100.27, z=60.
 face([xyz([1032,383],69),xyz([1192,383],58.33),xyz([1192,200],58.33),xyz([1032,200],69)],'paint',[[12,745],[172,745],[172,562],[12,562]])
 // Revolved rain jar, front-projected painting
 let last
 for(let [y,r] of [[499,48],[487,70],[443,78],[407,69],[388,46],[377,55],[369,54],[374,40]]){
 let n=mid?6:12,ring=Array.from({length:n},(_,j)=>{let t=2*Math.PI*j/n;return [1167+r*Math.sin(t),y,60+15*r/78*Math.cos(t)]})
 if(last)for(let j=0;j<n;j++){let k=(j+1)%n,q=[last[j],last[k],ring[k],ring[j]];face(q.map(p=>xyz(p,p[2])),'paint',q)}
 last=ring
 }
 face(last.map(p=>xyz(p,p[2])),'#39cfde')
 }else if(name==='door'||name==='sealed'){
 let path=[[-54,1,-31,1],[-49,33,-28,32],[-42,62,-24,54],[-32,80,-17,64],[-17,91,-10,70],[0,96,0,73],[17,91,10,70],[32,80,17,64],[42,62,24,54],[49,33,28,32],[54,1,31,1]]
 for(let j=1;j<path.length;j++){
 let a=path[j-1],b=path[j]
 for(let k of [0,2])face([[a[k],a[k+1],-10],[b[k],b[k+1],-10],[b[k],b[k+1],10],[a[k],a[k+1],10]],'#243058')
 face([[a[0],a[1],8],[a[2],a[3],8],[b[2],b[3],8],[b[0],b[1],8]],'#1c2243')
 }
 face(path.map(([x,y])=>[x,y,-9]),'#191331')
 for(let s of [0,1]){
 let side=pts=>pts.map(([x,y])=>[s?1244-x:x,y])
 panel(side([[166,1185],[181,1060],[218,1016],[302,1013],[392,1043],[425,1175],[412,1211],[182,1211]]),19,-16,'#48639a',1.7)
 panel(side([[200,982],[218,875],[266,801],[316,800],[415,874],[393,1013],[365,1027],[219,1006]]),16,-14,'#516e9e',1.4)
 panel(side([[292,760],[368,647],[460,619],[479,638],[527,765],[480,803],[429,858],[301,787]]),17,-15,'#4b689d',1.5)
 }
 panel([[478,606],[530,577],[595,557],[624,527],[653,557],[722,575],[771,606],[706,770],[623,759],[541,771]],21,-15,'#ae5426',1.3)
 if(!mid)panel([[624,532],[684,622],[695,670],[681,718],[637,749],[598,745],[560,717],[550,671],[568,617]],25,20,'#e79432')
 if(name==='sealed')for(let s of [-1,1])box(0,35,21+s*3,12,97,6,wood,s*.78)
 }else{
 for(let s of [-1,1]){
 box(s*30,12,0,13,25,27,wood,s*.10)
 box(s*31,5,0,15,6,29,'#264258')
 }
 box(0,17,0,60,6,14,'#794326')
 box(0,26,0,88,11,36,wood)
 for(let s of [-1,1])box(s*32,26,0,8,12,37,'#255465',0,metal)
 // Forged profile, steel face and tapered horn
 let last
 for(let [y,x,w,d,col] of [[31,-5,38,23,'#25273e'],[36,-5,39,23,'#526189'],[39,-6,29,17,'#899ebb'],[43,-7,17,13,'#404465'],[48,-7,16,13,'#303458'],[54,-6,26,17,'#414969'],[57,-3,41,20,'#7184a1'],[64,-3,41,20,'#324163'],[66,-3,39,18,'#bfdeec']]){
 let q=mid?[[-1,1],[1,1],[1,-1],[-1,-1]].map(([a,b])=>[x+a*w/2,y,b*d/2]):[[-1,.66],[-.86,1],[.86,1],[1,.66],[1,-.66],[.86,-1],[-.86,-1],[-1,-.66]].map(([a,b])=>[x+a*w/2,y,b*d/2])
 if(last)for(let i=0;i<q.length;i++){let k=(i+1)%q.length;face([last[i],last[k],q[k],q[i]],col)}
 last=q
 }
 face(last,'#abc8df')
 last=null
 for(let [x,y,r] of [[-21,58,7],[-30,59,5],[-39,62,.65]]){
 let q=Array.from({length:8},(_,i)=>[x,y+r*Math.sin(i*Math.PI/4),r*1.28*Math.cos(i*Math.PI/4)])
 if(last)for(let i=0;i<q.length;i++){let k=(i+1)%q.length;face([last[i],last[k],q[k],q[i]],i<4?'#90aac5':'#465270')}
 last=q
 }
 face(last,'#dddffe')
 box(29,45,-1,5,35,6,wood,-.28)
 box(33,60,-1,20,11,12,'#384a62',-.28)
 box(33,60,-1,7,12,13,'#efa029',-.28)
 if(!mid)box(-6,46,7,5,5,2,'#f9ae30',.78)
 }
 const g=new T.BufferGeometry()
 for(let [key,val,n] of [['position',pos,3],['color',colors,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(val,n))
 g.computeVertexNormals()
 let obj=new T.Mesh(g,material);obj.name=name;return obj
}
