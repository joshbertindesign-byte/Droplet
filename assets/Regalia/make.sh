set -e
python model.py
node validate.cjs
python build.py
