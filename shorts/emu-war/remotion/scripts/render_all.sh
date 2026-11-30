#!/bin/bash
cd /home/user/emu-remotion
for r in "0 519" "520 1039" "1040 1559" "1560 2053"; do
  set -- $r
  [ -f out/part_$1.mp4 ] && continue
  node scripts/render.mjs out/part_$1.tmp.mp4 $1 $2 1.3333 3 > out/render_$1.log 2>&1 && mv out/part_$1.tmp.mp4 out/part_$1.mp4
done
echo ALLDONE > out/render_done.txt
