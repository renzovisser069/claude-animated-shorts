#!/bin/bash
# framecheck.sh <short dir>  - checks every shot WITHOUT rendering: each subject point (shot.subjects) must be inside
# the 9:16 frame (with a 6 % margin) at 5 moments of the shot, not behind the lens, and not closer than 0.6 m.
# Also flags shots longer than 3.5 s and lens positions below the ground. Run it before stills.sh: framing bugs were
# the main cause of extra still rounds.
KIT=$(cd "$(dirname "$0")/../.." && pwd); SHORT=$(cd "$1" && pwd); mkdir -p $SHORT/build
cd $KIT/engine && npx esbuild $SHORT/story.ts --bundle --platform=node --format=cjs --outfile=$SHORT/build/.story.cjs --log-level=error
node -e "
const s = require('$SHORT/build/.story.cjs'); let bad = 0;
for (const sh of s.SHOTS) {
  const msgs = [], len = (sh.b - sh.a) / 30;
  if (len > 3.5 && !String(sh.scene).includes('drone')) msgs.push('long shot ' + len.toFixed(1) + ' s (split it on a word?)');
  for (const u of [0.02, 0.25, 0.5, 0.75, 0.98]) {
    const m = Math.min(6, Math.floor((sh.b - sh.a) / 4)), f = Math.round(sh.a + m + u * (sh.b - sh.a - 1 - 2 * m)), c = s.camAt(sh.id, f); // skip whip / punch edges
    if (c.pos[1] < 0.15) msgs.push('f' + f + ' lens below ground');
    if (!sh.subjects) continue;
    const fw = c.look.map((v, i) => v - c.pos[i]), n = Math.hypot(...fw); fw.forEach((_, i) => fw[i] /= n);
    let rt = [fw[2], 0, -fw[0]]; const rn = Math.hypot(...rt) || 1; rt = rt.map((v) => -v / rn);
    const up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
    const ty = Math.tan(c.fov * Math.PI / 360), tx = ty * 9 / 16;
    for (const p of sh.subjects(f)) {
      const d = p.map((v, i) => v - c.pos[i]), z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2];
      if (z <= 0) { msgs.push('f' + f + ' subject behind the lens ' + JSON.stringify(p)); continue; }
      const x = (d[0] * rt[0] + d[1] * rt[1] + d[2] * rt[2]) / (z * tx), y = (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / (z * ty);
      if (Math.hypot(...d) < 0.6) msgs.push('f' + f + ' subject too close (' + Math.hypot(...d).toFixed(2) + ' m)');
      if (Math.abs(x) > 0.94 || Math.abs(y) > 0.94) msgs.push('f' + f + ' subject out of frame x=' + x.toFixed(2) + ' y=' + y.toFixed(2) + ' ' + JSON.stringify(p));
    }
  }
  const uniq = [...new Set(msgs)];
  if (uniq.length) { bad++; console.log('shot ' + sh.id + ' [' + sh.scene + '] ' + sh.a + '-' + sh.b + ':\n  ' + uniq.slice(0, 6).join('\n  ')); }
}
const missing = s.SHOTS.filter((x) => !x.subjects).map((x) => x.id);
console.log(bad ? bad + ' shot(s) to fix' : 'all shots OK', missing.length ? '| shots without subjects (not checked): ' + missing.join(',') : '');
"
