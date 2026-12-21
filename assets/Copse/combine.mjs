// Combine source libraries before cloning or batching. Only Bramble owns the material.
import {library} from '../Bramble/place.mjs'
export function combine(base,extra){
 const source=base.getObjectByName('acorn_L0')
 const collection=base.clone(true)
 for(const obj of extra.children){
  if(collection.getObjectByName(obj.name))throw Error('Duplicate prop '+obj.name)
  const copy=obj.clone()
  copy.material=source.material
  collection.add(copy)
 }
 return library(collection)
}
