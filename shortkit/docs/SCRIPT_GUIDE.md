# SCRIPT_GUIDE — writing the story + directing the voice

## Topic
- One surprising TRUE story or counter-intuitive everyday fact with a visible cause and effect.
- Proven: the Broughton bridge (soldiers in step), the Emu War (army vs birds), the dancing plague of 1518.
- Facts with sources at the top of `script.md`; every joke is a real fact; disputed claims left out.

## Length + pace
- 180-240 words -> 55-70 s. Narrator ~3.4-3.7 words/s; emotional takes run slower (allow ~10 % extra or tempo 1.05).
- Short lines (6-16 words). One idea per line: each line is one or two shots.

## Retention rules (from the channel's own analytics, easter-island 2026-12-11)
Measured: 1.5K views (3.1x the channel norm), 63.4 % stayed vs 36.6 % swiped, average 35 s of 63 s (55.8 %). The
curve fell from ~100 % to ~66 % in the FIRST 10 SECONDS, stayed flat to ~50 s, then sank to ~30 % at the end.
So the hook and the length cost the most viewers:
1. **Frame 0 = the payoff in motion** (the statue already walking / the tank already in the air). No establishing
   drone, no "On X there are Y" setting line first. Big on-screen hook text for the first ~2 s (3-6 words).
2. **Line 1 <= 8 words, the absurd claim as a question or contradiction** ("These 80-ton statues walked. Here's how.").
   Setting / numbers come after the hook, never before.
3. **35-45 s, 110-140 words.** Cut every line that is not setup, escalation or payoff.
4. **An open loop by second 3** ("...and the way they proved it is ridiculous") paid off near the end.
5. **A re-hook every ~8-10 s** (new visual surprise or a "but" turn) so the flat middle stays flat.
6. **Loop ending:** the last line runs straight into the first line (rewatches count), no outro, no slow fade.

### Update after the sphinx short (2026-12-13)
Measured: 1.3K views (3.2x norm), stayed 72.3 % (was 63.4 %: the frame-0 hook worked), but average 24 s of 47 s
(51.8 %) and the curve still falls from ~100 % to ~66 % between second 2 and 8. The start of the curve sits above
100 % (rewatches: the loop works). Lesson: viewers left during the RECAP ("Everyone loves the story: 1798, French
soldiers...") right after the hook. They already had the claim; retelling it is dead air. New rules:
7. **No recap after the hook.** Second 2-8 must deliver the first NEW surprise (the first piece of proof / the
   culprit's face), never a retelling of the myth or setting.
8. **Cold open on the climax:** frame 0 shows the most dramatic moment of the story (the man with the chisel ON the
   face), the hook text asks the question it answers ("WHO did this?").
9. **25-35 s, 80-100 words**: shorter shorts reach a higher average % viewed (target > 80 %), which drives reach.
10. **Pauses <= 0.15 s** between lines (natural voice tempo 1.0, the user dislikes sped-up voices) - cut words, not speed.

## Beat formula (bridge / emu / plague)
1. **Hook** — the absurd fact in one line ("In 1518, an entire city started dancing, and couldn't stop.")
2. **Kicker** — a second absurd beat ("The doctors' cure? More dancing.")
3. **Setting** — year, place, who; quiet, then the first action
4. **Escalation x3** — each beat bigger (1 -> 34 -> 400)
5. **Snap** — the moment it breaks
6. **Deadpan double** — "Luckily, ... / Unluckily, ..."
7. **Explanation** — one idea through an everyday analogy (swing / frying pan / yawn across a room)
8. **Consequence** — the rule or change it caused
9. **Callback twist** — the last line pays off the hook
Realistic-look variant (reference): "If you <do X>, <surprising Y>. You see, <setup>. The only thing <...> is <...>.
But somehow, <twist>." — 12-40 s pieces work too.

## Emotion per line (script.json "emotion" + "tagged")
| emotion | scored as | use for | Turbo tags that work |
|---|---|---|---|
| surprise | max arousal | hooks, reveals, numbers | `[surprised]`, `[gasp]` |
| fear | max arousal | eerie / escalating | `[fear]`, `...` pauses |
| ang | angry class | bans, outrage, "hot blood!" | `[angry]`, `[dramatic]` |
| hap | happy class | jokes, cheers, punchlines | `[happy]`, `[laugh]`, `[chuckle]`, `[sarcastic]` |
| sad | sad class (+ low energy) | "Unluckily", famine, endings | `[sigh]`, `[crying]`, `[sniff]` |
| calm | neutral class | setting the scene, explanations | `[whispering]`, `[narration]` |
- All Turbo tags: [angry] [fear] [happy] [surprised] [crying] [dramatic] [sarcastic] [whispering] [narration]
  [advertisement] + non-verbal [laugh] [chuckle] [gasp] [sigh] [sniff] [groan] [cough] [clear throat] [shush].
- `orig: true` also tries the original Chatterbox at exaggeration 1.6-2.0 (loud lines, shouting). It sometimes
  garbles a word -> check the assemble table and override.
- Punctuation acts too: "..." for a held pause, "!" for punch, "?" for a rising question.
- Keep `text` = the plain spoken words (used for the Whisper check). `tagged` may add tags and punctuation only.

## script.json
```json
{ "title": "...", "comp": "MyShort", "look": "real",
  "lines": [ { "text": "...", "emotion": "surprise", "tagged": "[surprised] ...!", "pause": 0.35, "orig": true } ] }
```
