const fs=require('fs'),validator=require('gltf-validator')
;(async()=>{
let counts={}
for(let n of fs.readdirSync('.').filter(x=>x.endsWith('.glb'))){
 let r=await validator.validateBytes(fs.readFileSync(n))
 if(r.issues.numErrors||r.issues.numWarnings)throw Error(n+JSON.stringify(r.issues.messages.filter(x=>x.severity<2).slice(0,3)))
 counts[n]=r.info.totalTriangleCount
}
if(Object.keys(counts).length!==15)throw Error('Missing files')
console.log(counts)
fs.writeFileSync('counts.json',JSON.stringify(counts,null,2))
})()
