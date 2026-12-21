from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_content(Path('Viewer.html').read_text())
 p.wait_for_selector('main canvas',timeout=12000)
 assert p.locator('#pick option').count()==22
 p.select_option('#pick',label='bank')
 p.click('text=Side')
 for label in ['Middle','Far','Near']:p.locator('select').last.select_option(label=label)
 assert not errors,errors
 print("Viewer passed")
