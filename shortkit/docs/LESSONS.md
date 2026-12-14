# LESSONS — every trap we already fell into (read before the first render)

## Rendering
- **Tiled-canvas glitch**: several tabs in ONE browser share a single-threaded GPU process (SwiftShader) -> no
  speed-up and ~20 % of frames come out as a small corner of the frame repeated as a grid (blue "flashes").
  Fix: one browser per worker, concurrency 1 (`render_chunks.mjs`). `detect_bad.py` finds them (tile periods vary:
  search dy 12-70 / dx 30-95 at 135x240), `spikes.py` finds 1-frame colour flashes. Planned white flashes are flat
  (std < 1) and skipped.
- A `delayRender` + requestAnimationFrame "settle" per frame made rendering 10x slower in headless: don't.
- **Session restarts kill every process** and an unfinished `renderMedia` mp4 has no moov atom (unrecoverable).
  Always render in 32-frame chunks (`render_chunks.mjs`) — a restart loses at most one chunk. After a restart:
  `run.sh` + `finish.sh` again.
- Speed (2K, SwiftShader): toon town ~7 s/frame overall with 4 workers on a busy box, ~2-4 min per 32-frame chunk
  per worker when the machine is free. 400 dancer cards cost more than scenery.
- Scale 4/3 must be passed as `4 / 3` (1.3333 gives a 2559.93 px height and ffmpeg refuses).
- Node resolves `import "@remotion/..."` from the SCRIPT's folder: render scripts live in `engine/scripts/`.
- Webpack "Caching failed for pack" warnings with parallel bundles are harmless (each worker bundles into its own
  `out/bundle_<comp>_<k>`). Don't grep "rror:" as a failure signal; grep `^Error|TypeError|Timeout`.
- `stills.mjs` (renderStill, fresh tab per frame) never glitches: use it for checks and for repairing frames.

## Framing + world
- Vertical frame: horizontal half-angle ~12 deg at fov 40. Compute it for every character you need in shot.
- Camera looking +z: screen right is world -x (mirrored). Side-view cards: `mirror` follows the facing vector.
- Sight-line culling removes houses in front of the lens. Cap rays at min(14 m, 0.7 x look distance) or it removes
  the subject itself (a lone green door) or whole streets.
- Never put the camera inside a house's footprint (+0.6 m margin): it culls that house.
- Whip transitions must only rotate inside their own shot (`f >= a && f < a + 5`); otherwise frames before `a`
  (used by crossfades and sight lines) swing 6 rad.
- Golden light inside a town: low sun puts the whole square in house shadow -> lavender mush. Use day light in
  streets, golden only in the open (hills, fields); set `sunAz` 140-150 so faces get light.
- Toon look day sun at az 118 front-lights facades (az 75 back-lit them into purple).
- Crowds orbiting the camera: skip dancers within 3 m of the lens (a hat filling the frame).
- Real look: grass clumps near a low lens are skipped (0.45 m) — a larger radius leaves a visible bare trail.

## Voice
- vidIQ voiceover needs ~28 credits / 1000 chars; the user's balance is usually ~1 -> local Chatterbox.
- Kokoro (local, GitHub-hosted) cannot act emotions; Chatterbox Turbo can (tags), the original model has the
  exaggeration knob. Hugging Face needs `us.aws.cdn.hf.co` as well (Xet CDN), plus `setuptools<81` for perth.
- Whisper spelling differences are not errors: neighbours/neighbors, Troffea/Trofea, doctors'/doctor's, 1518/15-18,
  inserted "ha" from a [laugh] tag. assemble_voice.py normalises these.
- The emotion classifier only knows ang / hap / neu / sad. Fear and surprise are scored as arousal (ang + hap) plus
  pitch / loudness swing. `ehcalabres/...` model returns flat 0.13s with transformers 5: use `superb/hubert-large-superb-er`.
- Emotional takes ran 72 -> 80 s for a 195-word script: squeeze silences, pauses x0.7, tempo 1.05-1.07.

- ALL-CAPS words in `tagged` ("LOUDLY") get garbled by Chatterbox Turbo ("luddly"): keep tags lowercase.
- Card people are ~1.6 m tall: a lifted prop at 1.05 m reads as 'held overhead'; 2 m floats far above them.
- A camera-fixed fx card: forward = (right.z, -right.x) — the other sign puts it behind the lens.
- finish.sh's compact encode came out 137 MB for 68 s real-look grass: re-encode crf 23, maxrate 10.5M -> 87 MB.

- Photo look: an asset arriving after the first draw needs a React re-render (world.update) + invalidate before
  continueRender, or every chunk's first frame misses the HDRI (flash every 32 frames). Stills hid it (all first frames).
- Module-level scene state (ropes, walker) is rebuilt per world instance: reset it in build() or arrays double.
- Whisper writes digits ("900", "80"); the script says words. make_voice normalises both; cue on digits or nearby words.
- Never run two finish.sh at once (now flock-guarded; final is written to final.tmp.mp4 then moved): two writers corrupted it.

- Post-processing the voice: use ffmpeg filters (keeps 24 kHz mono). dsp.read_wav returns (channels, samples) + sr;
  writing that back with write_wav's default 48 kHz played the voice at 2x speed in a delivered short.

- User feedback (easter-island v1): "te weinig beweging". v2 standard: ~1.3 s per shot (cut on key words, punches,
  whips), a light handheld drift on ground shots, act() idle life on every card, crowds that react on words, an
  emotional music map (epic / mystic / sad / frantic) with swells into the big moments. Use this from the start.

- Molasses (photo upgrade): 4 render workers OOM-killed Chromium's GPU process ("Context Lost/Restored": frames after
  a restore can lose textures). Heavy scenes (~30 k-vertex liquid grid + 220 k-tri tank + AO): 3 workers. Kill stuck
  workers with `pkill -9 -f render_chunks` (SIGTERM left them running) and remove `build/.finish.lock`.
- Glossy near-black liquids read as the SKY (blue / lavender) at grazing angles: use a mid-brown body, env ~0.45,
  and in flat "after" shots drop clearcoat + env and push the material colour warm. Golden light + a blue-tinted grade
  made the flood purple: use day light + the `gloom` grade for aftermath shots.
- Cameras placed in a street lined by buildings: check the building footprints (a camera inside a block = a brick wall).
- Per-object state cached in userData must be tested with `=== undefined`, never `if (!x)`: an initial rotation of 0
  is falsy, so it was re-captured every frame and the El sag ACCUMULATED within a chunk (flashes at chunk starts).
  finish.sh's flash list catches this: a flash that is not a cut sits on a chunk boundary (multiple of 32).
- Even 3 workers OOM'd on molasses; 2 workers is safe (~2.4 min per 32-frame chunk). finish.sh restarts with
  `${NW:-4}` workers: export NW=2 before starting it on heavy scenes.

## Sound
- Loud shouted lines vs whispers spread ~9 dB: the voice rider halves it (+-6 dB max). Use cumulative sums for
  moving averages (np.convolve with a 19 200-sample window over 3 M samples took > 30 min).
- `applause()` returns stereo; `babble()` mono.

## Process
- Approve the script with the user, then just do it; send the voice-over early (cheap to change).
- Check stills of EVERY shot before the long render. Most bugs were framing, not code.
- Commit after every step. Never commit mp4s / model weights.
