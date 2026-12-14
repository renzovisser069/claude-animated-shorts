# KNOWLEDGE — everything learned so far (read at the start of every session)

## The user
- Speaks Dutch: talk Dutch, keep replies short and concrete; the videos themselves are English.
- Wants engaging shorts: lots of motion, emotion, detail; voice-over with EXTREME emotion where the story peaks.
- Likes the realistic-countryside look of their reference (docs/STYLE_REAL.md) and our toon look.
- Delivery: ONE compact mp4 with captions (~80-100 MB, 1440x2560) as a downloadable attachment. No extra versions.
- Captions: wanted (overrides the old "no captions" rule). Reference style = one word at a time, centre.
- After every short: title (+ alternatives), description, 3-5 hashtags, tags — in English, explained in Dutch.
- Approves the script, then expects "just do it"; likes a progress line + ETA when they ask, not running commentary.
- Cares about credits: efficiency without quality loss (docs/EFFICIENCY.md).
- WANTS LOTS OF LIFE (feedback 2026-12-09): many people on screen, expressions changing on words, crowds that react
  (cheer, gasp, cry, eye-roll, dance), constant camera movement (~1.3 s shots, punches, whips, handheld drift) and
  emotional music (epic / mystic / sad / frantic + swells). Use engine/life.ts (act, cheer, tears, sparks, handheld).
- Likes the photo look (docs/STYLE_PHOTO.md) for outdoor stories.
- Goal: more virality. Analytics of easter-island: 3.1x views, but 37 % swiped away and ~1/3 lost in the first
  10 s -> follow SCRIPT_GUIDE 'Retention rules' (hook in frame 0, 35-45 s, loop ending).
- Sphinx (rules applied): stayed 63 -> 72 %, but APV 52 % and the 2-8 s drop remains (recap after the hook).
  Next: rules 7-10 (no recap, cold open on the climax, 25-35 s, tight pauses).
- Molasses (2026-12-13): rules 7-10 applied (no recap, 96 words, 36 s, pauses <= 0.15 s, tempo 1.0). Check its
  analytics before the next short: did the 2-8 s drop shrink?

## House rules (from the original skill + the user)
- Story, characters, voice are OUR OWN. Reference videos are style study only: never upload / publish / name them.
- Jokes are researched real facts; disputed claims left out; sources at the top of the script.
- Mix: music 10 LU under the voice, SFX 13 LU under, master -15 LUFS, <= -1.2 dBTP.
- Final 2K vertical 1440x2560 (render scale 4/3), 30 fps.
- Save (commit) after every step. Never commit mp4s or model weights.

## Environment (cloud session)
- Repos: `renzovisser069/claude-animated-shorts` (this skill + shortkit + shorts), `.../stickman-video-director`.
  Work branch: `claude/sleepy-hawking-lv0yjg`. No PRs unless asked.
- Cloud environment "animated-shorts (voice models)" allows Hugging Face (6 hosts, see WORKFLOW step 0).
- Rendering: Chromium at /opt/pw-browsers/chromium-1243/chrome-linux64/chrome, SwiftShader WebGL (CPU), 4 cores,
  16 GB RAM. Session workers get restarted (sometimes after hours): every long job must be resumable / detached
  (`setsid nohup`), chunked, and re-armed after a restart.
- vidIQ MCP: ~1 credit (renews monthly to 150); voiceover costs ~28 / 1000 chars -> use the local voice pipeline.
- Python: system python3.13 (scipy, pillow for mix / captions / QA); `~/cbenv` python3.11 venv for Chatterbox +
  faster-whisper + transformers 5.2 (setup.sh rebuilds it).

## Shorts made (sources in examples/ and the repo's shorts/)
| Short | Look | Length | Notes |
|---|---|---|---|
| The Bridge That Fell for a Song (1831 Broughton) | toon | 67 s | the original skill's proof (templates/bridge) |
| The War Australia Lost to Birds (Emu War 1932) | toon outback | 68 s | Kokoro voice (no emotion), 24 shots, truck, Lewis guns, emus |
| The City That Couldn't Stop Dancing (1518) | toon medieval | 68 s | emotional Chatterbox voice, 43 shots, 400 dancers, karaoke captions |
| Why 4 Soldiers Could Lift a 40-Ton Tank (Ghost Army) | real | 68 s | vidIQ-picked idea; Sherman/truck/gun/bike/boat models, café, Rhine; 35 shots |
| How Easter Island's Giant Statues "Walked" | photo | 63 s | first photo look: HDRI, PBR, Blender moai, island terrain + sea, rope teams, island music |
| Napoleon Didn't Shoot the Sphinx's Nose Off | photo | 46 s | first short with the retention rules: hook in frame 0, loop ending |
| This Wave Killed 21 People (Great Molasses Flood 1919) | photo+ | 36 s | retention rules 1-10 from the start; first visual-upgrade short: splat terrain, LiquidSurface wave, 3D particles, N8AO, haze, per-scene grade, Blender tank/warehouses/El |
| demo-meadow | real | 7 s | the kit's template; framecheck / early-stop voice / shared bundle tested |

## Timings measured
- Voice: ~55 s per line with early stop (was ~2-3 min). Whisper word timings: exact.
- Stills: 5-15 s each at 0.5 scale (fresh tab).
- 2K render: 2-4 min per 32-frame chunk per worker on a free machine; 3 workers' worth slower under load.
  68 s toon short with 400 dancers: ~2.5-3 h; realistic demo: ~4 s/frame/worker.
- Final encode (crf 22 slow): ~5-10 min for 68 s.

## Cost so far (list-price estimate, pipeline/cost/cost.sh)
- Bridge + emu + plague + kit in ONE conversation: $84.6, 419 turns, ~536 k context tokens per turn. Lesson: one
  fresh session per short (docs/EFFICIENCY.md #1). Log each new short's cost here: | short | turns | $ |.
- | easter-island | 80 msgs | $10.3 | (long session: context ~400 k per turn — a fresh session would have been cheaper)
- | ghost-army | 66 msgs | $9.0 | (render ~45 min with 4 workers, 2043 frames)
- | molasses | 124+ msgs | $15.2+ | (ledger covers the post-compaction transcript only; heavy photo-upgrade build + Blender assets; render ~70 min with 2 workers, 1068 frames)

## Tools evaluated
- ruflo (github.com/renzovisser069/ruflo, fork of ruvnet/ruflo, MIT): agent meta-harness. Adopted: the cost
  tracker (vendored in pipeline/cost). Not adopted (see docs/RUFLO.md): swarms, memory DB, music plugin, routing.

## Ideas list (to discuss with the user)
- Realistic look upgrades: cars on roads, water, houses in the realistic style, grass parting under feet.
- More animals (cows, sheep, birds in flight), weather (rain, wind gusts with flying leaves), night look.
