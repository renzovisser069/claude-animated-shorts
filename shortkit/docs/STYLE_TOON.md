# STYLE_TOON — the storybook "2D characters in a colourful 3D world" look (bridge, emu war, dancing plague)

The full measured study is in `docs/reference/TOON_STYLE_BIBLE.md` + `docs/reference/toon_reports/` (motion, depth,
textures, characters, lighting, outlines, grade). Summary of the values in the engine:

- **World ink** (`ink.ts`): #030303, 5.1 px near -> 3.3 px far at 1080x1920, creases from 35 deg, depth jumps 1 %;
  character cards on layer NOINK (they carry their own plum ink #241726).
- **Light** (`lights.ts`): day sun camera-relative (az 118 for towns, 75 for open land), el 46-48; lit
  [1.58,1.5,1.33], shade [.30,.29,.36] (lavender, storybook); golden az 6 el 7, peach horizon.
- **Palette**: muted brick / cream / ochre / terracotta houses, half-timbered (`build.ts` STYLES); cobbles,
  painted grass; saturation ~1.08.
- **Characters** (`toon.ts`): bean heads h/w .94, 3.5 head-heights, stick limbs, ink-dot hands, 20+ expressions
  (incl. manic, exhausted, angry, cry, terrified, yawn, proud), hats (shako, slouch, cap, flatcap, coif, bonnet,
  tophat), props (rifle, hammer, pan, pipe, drum, flask, scroll, shoes, point, fists), modes march / stroll / stand /
  sit / fall / dance, front + side + back views.
- **Camera**: plague grammar = new framing every 1-2 s, whip pans, crash zooms + flip kicks on punch words; bridge
  grammar = smootherstep glides 18-40 f, creeping push-ins on every hold.
- **Captions**: `karaoke` or `chunk` style.
- Examples: `examples/emu-war/` (outback, truck, guns, emus), `examples/dancing-plague/` (medieval town, 400 dancers,
  band, stage). Their world.ts / cast.ts / story.ts are the best templates for a toon short.
