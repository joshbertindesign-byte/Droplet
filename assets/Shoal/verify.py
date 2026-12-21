from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':850,'height':680});errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(Path('Viewer.html').read_text());p.evaluate('window.ready')
 for i,clip in enumerate(['Game','Lift','Hover','Hang','Swoop','Rise']):
  p.select_option('#which',index=i);p.select_option('#motion',label=clip,timeout=3000);p.wait_for_timeout(300);p.locator('canvas').screenshot(path=f'/tmp/an{i}.png')
 print(errors);assert not errors
