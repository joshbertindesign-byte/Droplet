set -e
python paint.py
blender -b forms.blend -t 3 -P export.py >/tmp/trex 2>&1
python build.py
