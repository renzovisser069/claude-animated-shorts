"""organic.py - shared Blender (bpy) helpers for photo-look set pieces that should NOT read as boxes
(visual upgrade 2026-12-13). Import from a build script: sys.path.insert(0, dirname(__file__)); from organic import *

- pbr(name, tex, tint)       Principled material from engine/public/ph/tex/<tex>/{diff,nor,rough}.jpg (+ colour tint)
- flat(name, rgb, rough, metal) plain Principled material
- img_mat(name, rgba_np, rough_np)  material from numpy images (procedural paint, streaks, decals)
- box(..., bevel, seg)       bevelled box (rounded edges: light catches every edge, never razor-sharp)
- soften(o, sub, bevel)      bevel + subdivision -> rounded, organic forms
- weather(o, strength, scale, kind)  noise displacement ("sculpt-like" dents, bulges, sagging) after subdividing
- cyl / cone / sphere / tube_path   primitives with UVs
- join(objs, name), uv_cube(o, size), uv_cyl(o, h), apply_all(o), smooth(o, angle)
- export(objs, path)         GLB (AUTO image format, textures <= 1024)
- preview(path_png, objs, cam, look, size, samples)  a quick Cycles still (CPU, 16-32 samples, ~10-60 s) to check
                                                      the model before it goes into three.js
"""
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector

KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEX = os.path.join(KIT, "engine", "public", "ph", "tex")
SET = os.path.join(KIT, "engine", "public", "set")
HDRI = os.path.join(KIT, "engine", "public", "ph", "hdri")

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def _img(nt, path, colour):
    n = nt.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(path, check_existing=True)
    n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"; return n

def pbr(name, tex, tint=(1, 1, 1), rough_mul=1.0, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    d = _img(nt, os.path.join(TEX, tex, "diff.jpg"), True)
    if tint != (1, 1, 1):
        mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs["Factor"].default_value = 1.0
        mix.inputs["B"].default_value = (*tint, 1); nt.links.new(d.outputs["Color"], mix.inputs["A"]); nt.links.new(mix.outputs["Result"], b.inputs["Base Color"])
    else: nt.links.new(d.outputs["Color"], b.inputs["Base Color"])
    r = _img(nt, os.path.join(TEX, tex, "rough.jpg"), False); nt.links.new(r.outputs["Color"], b.inputs["Roughness"])
    nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(_img(nt, os.path.join(TEX, tex, "nor.jpg"), False).outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], b.inputs["Normal"]); b.inputs["Metallic"].default_value = metal
    return m

def flat(name, rgb, rough=0.6, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    return m

def save_png(arr, path):
    """arr: HxWx3/4 float 0..1 -> png (written next to the build, packed into the GLB)"""
    h, w = arr.shape[:2]; c = arr.shape[2]
    rgba = np.ones((h, w, 4), np.float32); rgba[..., :c] = arr[..., :c]
    im = bpy.data.images.new(os.path.basename(path), w, h, alpha=True); im.pixels.foreach_set(np.flipud(rgba).ravel())
    im.filepath_raw = path; im.file_format = "PNG"; im.save(); return im

def img_mat(name, col_path, rough_path=None, metal=0.0, nor_tex=None, nor_scale=(1, 1)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    nt.links.new(_img(nt, col_path, True).outputs["Color"], b.inputs["Base Color"])
    if rough_path: nt.links.new(_img(nt, rough_path, False).outputs["Color"], b.inputs["Roughness"])
    if nor_tex:
        nm = nt.nodes.new("ShaderNodeNormalMap"); t = _img(nt, os.path.join(TEX, nor_tex, "nor.jpg"), False)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (nor_scale[0], nor_scale[1], 1)
        tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["UV"], mp.inputs["Vector"]); nt.links.new(mp.outputs["Vector"], t.inputs["Vector"])
        nt.links.new(t.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    b.inputs["Metallic"].default_value = metal
    return m

def apply_all(o):
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)

def smooth(o, angle=35):
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(angle)); o.select_set(False)

