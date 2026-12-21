from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page();errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(Path('Viewer.html').read_text());p.evaluate('window.ready')
 p.click('#pause')
 for n in range(1,4):
  p.select_option('#cls',index=n)
  for i in range(5):p.locator('#tiers button').nth(i).click()
  p.click('#bare');p.click('#all')
 p.select_option('#cls',index=0)
 for s in ['Dash','Carry','Jump','Run']:p.select_option('#motion',label=s)
 for i in [1,2,3,0]:p.select_option('#finish',index=i)
 p.click('#mirror');p.click('#reset');p.click('#pause')
 assert p.locator('#motion option').count()==30
 assert not errors,errors
 print('offline viewer OK')
