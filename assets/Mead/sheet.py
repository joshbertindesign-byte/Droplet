"""Mead · sheet.py — lays the preview pictures out on one sheet (Sheet.png). Run after build.py."""
import json, pathlib
from PIL import Image, ImageDraw, ImageFont

here = pathlib.Path(__file__).parent
BACK, INK, SOFT = (189, 220, 221), (43, 18, 35), (70, 96, 102)     # the study backdrop, plum ink, a quiet teal-grey
W, M, GAP = 2400, 60, 30


def font(size, weight='Regular'):
    for path in ('/usr/share/fonts/opentype/inter/Inter-%s.otf' % weight, '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'):
        if pathlib.Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def pic(name, width=None, times=None):
    """A picture scaled to a width, or enlarged a whole number of times with hard pixels (for the 1x checks)."""
    im = Image.open(here / name).convert('RGB')
    if times:
        return im.resize((im.width * times, im.height * times), Image.NEAREST)
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


counts = json.loads((here / 'counts.json').read_text())
rows = []          # each row: a list of (picture, caption), laid left to right


def row(*cells):
    rows.append(cells)


full, half = W - 2 * M, (W - 2 * M - GAP) // 2
family = pic('Family.png', full - 1080 - GAP)
scale = pic('Scale.png', times=2)
side = Image.new('RGB', (family.width, 1080), BACK)
side.paste(family, (0, 0))
side.paste(scale, (0, 1080 - scale.height))
ImageDraw.Draw(side).text((0, family.height + 14), 'With the keeper and a bee under the game\'s lights, 22° lens at 15°', INK, font(25, 'Medium'))
row((pic('Angle.png', 1080), 'Study render'),
    (side, 'Game scale ×2 · Slip crate, sack and cannon, the original hive, the revision, the keeper, a bee'))
row((pic('Turn.png', full), 'Front, three-quarter, side, rear'))
row((pic('Clay.png', half), 'Clay'), (pic('Wire.png', half), 'Wireframe · %d triangles' % counts['revised']))
row((pic('UV.png', half), 'Checker · 32 squares per map'), (pic('Door.png', half), 'The doorway from below, level and above'))
if 'tributary' in counts:      # Tributary's hive was there to compare with
    versus = pic('Hives.png', times=3)
    text = 'Game scale ×3 · motion prop {:,} triangles, Tributary {:,}, Mead {:,}'.format(counts['original'], counts['tributary'], counts['revised'])
else:
    versus = pic('Compare.png', times=3)
    text = 'Game scale ×3 · original {:,} triangles, revised {:,}'.format(counts['original'], counts['revised'])
rest = (full - versus.width - 2 * GAP) // 2
row((versus, text), (pic('hive.png', rest), 'The 512px base colour'), (pic('hive-uv.png', rest), 'UV layout · 33 islands'))

head = 190
height = head + sum(max(c[0].height for c in r) + 58 + GAP for r in rows) + M - GAP
sheet = Image.new('RGB', (W, height), BACK)
draw = ImageDraw.Draw(sheet)
draw.text((M, 52), 'Mead · the keeper\'s hive', INK, font(68, 'Bold'))
draw.text((M, 136), 'Droplet prop study in the Slip pipeline · one static mesh, one 512px base colour · game pixels, Y up, base origin', SOFT, font(27))
y = head
for r in rows:
    x, tall = M, max(c[0].height for c in r)
    for im, text in r:
        sheet.paste(im, (x, y + tall - im.height))
        assert draw.textlength(text, font(25, 'Medium')) <= im.width, text      # a caption stays under its picture
        draw.text((x, y + tall + 14), text, INK, font(25, 'Medium'))
        x += im.width + GAP
    y += tall + 58 + GAP
sheet.save(here / 'Sheet.png', optimize=True)
print('Sheet.png', sheet.size)
