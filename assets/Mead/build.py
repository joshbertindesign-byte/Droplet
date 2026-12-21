"""Mead · build.py — bundles the viewer and takes the preview pictures.

    python build.py                    (in assets/Mead: the other kits are found one folder up)
    ASSETS=/path/to/assets python build.py

Needs esbuild and three on PATH/NODE_PATH, Python Playwright and Chromium (CHROMIUM, else /usr/bin/chromium).
"""
import base64, os, pathlib, subprocess, tempfile
from playwright.sync_api import sync_playwright

here = pathlib.Path(__file__).parent
assets = pathlib.Path(os.getenv('ASSETS', here.parent))
chromium = os.getenv('CHROMIUM', '/usr/bin/chromium')
# Guests for Scale.png, Family.png and Hives.png. They are passed in at build time, so Viewer.html stays small.
guests = dict(keeper='droplet-motion/Rigs/beekeeper.glb', bee='droplet-models/Enemies/bee.glb',
              crate='Slip/crate.glb', sack='Slip/sack.glb', cannon='Slip/cannon.glb', tributary='Tributary/hive.glb')
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    js = d + '/scene.js'
    subprocess.run(['esbuild', str(here / 'render.js'), '--bundle', '--loader:.png=dataurl', '--loader:.glb=dataurl', '--minify',
                    '--alias:@assets=' + str(assets), '--log-level=warning', '--outfile=' + js], check=True)
    shell = (here / 'shell.html').read_text()
    (here / 'Viewer.html').write_text(shell + '<script>' + pathlib.Path(js).read_text() + '</script>')
    browser = pw.chromium.launch(executable_path=chromium, args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page()
    page.on('pageerror', lambda e: print(e))
    page.set_content(shell)
    extras = {k: 'data:model/gltf-binary;base64,' + base64.b64encode((assets / v).read_bytes()).decode()
              for k, v in guests.items() if (assets / v).exists()}
    page.evaluate('x => { window.build = true; window.extras = x }', extras)
    page.add_script_tag(path=js)
    for name, data in page.evaluate('window.ready.then(() => window.output)').items():
        (here / name).write_bytes(base64.b64decode(data.split(',')[1]))
        print(name)
