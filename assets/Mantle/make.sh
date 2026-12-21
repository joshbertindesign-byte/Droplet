set -e
python paint.py
blender -b forms.blend -t 4 -P export.py >/tmp/exshoal
python build.py
