"""prep_models.py [name ...] - Blender (bpy) step: Poly Haven glTF (assets/ph/models) -> light GLB set pieces in
engine/public/set/<name>.glb. Decimates to a triangle budget, shrinks textures to <= 1024 px, keeps materials.
Run: ~/bpyenv/bin/python pipeline/blender/prep_models.py"""
import bpy, os, sys, json
KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC, OUT = os.path.join(KIT, "assets", "ph", "models"), os.path.join(KIT, "engine", "public", "set")
BUDGET = {"fir_tree_01": 160000, "island_tree_01": 160000, "default": 24000}
os.makedirs(OUT, exist_ok=True)
names = sys.argv[1:] or json.load(open(os.path.join(KIT, "pipeline", "assets", "manifest.json")))["models"]
for name in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name, name + ".gltf"))
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    budget = BUDGET.get(name, BUDGET["default"])
    if tris > budget:
        r = budget / tris
        for o in meshes:
            m = o.modifiers.new("dec", "DECIMATE"); m.ratio = r; m.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier="dec")
    for im in bpy.data.images:
        if im.size[0] > 1024: im.scale(1024, max(1, int(im.size[1] * 1024 / im.size[0])))
    after = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", export_image_format="AUTO", export_yup=True)
    print(f"{name}: {tris} -> {after} tris, {os.path.getsize(os.path.join(OUT, name + '.glb')) / 1e6:.1f} MB", flush=True)
