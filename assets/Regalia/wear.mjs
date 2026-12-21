import * as T from 'three'
import {fitHat} from './equipment.mjs'
export const ids=['pirate','bee','lucha'].flatMap(c=>[1,2,3,4,5].map(n=>c+n))
const bound=new WeakMap()
function fitted(source,body){
 let g=bound.get(source.geometry)
 if(!g){
  g=source.geometry.clone().translate(0,1.73,0)
  let joints=[],weights=[]
  for(let i=0;i<g.attributes.position.count;i++){
   let t=T.MathUtils.clamp((g.attributes.position.getY(i)-1.1)/.72,0,1)
   t=t*t*(3-2*t)
   joints.push(1,2,0,0);weights.push(1-t,t,0,0)
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  bound.set(source.geometry,g)
 }
 const mask=new T.SkinnedMesh(g,source.material)
 mask.name=source.name;mask.bind(body.skeleton,body.bindMatrix);mask.frustumCulled=false
 return mask
}
export function wardrobe(player,assets){
 const body=player.getObjectByName('Droplet'),cache=new Map()
 let previous=null
 return function equip(id=null){
  if(id&&!cache.has(id)){
   const src=assets[id]?.scene.getObjectByName(id)
   if(!src)throw Error('Missing hat '+id)
   cache.set(id,id.startsWith('lucha')?fitted(src,body):src.clone())
  }
  const hat=cache.get(id)||null
  previous?.removeFromParent()
  fitHat(player,hat?.isSkinnedMesh?null:hat,'covered')
  if(hat?.isSkinnedMesh)body.parent.add(hat)
  previous=hat
  return hat
 }
}
