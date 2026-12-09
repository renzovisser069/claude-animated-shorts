# WORKFLOW — every short, step by step (Claude's checklist)

The user supplies an **idea** (or a topic). Everything else follows this list. Read docs/EFFICIENCY.md once:
the same quality at a fraction of the credits. Talk to the user in Dutch; the video
itself is English. Save + commit after every step (sessions get restarted; the container can be replaced).

## 0. Session setup (once per fresh session — one session per short, see EFFICIENCY #1)
- `bash setup.sh` — links/installs node deps, creates the Python venv `~/cbenv` (Chatterbox TTS + faster-whisper +
  scipy), checks fonts (Inter ExtraBold) and the Chromium path. Takes ~5 min.
- Network: Chatterbox / Whisper / emotion models download from Hugging Face. The environment needs
  `huggingface.co, cdn-lfs.hf.co, cdn-lfs-us-1.hf.co, cas-bridge.xethub.hf.co, cas-server.xethub.hf.co, us.aws.cdn.hf.co`.
  The user's environment "animated-shorts (voice models)" already allows them. If a host is refused, propose it with
  the environment tools (never disable TLS, never work around the proxy).
- vidIQ voiceover / sound effects cost credits; the user's balance is usually ~1 credit -> use the local pipeline.

## 1. Idea -> topic + facts
- One surprising TRUE story with a physical, visual cause and effect, plus an everyday analogy that explains it.
- Facts with sources at the top of `script.md` in the short's folder. Jokes must be real facts. If a claim is
  disputed (e.g. deaths in the 1518 plague), leave it out or say "reports claim".
- Pick the look: `real` (countryside / outdoors, the reference style) or `toon` (storybook town, ink lines).

## 2. Script (docs/SCRIPT_GUIDE.md) -> user approval
- 180-240 words (55-70 s), beat formula: hook / setting / escalation x3 / snap / "Luckily... Unluckily..." /
  analogy / consequence / callback twist. Never describe what the viewer already sees.
- Show the script, ask for approval. On approval: `pipeline/cost/cost.sh start <short>`. After approval: **"just do it"** — no more stops until the final video,
  except to show the voice-over early (cheap to change, expensive after the render).

## 3. The short's folder
- `cp -r engine/src/shorts/demo-meadow engine/src/shorts/<name>`; register the comp in `engine/src/Root.tsx`.
- `script.json`: comp id, look, and every line with `text`, `emotion`, `tagged` (Turbo text with emotion / sound
  tags), `pause`, `orig`. See SCRIPT_GUIDE for the tags and which emotion to use where (be extreme where it pays).

## 4. Voice (pipeline/voice)
- `~/cbenv/bin/python pipeline/voice/make_voice.py <short>` — 3 Turbo + 2 original takes per line (~2-3 min/line),
  each checked by Whisper and scored for its emotion. Runs ~1 h for 20 lines: start it in the background
  (`setsid nohup ... &`) and build the world meanwhile.
- `~/cbenv/bin/python pipeline/voice/assemble_voice.py <short> 1.05` — best take per line, silences inside a take
  squeezed to <= 0.28 s, pauses x0.7, tempo (1.0-1.08), Whisper word timings -> `words.json` + `lines.json` (copied
  into the short: the shot list cues off them).
- READ the printed table: a take can pass with a mispronounced word ("dirst it out") or an extra word ("Lovin'!").
  Force a better take in `<short>/voice_override.json` and assemble again. Send the user the voice-over (mp3) early.

## 5. Shots (story.ts) — the cue system
- LIVELY BY DEFAULT (the user's standard): ~45-50 shots per minute of film, a cut or punch on most key words, wrap
  camAt with `handheld()` (engine/life.ts), use `act()` for every character, add reacting crowds to every location.
- Every cut, reaction and camera move is tied to a word: `C("word", n)` (n-th occurrence), `L(line)` (line start).
- Grammar: real look = long drone flights (`drone`), few hard cuts, slow push-ins; toon look = new framing every
  1-2 s, whip pans (`whipIn`), crash zooms (`punch`) on impact words. Every shot moves; no static holds.
- Split any shot longer than ~3.5 s on a word. Keep the vertical frame in mind: half width = 12 deg at fov 40 —
  compute that a character is inside the frame before rendering (most framing bugs were this).
- Screen right is -x when the camera looks +z (mirrored). Characters facing each other: check on a still.

## 6. World (scene.ts) + cast (cast.ts)
- Real look: `grass`, `tree`, `road`, `patch` (fields / lawn), `fence`, `treeline` from `engine/realistic.ts`.
  Toon look: `house` rows (half-timbered), `boxGeo`, painted textures (see examples/dancing-plague/world.ts).
- Cast: `guy()` for people (front / side / back views, hop + squash, spins), `crowd()`, `dance()`, `pop()` ("!",
  "?", anger), `sweat()`, `notes()`; emus via examples/emu-war/cast.ts. Expressions change on every line.
- Keep scenery out of the lens: rays from every camera position (cap 14 m and 0.7 x the look distance) remove houses
  in the way; grass is skipped within 0.45 m of a low lens.

## 6b. Framecheck (no rendering, no images)
- Give every shot `subjects: (f) => [[x, y, z], ...]` (heads of who must be seen).
- `pipeline/render/framecheck.sh <short>` — every subject in frame, in front of the lens, not too close; long shots
  and lenses under the ground flagged. Fix until "all shots OK". Cheapest check there is: always first.

## 7. Stills (look before you render!)
- `pipeline/render/stills.sh <short>` — one still per shot (mid frame) at 0.5 scale -> `build/stills/sheet.jpg`.
  Read the sheet: empty frames, characters out of frame, things blocking the lens, wrong mirroring, purple shadows.
  Fix, re-run only the affected frames (`stills.sh <short> 120,340`). Repeat until every shot reads.

## 8. Sound
- `pipeline/render/dump_shots.sh <short>` then `python3 pipeline/audio/mix.py <short>` (system python, needs scipy).
- `sound.json`: palette, music sections by cue, stings, SFX on words / spans / every whip / every punch, ambience.
- Check the per-4-s loudness table in docs/LESSONS (whispers must stay audible: the voice rider halves the swings).

## 9. Render + deliver
- `pipeline/render/run.sh <short>` (4 workers, 32-frame chunks, resumable) and
  `setsid nohup pipeline/render/finish.sh <short> word > <short>/build/finish.log &` (waits, restarts dead workers,
  checks every frame, burns in captions, writes `build/final.mp4`, compact: ~80-100 MB for 60-70 s at 1440x2560).
- 2K render speed: ~2-4 min per chunk per worker on a free machine (~7 s per frame overall) -> ~1-3 h.
- Wait with ONE monitor that reports only FINISHED / failure (see EFFICIENCY.md: progress events cost a turn each).
  After a session restart just run `run.sh` + `finish.sh` again.
- Deliver: SendUserFile `final.mp4` as attach (downloadable). Then title / description / hashtags / tags (English).
- `pipeline/cost/cost.sh short <short>`: tell the user what the short cost (list-price estimate) and log it in
  KNOWLEDGE.md. Then suggest a fresh session for the next idea (EFFICIENCY #1).
- Commit the short's folder (not the mp4s) to the repo branch.
