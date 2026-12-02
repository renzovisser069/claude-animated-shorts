#!/bin/bash
# final: four parts + emotional voice / score / sfx mix, with and without karaoke captions; also a compact upload copy
set -e
cd /home/user/emu-remotion
A=/home/user/plague-short/audio/mix.wav
ASS=/home/user/plague-short/captions/captions.ass
IN="-i out/pl_part_0.mp4 -i out/pl_part_512.mp4 -i out/pl_part_1024.mp4 -i out/pl_part_1536.mp4 -i $A"
CC="[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,format=yuv420p"
ENC="-c:v libx264 -crf 16 -preset medium -pix_fmt yuv420p -r 30 -c:a aac -b:a 320k -movflags +faststart"
ffmpeg -v error -y $IN -filter_complex "$CC,ass=$ASS[v]" -map "[v]" -map 4:a:0 $ENC -shortest dansplaag_final_captions.mp4
ffmpeg -v error -y $IN -filter_complex "$CC[v]" -map "[v]" -map 4:a:0 $ENC -shortest dansplaag_final.mp4
ffmpeg -v error -y -i dansplaag_final_captions.mp4 -c:v libx264 -crf 22 -preset slow -profile:v high -level 5.1 -tune animation -maxrate 18M -bufsize 36M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart dansplaag_klein.mp4
echo ASSEMBLED
