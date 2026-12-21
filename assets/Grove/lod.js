import {Group} from 'three'
// Pass three loaded GLTF scenes from one species, in numerical order.
export function groveInstance(templates){
 const root=new Group(), levels=templates.map(t=>t.clone())
 let current=-1
 function update(px,elevation){
  const allowFar=Math.abs(elevation)<(current===2?31:26)
  const level=px>(current===0?155:180)?0:allowFar&&px<(current===2?86:70)?2:1
  if(level!==current){root.clear();root.add(levels[level]);current=level}
  return level
 }
 update(200,0)
 return {root,update}
}
