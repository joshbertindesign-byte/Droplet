import {build} from 'esbuild'
import {readFile,writeFile} from 'node:fs/promises'
const result=await build({entryPoints:['main.js'],bundle:true,write:false,minify:true,loader:{'.webp':'dataurl','.png':'dataurl','.glb':'dataurl'}})
await writeFile('DewLab.html',await readFile('shell.html','utf8')+'<script>'+result.outputFiles[0].text+'</script>')
