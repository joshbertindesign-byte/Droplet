set -e
python export.py
node validate.cjs
blender -b -t 3 -P source.py
python build.py
