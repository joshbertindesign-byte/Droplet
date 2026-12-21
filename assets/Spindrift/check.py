from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
 p.evaluate('window.capture=true;window.res=448')
 p.set_content(Path('Spindrift.html').read_text())
 p.evaluate('window.ready')
 for i in [0,1,2,10]:
  p.select_option('#zone',str(i))
  p.evaluate('window.seek(1.2)')
  wet=p.evaluate('window.tally()')
  assert wet['drops']>0
  first=p.evaluate("document.querySelector('canvas').toDataURL()")
  p.evaluate('window.seek(2.0)')
  assert first!=p.evaluate("document.querySelector('canvas').toDataURL()")
  p.uncheck('#wet')
  dry=p.evaluate('window.tally()')
  assert dry["drops"]==0 and dry["ripples"]==0
  print(i,dry,wet,flush=True)
  p.check('#wet')
 p.check('#flat')
 p.click('#next')
 p.click('#prev')
 p.uncheck('#flat')
 p.evaluate("let q=document.querySelector('#pitch');q.value=29;q.dispatchEvent(new Event('input'))")
 assert not errors,errors
