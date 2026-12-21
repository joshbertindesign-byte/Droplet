from playwright.sync_api import sync_playwright
import pathlib,base64,subprocess,tempfile
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 js=d+'/scene.js'
 subprocess.run(['esbuild','render.js','--bundle','--loader:.png=dataurl','--loader:.webp=dataurl','--loader:.glb=dataurl','--minify','--outfile='+js],check=True)
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 t=b.new_page()
 t.on('pageerror',lambda e:print(e.stack))
 pathlib.Path('Viewer.html').write_text(pathlib.Path('shell.html').read_text()+'<script>'+pathlib.Path(js).read_text()+'</script>')
 t.evaluate('window.build=true;window.fast='+str(bool(__import__('os').getenv('FAST'))).lower()+'')
 t.set_content(pathlib.Path('shell.html').read_text())
 t.add_script_tag(path=js)
 for name,data in t.evaluate('window.ready.then(()=>window.output)').items():
  pathlib.Path(name).write_bytes(base64.b64decode(data.split(',')[1]))
 print(t.evaluate("window.report"))
