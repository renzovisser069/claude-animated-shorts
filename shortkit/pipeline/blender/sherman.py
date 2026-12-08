"""sherman.py - Blender (bpy) builds a detailed M4 Sherman (5.9 x 2.6 x 2.75 m) and exports engine/public/set/sherman.glb.
Forward = +X (three.js +x), up = +Z (exported Y-up). Bevelled plates, cast turret, linked track shoes, road-wheel bogies,
sprocket/idler, hatches, periscopes, .50 cal, glacis spare links, Allied stars. Materials: Poly Haven PBR photo textures
(green_metal_rust paint, rusty_metal_02 running gear), world-scale cube-projected UVs.
Run: ~/bpyenv/bin/python pipeline/blender/sherman.py"""
import bpy, bmesh, math, os
import numpy as np
KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(KIT, "engine", "public", "ph", "tex")
OUT = os.path.join(KIT, "engine", "public", "set", "sherman.glb")
bpy.ops.wm.read_factory_settings(use_empty=True)

# ---------------- materials ----------------
def pbr(name, tex, rough=1.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Metallic"].default_value = metal
    def img(k, colour):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(os.path.join(TEX, tex, k + ".jpg"))
        n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"; return n
    nt.links.new(img("diff", True).outputs["Color"], b.inputs["Base Color"])
    nt.links.new(img("rough", False).outputs["Color"], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(img("nor", False).outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m
def flat(name, rgb, rough=0.8, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m
PAINT = pbr("paint", "green_metal_rust", metal=0.2)
GEAR = pbr("gear", "rusty_metal_02", metal=0.5)
RUBBER = flat("rubber", (0.035, 0.035, 0.032), 0.85)
DARK = flat("dark", (0.05, 0.05, 0.045), 0.6, 0.4)
GLASS = flat("glass", (0.08, 0.1, 0.11), 0.15, 0.2)

def star_mat():
    S = 512; y, x = np.mgrid[0:S, 0:S] / S * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x)
    ring = (r > 0.86) & (r < 0.96)
    # star: inside if radius < boundary(angle); boundary between outer 0.8 and inner 0.32
    t = np.abs(((a - math.pi / 2) % (2 * math.pi / 5)) - math.pi / 5) / (math.pi / 5)
    star = r < (0.32 + (0.8 - 0.32) * (1 - t) ** 1.6)
    alpha = (ring | star).astype(np.float32)
    px = np.zeros((S, S, 4), np.float32); px[..., 0] = px[..., 1] = 0.92; px[..., 2] = 0.86; px[..., 3] = alpha
    im = bpy.data.images.new("star", S, S, alpha=True); im.pixels = px.ravel(); im.pack()
    m = bpy.data.materials.new("star"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = im
    nt.links.new(n.outputs["Color"], b.inputs["Base Color"])
    rnd = nt.nodes.new("ShaderNodeMath"); rnd.operation = "ROUND"; nt.links.new(n.outputs["Alpha"], rnd.inputs[0]); nt.links.new(rnd.outputs[0], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = 0.7
    return m
STAR = star_mat()

# ---------------- helpers ----------------
OBJS = []
def finish(o, mat, bevel=0.0, seg=2, smooth=True):
    o.data.materials.append(mat)
    if bevel:
        m = o.modifiers.new("bev", "BEVEL"); m.width = bevel; m.segments = seg; m.limit_method = "ANGLE"
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    if smooth: bpy.ops.object.shade_auto_smooth(angle=math.radians(35))
    o.select_set(False); OBJS.append(o); return o
def box(loc, size, mat=None, bevel=0.03, rot=(0, 0, 0), seg=2):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    return finish(o, mat or PAINT, bevel, seg)
def cyl(loc, r, d, axis="Y", mat=None, verts=24, bevel=0.015, r2=None):
    rot = {"X": (0, math.pi / 2, 0), "Y": (math.pi / 2, 0, 0), "Z": (0, 0, 0)}[axis]
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    else: bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=d, location=loc, rotation=rot)
    return finish(bpy.context.object, mat or PAINT, bevel)

# ---------------- hull ----------------
box((0.0, 0, 0.95), (5.0, 1.75, 0.9))
box((-0.35, 0, 1.62), (4.4, 2.62, 0.6), bevel=0.07)
th = 0.95; box((2.33, 0, 1.43), (1.55, 2.5, 0.12), rot=(0, th, 0), bevel=0.05)          # sloped glacis
box((2.25, 0, 1.0), (0.95, 1.75, 0.8))
cyl((2.72, 0, 0.82), 0.46, 1.95, "Y", verts=32, bevel=0.03)                              # rounded transmission nose
box((-2.6, 0, 1.52), (0.75, 2.35, 0.45), bevel=0.06)                                      # engine deck
for s in (-1, 1):
    box((0.05, s * 1.24, 1.33), (5.5, 0.5, 0.05), bevel=0.01)                              # fenders
    box((1.55, s * 0.62, 1.98), (0.14, 0.22, 0.14), DARK, bevel=0.01)                      # driver periscopes
    cyl((2.72, s * 0.98, 1.3), 0.11, 0.1, "X", DARK, 16)                                   # headlights
    cyl((2.8, s * 0.98, 1.3), 0.1, 0.02, "X", GLASS, 16, bevel=0)
    box((2.85, s * 0.98, 1.22), (0.04, 0.32, 0.04), DARK, bevel=0.005)                     # light guard
    cyl((1.3, s * 0.62, 1.94), 0.27, 0.06, "Z", PAINT, 20)                                  # driver hatches
    box((-1.2, s * 1.18, 1.75), (1.4, 0.22, 0.28), bevel=0.03)                              # sponson stowage
    box((-2.95, s * 0.7, 1.15), (0.25, 0.35, 0.3), DARK, bevel=0.02)                        # exhaust deflectors
nx, nz = math.sin(th), math.cos(th)
for k in range(5):                                                                         # spare track links on glacis
    y = -0.9 + k * 0.45; box((2.33 + nx * 0.1, y, 1.43 + nz * 0.1), (0.4, 0.4, 0.06), GEAR, bevel=0.02, rot=(0, th, 0))
for k in range(8):                                                                         # deck grille slats
    box((-2.6 - 0.3 + k * 0.085, 0, 1.76), (0.03, 1.6, 0.03), DARK, bevel=0)

# ---------------- turret ----------------
bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=1.0, location=(-0.25, 0, 2.18))
t = bpy.context.object; t.scale = (1.18, 1.02, 0.55); bpy.ops.object.transform_apply(scale=True); finish(t, PAINT)
box((-1.35, 0, 2.28), (0.85, 1.35, 0.6), bevel=0.2, seg=3)                                 # bustle
box((0.92, 0, 2.3), (0.36, 0.98, 0.58), bevel=0.1, seg=3)                                  # mantlet
cyl((2.4, 0, 2.32), 0.065, 2.7, "X", PAINT, 20, 0.01)                                      # 75 mm gun
cyl((3.72, 0, 2.32), 0.085, 0.18, "X", DARK, 20, 0.01)
cyl((-0.65, 0.38, 2.82), 0.34, 0.22, "Z", PAINT, 28, 0.03)                                 # commander cupola
cyl((-0.65, 0.38, 2.95), 0.3, 0.05, "Z", PAINT, 28, 0.01)
cyl((-0.35, -0.42, 2.78), 0.26, 0.06, "Z", PAINT, 24, 0.01)                                # loader hatch
cyl((-0.6, 0.38, 3.12), 0.03, 0.32, "Z", DARK, 10, 0)                                      # .50 cal post
cyl((-0.1, 0.38, 3.28), 0.028, 1.3, "X", DARK, 10, 0)
box((-0.55, 0.38, 3.28), (0.38, 0.14, 0.18), DARK, bevel=0.02)
box((0.3, -0.25, 2.72), (0.1, 0.16, 0.12), DARK, bevel=0.01)                               # turret periscope
cyl((-1.3, -0.55, 3.0), 0.012, 1.4, "Z", DARK, 6, 0)                                       # radio antenna

# ---------------- running gear ----------------
def loop_points():
    pts = []
    F, Rr, B = (2.6, 0.95, 0.4), (-2.62, 0.64, 0.35), 0.1
    for a in np.linspace(90, -70, 14): pts.append((F[0] + F[2] * math.cos(math.radians(a)), F[1] + F[2] * math.sin(math.radians(a))))
    pts += [(2.2, B), (-2.25, B)]
    for a in np.linspace(-110, -270, 14): pts.append((Rr[0] + Rr[2] * math.cos(math.radians(a)), Rr[1] + Rr[2] * math.sin(math.radians(a))))
    pts.append(pts[0]); return pts
def resample(pts, step):
    seg = [(np.array(a), np.array(b)) for a, b in zip(pts, pts[1:])]; out = []; carry = 0.0
    for a, b in seg:
        L = np.linalg.norm(b - a); d = carry
        while d < L: p = a + (b - a) * d / L; out.append((p, (b - a) / L)); d += step
        carry = d - L
    return out
for s in (-1, 1):
    yc = s * 1.06
    # track: band + shoes (each shoe a linked copy, joined)
    shoes = []
    for p, tdir in resample(loop_points(), 0.165):
        ang = math.atan2(tdir[1], tdir[0])
        bpy.ops.mesh.primitive_cube_add(size=1, location=(p[0], yc, p[1]), rotation=(0, -ang, 0)); o = bpy.context.object
        o.scale = (0.15, 0.44, 0.07); bpy.ops.object.transform_apply(scale=True); shoes.append(o)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(p[0], yc, p[1]), rotation=(0, -ang, 0)); o = bpy.context.object
        o.scale = (0.05, 0.46, 0.1); bpy.ops.object.transform_apply(scale=True); shoes.append(o)
    for o in shoes: o.select_set(True)
    bpy.context.view_layer.objects.active = shoes[0]; bpy.ops.object.join(); tr = bpy.context.object
    finish(tr, RUBBER, 0.012, 1)
    # road wheels in 3 bogies, sprocket, idler, return rollers
    for bx in (-1.7, -0.2, 1.3):
        for dx in (-0.38, 0.38):
            cyl((bx + dx, yc, 0.42), 0.3, 0.32, "Y", RUBBER, 28, 0.03)
            cyl((bx + dx, yc + s * 0.17, 0.42), 0.24, 0.02, "Y", GEAR, 20, 0.01)
            cyl((bx + dx, yc + s * 0.18, 0.42), 0.07, 0.04, "Y", DARK, 12, 0.005)
        box((bx, s * 0.84, 0.6), (0.95, 0.14, 0.42), GEAR, bevel=0.04)
        cyl((bx, s * 0.84, 1.02), 0.1, 0.2, "Y", GEAR, 14)
    cyl((2.6, yc, 0.95), 0.38, 0.36, "Y", GEAR, 13, 0.02)                                 # toothed sprocket
    cyl((2.6, yc + s * 0.19, 0.95), 0.16, 0.04, "Y", DARK, 16)
    cyl((-2.62, yc, 0.64), 0.32, 0.34, "Y", GEAR, 24, 0.02)                               # idler
    # Allied star on the hull side
    bpy.ops.mesh.primitive_plane_add(size=0.95, location=(-0.6, s * 1.315, 1.62), rotation=(math.pi / 2, 0, 0 if s > 0 else math.pi))
    finish(bpy.context.object, STAR, smooth=False)
bpy.ops.mesh.primitive_plane_add(size=0.7, location=(-0.25, 0, 2.735), rotation=(0, 0, 0))   # star on the turret roof
finish(bpy.context.object, STAR, smooth=False)

# ---------------- world-scale UVs (1 texture tile = 1.6 m) ----------------
for o in OBJS:
    if not o.data.materials or o.data.materials[0].name == "star": continue
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=1.6, correct_aspect=True); bpy.ops.object.mode_set(mode="OBJECT"); o.select_set(False)
# one object per material (fewer draw calls in three.js)
by = {}
for o in OBJS: by.setdefault(o.data.materials[0].name, []).append(o)
for name, objs in by.items():
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); bpy.context.object.name = "sherman_" + name
for im in bpy.data.images:
    if im.size[0] > 1024 and im.name != "star": im.scale(1024, 1024)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="AUTO", export_yup=True)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
print(f"sherman.glb {os.path.getsize(OUT) / 1e6:.1f} MB, {tris} tris")
