---
name: cartoon-3d-short
description: Make 20-70 s vertical animated story shorts with flat 2D cartoon characters in a 3D world, rendered with three.js inside Remotion, in two looks - "real" (near-photoreal countryside: 3D grass, full trees, cumulus clouds, roads; no world ink) and "toon" (storybook town with ink lines, like the bridge / emu-war / dancing-plague shorts) - with an emotional cloned voice-over (Chatterbox, Whisper-checked takes), original music + synthesized SFX on word cues, burned-in captions, and a resumable glitch-checked 2K render. Use when the user asks for a new short / animated video / "zelfde stijl" / "maak een nieuwe short", gives a video idea or topic, shares a reference video to match, or asks to improve the shorts pipeline.
---

# Animated story shorts (ShortKit)

Everything lives in `shortkit/` (also distributed as a zip). **Start every session by reading, in this order:**
1. `shortkit/docs/KNOWLEDGE.md` — the user, house rules, environment, what was made, measured timings
2. `shortkit/docs/WORKFLOW.md` — the checklist from idea to delivered mp4 (follow it step by step)
3. `shortkit/docs/EFFICIENCY.md` — same quality, fewest credits (monitors, images, reading, voice, render)
Then as needed: `NEW_SHORT.md` (folder anatomy + API cheat sheet), `SCRIPT_GUIDE.md` (beats, emotion tags),
`STYLE_REAL.md` / `STYLE_TOON.md` / `STYLE_PHOTO.md` (the looks; photo = HDRI + PBR + Blender set pieces), `LESSONS.md` (every trap already hit).

## Cost rule #1 (measured): one fresh session per short
A long conversation re-reads its whole context every turn (~536 k tokens/turn on the first three shorts, $84.6) and
rewrites it (~$5) after every break. Make each short in a NEW session that loads only this skill + the docs it needs;
`shortkit/pipeline/cost/cost.sh start|short <short>` measures each short (vendored from ruflo's cost tracker, MIT).

## The 60-second version
- The user gives an idea -> facts with sources -> script (180-240 words, beat formula) -> **user approves** -> then
  just do it, no more stops (except sending the voice-over early).
- New short = copy `shortkit/engine/src/shorts/demo-meadow` (realistic) or follow `shortkit/examples/` (toon).
- `bash shortkit/setup.sh`, then the 10 commands in `shortkit/README.md`: voice (background) -> assemble -> shot
  list on word cues -> **framecheck** (no rendering) -> one contact sheet of stills -> sound mix -> 4-worker chunk
  render + finish (QA, captions, compact mp4) -> SendUserFile (attach) -> title / description / hashtags / tags.
- Talk Dutch to the user; the video is English. Our own story, characters and voice; references are look-only.

## Non-negotiables
- Jokes are real facts; disputed claims left out. Never name / upload a reference creator's video.
- Mix: music -10 LU, SFX -13 LU vs the voice; master -15 LUFS, <= -1.2 dBTP. Final 1440x2560, 30 fps.
- Render only in resumable chunks with one browser per worker (never concurrent tabs: tiled-canvas glitch), detached
  with `setsid nohup`; check every frame (`detect_bad.py`, `spikes.py`) before delivering.
- Commit after every step to the work branch; never commit mp4s or model weights.

## Repo map
| Path | What |
|---|---|
| `shortkit/` | the kit: engine (Remotion + three.js), pipeline (voice / audio / captions / render), docs, examples |
| `shorts/` | finished shorts' scripts, voice, sound and source snapshots (emu-war, dancing-plague) |
| `templates/` | the original bridge short source + audio (toon look v1) |
| `references/` | the measured toon-style study (STYLE_BIBLE, reports, frames, sheets) — private study material |
