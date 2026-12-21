from pathlib import Path
from playwright.sync_api import sync_playwright
import json
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1360,'height':830})
 errors=[]
 p.on("console",lambda m:errors.append(m.text[:300]) if m.type=="error" else None)
 p.on('pageerror',lambda e:errors.append(str(e)[:200]))
 p.evaluate('window.capture=true')
 p.set_content(Path('DewLab.html').read_text())
 p.evaluate('window.ready')
 p.set_default_timeout(8000)
 def set_control(name,value):
  p.evaluate("([name,value])=>{const el=document.getElementById(name);el.value=value;el.dispatchEvent(new Event('input'))}",[name,value])
 for i in range(5):
  p.evaluate('i=>{lab.choose(i);lab.draw()}',i)
  paths=p.evaluate("lab.verify()")
  print(i,len(paths),paths[0],flush=True)
  assert len(paths)==8
  assert all(r['rise']<.0001 and r['length']>0 and r['fall']>0 for r in paths)
  p.screenshot(path=f'{i}.png',full_page=True)
  p.click('#pathsTop');p.evaluate('lab.draw()')
  p.locator('#stage').screenshot(path=f'clean{i}.png')
  p.click('#pathsTop')
  data=p.evaluate('lab.data()')
  Path('paths'+str(i)+'.json').write_text(json.dumps(data,indent=1))
  assert p.evaluate('lab.restore(lab.data()).paths.map(p=>p.length)')==[r['length'] for r in paths]
  p.click('#paths')
  assert data['paths']!=p.evaluate('lab.data().paths')
  p.click('#reset')
  for a in [-30,-15,15,30]:
   set_control('tilt',a)
   ps=p.evaluate('lab.verify()')
   print(a,len(ps),flush=True)
   assert ps and all(r['rise']<.0001 and r['fall']>0 for r in ps)
 p.click('#reset')
 for key,val in [('gravity',.15),('rate',.1),('adhesion',3),('count',18),('size',14)]:
  set_control(key,val)
  assert p.evaluate('lab.data().settings')[key]==val
 for i in range(60):p.evaluate('lab.advance(.2)')
 assert all(0<=s['progress']<=1 for s in p.evaluate('lab.states()'))
 p.click('#reset')
 p.click('#step')
 p.select_option('#focus','0')
 p.click('#above');p.evaluate('lab.draw()')
 p.screenshot(path='single.png')
 p.click('#game');p.evaluate('lab.draw()')
 p.click('#home');p.evaluate('lab.draw()')
 p.set_input_files('#file','../Brook/bench.glb')
 p.wait_for_function("lab.data().asset==='bench.glb'")
 assert len(p.evaluate('lab.verify()'))>0
 print('unseen anvil',len(p.evaluate('lab.verify()')),flush=True)
 p.evaluate('lab.draw()')
 p.wait_for_timeout(300)
 p.evaluate('lab.draw()')
 assert p.evaluate("document.querySelector('#lines').toDataURL().length>20000")
 p.screenshot(path='local.png')
 p.set_viewport_size({'width':390,'height':844})
 p.wait_for_timeout(200)
 p.evaluate('lab.draw()')
 p.screenshot(path='mobile.png',full_page=True)
 assert p.evaluate('document.documentElement.scrollWidth')<=390
 assert not errors,errors
 print('OK',flush=True)
