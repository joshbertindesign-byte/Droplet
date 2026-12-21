from playwright.sync_api import sync_playwright
from pathlib import Path
import base64,subprocess
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.evaluate('window.capture=true')
 p.set_content(Path('Dewvale.html').read_text())
 p.evaluate('window.ready')
 proc=subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','15','-vcodec','mjpeg','-i','-','-vcodec','libx264','-threads','3','-pix_fmt','yuv420p','-preset','veryfast','-crf','17','-movflags','+faststart','Walk.mp4'],stdin=subprocess.PIPE)
 landed=set()
 for i in range(222):
  data,state=p.evaluate('[window.frame(),window.state()]')
  if state[2]:landed.add(state[1])
  if i%30==0:print(i,state,flush=True)
  proc.stdin.write(base64.b64decode(data.split(',')[1]))
 proc.stdin.close()
 assert proc.wait()==0
 print(state,landed)
 assert state[0]>2950 and len(landed)>=7
 p.evaluate('document.querySelector("#flat").click();document.querySelector("#stops button").click()')
 for i in range(4):
  p.select_option('#outfit',index=i)
  p.evaluate('window.frame()')
 p.keyboard.down('ArrowRight');p.keyboard.press('Space')
 p.evaluate('window.frame()')
 assert p.evaluate('window.state()[0]>510 && window.state()[1]>0 && window.state()[3]')
 assert not errors, errors
 print('Route and controls OK')
