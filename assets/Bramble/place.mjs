// Pass the GLTFLoader scene once per library. Clones share geometry and material.
import * as T from 'three'
export function library(scene){
 const names=scene.children.filter(o=>o.name.endsWith('_L0')).map(o=>o.name.slice(0,-3))
 const levels=new Map(names.map(key=>[key,[0,1,2].map(i=>scene.getObjectByName(key+'_L'+i))]))
 function source(key,i=0){
  const mesh=levels.get(key)?.[i]
  if(!mesh)throw Error('Unknown Bramble model '+key+' L'+i)
  return mesh
 }
 function instance(key,i=0){return source(key,i).clone()}
 function change(mesh,key,i){mesh.geometry=source(key,i).geometry}
 return {names,source,instance,change}
}
export function batch(lib,placements){
 const groups=new Map(),root=new T.Group()
 for(const {key,level,matrix} of placements){
  const id=key+'_'+level+'_'+Math.floor(matrix.elements[12]/700)
  if(!groups.has(id))groups.set(id,[])
  groups.get(id).push({key,level,matrix})
 }
 for(const [id,items] of groups){
  const {key,level}=items[0],src=lib.source(key,level)
  const out=new T.InstancedMesh(src.geometry,src.material,items.length)
  items.forEach(({matrix},i)=>out.setMatrixAt(i,matrix))
  out.computeBoundingSphere();out.name=id;root.add(out)
 }
 return root
}
