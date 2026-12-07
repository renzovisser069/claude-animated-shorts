# STYLE_REAL — the "realistic countryside" look (measured on the user's reference, 2026-12-07)

Reference: a 12.4 s phone screen recording of a vertical story short (another creator's channel; contact sheets in
`docs/reference/realistic_ref_sheet*.jpg`). **Private study material: never upload / publish it, never copy its
story, characters or shots, never name the channel.** We take the LOOK only. Story, characters, voice: our own.

## What makes the look
| Element | Reference | Our implementation |
|---|---|---|
| Characters | flat 2D bean-head cards, stick limbs, black outline, cap + tee, deadpan / shocked faces | `toon.ts` cast (identical construction we already had); lead: `LEAD_KID` (yellow cap, purple tee — ours) |
| World | near-photoreal: dense 3D grass that sways, full broadleaf trees, crop fields, asphalt road with lines, fence posts + wire, tree lines in haze | `realistic.ts`: `grass()`, `tree()`, `patch(fieldTex)`, `road()`, `fence()`, `treeline()` |
| Outlines | **none on the world**; only the characters carry drawn outlines | `Short.tsx`: look `real` turns the InkPass off |
| Sky | saturated blue at the top, pale haze at the horizon, cumulus with grey bellies | `worldbase.ts` REAL_LOOK sky stops + `cloudTex()` cumulus |
| Light | bright high sun, crisp cast shadows (tree shadow on the grass), neutral shade (no lavender) | REAL preset: az 125 el 42, shade [.42,.44,.50] |
| Grade | median luma ~0.51, p5 ~0.16 (no crushed blacks), median saturation ~0.31, lush greens | grade.ts day + uSat 1.12 |
| Depth | mild lens blur on close-ups, wides sharp | `dof.cInf` 8-14 close, 0 wide |
| Camera | **few hard cuts** (3 in 12 s), long continuous drone-like flights: low over the grass, rising over the road, slow dolly-ins on the character, occasional fast fly-to | `drone()` bezier rig, `move()`, `orbit()`; punches only on the twist |
| Captions | ONE word at a time (two when the first is tiny: "a tree", "the road"), big white bold sans with a black outline, centred a little below the middle, small pop-in | `make_ass.py <short> word` (Inter ExtraBold 150 px @1440, outline 14, y = 1600 / 2560) |
| Voice | calm conversational narrator, ~3.4 words/s, short pauses, light music bed | our narrator clone (ref_narrator.wav); emotion only where the story peaks |
| Story shape | "If you X, Y happens. You see, <setup>. But somehow <twist>." — a counter-intuitive everyday claim, then the why | SCRIPT_GUIDE: the same beat formula, our own topics |

## Numbers to hit (check on stills)
- Grass covers the lower third in low shots; blade clumps 0.3-0.8 m; colour dark base -> yellow-green tip.
- Tree crown 0.8-1.1 x tree height wide, trunk visible for the lower ~third; the crown casts a real shadow.
- Horizon at 30-45 % of the frame height in wides (lots of sky); road vanishing point near frame centre.
- A character close-up: head at 35-45 % from the top, card 45-60 % of frame height.
- Cut count: ~1 hard cut per 4-6 s; everything else is camera motion (never a static frame).

## Not done yet / to improve together
- Vehicles (cars on the road): a simple car model is the next thing to add (the toon truck in
  examples/emu-war/world.ts shows the pattern).
- Water (rivers, ponds) in the realistic look, houses in the realistic look (the half-timbered `house()` is toon).
- Grass interaction (characters walking parting the grass) — possible with an extra uniform per frame.
