from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(open('Viewer.html').read())
 p.evaluate('window.ready')
 for i in range(14):
  p.select_option('#which',index=i);p.select_option('#mode',index=i%4)
  for j in ['front','rear','angle']:p.click('#'+j,timeout=2500)
 p.click('#spin');p.wait_for_timeout(250);p.click('#spin')
 print(errors)
