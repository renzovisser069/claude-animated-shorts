# NEW_SHORT — anatomy of a short folder (engine/src/shorts/<name>/)

Copy `demo-meadow`, rename, register in `engine/src/Root.tsx`:
```tsx
import { MyShort, MY_FRAMES } from "./shorts/my-short";
<Composition id="MyShort" component={MyShort} durationInFrames={MY_FRAMES} fps={30} width={1080} height={1920} />
```

| File | You write | Notes |
|---|---|---|
| `script.md` | facts + sources, the approved script | for humans and for the commit history |
| `script.json` | comp id, look (`real`/`toon`), lines with emotion + tagged text | input of the voice pipeline |
| `words.json` `lines.json` | — (written by assemble_voice.py) | provisional versions: estimate 3.3 words/s (see demo) so stills work before the voice exists |
| `story.ts` | places, the PRE shot list, cue words | `C(word, n)`, `L(line)`, rigs from engine/camera.ts; `finishShots` + `makeCamera` |
| `scene.ts` | `build(root)` scenery, `props(id, f)` moving scenery | realistic.ts pieces or toon pieces (examples) |
| `cast.ts` | `stage(id, t, f, cam)`: who is where, doing what, per shot | `beginStage` first; `guy`, `crowd`, `dance`, `pop`, `sweat`, `notes`, `fxAt` |
| `index.tsx` | 6 lines | `makeShort` + `WorldBase` |
| `sound.json` | music sections, stings, SFX, ambience | see pipeline/audio/mix.py header |
| `voice_override.json` | optional `{ "9": "L09_orig1.wav" }` | force a take |
| `build/` | — | voice, stills, shots.json, audio, chunks, final.mp4 (never commit) |

## Minimal shot
```ts
{ a: C("tree"), light: "day", scene: "meadow", punch: 1,
  rig: move([camA], [lookA], [camB], [lookB], fovA, fovB, rollA, rollB),
  dof: { cInf: 12, focus: () => [x, y, z] } }
```
Optional flags: `whipIn` (whip pan into this shot), `punch` (crash zoom + kick), `sunAz` / `sunEl` (degrees, camera
relative: 0 = sun ahead, 90 = screen right, 180 = behind the lens), any custom field your cast reads (e.g. `gust`).

## Minimal cast line
```ts
guy(out, cam, t, 1, LEAD_KID, "kid", x, 0, z, faceDx, faceDz,
    { mode: "stand" | "stroll" | "dance" | "sit" | "fall", expr: "proud", prop: "point", headTilt: 4 },
    { hop, squash, spin, lean });
```
Expressions: neutral stern grin laugh whistle nervous shock relief relief_open dazed pained smile smile_closed lick
manic exhausted angry cry terrified yawn proud. Props: icecream shako pipe drum flask scroll shoes point fists
["hammer", k] ["pan", k]. Hats: shako shako_tall slouch cap flatcap coif bonnet tophat hair.
