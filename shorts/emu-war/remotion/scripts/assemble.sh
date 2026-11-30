#!/bin/bash
# final: repaired part 1 (PNG frames) + parts 2-4, voice/music/sfx mix, with and without burned-in captions
set -e
cd /home/user/emu-remotion
A=/home/user/emu-short/audio/mix.wav
ASS=/home/user/emu-short/captions/captions.ass
IN="-framerate 30 -start_number 0 -i out/frames/f%04d.png -i out/p_520.tmp.mp4 -i out/p_1032.tmp.mp4 -i out/p_1544.tmp.mp4 -i $A"
CC="[0:v]trim=end_frame=520,setpts=PTS-STARTPTS[a];[a][1:v][2:v][3:v]concat=n=4:v=1:a=0,format=yuv420p"
ENC="-c:v libx264 -crf 16 -preset medium -pix_fmt yuv420p -r 30 -c:a aac -b:a 320k -movflags +faststart"
ffmpeg -v error -y $IN -filter_complex "$CC,ass=$ASS[v]" -map "[v]" -map 4:a:0 $ENC -shortest emu_war_final_captions.mp4
ffmpeg -v error -y $IN -filter_complex "$CC[v]" -map "[v]" -map 4:a:0 $ENC -shortest emu_war_final.mp4
echo ASSEMBLED
