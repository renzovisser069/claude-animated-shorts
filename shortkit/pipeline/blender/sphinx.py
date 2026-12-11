"""sphinx.py - Blender (bpy) builds the Great Sphinx of Giza (~57 m long, ~20 m high, real proportions simplified)
-> engine/public/set/sphinx.glb with two objects: "sphinx" (body, nemes, face) and "nose" (separate, so a scene can
show the myth with a nose and the truth without). Weathered sandstone (Poly Haven old_sandstone_02), eroded layers.
Face looks along Blender -Y (= three.js +Z). Base centre at the origin. Run: ~/bpyenv/bin/python pipeline/blender/sphinx.py"""
import bpy, bmesh, math, os
KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(KIT, "engine", "public", "ph", "tex")
OUT = os.path.join(KIT, "engine", "public", "set", "sphinx.glb")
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
STONE = pbr("stone", "old_sandstone_02")

PARTS = []
def apply_all(o):
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)
def block(loc, size, rot=(0, 0, 0), bevel=0.3, seg=3, taper=None, sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    if taper:  # (axis, sign, factor): scale the verts on that side of the box
        ax, sg, k = taper; bm = bmesh.new(); bm.from_mesh(o.data)
        for v in bm.verts:
            if v.co[ax] * sg > 0: v.co[(ax + 1) % 3] *= k
        bm.to_mesh(o.data); bm.free()
    if bevel: m = o.modifiers.new("bev", "BEVEL"); m.width = bevel; m.segments = seg
    if sub: s = o.modifiers.new("sub", "SUBSURF"); s.levels = sub
    apply_all(o); PARTS.append(o); return o
def blob(loc, scale, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1, location=loc); o = bpy.context.object
    o.scale = scale; bpy.ops.object.transform_apply(scale=True); PARTS.append(o); return o

# ---------------- body (lion lying, front at -Y) ----------------
block((0, 6, 5.2), (11.5, 34, 9.5), bevel=2.6, seg=5)                 # torso
blob((0, 22, 5.0), (6.2, 8.5, 5.4))                                   # haunch
for s in (-1, 1):
    blob((s * 5.4, 18, 3.2), (2.6, 6.5, 3.4))                         # hind legs
    block((s * 3.6, -21, 1.25), (3.0, 17, 2.5), bevel=1.0, seg=4)    # outstretched front paws
    block((s * 3.6, -29.2, 1.15), (3.2, 2.2, 2.3), bevel=1.0, seg=4) # toes
    block((s * 4.6, -11, 4.2), (2.8, 6.0, 8.4), bevel=1.2, seg=4)    # upper fore legs
block((0, -11.5, 8.5), (8.6, 7.0, 11.0), bevel=2.2, seg=4)            # chest
block((0, 33, 2.2), (2.0, 10, 2.0), bevel=0.8, seg=3, rot=(0.15, 0, 0))  # tail curling along the side
# ---------------- head + nemes ----------------
HY, HZ = -14.6, 16.4                                                   # head centre
block((0, HY, HZ), (4.4, 4.8, 5.4), bevel=0.8, seg=4)                 # face block
block((0, HY + 0.6, HZ + 2.9), (5.6, 5.4, 1.4), bevel=0.7, seg=3)    # nemes top (headcloth)
for s in (-1, 1):
    block((s * 3.0, HY + 0.4, HZ - 0.6), (1.6, 4.2, 7.6), bevel=0.5, seg=3, taper=(2, -1, 1.7))   # flaring lappets
    block((s * 2.35, HY - 1.6, HZ - 5.4), (1.2, 1.1, 5.0), bevel=0.4, seg=3)                       # front lappets onto chest
    block((s * 2.4, HY - 1.0, HZ + 0.1), (0.45, 1.4, 1.6), bevel=0.25, seg=2)                      # ears
block((0, HY - 1.6, HZ + 1.7), (4.0, 1.4, 0.7), bevel=0.3, seg=3)    # brow band
for s in (-1, 1):
    block((s * 0.95, HY - 2.42, HZ + 0.65), (1.05, 0.25, 0.45), bevel=0.12, seg=2)                 # eyelids
block((0, HY - 2.35, HZ - 1.45), (1.6, 0.5, 0.42), bevel=0.15, seg=2)                              # lips
block((0, HY - 2.3, HZ - 2.35), (1.7, 0.6, 0.9), bevel=0.3, seg=3)                                # chin
block((0, HY + 1.2, HZ - 3.2), (3.6, 4.0, 3.0), bevel=0.9, seg=3)                                 # neck
bpy.ops.object.select_all(action="DESELECT")
for o in PARTS: o.select_set(True)
bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); body = bpy.context.object; body.name = "sphinx"
# erosion: horizontal weathered layers + pits
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.subdivide(number_cuts=1); bpy.ops.object.mode_set(mode="OBJECT")
t1 = bpy.data.textures.new("layers", "STUCCI"); t1.noise_scale = 1.6
d = body.modifiers.new("d1", "DISPLACE"); d.texture = t1; d.strength = 0.35; d.mid_level = 0.5
t2 = bpy.data.textures.new("pits", "CLOUDS"); t2.noise_scale = 0.6; t2.noise_depth = 4
d2 = body.modifiers.new("d2", "DISPLACE"); d2.texture = t2; d2.strength = 0.25; d2.mid_level = 0.5
apply_all(body); body.data.materials.append(STONE)
bpy.context.view_layer.objects.active = body; body.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(40)); body.select_set(False)
# ---------------- the nose (separate object) ----------------
PARTS.clear()
nose = block((0, HY - 2.75, HZ - 0.35), (0.85, 1.1, 1.7), rot=(-0.25, 0, 0), bevel=0.2, seg=3, taper=(2, 1, 0.55))
nose.name = "nose"; nose.data.materials.append(STONE)
for o in (body, nose):
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.cube_project(cube_size=6.0); bpy.ops.object.mode_set(mode="OBJECT")
for im in bpy.data.images:
    if im.size[0] > 1024: im.scale(1024, 1024)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_image_format="AUTO", export_yup=True)
print(f"sphinx.glb {os.path.getsize(OUT) / 1e6:.1f} MB, {sum(len(p.vertices) - 2 for p in body.data.polygons)} tris")
