# ShortKit — animated story shorts, from idea to upload

**NL (voor jou):** dit is onze bouwdoos. Alles om een short te maken zit erin: de 3D-motor (twee looks: *toon* en
*realistisch*), de personages en effecten, de camera-taal, de emotionele stem, muziek en geluid, captions, en de
hervatbare render met glitch-controle. Voor een nieuwe video ontbreekt alleen nog het **idee**. Zeg tegen Claude:
*"Pak de ShortKit uit en maak een short over …"* — Claude volgt dan `docs/WORKFLOW.md`.

**EN (for Claude):** start with `docs/WORKFLOW.md`. It is the checklist for every short. `docs/STYLE_REAL.md` and
`docs/STYLE_TOON.md` hold the two looks, `docs/SCRIPT_GUIDE.md` the writing + emotion rules, `docs/LESSONS.md` every
trap we already fell into (read it before the first render), `docs/EFFICIENCY.md` how to spend the fewest credits.

## Layout
| Path | What |
|---|---|
| `setup.sh` | one-time setup in a fresh session: npm deps, Python venv (Chatterbox + Whisper), fonts check, network hosts |
| `engine/` | Remotion + three.js project. `src/engine/` = the reusable motor, `src/shorts/<name>/` = one folder per short |
| `engine/src/engine/realistic.ts` | the realistic look: 3D grass, full trees, cumulus clouds, roads, fields, fences, tree lines |
| `engine/src/engine/toon.ts` `emu.ts` `fxplus.ts` | characters (people, emus, kangaroo), expressions, props, 2D effects |
| `engine/src/engine/cards.ts` `outfits.ts` | placing characters / crowds / dancers / reactions; the outfit library |
| `engine/src/engine/camera.ts` `cues.ts` | camera rigs (move, orbit, follow, drone), whip pans, punches, kicks; word cues |
| `engine/src/engine/worldbase.ts` `Short.tsx` | shared world (sky, sun, clouds, cast drawing) and the post chain per look |
| `engine/src/shorts/demo-meadow/` | **the template**: a 7 s realistic-look short. Copy it to start a new one |
| `pipeline/voice/` | emotional voice: many takes per line, Whisper-checked, emotion-scored, best take kept, word timings |
| `pipeline/audio/` | music (jig / march / pastoral palettes) + SFX on word cues from `sound.json`, voice rider, final mix |
| `pipeline/captions/` | burned-in captions: `word` (reference look), `karaoke`, `chunk` |
| `pipeline/render/` | stills + contact sheets, resumable 4-worker chunk render, glitch / flash QA, final compact mp4 |
| `examples/` | the full source of our two finished shorts (emu war: toon look; dancing plague: toon + emotion) |
| `docs/reference/` | the measured style references (private study material: never publish or upload them) |

## The 10 commands of a short (details in docs/WORKFLOW.md)
```bash
bash setup.sh                                              # once per fresh session
cp -r engine/src/shorts/demo-meadow engine/src/shorts/<name>  # new short; edit script.json first
python pipeline/voice/make_voice.py   engine/src/shorts/<name>     # (venv python) all takes, scored
python pipeline/voice/assemble_voice.py engine/src/shorts/<name> 1.05   # best takes -> voice.wav + word cues
pipeline/render/framecheck.sh engine/src/shorts/<name>             # every subject in frame? (no rendering)
pipeline/render/stills.sh  engine/src/shorts/<name>                 # one still per shot -> sheet.jpg (look at it!)
python pipeline/audio/mix.py engine/src/shorts/<name>               # music + sfx + voice -> build/audio/mix.wav
pipeline/render/run.sh     engine/src/shorts/<name>                 # 4 resumable render workers
pipeline/render/finish.sh  engine/src/shorts/<name> word            # waits, QA, captions, final.mp4
```
