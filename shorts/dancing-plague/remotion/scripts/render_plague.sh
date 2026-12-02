#!/bin/bash
# start (or resume) the four chunk workers; finished chunks are skipped
cd /home/user/emu-remotion
for k in 0 1 2 3; do
  pgrep -f "render_chunks.mjs $k " >/dev/null && continue
  setsid nohup node scripts/render_chunks.mjs $k 4 2048 32 >> out/plc_$k.log 2>&1 < /dev/null &
done
