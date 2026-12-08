"""moai.py - Blender (bpy) builds a moai (3.2 m, ~road-moai proportions) -> engine/public/set/moai.glb.
Lofted superellipse body (rounded D-shaped base for walking), long head, heavy brow, long nose, pursed lips, chin,
long ears, arms + hands on the belly; bevel + subdivision + weathering displacement; lichen_rock PBR (Poly Haven).
Face looks along Blender -Y (= three.js +Z). Base centre at the origin. Run: ~/bpyenv/bin/python pipeline/blender/moai.py"""
import bpy, bmesh, math, os
KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(KIT, "engine", "public", "ph", "tex")
OUT = os.path.join(KIT, "engine", "public", "set", "moai.glb")
H = 3.2
bpy.ops.wm.read_factory_settings(use_empty=True)

def pbr(name, tex):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    def img(k, colour):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(os.path.join(TEX, tex, k + ".jpg"))
        n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"; return n
    nt.links.new(img("diff", True).outputs["Color"], b.inputs["Base Color"])
    nt.links.new(img("rough", False).outputs["Color"], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(img("nor", False).outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    return m
STONE = pbr("stone", "lichen_rock")

# ---------------- body: lofted superellipse rings ----------------
# (z, half width, half depth, forward offset of the ring centre (-y = front))
RINGS = [(0.0, 0.17, 0.12, 0), (0.02, 0.20, 0.14, 0), (0.08, 0.21, 0.145, 0), (0.30, 0.205, 0.14, 0), (0.40, 0.19, 0.13, 0),
         (0.44, 0.16, 0.13, -0.005), (0.48, 0.15, 0.135, -0.01), (0.62, 0.155, 0.135, -0.012), (0.80, 0.16, 0.14, -0.012),
         (0.95, 0.15, 0.135, -0.008), (1.0, 0.13, 0.115, -0.005)]
N = 48
def ring(hw, hd, yo, z, p=3.2):
    out = []
    for i in range(N):
        a = 2 * math.pi * i / N; c, s = math.cos(a), math.sin(a)
        x = hw * math.copysign(abs(c) ** (2 / p), c); y = hd * math.copysign(abs(s) ** (2 / p), s) + yo
        out.append((x * H, y * H, z * H))
    return out
bm = bmesh.new(); rows = []
for z, hw, hd, yo in RINGS: rows.append([bm.verts.new(v) for v in ring(hw, hd, yo, z)])
for r0, r1 in zip(rows, rows[1:]):
    for i in range(N): bm.faces.new((r0[i], r0[(i + 1) % N], r1[(i + 1) % N], r1[i]))
bm.faces.new(list(reversed(rows[0]))); bm.faces.new(rows[-1])
me = bpy.data.meshes.new("moai"); bm.to_mesh(me); bm.free()
body = bpy.data.objects.new("moai", me); bpy.context.collection.objects.link(body)
sub = body.modifiers.new("sub", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
bpy.context.view_layer.objects.active = body; body.select_set(True); bpy.ops.object.modifier_apply(modifier="sub"); body.select_set(False)

# ---------------- carved features ----------------
FEAT = []
def block(loc, size, rot=(0, 0, 0), bevel=0.03, taper=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=[v * H for v in loc], rotation=rot); o = bpy.context.object
    o.scale = [v * H for v in size]; bpy.ops.object.transform_apply(scale=True)
    if taper:  # scale the top face (z+) verts in x by taper
        bm2 = bmesh.new(); bm2.from_mesh(o.data)
        for v in bm2.verts:
            if v.co.z > 0: v.co.x *= taper
        bm2.to_mesh(o.data); bm2.free()
    m = o.modifiers.new("bev", "BEVEL"); m.width = bevel * H; m.segments = 3
    bpy.ops.object.modifier_apply(modifier="bev"); FEAT.append(o); return o
FRONT = -0.147  # front face y of the head (normalised)
block((0, FRONT - 0.035, 0.73), (0.07, 0.07, 0.20), rot=(-0.1, 0, 0), bevel=0.014, taper=0.55)    # long nose
block((0, FRONT - 0.06, 0.635), (0.095, 0.045, 0.025), bevel=0.008)                                # nostril wings
block((0, FRONT - 0.015, 0.855), (0.30, 0.045, 0.04), bevel=0.014)                                 # heavy brow
block((0, FRONT - 0.015, 0.585), (0.11, 0.04, 0.016), bevel=0.006)                                 # upper lip (pout)
block((0, FRONT - 0.01, 0.567), (0.10, 0.035, 0.014), bevel=0.006)                                 # lower lip
block((0, FRONT - 0.005, 0.52), (0.16, 0.045, 0.05), bevel=0.014)                                  # chin
for s in (-1, 1):
    block((s * 0.158, -0.03, 0.70), (0.03, 0.07, 0.20), bevel=0.01)                                 # long ears
    block((s * 0.205, -0.02, 0.27), (0.025, 0.06, 0.20), rot=(0.2, 0, 0), bevel=0.008)              # upper arms
    block((s * 0.10, -0.15, 0.14), (0.13, 0.025, 0.03), rot=(0, s * 0.15, 0), bevel=0.006)          # forearm + hand on belly
    for k in range(4): block((s * (0.02 + k * 0.016), -0.155, 0.125), (0.01, 0.02, 0.035), bevel=0.003)  # fingers
for o in FEAT: o.select_set(True)
body.select_set(True); bpy.context.view_layer.objects.active = body; bpy.ops.object.join()
moai = bpy.context.object
# weathering: soft cloud displacement (pits, uneven carving)
tex = bpy.data.textures.new("weather", "CLOUDS"); tex.noise_scale = 0.12; tex.noise_depth = 3
d = moai.modifiers.new("disp", "DISPLACE"); d.texture = tex; d.strength = 0.012 * H; d.mid_level = 0.5
bpy.ops.object.modifier_apply(modifier="disp")
moai.data.materials.append(STONE)
bpy.ops.object.shade_auto_smooth(angle=math.radians(50))
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.cube_project(cube_size=1.4); bpy.ops.object.mode_set(mode="OBJECT")
for im in bpy.data.images:
    if im.size[0] > 1024: im.scale(1024, 1024)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="AUTO", export_yup=True)
print(f"moai.glb {os.path.getsize(OUT) / 1e6:.1f} MB, {sum(len(p.vertices) - 2 for p in moai.data.polygons)} tris")