def box(loc, size, mat=None, bevel=0.02, seg=2, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.object
    o.scale = size; bpy.ops.object.transform_apply(scale=True)
    if bevel:
        m = o.modifiers.new("bev", "BEVEL"); m.width = min(bevel, min(size) * 0.45); m.segments = seg; m.limit_method = "NONE"
    apply_all(o)
    if mat: o.data.materials.append(mat)
    return o

def soften(o, sub=2, bevel=0.0, seg=2):
    if bevel: m = o.modifiers.new("bev", "BEVEL"); m.width = bevel; m.segments = seg
    s = o.modifiers.new("sub", "SUBSURF"); s.levels = sub; s.render_levels = sub
    apply_all(o); return o

def weather(o, strength=0.05, scale=1.0, kind="CLOUDS", cuts=0, depth=3):
    """noise displacement (dents, bulges); subdivide first (cuts) so there are vertices to move"""
    if cuts:
        bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.subdivide(number_cuts=cuts); bpy.ops.object.mode_set(mode="OBJECT")
    t = bpy.data.textures.new(f"w{len(bpy.data.textures)}", kind); t.noise_scale = scale
    if hasattr(t, "noise_depth"): t.noise_depth = depth
    d = o.modifiers.new("disp", "DISPLACE"); d.texture = t; d.strength = strength; d.mid_level = 0.5; d.texture_coords = "GLOBAL"
    apply_all(o); return o

def cyl(loc, r, h, mat=None, seg=24, rot=(0, 0, 0), r2=None, cap=True):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot,
                                    end_fill_type="NGON" if cap else "NOTHING")
    o = bpy.context.object
    if mat: o.data.materials.append(mat)
    return o

def sphere(loc, r, mat=None, seg=24, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=r, location=loc); o = bpy.context.object
    o.scale = scale; bpy.ops.object.transform_apply(scale=True)
    if mat: o.data.materials.append(mat)
    return o

def join(objs, name):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.select_set(False); return o

def uv_cube(o, size=1.6):
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.cube_project(cube_size=size); bpy.ops.object.mode_set(mode="OBJECT")
    o.select_set(False)

def set_origin(o, p):
    """move the object's origin to world point p (pivot for three.js animation)"""
    cur = bpy.context.scene.cursor.location.copy(); bpy.context.scene.cursor.location = p
    bpy.ops.object.select_all(action="DESELECT"); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR"); o.select_set(False); bpy.context.scene.cursor.location = cur

def export(objs, path):
    for im in bpy.data.images:
        if im.size[0] > 1024 or im.size[1] > 1024: im.scale(min(1024, im.size[0]), min(1024, im.size[1]))
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_image_format="AUTO", export_yup=True, use_selection=True)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == "MESH")
    print(f"{os.path.basename(path)}: {os.path.getsize(path) / 1e6:.1f} MB, {tris} tris")

def preview(path, cam_loc, look, size=(420, 560), samples=24, hdri="kloofendal_48d_partly_cloudy_puresky", lens=35):
    """quick Cycles check render (CPU). Run it on a scratch copy of the scene; it adds a camera, a sun and the HDRI."""
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.resolution_percentage = 100
    w = bpy.data.worlds.new("w"); w.use_nodes = True; sc.world = w; nt = w.node_tree
    env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(os.path.join(HDRI, hdri + ".hdr"))
    nt.links.new(env.outputs["Color"], nt.nodes["Background"].inputs["Color"])
    bpy.ops.object.light_add(type="SUN", rotation=(math.radians(50), 0, math.radians(30))); bpy.context.object.data.energy = 3.5
    bpy.ops.object.camera_add(location=cam_loc); cam = bpy.context.object; cam.data.lens = lens; sc.camera = cam
    d = Vector(look) - Vector(cam_loc); cam.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); print("preview", path)
