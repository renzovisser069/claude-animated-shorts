#!/bin/bash
# finish.sh <short dir> [caption style word|karaoke|chunk|none] - waits for every chunk (restarting dead workers),
# checks every frame (tiled-canvas glitch + 1-frame flashes), burns in the captions, adds the mix, writes
# <short>/build/final.mp4 (compact upload copy: 1440x2560, crf 22, <= 18 Mb/s, AAC 192k).
KIT=$(cd "$(dirname "$0")/../.." && pwd); SHORT=$(cd "$1" && pwd); STYLE=${2:-word}; B=$SHORT/build; OUT=$B/chunks
exec 9>"$B/.finish.lock"; flock -n 9 || { echo "finish.sh already running for $SHORT"; exit 0; }
COMP=$(python3 -c "import json; print(json.load(open('$SHORT/script.json'))['comp'])")
$KIT/pipeline/render/dump_shots.sh $SHORT >/dev/null
TOTAL=$(python3 -c "import json; print(json.load(open('$SHORT/build/shots.json'))[-1]['b'])"); NCH=$(( (TOTAL + 31) / 32 ))
while [ "$(ls $OUT/c_*.mp4 2>/dev/null | grep -vc tmp)" -lt "$NCH" ]; do
  [ "$(pgrep -fc "render_chunks.mjs $COMP")" -lt 1 ] && $KIT/pipeline/render/run.sh $SHORT ${NW:-4}
  sleep 60
done
ls $OUT/c_*.mp4 | grep -v tmp | sort | sed "s|^|file '|; s|$|'|" > $OUT/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $OUT/list.txt -c copy $B/frames.mp4
echo "frames: $(ffprobe -v error -count_frames -show_entries stream=nb_read_frames -of csv=p=0 $B/frames.mp4) (expected $TOTAL)"
echo "glitch frames: [$(python3 $KIT/pipeline/render/detect_bad.py $B/frames.mp4 0)]  flashes: $(python3 $KIT/pipeline/render/spikes.py $B/frames.mp4 0)"
VF="format=yuv420p"; [ "$STYLE" != "none" ] && python3 $KIT/pipeline/captions/make_ass.py $SHORT $STYLE && VF="ass=$B/captions.ass,format=yuv420p"
ffmpeg -v error -y -i $B/frames.mp4 -i $B/audio/mix.wav -vf "$VF" -map 0:v:0 -map 1:a:0 \
  -c:v libx264 -crf 23 -preset slow -profile:v high -level 5.1 -tune animation -maxrate 10.5M -bufsize 21M -pix_fmt yuv420p -r 30 \
  -c:a aac -b:a 192k -movflags +faststart -shortest $B/final.tmp.mp4 && mv $B/final.tmp.mp4 $B/final.mp4
ls -la $B/final.mp4; echo FINISHED
