"""Edificios del centro que no existen: copas de arboles de plazas, canteros y la 9 de Julio que el raster de alturas tomo por techos.
python survey/centro-fantasmas.py [--aplicar]   (survey/cache/centro/osm.json: verdes y edificios de Overpass; guarda copia de blocks.json)"""
import json, math, sys, shutil, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
R = math.pi / 180; K = 6378137 * math.cos(-34.603709 * R); Y = lambda a: math.log(math.tan(math.pi / 4 + a * R / 2))
xy = lambda la, lo: ((lo + 58.381627) * R * K, (Y(-34.603709) - Y(la)) * K)
def dentro(v, x, z):
    c = False
    for k in range(len(v)):
        (a, b), (p, q) = v[k], v[k - 1]
        if (b > z) != (q > z) and x < (p - a) * (z - b) / (q - b) + a: c = not c
    return c
els = json.load(open("survey/cache/centro/osm.json", encoding="utf8"))["elements"]
verdes, edif = [], []
for e in els:
    t = e.get("tags", {}); gs = [e["geometry"]] if e.get("geometry") else [m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and m.get("geometry")]
    for g in gs:
        v = [xy(p["lat"], p["lon"]) for p in g]
        if len(v) < 4: continue
        (edif if "building" in t else verdes).append((v, min(p[0] for p in v), max(p[0] for p in v), min(p[1] for p in v), max(p[1] for p in v), t.get("name", "")))
en = lambda L, x, z: next((q for q in L if q[1] <= x <= q[2] and q[3] <= z <= q[4] and dentro(q[0], x, z)), None)
rows = json.load(open("public/nueve/blocks.json", encoding="utf8")); fuera = []
for i, r in enumerate(rows):
    v = [(r[k] / 10, r[k + 1] / 10) for k in range(1, len(r), 2)]; x = sum(p[0] for p in v) / len(v); z = sum(p[1] for p in v) / len(v)
    pts = [(x, z)] + [(x + (a - x) * .7, z + (b - z) * .7) for a, b in v]
    verde = sum(1 for p in pts if en(verdes, *p)) / len(pts); av = abs(x - .039 * z) < 34 and abs(z) < 1420 and z > -1290
    if r[0] >= 130 or not (verde > .6 or av): continue
    if sum(1 for p in pts if en(edif, *p)) / len(pts) > .3: continue
    n = en(verdes, x, z); fuera.append((i, r[0] / 10, n[5] if n else "9 de Julio" if av else "?"))
from collections import Counter
print(len(rows), "edificios,", len(verdes), "verdes,", len(edif), "edificios de OSM;", len(fuera), "fantasmas:", Counter(f[2] for f in fuera).most_common(30))
if "--aplicar" in sys.argv:
    if not os.path.exists("survey/cache/centro/blocks-antes.json"): shutil.copy("public/nueve/blocks.json", "survey/cache/centro/blocks-antes.json")
    q = {f[0] for f in fuera}; rows = [r for i, r in enumerate(rows) if i not in q]
    m = next((e for e in els if e["type"] == "way" and e["id"] == 23633890), None)  # Ministerio de Salud: 93 m; el raster le daba 12
    if m and not any(r[0] == 930 and abs(r[1] / 10) < 90 and 900 < r[2] / 10 < 980 for r in rows):
        p = [xy(a["lat"], a["lon"]) for a in m["geometry"][:-1]]; f = [round(c * 10) for a in p for c in a]
        mx = sum(a[0] for a in p) / len(p); mz = sum(a[1] for a in p) / len(p)
        rows = [r for r in rows if not dentro(p, sum(r[1::2]) / 10 / (len(r) // 2), sum(r[2::2]) / 10 / (len(r) // 2))] + [[930] + f]
        print("Ministerio en", round(mx), round(mz), len(p), "puntas")
    json.dump(rows, open("public/nueve/blocks.json", "w"), separators=(",", ":")); print("quedan", len(rows))
