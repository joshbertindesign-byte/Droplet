// Run from the repo root with Node.js. Each HTML file embeds its own assets.
import {build} from 'esbuild'
import {readFile, writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const names=['Underleaf','Spindrift','Habitat']
const choice=process.argv[2] || 'Underleaf'
if(!names.includes(choice) && choice!=='all') throw Error('Choose Underleaf, Spindrift, Habitat or all')
for(const name of choice==='all'?names:[choice]){
  const dir=fileURLToPath(new URL('../'+name+'/',import.meta.url))
  const result=await build({
    absWorkingDir:dir,entryPoints:['render.js'],bundle:true,write:false,minify:true,
    loader:{'.png':'dataurl','.webp':'dataurl','.glb':'dataurl'}
  })
  const shell=await readFile(dir+'shell.html','utf8')
  await writeFile(dir+name+'.html',shell+'<script>'+result.outputFiles[0].text+'</script>')
  console.log('Built assets/'+name+'/'+name+'.html')
}
