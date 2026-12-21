from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:180]) if m.type=='error' else None)
 p.evaluate('window.capture=true;window.res=448')
 p.set_content(Path('Underleaf.html').read_text())
 p.evaluate('window.ready')
 assert '"style":"roof"' not in Path('overworld.ts').read_text()
 assert p.locator('#zone option').count()==13
 def get():
  items=p.evaluate('window.details()')
  for m in items:
   if m['plane']=='activity': assert m['level'] in [0,1]
   else: assert m['level'] in [1,2]
  return items
 items=get()
 assert {m['plane'] for m in items}=={'activity','back','far'}
 assert all(m['level']==2 for m in items if m['plane']=='far')
 for k in ['burrow','loft','fallen']:
  assert any(m['key']==k and m['layer']=='scenery' and m['z']==-190 for m in items)
 assert any(m['key']=='town:lamp' and m['z']==-80 for m in items)
 def pitch(a):
  p.evaluate("v=>{let q=document.querySelector('#pitch');q.value=v;q.dispatchEvent(new Event('input'))}",a)
 pitch(34)
 pitch(34)
 p.check('#flat')
 p.uncheck('#flat')
 assert all(m['level']==1 for m in get() if m['plane']=='far' and m['key'] in ['sedge','fourleaf'])
 pitch(14)
 p.check('#flat')
 assert all(m['level']==2 for m in get() if m['plane']=='far')
 p.uncheck('#flat')
 for i in range(13):
  p.select_option('#zone',str(i))
  get()
  p.evaluate('window.seek(1.2)')
  first=p.evaluate("document.querySelector('canvas').toDataURL()")
  p.evaluate('window.seek(2.4)')
  assert first!=p.evaluate("document.querySelector('canvas').toDataURL()"),i
  print(i,'OK',flush=True)
 assert not errors,errors
