import * as T from 'three'
import {fitHat} from './equipment.mjs'
export function wardrobe(player,assets){
 const body=player.getObjectByName('Droplet')
 const hats=assets.map(h=>h.scene.clone(true))
 const src=hats[2].getObjectByName('luchador'),g=src.geometry.clone()
 g.translate(0,1.73,0)
 let joints=[],weights=[]
 for(let i=0;i<g.attributes.position.count;i++){
  let t=T.MathUtils.clamp((g.attributes.position.getY(i)-1.1)/.72,0,1)
  t=t*t*(3-2*t)
  joints.push(1,2,0,0);weights.push(1-t,t,0,0)
 }
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 const mask=new T.SkinnedMesh(g,src.material)
 mask.name='LuchadorFit';mask.bind(body.skeleton,body.bindMatrix);mask.frustumCulled=false
 let current=-1
 return index=>{
  if(index===current)return
  current=index
  mask.removeFromParent()
  fitHat(player,index===0||index===1?hats[index]:null,'covered')
  if(index===2)body.parent.add(mask)
 }
}
