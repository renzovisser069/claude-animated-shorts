#!/bin/bash
# four independent single-tab renders (own browser + own GPU process each: no tiled-canvas glitch, real parallelism)
cd /home/user/emu-remotion
export COMP=PlagueShort
T=$1
Q=$(( (T + 3) / 4 ))
for k in 0 1 2 3; do
  a=$(( k * Q )); b=$(( (k + 1) * Q - 1 )); [ $b -ge $T ] && b=$(( T - 1 ))
  setsid nohup node scripts/render.mjs out/pl_part_$a.mp4 $a $b 1.3333 1 > out/pl_r_$a.log 2>&1 < /dev/null &
done
