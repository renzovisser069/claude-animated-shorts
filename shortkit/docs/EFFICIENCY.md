# EFFICIENCY — same quality, fewest credits (tokens) and machine hours

Credits are spent mostly on **turns** (every turn re-reads the whole conversation) and on **images / big file
reads** inside them. Machine hours matter because long renders get killed by session restarts. Rules, in order of
how much they saved on the first three shorts:

## #1 lever: ONE FRESH SESSION PER SHORT (measured with pipeline/cost/cost.sh)
The first three shorts + the kit were made in one conversation: $84.6 at list price over 419 turns. 98 % of the
tokens were **cache reads of the whole conversation on every turn** (~536 k tokens per turn -> ~$0.14-0.20 a turn).
The 5 most expensive messages (~$25, 30 % of everything) were **cache rewrites of that whole context** after a break
or a session restart (the prompt cache lives ~1 h): 400-770 k tokens written each time, ~$5 per wake-up.
- Start every short in a NEW session: it loads SKILL.md + the docs it needs (~30-50 k tokens) -> ~10x cheaper per
  turn and ~$0.3 instead of ~$5 per wake-up after a long render.
- Finish the short, deliver, write what you learned into KNOWLEDGE.md / LESSONS.md, commit — then the user starts a
  new session for the next idea. Use /compact at a natural break if a session must continue.
- Long renders (1-3 h) outlive the 1 h cache: don't wake up in between "to check". One wake-up at the expected end.
- `pipeline/cost/cost.sh start <short>` at the script approval, `cost.sh short <short>` at delivery: report the
  short's cost to the user and add it to KNOWLEDGE.md (so we see the trend).

## Turns
- **Monitors report only the end** (FINISHED / failure / worker died). Never per-100-frames or per-chunk progress:
  each event is a full turn. One long `until ... done` wait in the foreground (up to 10 min) beats 5 events.
- When the user asks "how long?", answer from one `grep` of the logs; don't start new monitors for it.
- Batch: one Bash call that edits + typechecks + renders the affected stills, not three calls.
- Don't narrate progress between tool calls; one short status line when something user-visible changes.

## Images
- `framecheck.sh` FIRST (no rendering, no image): every shot lists its `subjects` and the check proves they are in
  frame, in front of the lens and not too close. Most still rounds on the plague short were framing bugs this finds.
- Then ONE contact sheet of all shots (`stills.sh`, 270x480 per cell, 10-11 per row) and only re-render the frames
  you changed (`stills.sh <short> 120,340`), viewed as one small sheet.
- Never Read full-size frames; never Read a sheet you haven't changed.

## Reading code
- Read docs/ (WORKFLOW, NEW_SHORT, LESSONS, STYLE_*) instead of engine sources; the API is listed in NEW_SHORT.md.
- Copy from `examples/` with grep / sed for the piece you need; don't Read whole 30-40 KB files.
- Write new files whole (Write) instead of many small Edits; use python one-shot patches for multi-edits.

## Voice (machine time, no quality loss)
- Early stop: a correct take (Whisper-checked) that clears the emotion bar ends the line (`GOOD` in make_voice.py).
  Demo: 110 s for 2 lines instead of ~5 min; a 20-line script ~30-40 min instead of ~70.
- Pitch swing via yin + median filter + 10-90 % range (pyin was 20x slower).
- Start the voice in the background right after script approval; build the world meanwhile.
- Only regenerate failing lines: `make_voice.py <short> 9,11`.

## Render (machine time)
- 4 single-browser workers, 32-frame chunks, one shared bundle (`run.sh`): no glitches to repair, restarts lose at
  most one chunk per worker, no 4x bundling.
- Render 2K once, after framecheck + stills are clean. Don't render half-res previews of the whole film.
- Deliver ONE compact captioned mp4 (the user's preference) — no extra full-quality / no-caption encodes.
- Scenery cost: crowds of 400 cards and 70 k grass clumps are fine; shadow map 4096 is needed for crisp shadows.

## Sound
- Moving averages with cumulative sums (an np.convolve with a 19 200-sample window took > 30 min).
- Mix after the shot list is final (shots.json drives whooshes / thumps); one pass.
