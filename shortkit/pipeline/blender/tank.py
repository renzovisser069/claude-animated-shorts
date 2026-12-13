"""tank.py - Blender (bpy) builds the 1919 Boston molasses tank: 50 ft (15.2 m) tall, 90 ft (27.4 m) wide, riveted
steel in 7 courses, painted brown with dark molasses leak streaks running down from the seams.
Organic, not a cylinder: every plate pillows outward between its seams, the steel has shallow dents, the courses step
inward, ~3.8 k rivets on the seams, rounded rims. The shell is 12 separate panels ("panel_00".."panel_11", origin at
the panel's foot) so the scene can burst it open; plus "roof", "base", "ladder", "pipe".
Blender: Z up, metres; exported Y up (three.js: x = x, y = z, z = -y). Run: ~/bpyenv/bin/python pipeline/blender/tank.py [preview]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from organic import *
from mathutils import Matrix

R, H, COURSES, SECT = 13.7, 15.2, 7, 12
CH = H / COURSES
reset()
rng = np.random.default_rng(7)

# ---------------- procedural paint: brown paint, mottling, molasses streaks from the seams, rust at rivets ----------------
W, HH = 2048, 768
def vnoise(h, w, cells, seed):
    g = np.random.default_rng(seed).random((cells[0] + 2, cells[1] + 2))
    y = np.linspace(0, cells[0], h); x = np.linspace(0, cells[1], w); yi = y.astype(int); xi = x.astype(int); fy = (y - yi)[:, None]; fx = (x - xi)[None, :]
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx)
    a = g[yi][:, xi]; b = g[yi][:, xi + 1]; c = g[yi + 1][:, xi]; d = g[yi + 1][:, xi + 1]
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
mott = 0.5 * vnoise(HH, W, (6, 40), 1) + 0.3 * vnoise(HH, W, (24, 160), 2) + 0.2 * vnoise(HH, W, (90, 600), 3)
base = np.array([0.33, 0.19, 0.11]); col = base[None, None, :] * (0.7 + 0.6 * mott[..., None])
rough = 0.5 + 0.18 * mott
# horizontal seam lines (slightly darker) + streaks running down from them
for k in range(1, COURSES + 1):
    y0 = int(HH * (1 - k / COURSES)); col[max(0, y0 - 2):y0 + 2] *= 0.72
    for _ in range(int(rng.integers(30, 55))):
        x0 = rng.uniform(0, W); wd0 = rng.uniform(1.5, 5.5); ln = int(rng.integers(15, 260)); a = rng.uniform(0.45, 0.95); ph = rng.uniform(0, 6.28)
        for yy in range(y0, min(HH, y0 + ln)):
            u = (yy - y0) / ln; x = x0 + 2.5 * math.sin(yy * 0.09 + ph) + 1.2 * math.sin(yy * 0.31 + 2 * ph)
            wd = wd0 * (1 - 0.6 * u) * (1 + 0.5 * (u > 0.9)); fade = a * (1 - u) ** 0.6
            xs = np.arange(int(x - wd - 1), int(x + wd + 2)); xs = xs[(xs >= 0) & (xs < W)]
            k = np.clip(1 - np.abs(xs - x) / (wd + 0.5), 0, 1)[:, None] * fade
            col[yy, xs] = col[yy, xs] * (1 - k) + np.array([0.055, 0.028, 0.012]) * k
            rough[yy, xs] = rough[yy, xs] * (1 - k[:, 0]) + 0.1 * k[:, 0]
# rust bloom along the bottom course
rb = np.clip((np.linspace(0, 1, HH)[:, None] - 0.82) * 5, 0, 1) * vnoise(HH, W, (20, 140), 9)
col = col * (1 - 0.5 * rb[..., None]) + np.array([0.42, 0.2, 0.08]) * 0.5 * rb[..., None]
os.makedirs(os.path.join(KIT, "assets", "gen"), exist_ok=True)
cp = os.path.join(KIT, "assets", "gen", "tank_paint.png"); rp = os.path.join(KIT, "assets", "gen", "tank_rough.png")
save_png(np.clip(col, 0, 1), cp); save_png(np.repeat(np.clip(rough, 0, 1)[..., None], 3, 2), rp)
PAINT = img_mat("tank_paint", cp, rp, metal=0.25)
INSIDE = flat("tank_inside", (0.05, 0.025, 0.012), rough=0.2)
CONC = pbr("concrete", "dirty_concrete", tint=(0.9, 0.88, 0.85))
STEEL = pbr("steel", "rusty_metal_02", tint=(0.55, 0.42, 0.35), metal=0.6)

# ---------------- the shell: 12 panels, each a pillowed grid with rivets ----------------
NA, NV = 12, 7 * 6          # angular segments per panel (2 plates x 6), vertical rows (6 per course)
def shell_r(a, z):
    """radius at angle a (rad) and height z: course step-in, plate pillows between seams, shallow dents"""
    k = min(COURSES - 1, int(z / CH)); fv = (z - k * CH) / CH
    plate = math.radians(15); fu = (a % plate) / plate
    pillow = 0.11 * math.sin(math.pi * fu) * math.sin(math.pi * fv)
    dent = 0.025 * math.sin(a * 37 + z * 1.3) * math.sin(a * 11 - z * 2.1) + 0.015 * math.sin(a * 91 + z * 4.7)
    return R - 0.012 * k + pillow + dent
panels = []
for s in range(SECT):
    a0 = 2 * math.pi * s / SECT; a1 = 2 * math.pi * (s + 1) / SECT
    bm = bmesh.new(); uv = bm.loops.layers.uv.new("UVMap")
    grid = []
    for j in range(NV + 1):
        z = H * j / NV; row = []
        for i in range(NA + 1):
            a = a0 + (a1 - a0) * i / NA; r = shell_r(a, min(z, H - 1e-3)); row.append(bm.verts.new((r * math.cos(a), r * math.sin(a), z)))
        grid.append(row)
    for j in range(NV):
        for i in range(NA):
            f = bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
            for l, (ii, jj) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[uv].uv = ((s + ii / NA) / SECT, jj / NV)
    # rivets: horizontal seams every 0.3 m, vertical plate seams every 0.25 m (6-sided domes)
    def rivet(a, z):
        r = shell_r(a, min(max(z, 0.01), H - 0.01)) + 0.012
        M = Matrix.Translation((r * math.cos(a), r * math.sin(a), z)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y")
        bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.03, radius2=0.008, depth=0.024, matrix=M)
    arc = (a1 - a0) * R
    for k in range(COURSES + 1):
        n = int(arc / 0.3)
        for i in range(n): rivet(a0 + (a1 - a0) * (i + 0.5) / n, k * CH + (0.04 if k == 0 else -0.04 if k == COURSES else 0))
    for p in range(2):
        a = a0 + math.radians(15) * p
        for i in range(int(H / 0.25)): rivet(a + 0.002, (i + 0.5) * 0.25)
    me = bpy.data.meshes.new(f"panel_{s:02d}"); bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(f"panel_{s:02d}", me); bpy.context.collection.objects.link(o)
    o.data.materials.append(PAINT); o.data.materials.append(INSIDE)
    so = o.modifiers.new("thick", "SOLIDIFY"); so.thickness = 0.04; so.offset = -1; so.material_offset = 1; so.use_rim = True
    apply_all(o); smooth(o, 50)
    am = (a0 + a1) / 2; set_origin(o, (R * math.cos(am), R * math.sin(am), 0)); panels.append(o)


# ---------------- roof: shallow cone with ribs, rim torus, hatch, vent, railing ----------------
parts = []
bpy.ops.mesh.primitive_cone_add(vertices=96, radius1=R + 0.15, radius2=0.6, depth=2.2, location=(0, 0, H + 1.1), end_fill_type="NGON"); roof = bpy.context.object
roof.data.materials.append(PAINT); weather(roof, 0.03, 2.0, cuts=2); parts.append(roof)
bpy.ops.mesh.primitive_torus_add(major_radius=R + 0.05, minor_radius=0.12, major_segments=96, minor_segments=8, location=(0, 0, H)); rim = bpy.context.object; rim.data.materials.append(PAINT); parts.append(rim)
for k in range(24):
    a = 2 * math.pi * k / 24; L = R - 0.5
    rb = box((math.cos(a) * L / 2, math.sin(a) * L / 2, H + 1.1 + 0.05), (L, 0.12, 0.08), PAINT, bevel=0.03, rot=(0, math.atan2(2.2, L) * 0.97, a)); parts.append(rb)
parts.append(cyl((0, 0, H + 2.6), 0.5, 1.2, STEEL, seg=20)); parts.append(cyl((0, 0, H + 3.25), 0.75, 0.15, STEEL, seg=20))
parts.append(box((6, 2, H + 0.75), (1.2, 1.2, 0.25), STEEL, bevel=0.06))
for k in range(48):   # railing posts round the rim
    a = 2 * math.pi * k / 48; parts.append(cyl(((R - 0.25) * math.cos(a), (R - 0.25) * math.sin(a), H + 0.55), 0.03, 1.1, STEEL, seg=6))
bpy.ops.mesh.primitive_torus_add(major_radius=R - 0.25, minor_radius=0.03, major_segments=96, minor_segments=6, location=(0, 0, H + 1.1)); parts.append(bpy.context.object); parts[-1].data.materials.append(STEEL)
roof = join(parts, "roof"); smooth(roof, 40); set_origin(roof, (0, 0, H))

# ---------------- concrete base ring, ladder, pipe ----------------
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=R + 0.7, depth=0.7, location=(0, 0, -0.3)); bs = bpy.context.object; bs.data.materials.append(CONC)
m = bs.modifiers.new("bev", "BEVEL"); m.width = 0.12; m.segments = 3; apply_all(bs); weather(bs, 0.04, 0.8, cuts=1); uv_cube(bs, 2.0); bs.name = "base"; smooth(bs, 40)
lad = []
la = math.radians(255); lx, ly = (R + 0.45) * math.cos(la), (R + 0.45) * math.sin(la); tx, ty = -math.sin(la), math.cos(la)
for sd in (-0.25, 0.25): lad.append(cyl((lx + tx * sd, ly + ty * sd, H / 2 + 0.6), 0.035, H + 1.2, STEEL, seg=8))
for k in range(int(H / 0.3)):
    o = cyl((lx, ly, 0.3 + k * 0.3), 0.02, 0.5, STEEL, seg=6, rot=(math.pi / 2, 0, la)); lad.append(o)
for k in range(9):   # safety cage hoops
    bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.02, major_segments=20, minor_segments=5, location=(lx + math.cos(la) * 0.3, ly + math.sin(la) * 0.3, 3 + k * 1.4)); lad.append(bpy.context.object); lad[-1].data.materials.append(STEEL)
ladder = join(lad, "ladder"); smooth(ladder, 40)
pp = [cyl((R + 11, 0, 1.4), 0.32, 22, STEEL, seg=20, rot=(0, math.pi / 2, 0))]
for k in range(4): pp.append(box((R + 2.5 + k * 6, 0, 0.6), (0.4, 0.8, 1.2), CONC, bevel=0.06))
for k in range(6): bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.05, major_segments=20, minor_segments=6, location=(R + 1 + k * 4, 0, 1.4), rotation=(0, math.pi / 2, 0)); pp.append(bpy.context.object); pp[-1].data.materials.append(STEEL)
pipe = join(pp, "pipe"); uv_cube(pipe, 1.6); smooth(pipe, 40)
uv_cube(ladder, 1.0); uv_cube(roof, 3.0)

objs = panels + [roof, bs, ladder, pipe]
export(objs, os.path.join(SET, "tank.glb"))
if "preview" in sys.argv:
    preview(os.path.join(KIT, "assets", "gen", "tank_preview.png"), (30, -34, 24), (0, 0, 9), lens=30)
