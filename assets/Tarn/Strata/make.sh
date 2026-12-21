set -e
python paint.py
blender -b forms.blend -t 3 -P export.py >/tmp/texport
