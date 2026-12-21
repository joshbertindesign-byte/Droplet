from playwright.sync_api import sync_playwright
import pathlib,base64,subprocess,tempfile
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 js=d+'/scene.js'
 subprocess.run(['esbuild','render.js','--bundle','--loader:.png=dataurl','--minify','--outfile='+js],check=True)
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('pageerror',lambda e:print(e.stack))
 pathlib.Path('Viewer.html').write_text(pathlib.Path('shell.html').read_text()+'<script>'+pathlib.Path(js).read_text()+'</script>')
 t.evaluate('window.build=true')
 t.add_script_tag(path=js)
 for name,data in t.evaluate('window.ready.then(()=>window.output)').items():
  pathlib.Path(name).write_bytes(base64.b64decode(data.split(',')[1]))
 for i in range(120):
  data=t.evaluate('t=>frame(t)',(4.9+i/20)%6)
  pathlib.Path(js+str(i)+'.png').write_bytes(base64.b64decode(data.split(',')[1]))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','20','-i',js+'%d.png','-filter_complex','split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer','-loop','0','Cycle.gif'],check=True)
