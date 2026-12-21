const fs=require('fs'),validator=require('gltf-validator')
;(async()=>{
let b=fs.readFileSync('Bramble.glb'),r=await validator.validateBytes(b),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
console.log(r.issues.numErrors,r.issues.numWarnings,r.issues.messages.slice(0,3))
if(r.issues.numErrors||r.issues.numWarnings||g.nodes.length!==36||g.materials.length!==1||g.images.length!==1)throw Error('Library check failed')
for(let [key,list] of Object.entries(require('./counts.json')))list.forEach((expected,i)=>{
const node=g.nodes.find(n=>n.name===key+'_L'+i)
const parts=g.meshes[node.mesh].primitives
if(parts.length!==1||g.accessors[parts[0].indices].count!==3*expected)throw Error(key)
})
})()
