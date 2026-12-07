#!/bin/bash
# run.sh <short dir> [workers=4]  - start (or resume) the chunk workers for a short (comp id from script.json)
KIT=$(cd "$(dirname "$0")/../.." && pwd); SHORT=$(cd "$1" && pwd); NW=${2:-4}
COMP=$(python3 -c "import json,sys; print(json.load(open('$SHORT/script.json'))['comp'])")
OUT=$SHORT/build/chunks; mkdir -p $OUT; rm -f $OUT/*.tmp.mp4
cd $KIT/engine
BUNDLE=$SHORT/build/bundle
pgrep -f "render_chunks.mjs $COMP" >/dev/null || { rm -rf $BUNDLE; node scripts/bundle.mjs $BUNDLE > $OUT/bundle.log 2>&1 || { echo "bundle failed: $OUT/bundle.log"; exit 1; }; }
for k in $(seq 0 $((NW - 1))); do
  pgrep -f "render_chunks.mjs $COMP $k " >/dev/null && continue
  BUNDLE=$BUNDLE setsid nohup node $KIT/engine/scripts/render_chunks.mjs $COMP $k $NW $OUT >> $OUT/worker_$k.log 2>&1 < /dev/null &
done
echo "workers running for $COMP -> $OUT"
