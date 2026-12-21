import {Group} from 'three'
// Load each library once. Pass an array of three GLTFLoader scenes.
export function createFixture(scenes,name,background=false){
 const root=new Group()
 const models=scenes.map(s=>{
  const m=s.getObjectByName(name)
  if(!m)throw new Error('Unknown Estuary fixture '+name)
  return m.clone()
 })
 let current=-1
 function update(px,elevation=0,yaw=0){
  const far=background&&Math.abs(elevation)<(current===2?28:23)&&px<(current===2?60:48)
  const next=far?2:px>(current===0?104:128)?0:1
  if(next!==current){
   if(current>=0)root.remove(models[current])
   root.add(models[next]);current=next
  }
  models[next].rotation.y=next===2?0:yaw
  return next
 }
 update(180)
 return {root,update}
}
