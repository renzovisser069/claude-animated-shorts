#!/bin/bash
# waits for all 64 chunks (restarting any worker that died), checks every frame, assembles the compact captioned mp4
cd /home/user/emu-remotion
while [ "$(ls out/plc/c_*.mp4 2>/dev/null | grep -vc tmp)" -lt 64 ]; do
  n=$(pgrep -fc "render_chunks.mjs"); [ "$n" -lt 4 ] && scripts/render_plague.sh
  sleep 60
done
ls out/plc/c_*.mp4 | grep -v tmp | sort | sed "s|^|file '$PWD/|; s|$|'|" > out/plc/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/plc/list.txt -c copy out/plague_frames.mp4
echo "frames: $(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 out/plague_frames.mp4)"
echo "bad: [$(python3 scripts/detect_bad.py out/plague_frames.mp4 0)] spikes: $(python3 scripts/spikes.py out/plague_frames.mp4 0)"
A=/home/user/plague-short/audio/mix.wav; ASS=/home/user/plague-short/captions/captions.ass
ffmpeg -v error -y -i out/plague_frames.mp4 -i $A -vf "ass=$ASS" -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -crf 22 -preset slow -profile:v high -level 5.1 -tune animation -maxrate 18M -bufsize 36M -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 192k -movflags +faststart -shortest dansplaag.mp4
ls -la dansplaag.mp4; echo FINISHED
