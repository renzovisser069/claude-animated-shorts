#!/bin/bash
# writes the plague shot table (frames, scene, light, whip/punch flags) to $1 as JSON
cd /home/user/emu-remotion
S=/tmp/claude-0/dump_story.cjs
npx esbuild src/videos/plague/story.ts --bundle --platform=node --format=cjs --outfile=$S --log-level=error
node -e "const s=require('$S'); require('fs').writeFileSync('$1', JSON.stringify(s.SHOTS.map(x=>({id:x.id,a:x.a,b:x.b,scene:x.scene,light:x.light,whipIn:!!x.whipIn,punch:!!x.punch})))); console.log(s.SHOTS.length,'shots, total',s.TOTAL)"
