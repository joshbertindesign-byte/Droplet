import * as T from 'three'
const rects=[[103,148,554,477],[691,202,1145,478],[80,749,577,1073],[684,812,1116,1076]]
export function cover(texture,items){
 texture.colorSpace=T.SRGBColorSpace
 const g=new T.PlaneGeometry(1,1).translate(0,.5,0)
 const mat=new T.MeshBasicMaterial({map:texture,alphaTest:.37,side:T.DoubleSide})
 const batch=new T.InstancedMesh(g,mat,items.length)
 let data=[],o=new T.Object3D()
 items.forEach(({type,x,y,z,size=24,flip=false,shade=1,yaw=0},i)=>{
 let [l,t,r,b]=rects[type]
 data.push((flip?r:l)/1254,1-b/1254,(flip?-1:1)*(r-l)/1254,(b-t)/1254)
 o.position.set(x,y-.55,z);o.rotation.set(type===3?-.42:-.16,yaw,0,'YXZ')
 o.scale.set(size,size*(b-t)/(r-l),1);o.updateMatrix()
 batch.setMatrixAt(i,o.matrix);batch.setColorAt(i,new T.Color(shade,shade,shade))
 })
 g.setAttribute('patchUV',new T.InstancedBufferAttribute(new Float32Array(data),4))
 mat.onBeforeCompile=s=>{
 s.vertexShader='attribute vec4 patchUV;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=patchUV.xy+vMapUv*patchUV.zw;')
 }
 batch.computeBoundingSphere()
 return batch
}
export function scatter(x,y,width,back,front,seed=12,density=1){
 let rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),items=[]
 for(let start of [-back,34]){
 const end=start<0?-35:front
 for(let i=0;i<Math.floor(width*(end-start)*density/5400);i++){
 let a=x+rand()*width,b=start+rand()*(end-start),n=rand()<.34?3:1
 for(let j=0;j<n;j++){
 let X=a+j*16,Z=b+rand()*14
 if(X<x+16||X>x+width-16||Z>end-6)continue
 let p=rand(),type=j||p<.55?0:p<.72?1:p<.87?2:3
 items.push({type,x:X,y,z:Z,size:(17+rand()*19)*(start>0?.61:1)*(j?.65:1),flip:rand()<.5,shade:.65+rand()*.35,yaw:rand()*.7-.35})
 }}}
 return items
}
