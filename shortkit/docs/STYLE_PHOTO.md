# STYLE_PHOTO — the "photo" world look (real look + HDRI + PBR + Blender set pieces)

Same flat cartoon cast (cards, outlines, expressions) in a much more realistic world. Demo: `engine/src/shorts/photo-demo`
(comp `PhotoDemo`); comparison sheet `photo-demo/build/vergelijking.jpg` after stills.

## What changed vs the real look
| Piece | real look | photo look |
|---|---|---|
| Sky + light | painted gradient + cumulus cards | Poly Haven HDRI (`env: { hdri, light, bg, rot }` on WorldBase): background + image-based light |
| Ground / roads | canvas textures, two-tone Lambert | `pbr(name, {repeat, color})`: photo diffuse + normal + roughness (MeshStandardMaterial) |
| Vehicles | box primitives | Blender-built GLB (`pipeline/blender/sherman.py`): bevels, cast turret, track shoes, PBR metal |
| Props | — | Poly Haven models decimated by Blender (`prep_models.py`): boulders, trunks, ferns, grass, dandelions |
| Trees | `tree()` (kept: Poly Haven trees lose their leaves when decimated) | same + `treeline()` |
| Meadow | instanced 3D grass near the action | + a far grass layer to the tree line (bare PBR ground reads as mud) |

## API (engine/src/engine/assets.ts)
- `pbr("grass_ground", { repeat: [400, 400], color: "#d4f2a0" })` — repeat = tiles over the mesh UVs (PlaneGeometry: whole plane).
- `instance("sherman", { x, z, ry, s, tint })` — GLB from `engine/public/set/<name>.glb`, cloned, shadows on.
- `new WorldBase({ ..., env: { hdri: "farm_field_puresky", light: 2.2 } })` — light ~2.2 balances PBR against the cards.
- Loading is async; Short.tsx holds each frame (delayRender) until `waitAssets()` and redraws (the canvas is on-demand).

## Pipeline
- `pipeline/assets/manifest.json` -> `fetch_polyhaven.py` (raw into `shortkit/assets/`, gitignored) -> `prep_models.py`
  (Blender: decimate to a triangle budget, textures <= 1024) -> `engine/public/set/*.glb`. HDRIs + textures copied to
  `engine/public/ph/`. All rebuilt by `setup.sh` step 5. Hosts: api.polyhaven.com, dl.polyhaven.org.
- New set pieces: write a `pipeline/blender/<thing>.py` like sherman.py (forward +X, Z up, metres, cube-projected UVs
  1 tile = 1.6 m, one object per material, GLB with AUTO image format so alpha decals stay PNG).
- Blender renders nothing here (no GPU: Cycles would take days); it only builds and bakes assets.

## Traps
- A placeholder HDR texture gets PMREM-converted at 1x1 and breaks the env shader: assign scene.environment only after load.
- Remotion's ThreeCanvas draws on demand: after late assets call invalidate() before continueRender.
- Decimating leaf-card foliage (island_tree_01, fir_tree_01: 9 M verts) destroys it; use tree() or a light tree model.
- Bundle copies `engine/public` per render: keep raw downloads out of it (80-180 MB is fine, 600 MB was not).

## Visual upgrade 2026-12-13 (molasses short) — reusable engine code
| Piece | Where | What it does |
|---|---|---|
| Splat terrain | `engine/terrain.ts` `splatMaterial` + `splatGround` | ONE ground material blending 3 PBR sets (cobbles / mud / snow...) by a per-vertex `splat` mask (`mask(x, z, slope, y)`), world-XZ uvs, anti-tiling (2 rotated lookups mixed by low-freq noise), noise breakup + height-blend at the borders, normals blended in tangent space. Scale = metres per tile (cobblestone_floor_04 ~1.7). |
| Prop scatter | `terrain.ts` `scatter` | deterministic Poly Haven GLB placement with a keep-out rule (keep them out of close shots). |
| Liquids | `engine/liquid.ts` `LiquidSurface` | grid following a pure height fn `{y, curl, on}` per frame: dry vertices sink (the front face forms itself), `curl` leans the crest over its front (breaking wave), vertex colours lighten the crest, clearcoat + ripple normal map. Looks: `MOLASSES`, `MUDDY_WATER`. Keep body colours mid-brown and env ~0.45: a near-black glossy body just mirrors the blue sky. |
| Particles | `engine/particles.ts` `Particles` | deterministic 3D bursts (`drop` glossy fake-sphere quads, `dust` soft puffs, `chip` tumbling lit boxes), linear drag + gravity, moving emitters (a function of the frame). Any frame renders alone. |
| AO | `ShortDef.ao: { radius, intensity }` (Short.tsx) | N8AO post pass (half-res, depth-aware upsampling) before lens blur. Molasses: radius 1.6 m, intensity 2.2. |
| Haze | `env.haze: { color, density }` (worldbase) | FogExp2 matched to the HDRI horizon (`#c3ccd6`, 0.0055 for a street). |
| Per-scene grade | `ShortDef.gradeAt(id, f)` + `GRADE_LOOKS` (grade.ts) | cold / warm / dusk / sepia / punch per shot (flashback = sepia, aftermath = dusk). |
| Organic Blender | `pipeline/blender/organic.py` | pbr/flat/img_mat, bevelled `box`, `soften` (bevel+subsurf), `weather` (noise displacement), `set_origin` (pivots for animation), `export`, and `preview()` = a quick Cycles still (~15 s at 420x560, 24 samples) to check a model. |
| Set pieces | `tank.py` (pillowed riveted plates, procedural paint + drip streaks, 12 burstable panels), `boston.py` (brick warehouses with real window holes, arched lintels, sagging awnings, cornice + dentils, bowed walls; El span in two pivoted halves) | |
