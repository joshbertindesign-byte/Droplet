from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64
subprocess.run(['esbuild','render.js','--bundle','--loader:.glb=dataurl','--loader:.png=dataurl','--loader:.webp=dataurl','--minify','--outfile=/tmp/underleaf.js'],check=True)
Path('Underleaf.html').write_text(Path('shell.html').read_text()+'<script>'+Path('/tmp/underleaf.js').read_text()+'</script>')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on("console",lambda m:print(m.text[:350],flush=True) if m.type=="error" else None)
 p.on('pageerror',lambda e:print(str(e)[:200]))
 p.evaluate("window.capture=true;window.res=1152")
 p.set_content(Path('Underleaf.html').read_text())
 p.evaluate('window.ready')
 for i in [1,0,3,2,*range(4,13)]:
  p.evaluate('i=>window.load(i)',i)
  print(i,p.evaluate("window.tally()"),flush=True)
  data=p.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',.94)")
  Path(f'{i:02}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
 p.evaluate('window.load(1)')
 p.check('#flat')
 Path('flat.jpg').write_bytes(base64.b64decode(p.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',.94)").split(',')[1]))
