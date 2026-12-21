import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import * as T from 'three'
import {fitHat} from './equipment.mjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
global.self=global; global.createImageBitmap=async()=>({width:1024,height:1024})
let b=readFileSync('player.glb')
const src=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
const [a,c]=[clone(src.scene),clone(src.scene)], ma=a.getObjectByName('Droplet'),mc=c.getObjectByName('Droplet')
assert.notEqual(ma.skeleton.bones[0],mc.skeleton.bones[0])
let mix=new T.AnimationMixer(a)
for(let clip of src.animations){
 mix.stopAllAction();mix.clipAction(clip).reset().play()
 for(let t of [.1,.45,.8]){
  mix.setTime(clip.duration*t)
  for(let mode of ['out','covered']){
   fitHat(a,new T.Group(),mode);a.updateMatrixWorld(true);ma.skeleton.update()
   assert.equal(mc.morphTargetInfluences[0],0)
   assert.equal(ma.morphTargetInfluences[0],+(mode==='covered'))
   ma.computeBoundingBox();assert.ok(Number.isFinite(ma.boundingBox.max.y)&&ma.boundingBox.max.y<8)
  }
 }
}
fitHat(a); assert.equal(ma.morphTargetInfluences[0],0)
console.log(src.animations.length,'clips checked')
