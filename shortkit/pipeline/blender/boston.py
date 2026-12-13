"""boston.py - Blender (bpy) builds the 1919 North End street pieces for the molasses short (photo look):
- bld_a / bld_b / bld_c : 3-5 storey brick warehouses (facade toward Blender -Y = three.js +Z, foot centre at origin):
  real window openings (boolean), 2-over-2 sashes with muntins, segmental arched stone lintels, sills, storefront
  with timber frame + sagging canvas awning (subdivided + displaced: soft cloth), a stepped cornice with dentils,
  chimneys; brick walls slightly bowed by a low-frequency displacement (old masonry, never flat boxes)
- el_span : one 14 m span of the Atlantic Avenue elevated railway (built-up columns, flared bases, knee braces,
  two riveted plate girders, ties + rails). Objects: "el_cols", "el_a" (origin at the near column top), "el_b"
  (origin at the far column top) so the scene can snap the span in a V.
Run: ~/bpyenv/bin/python pipeline/blender/boston.py [preview]"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from organic import *
from mathutils import Matrix

def facade_building(name, w, d, floors, brick, trim_rgb, awning_rgb, seed):
    reset(); rng = np.random.default_rng(seed)
    BRICK = pbr("brick", brick, tint=(1.0, 0.95, 0.92)); STONE = pbr("stone", "dirty_concrete", tint=trim_rgb)
    WOOD = pbr("wood", "weathered_planks", tint=(0.55, 0.45, 0.38)); GLASS = flat("glass", (0.03, 0.035, 0.04), rough=0.08, metal=0.2)
    SASH = flat("sash", (0.16, 0.13, 0.1), rough=0.5); CANV = flat("canvas", awning_rgb, rough=0.85)
    FH = 3.6; GH = 4.2; h = GH + FH * (floors - 1)
    # brick body with window holes
    body = box((0, 0, h / 2), (w, d, h), BRICK, bevel=0.04, seg=2)
    nwin = max(2, int(w / 2.6)); xs = [(-w / 2 + w * (i + 0.5) / nwin) for i in range(nwin)]
    cut = []
    for fl in range(1, floors):
        z = GH + FH * (fl - 1) + 0.9
        for x in xs: cut.append(box((x, -d / 2, z + 0.95), (1.15, 0.6, 1.9), None, bevel=0))
    sf = box((0, -d / 2, 1.85), (w - 1.6, 0.5, 3.3), None, bevel=0); cut.append(sf)
    cutter = join(cut, "cut"); b = body.modifiers.new("holes", "BOOLEAN"); b.object = cutter; b.operation = "DIFFERENCE"
    try: b.solver = "FLOAT"
    except TypeError: b.solver = "FAST"
    apply_all(body); bpy.data.objects.remove(cutter)
    # old masonry: a slight bow of the walls (subdivide the big faces, low-frequency displacement)
    t = bpy.data.textures.new("bow", "CLOUDS"); t.noise_scale = 6.0
    rem = body.modifiers.new("tri", "TRIANGULATE"); apply_all(body)
    uv_cube(body, 2.2)
    parts = [body]
    for fl in range(1, floors):
        z = GH + FH * (fl - 1) + 0.9
        for x in xs:
            # reveal back wall + glass + sash frame + muntins
            parts.append(box((x, -d / 2 + 0.22, z + 0.95), (1.1, 0.04, 1.85), GLASS, bevel=0))
            for zz in (z + 0.02, z + 0.95, z + 1.88): parts.append(box((x, -d / 2 + 0.18, zz), (1.12, 0.07, 0.07), SASH, bevel=0.015))
            for xx in (x - 0.55, x, x + 0.55): parts.append(box((xx, -d / 2 + 0.18, z + 0.95), (0.07, 0.07, 1.9), SASH, bevel=0.015))
            # sill
            parts.append(box((x, -d / 2 - 0.06, z - 0.05), (1.45, 0.3, 0.12), STONE, bevel=0.03))
            # segmental arch lintel: a bent stone band (verts lifted on an arc)
            ln = box((x, -d / 2 - 0.04, z + 2.02), (1.55, 0.18, 0.3), STONE, bevel=0.03)
            bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = ln; ln.select_set(True)
            bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.subdivide(number_cuts=8); bpy.ops.object.mode_set(mode="OBJECT")
            for v in ln.data.vertices:
                u = (v.co.x - x) / 0.78; v.co.z += 0.16 * (1 - u * u)
            apply_all(ln); parts.append(ln)
            parts.append(box((x, -d / 2 - 0.08, z + 2.22), (0.22, 0.2, 0.36), STONE, bevel=0.04))   # keystone
    # storefront: timber frame, big panes, a door, a sign board
    parts.append(box((0, -d / 2 + 0.2, 1.85), (w - 1.6, 0.04, 3.3), GLASS, bevel=0))
    nb = max(3, int((w - 1.6) / 1.6))
    for i in range(nb + 1):
        x = -(w - 1.6) / 2 + (w - 1.6) * i / nb; parts.append(box((x, -d / 2 + 0.1, 1.85), (0.14, 0.16, 3.3), WOOD, bevel=0.03))
    for zz in (0.25, 2.6, 3.45): parts.append(box((0, -d / 2 + 0.1, zz), (w - 1.6, 0.16, 0.14 if zz > 0.3 else 0.5), WOOD, bevel=0.03))
    parts.append(box((0, -d / 2 - 0.05, 3.85), (w - 1.2, 0.12, 0.55), WOOD, bevel=0.04))      # sign board (blank)
    # awning: a sloped canvas, subdivided and sagged between its two arms, scalloped front valance
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -d / 2 - 0.9, 3.25)); aw = bpy.context.object
    aw.scale = (w - 1.4, 1.9, 1); bpy.ops.object.transform_apply(scale=True); aw.rotation_euler = (math.radians(-22), 0, 0); bpy.ops.object.transform_apply(rotation=True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.subdivide(number_cuts=24); bpy.ops.object.mode_set(mode="OBJECT")
    for v in aw.data.vertices:
        u = v.co.x / ((w - 1.4) / 2); fy = (v.co.y + d / 2) / -1.9
        v.co.z -= 0.16 * (1 - u * u) * max(0, fy) + 0.03 * math.sin(v.co.x * 3.1) * max(0, fy)
    aw.data.materials.append(CANV); so = aw.modifiers.new("th", "SOLIDIFY"); so.thickness = 0.02; apply_all(aw); parts.append(aw)
    # cornice: stacked bevelled courses + dentils, a parapet
    for k, (dz, dy, th) in enumerate(((0.0, 0.18, 0.25), (0.25, 0.32, 0.18), (0.43, 0.48, 0.22))):
        parts.append(box((0, -d / 2 - dy / 2 + 0.05, h + dz + th / 2 - 0.1), (w + 2 * dy, dy + 0.1, th), STONE, bevel=0.05, seg=3))
    for i in range(int(w / 0.35)):
        parts.append(box((-w / 2 + 0.2 + i * 0.35, -d / 2 - 0.12, h + 0.05), (0.16, 0.16, 0.2), STONE, bevel=0.02))
    parts.append(box((0, 0, h + 0.85), (w, d, 0.6), BRICK, bevel=0.04))
    for i, cx in enumerate((-w / 3, w / 4)):
        ch = box((cx, d * (0.1 + 0.15 * i), h + 1.9), (0.9, 0.6, 2.4), BRICK, bevel=0.05); parts.append(ch)
        parts.append(box((cx, d * (0.1 + 0.15 * i), h + 3.15), (1.1, 0.8, 0.14), STONE, bevel=0.03))
    # side courses: a stone string course between ground floor and the brick
    parts.append(box((0, -d / 2 - 0.06, GH - 0.05), (w + 0.04, 0.14, 0.22), STONE, bevel=0.04))
    for o in parts[1:]: uv_cube(o, 1.6)
    o = join(parts, name); smooth(o, 35)
    # low-frequency bow (after joining, applied lightly on the whole building: old walls are never dead straight)
    dm = o.modifiers.new("bow", "DISPLACE"); dm.texture = t; dm.strength = 0.06; dm.texture_coords = "GLOBAL"; dm.direction = "Y"; apply_all(o)
    export([o], os.path.join(SET, name + ".glb"))
    return o, h

VARIANTS = [("bld_a", 11, 14, 4, "red_brick_03", (0.75, 0.72, 0.66), (0.18, 0.32, 0.2), 1),
            ("bld_b", 9, 12, 3, "red_brick_03", (0.85, 0.8, 0.7), (0.45, 0.14, 0.12), 2),
            ("bld_c", 13, 14, 5, "red_brick_03", (0.6, 0.6, 0.58), (0.2, 0.24, 0.38), 3)]
for v in VARIANTS:
    o, h = facade_building(*v)
    if "preview" in sys.argv and v[0] == "bld_a":
        preview(os.path.join(KIT, "assets", "gen", "bld_preview.png"), (7, -18, 3), (0, 0, 7), lens=24)

# ---------------- the elevated railway span ----------------
reset()
STEEL = pbr("steel", "green_metal_rust", tint=(0.45, 0.5, 0.45), metal=0.5); WOOD = pbr("wood", "weathered_planks", tint=(0.4, 0.33, 0.28))
RAIL = flat("rail", (0.25, 0.22, 0.2), rough=0.35, metal=0.9)
L, Z, GX = 14.0, 6.2, 1.6
cols = []
for y in (0.0, L):
    for x in (-GX - 0.4, GX + 0.4):
        cols.append(box((x, y, Z / 2), (0.42, 0.42, Z), STEEL, bevel=0.03))
        cols.append(box((x, y, 0.15), (0.9, 0.9, 0.3), STEEL, bevel=0.06, seg=3))                  # flared foot
        cols.append(cyl((x, y, 0.45), 0.34, 0.5, STEEL, seg=16, r2=0.24))
        for sy in (-1, 1): cols.append(box((x, y + sy * 0.55, Z - 0.7), (0.12, 1.4, 0.12), STEEL, bevel=0.02, rot=(sy * 0.8, 0, 0)))   # knee braces
    cols.append(box((0, y, Z + 0.15), (2 * GX + 1.6, 0.5, 0.6), STEEL, bevel=0.04))                    # cross girder
el_cols = join(cols, "el_cols")
def half(y0, y1, name):
    ps = []
    for x in (-GX, GX):
        ps.append(box((x, (y0 + y1) / 2, Z + 1.1), (0.03, y1 - y0, 1.4), STEEL, bevel=0))                 # web
        for dz in (0.42, 1.78): ps.append(box((x, (y0 + y1) / 2, Z + dz), (0.42, y1 - y0, 0.05), STEEL, bevel=0.01))   # flanges
        for k in range(int((y1 - y0) / 1.2) + 1):
            yy = y0 + 0.2 + k * 1.2
            if yy < y1: ps.append(box((x, yy, Z + 1.1), (0.16, 0.09, 1.32), STEEL, bevel=0.01))           # stiffeners
    me = bpy.data.meshes.new(name + "_r"); bm = bmesh.new()
    for x in (-GX, GX):
        for dz in (0.42, 1.78):
            for sx in (-0.13, 0.13):
                for k in range(int((y1 - y0) / 0.22)):
                    M = Matrix.Translation((x + sx, y0 + 0.1 + k * 0.22, Z + dz + 0.03))
                    bmesh.ops.create_cone(bm, cap_ends=False, segments=6, radius1=0.022, radius2=0.006, depth=0.02, matrix=M)
    bm.to_mesh(me); bm.free(); ro = bpy.data.objects.new(name + "_r", me); bpy.context.collection.objects.link(ro); ro.data.materials.append(STEEL); ps.append(ro)
    for k in range(int((y1 - y0) / 0.6)):
        ps.append(box((0, y0 + 0.3 + k * 0.6, Z + 1.88), (2 * GX + 0.9, 0.22, 0.16), WOOD, bevel=0.02))       # ties
    for x in (-0.72, 0.72): ps.append(box((x, (y0 + y1) / 2, Z + 2.03), (0.08, y1 - y0, 0.14), RAIL, bevel=0.01))
    o = join(ps, name); uv_cube(o, 1.6); smooth(o, 35); return o
a = half(0.25, L / 2, "el_a"); b = half(L / 2, L - 0.25, "el_b")
set_origin(a, (0, 0.25, Z + 1.1)); set_origin(b, (0, L - 0.25, Z + 1.1)); uv_cube(el_cols, 1.6); smooth(el_cols, 35)
export([el_cols, a, b], os.path.join(SET, "el_span.glb"))
if "preview" in sys.argv:
    preview(os.path.join(KIT, "assets", "gen", "el_preview.png"), (9, -6, 4), (0, 6, 6), lens=24)
