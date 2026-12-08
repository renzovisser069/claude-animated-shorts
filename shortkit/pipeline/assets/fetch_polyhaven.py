#!/usr/bin/env python3
"""fetch_polyhaven.py [manifest.json] - download CC0 assets from Poly Haven into engine/public/ph/ (idempotent).
Manifest: {"hdris": [name], "textures": [name], "models": [name], "res": {"hdri": "2k", "tex": "2k", "model": "1k"}}
Layout:  ph/hdri/<name>.hdr | ph/tex/<name>/{diff,nor,rough,ao}.jpg | ph/models/<name>/<name>.gltf (+ bin + textures)
Needs the hosts api.polyhaven.com + dl.polyhaven.org (environment allowlist)."""
import json, os, sys, urllib.request
KIT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(KIT, "assets", "ph")  # raw downloads; prep_models.py (Blender) + copy -> engine/public
man = json.load(open(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "manifest.json")))
res = {"hdri": "2k", "tex": "2k", "model": "1k", **man.get("res", {})}
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "shortkit-asset-fetch"})
    with urllib.request.urlopen(req, timeout=120) as r, open(path + ".part", "wb") as f: f.write(r.read())
    os.replace(path + ".part", path)
def files(name): return json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.polyhaven.com/files/{name}", headers={"User-Agent": "shortkit-asset-fetch"}), timeout=60))
for n in man.get("hdris", []):
    get(files(n)["hdri"][res["hdri"]]["hdr"]["url"], os.path.join(OUT, "hdri", n + ".hdr")); print("hdri", n)
MAPS = {"diff": ["Diffuse"], "nor": ["nor_gl"], "rough": ["Rough"], "ao": ["AO"]}
for n in man.get("textures", []):
    d = files(n)
    for k, keys in MAPS.items():
        for key in keys:
            if key in d and res["tex"] in d[key]: get(d[key][res["tex"]]["jpg"]["url"], os.path.join(OUT, "tex", n, k + ".jpg")); break
    print("tex", n)
for n in man.get("models", []):
    g = files(n)["gltf"]; r = res["model"] if res["model"] in g else sorted(g)[0]; m = g[r]["gltf"]
    get(m["url"], os.path.join(OUT, "models", n, n + ".gltf"))
    for rel, inc in m.get("include", {}).items(): get(inc["url"], os.path.join(OUT, "models", n, rel))
    print("model", n)
