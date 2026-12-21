"""Mead · verify.py — opens Viewer.html and works every control. Prints any page errors (an empty list is a pass)."""
import os, pathlib
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).parent
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/usr/bin/chromium'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content((here / 'Viewer.html').read_text())
    page.evaluate('window.ready')
    for i in range(3):
        for j in range(4):
            page.select_option('#which', index=i)
            page.select_option('#mode', index=j)
            for button in ['front', 'rear', 'angle']:
                page.click('#' + button, timeout=2500)
    page.click('#size'); page.click('#size')
    page.click('#spin'); page.wait_for_timeout(250); page.click('#spin')
    # the picture is not blank: with one hive shown, the middle of the canvas is not the backdrop colour
    page.select_option('#which', index=0)
    page.select_option('#mode', index=0)
    lit = page.evaluate('''() => { const c = document.querySelector('canvas'), x = document.createElement('canvas'); x.width = c.width; x.height = c.height
        const g = x.getContext('2d'); g.drawImage(c, 0, 0); const d = g.getImageData(c.width / 2, c.height / 2, 1, 1).data; return [d[0], d[1], d[2]] }''')
    print('errors', errors, '| middle pixel', lit)
    assert not errors and lit != [189, 220, 221]
