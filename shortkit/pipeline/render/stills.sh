#!/bin/bash
# stills.sh <short dir> [frames|mid] [scale=0.5]  - quick look stills (fresh tab each: never glitched) + a contact sheet
KIT=$(cd "$(dirname "$0")/../.." && pwd); SHORT=$(cd "$1" && pwd); FR=${2:-mid}; SC=${3:-0.5}
COMP=$(python3 -c "import json; print(json.load(open('$SHORT/script.json'))['comp'])"); mkdir -p $SHORT/build/stills
if [ "$FR" = "mid" ]; then $KIT/pipeline/render/dump_shots.sh $SHORT >/dev/null; FR=$(python3 -c "import json; print(','.join(str((s['a']+s['b'])//2) for s in json.load(open('$SHORT/build/shots.json'))))"); fi
cd $KIT/engine && COMP=$COMP node scripts/stills.mjs $SHORT/build/stills/s_ $FR $SC 2>&1 | grep -E "^still|Error" | grep -v "Failed to load"
cd $SHORT/build/stills && python3 $KIT/pipeline/render/sheet.py s_ $FR sheet.jpg 10 && echo "sheet: $SHORT/build/stills/sheet.jpg"
