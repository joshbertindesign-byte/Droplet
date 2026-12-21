from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64
subprocess.run(['esbuild','render.js','--bundle','--loader:.glb=dataurl','--loader:.png=dataurl','--loader:.webp=dataurl','--minify','--outfile=/tmp/habitat.js'],check=True)
Path('Habitat.html').write_text(Path('shell.html').read_text()+'<script>'+Path('/tmp/habitat.js').read_text()+'</script>')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on('pageerror',lambda e:print(str(e)[:200]))
 p.set_content(Path('Habitat.html').read_text())
 p.evaluate('window.ready')
 for i in range(13):
  p.evaluate('i=>window.load(i)',i)
  data=p.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',.94)")
  Path(f'{i:02}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
 p.evaluate('window.load(1)')
 p.check('#flat')
 Path('flat.jpg').write_bytes(base64.b64decode(p.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',.94)").split(',')[1]))
