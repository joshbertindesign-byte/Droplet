export function testFit(actors,ids,base,s){
 const assert=(v,id)=>{if(!v)throw Error(id)}
 const a=actors[0],mount=a.root.getObjectByName('HatMount')
 const spike=a.body.morphTargetDictionary.SpikeCovered
 for(const id of [...ids,null]){
  const item=a.equip(id),mask=id?.startsWith('lucha')
  assert(a.body.morphTargetInfluences[spike]===Number(!!id&&!mask),'morph '+id)
  assert(mount.children.length===Number(!!id&&!mask),'socket '+id)
  if(mask)assert(item.skeleton===a.body.skeleton&&item.parent===a.body.parent,'binding '+id)
  assert(actors.slice(1).every(b=>b.hat.parent&&b.hat!==item),'owner '+id)
 }
 a.equip(a.id)
 let samples=0
 for(const clip of base.animations){
  for(const {mix} of actors){mix.stopAllAction();mix.clipAction(clip).reset().play()}
  for(const t of [0,.27,.52,.85]){
   for(const {mix} of actors)mix.setTime(clip.duration*t)
   s.updateMatrixWorld(true)
   for(const {hat,id,body} of actors){
    assert(hat.matrixWorld.elements.every(Number.isFinite),id)
    if(hat.isSkinnedMesh){
     assert(hat.skeleton===body.skeleton,id)
     for(let j=0;j<hat.geometry.attributes.position.count;j+=13){
      const p=hat.position.clone().fromBufferAttribute(hat.geometry.attributes.position,j)
      const q=hat.applyBoneTransform(j,p)
      assert(q.length()<6,id+' '+clip.name)
     }
    }
    samples++
   }
  }
 }
 return {clips:base.animations.length,samples}
}
