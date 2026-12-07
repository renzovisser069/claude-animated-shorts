# SCRIPT_GUIDE — writing the story + directing the voice

## Topic
- One surprising TRUE story or counter-intuitive everyday fact with a visible cause and effect.
- Proven: the Broughton bridge (soldiers in step), the Emu War (army vs birds), the dancing plague of 1518.
- Facts with sources at the top of `script.md`; every joke is a real fact; disputed claims left out.

## Length + pace
- 180-240 words -> 55-70 s. Narrator ~3.4-3.7 words/s; emotional takes run slower (allow ~10 % extra or tempo 1.05).
- Short lines (6-16 words). One idea per line: each line is one or two shots.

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
