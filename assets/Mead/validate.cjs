// Mead · validate.cjs — checks hive.glb against the glTF 2.0 specification and reports what it holds.
const fs = require('fs'), path = require('path')
async function run() {
  const b = fs.readFileSync(path.join(__dirname, 'hive.glb')), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)))
  const {issues} = await require('gltf-validator').validateBytes(new Uint8Array(b))
  const p = g.meshes[0].primitives[0], at = g.accessors[p.attributes.POSITION]
  console.log('errors', issues.numErrors, 'warnings', issues.numWarnings, 'hints', issues.numHints, 'infos', issues.numInfos)
  for (const m of issues.messages) console.log(' ', m.code, m.pointer || '', m.message)
  console.log('meshes', g.meshes.length, 'primitives', g.meshes[0].primitives.length, 'materials', g.materials.length, 'images', g.images.length,
    '| triangles', g.accessors[p.indices].count / 3, 'vertices', at.count, '| min', at.min.map(v => +v.toFixed(1)), 'max', at.max.map(v => +v.toFixed(1)), '|', (b.length / 1024).toFixed(0) + ' KB')
  if (issues.numErrors || g.meshes.length !== 1 || g.materials.length !== 1) throw Error('hive.glb is not a single static mesh with one material')
}
run()
