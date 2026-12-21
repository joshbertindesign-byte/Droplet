from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,base64
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1200,'height':800})
 p.evaluate('window.capture=true')
 p.set_content(Path('DewLab.html').read_text())
 p.evaluate('window.ready')
 p.evaluate("""()=>{
 document.querySelector('#stage').style.cssText='position:fixed;left:0;top:0;width:768px;height:432px'
 window.video=document.createElement('canvas')
 video.width=768;video.height=432
 window.background=new Image()
 background.src=document.querySelector('#art').style.backgroundImage.slice(5,-2)
 return background.decode()
 }""")
 p.wait_for_timeout(200)
 video=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','-','-c:v','libx264','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','DewLab.mp4'],stdin=subprocess.PIPE)
 for i in range(5):
  p.evaluate('i=>{lab.choose(i);lab.draw()}',i)
  for j in range(96):
   data=p.evaluate("""([i,j])=>{
    lab.advance(1/24);lab.draw()
    let c=video.getContext('2d')
    if(!window.back){
     let a=window.back=document.createElement('canvas');a.width=768;a.height=432
     let b=a.getContext('2d');b.fillStyle='#0c272b';b.fillRect(0,0,768,432);b.filter='blur(11px)';b.globalAlpha=.23;b.drawImage(background,-40,-40,850,520)
    }
    c.drawImage(back,0,0);c.drawImage(document.querySelector('#scene'),0,0)
    c.globalAlpha=Math.min(1,Math.max(0,(52-j)/9));c.drawImage(document.querySelector('#lines'),0,0);c.globalAlpha=1
    c.fillStyle='#cff8a9';c.font='bold 11px sans-serif';c.fillText('D R O P L E T   /   D E W   E N G I N E',22,28)
    c.font='24px Georgia';c.fillStyle='white';c.fillText(lab.data().asset,22,57)
    c.font='14px sans-serif';c.fillStyle='#adeae5';c.fillText(j<49?'Generated paths':'Surface view',22,407)
    c.fillStyle='#a2ece1';c.fillRect(0,429,768*(i+j/96)/5,3)
    return video.toDataURL('image/jpeg',.94)
   }""",[i,j])
   video.stdin.write(base64.b64decode(data.split(',')[1]))
  print(i,flush=True)
 video.stdin.close()
 assert video.wait()==0
