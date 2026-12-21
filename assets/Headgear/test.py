from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(Path('Viewer.html').read_text());p.evaluate('window.ready')
 for n in ['Beekeeper','Luchador','Bare','Compare','Pirate']:
  p.evaluate('document.getElementById("next").click()');p.wait_for_function('n=>document.querySelector("#items .active").textContent===n',arg=n,timeout=2500)
 p.evaluate('document.querySelector("#prev").click()')
 for i,m in enumerate(['Dash','SendDown','Run']):
  p.select_option('#motion',label=m);p.wait_for_timeout(380)
  import base64
  Path(f'/tmp/hp{i}.png').write_bytes(base64.b64decode(p.evaluate('document.querySelector("canvas").toDataURL().split(",")[1]')))
 print(errors);assert not errors
