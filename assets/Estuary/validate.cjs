const fs=require('fs')
async function run(){
let counts={}
for(let k=0;k<3;k++){
let b=fs.readFileSync('Estuary_LOD'+k+'.glb'),g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
const {issues}=await require('gltf-validator').validateBytes(new Uint8Array(b))
console.log(k,issues.numErrors,issues.numWarnings,g.meshes.length)
console.log(issues.messages.filter(m=>!m.severity).slice(0,2))
if(issues.numErrors||g.meshes.length!==21)throw Error('Invalid library')
for(let o of g.nodes.filter(n=>n.mesh!==undefined)){
let m=g.meshes[o.mesh].primitives[0];(counts[o.name]??=[]).push(g.accessors[m.indices??m.attributes.POSITION].count/3)
}}
fs.writeFileSync('counts.json',JSON.stringify(counts,null,1))
console.log(counts)
}
run()
