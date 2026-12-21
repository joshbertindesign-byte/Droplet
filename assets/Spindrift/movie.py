from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 p.on("console",lambda m:print(m.text[:350],flush=True) if m.type=="error" else None)
 p.on('pageerror',lambda e:print(str(e)[:200]))
 p.evaluate("window.capture=true;window.res=864")
 p.set_content(Path('Spindrift.html').read_text())
 p.evaluate('window.ready')
 video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','20','-vcodec','mjpeg','-i','-','-c:v','libx264','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','AfterRain.mp4'],stdin=subprocess.PIPE)
 for i in [0,1,10]:
  if i:p.evaluate('i=>window.load(i)',i)
  for j in range(84):
   data=p.evaluate("""t=>{window.seek(t);return document.querySelector('canvas').toDataURL('image/jpeg',.95)}""",j/20)
   video.stdin.write(base64.b64decode(data.split(',')[1]))
   if j%20==0:print(i,j,flush=True)
 video.stdin.close()
 assert video.wait()==0
