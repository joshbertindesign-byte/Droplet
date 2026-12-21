import * as T from 'three'
// Coordinates in the 1254px painting. Depth uses the same units as horizontal spans.
export function make(image,mid,names){
let c=document.createElement('canvas');c.width=c.height=1254
let ctx=c.getContext('2d');ctx.drawImage(image,0,0)
let data=ctx.getImageData(0,0,1254,1254),d=data.data
for(let i=0;i<d.length;i+=4){
 let x=i/4%1254,y=Math.floor(i/5016)
 if(d[i]<15&&d[i+1]<19&&d[i+2]<49 && !(y>1040&&y<1194&&x>85&&x<222))d[i+3]=0
 if(x>631&&x<935&&y<308&&d[i]>d[i+1]*1.45&&d[i]>d[i+2]*1.28){
 let j=4*(Math.floor(x)+1254*(y+941))
 if(j<d.length){d[j]=d[i+1]*.85;d[j+1]=d[i]*.87;d[j+2]=d[i+2]*.86;d[j+3]=255}
 }
}
// Copy gold trim and foliage into the second tent tile
for(let y=0;y<310;y++)for(let x=632;x<935;x++){
 let i=(x+1254*y)*4,j=i+941*5016
 if(!(d[i]>d[i+1]*1.45&&d[i]>d[i+2]*1.28))d.set(d.subarray(i,i+4),j)
}
ctx.putImageData(data,0,0)
ctx.fillStyle='white';ctx.fillRect(0,0,10,10)
let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
let mat=new T.MeshStandardMaterial({map,alphaTest:.4,vertexColors:true,side:T.DoubleSide})
return names.map((name,id)=>{
let [cx,b,w,h,W,H]=[
[157,286,262,240,90,78],[461,294,183,282,124,195],[784,293,282,276,140,91],[1096,294,244,276,110,99],
[158,592,274,247,118,104],[471,566,168,157,46,40],[719,605,178,275,69,113],[1036,605,236,284,87,151],
[157,919,255,266,168,108],[470,919,206,284,182,108],[777,904,216,245,56,52],[1098,902,254,260,40,40],
[156,1213,280,244,116,98],[470,1183,277,148,95,34],[784,293,282,276,140,91]][id]
let pos=[],uv=[],colors=[],off=id===14?941:0
function face(q,tint){
 let color=new T.Color(tint||'#ffffff')
 for(let j=2;j<q.length;j++)for(let k of [0,j-1,j]){
 let [x,y,z,u=x,v=y]=q[k];pos.push((x-cx)*W/w,(b-y)*H/h,z*W/w);uv.push(...(tint?[.004,.996]:[u/1254,1-(v+off)/1254]));colors.push(...color.toArray())
 }}
function card(l,t,r,b,z=0,Z=z){face([[l,b,z],[r,b,Z],[r,t,Z],[l,t,z]])}
function slab(l,t,r,b,z,D,color='#975124'){
 let outlines={
45:[[52,188],[54,115],[78,110],[119,68],[157,47],[194,68],[238,110],[259,115],[259,188],[198,188],[198,126],[115,126],[115,188]],
28:[[32,707],[48,685],[133,685],[158,654],[182,685],[268,685],[282,701],[282,800],[266,814],[49,814],[32,797]],
390:[[395,687],[538,686],[574,714],[537,745],[395,741]],
366:[[370,790],[409,760],[550,756],[550,815],[411,814]],
16:[[20,1202],[32,1108],[57,1084],[72,1050],[116,1050],[109,1176],[98,1205]],
208:[[197,1050],[253,1050],[277,1090],[294,1205],[212,1205]],
48:[[50,1085],[65,1027],[157,972],[183,1001],[212,1017],[252,1049],[267,1099],[220,1099],[174,1060],[118,1084],[95,1103]],
668:[[672,849],[685,821],[776,836],[864,822],[881,846],[860,896],[820,900],[777,882],[704,900]]
 }
 let path=outlines[l]||[[l,t],[r,t],[r,b],[l,b]]
 let front=path.map(([x,y])=>[x,y,z]),rear=path.map(([x,y])=>[x,y,D])
 for(let tri of T.ShapeUtils.triangulateShape(path.map(v=>new T.Vector2(...v)),[])){
 face(tri.map(j=>front[j]));face(tri.map(j=>rear[j]))}
 for(let j=0;j<path.length;j++){
 let k=(j+1)%path.length,q=[front[j],front[k],rear[k],rear[j]]
 let rect=color===rock||id===5?[423,422,526,439]:[57,721,253,788]
 let [a,b,c,d]=rect
 face(q.map((v,i)=>[...v,i===0||i===3?a:c,i<2?b:d]))
 }
}
function round(x,z,levels,depth=1,cap='#794637',n=mid?6:12){
 if(mid&&levels.length>4&&id!==3)levels=levels.filter((v,i)=>i!==1)
 let prev
 for(let [y,r,shift=0] of levels){
 let ring=Array.from({length:n},(_,j)=>{let a=j*2*Math.PI/n;return [x+shift+r*Math.sin(a),y,z+r*depth*Math.cos(a)]})
 if(prev)for(let j=0;j<n;j++){let k=(j+1)%n;let q=[prev[j],prev[k],ring[k],ring[j]]
 if((id===2||id===14)&&r>=16&&q.reduce((a,v)=>a+v[2],0)<0){
 q=q.map(([X,Y,Z])=>[X,Y,Z,784-(Y>230?90:Y>150?59:Y>100?40:8)-Math.abs(X-784)*.21,Y])
 }
 face(q)}
 else face(ring,'#47303a')
 prev=ring
 }
 face(prev,cap)
}
const rock='#485575',gold='#e99736',blue='#3ddfe9'
switch(id){
case 0:
 round(157,0,mid?[[283,125],[189,133]]:[[283,122],[266,129],[254,124],[207,126],[201,133],[187,132]],.69,'#d38236')
 card(45,43,270,191,-34);slab(45,43,270,191,-35,-54)
 card(46,138,116,193,26);card(196,133,260,193,27);card(134,160,182,194,53)
 break
case 1:
 for(let z of [-43,43]){
 for(let s of [-1,1])round(461,z,[[293,19,s*55],[270,15,s*54],[170,11,s*31]],1,rock,mid?4:6)
 }
 slab(398,131,524,181,55,-55)
 card(440,139,485,296,62)
 for(let x of [423,496])slab(x,89,x+24,134,39,-39)
 round(462,0,[[90,76],[66,42],[40,10],[23,10],[13,1]],.92,'#f7bf35')
 card(521,86,565,166,13,0)
 break
case 2:case 14:
 round(784,0,mid?[[282,119],[158,78],[82,14]]:[[282,121],[239,107],[164,75],[154,82],[126,51],[82,14]],.83,id===2?'#d83a38':'#327536',mid?8:14)
 round(784,0,[[82,17],[54,12],[39,20],[17,2]],1,gold,6)
 for(let s of [-1,1]){let x=784+s*119;card(x-24,250,x+24,294,63,49)}
 break
case 3:
 round(1096,0,mid?[[292,72],[209,114]]:[[288,66],[274,74],[260,94],[218,112],[207,124],[211,113]],.83,blue)
 round(1096,0,[[204,28],[174,14],[154,20]],1,blue,6)
 round(1096,0,[[154,34],[130,75],[126,69]],.85,blue)
 card(1036,15,1158,121,0);face([[1096,121,-48,1036,121],[1096,121,48,1158,121],[1096,36,48,1158,36],[1096,36,-48,1036,36]])
 if(!mid)for(let s of [-1,1]){let x=1096+s*53;card(x-23,119,x+23,204,55,62)}
 break
case 4:
 slab(22,537,294,584,56,-52,rock)
 slab(70,455,244,549,35,-37,rock)
 round(159,0,[[460,28],[395,34],[344,2]],.95,'#bb86ff',6)
 card(94,390,224,457,-15)
 for(let x of [61,256])round(x,18,[[543,22],[501,13],[480,25],[475,12],[455,13],[436,1]],1,'#b687ee',mid?4:6)
 slab(78,546,236,592,95,55,rock);break
case 5:
 slab(387,519,555,566,65,-65,rock);slab(415,438,528,523,49,-49,rock);slab(398,410,544,449,62,-62,'#7886a3');break
case 6:
 round(719,0,[[605,40],[552,24],[540,13],[371,14],[357,7]],1,gold,6)
 card(728,326,851,409,4);card(677,404,709,495,8)
 round(817,0,[[498,1],[476,23],[445,42],[411,31],[392,6]],1,gold);break
case 7:
 round(1036,0,[[605,39],[558,17],[550,10],[382,11],[355,18],[321,1]],1,gold,6)
 for(let j=0,n=mid?2:5;j<n;j++)card(1045+j*38*5/n,359,1045+(j+1)*38*5/n,492,16*Math.sin(j*1.5),16*Math.sin((j+1)*1.5))
 break
case 8:case 9:
 round(cx,0,[[919,34],[891,30],[877,16],[id===8?805:678,13]],1,gold,6)
 if(id===8)slab(28,650,287,822,26,3)
 else {card(449,630,490,687,21);slab(390,631,577,748,24,5);slab(366,750,556,824,26,6)}
 break
case 10:
 for(let a of [0,1.25,-1.25]){
 let r=a?62:92,x=r*Math.cos(a),z=r*Math.sin(a)
 face([[777-x,869,-z,685,869],[777+x,869,z,869,869],[777+x,654,z,869,654],[777-x,654,-z,685,654]])
 }
 slab(668,830,885,904,28,-31);break
case 11:
 for(let x of [969,1193])slab(x,657,x+32,903,28,-28)
 for(let y of [657,873])slab(1001,y,1193,y+30,24,-24)
 card(1001,687,1193,873,0);card(1066,751,1129,845,17);card(1072,638,1126,688,28);break
case 12:
 slab(16,1050,108,1212,41,-39,rock);slab(208,1050,297,1212,42,-39,rock)
 card(185,979,264,1054,36);slab(48,969,260,1062,35,-38,rock)
 card(107,1050,209,1196,-22)
 if(!mid){card(16,1102,112,1212,42,63);card(209,1143,297,1212,62,44)}
 break
case 13:
 for(let [x,y,r] of [[474,1036,76],[413,1061,40],[552,1077,32],[366,1118,34],[566,1111,43],[443,1110,43],[511,1134,35]])
 round(x,y>1100?31:-19,[[1180,r],[y+27,r],[y,r*.56,9]],.78,'#687697',mid?4:7)
}
let g=new T.BufferGeometry()
for(let [k,v,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,n))
g.computeVertexNormals();let o=new T.Mesh(g,mat);o.name=name;return o
})
}
