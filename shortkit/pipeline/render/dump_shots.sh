#!/bin/bash
# dump_shots.sh <short dir>  - writes <short>/build/shots.json (frames, scene, light, whip/punch) for the sound mix
KIT=$(cd "$(dirname "$0")/../.." && pwd); SHORT=$(cd "$1" && pwd); mkdir -p $SHORT/build
cd $KIT/engine && npx esbuild $SHORT/story.ts --bundle --platform=node --format=cjs --outfile=$SHORT/build/.story.cjs --log-level=error
node -e "const s=require('$SHORT/build/.story.cjs'); require('fs').writeFileSync('$SHORT/build/shots.json', JSON.stringify(s.SHOTS.map(x=>({id:x.id,a:x.a,b:x.b,scene:x.scene,light:x.light,whipIn:!!x.whipIn,punch:!!x.punch})))); console.log(s.SHOTS.length,'shots, total',s.TOTAL)"
