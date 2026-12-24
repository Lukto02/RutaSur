# Paso 2 de los centros de los pueblos: del mismo extracto, los contornos de los edificios que tienen un equipamiento encima o a
# menos de 45 m, y los senderos que cruzan las plazas.
#   python -P -X utf8 survey/pueblos-cerca.py argentina-latest.osm.pbf survey/cache/pueblos/crudo.jsonl survey/cache/pueblos/cerca.jsonl
# Una línea por vía: { b: 1 | 0 (edificio o sendero), g: [[lon, lat], ...], p: {...} }. © OpenStreetMap contributors, ODbL.
import json, math, sys, time
from collections import defaultdict
import osmium

G = 0.0005  # grilla de ~50 m
INTERES = {"place_of_worship", "townhall", "school", "police", "hospital", "clinic", "fire_station", "bus_station", "bank"}
edif, plaza = set(), set()
celda = lambda lon, lat: (int(lon / G), int(lat / G))
for l in open(sys.argv[2], encoding="utf-8"):
    e = json.loads(l)
    p, g = e["p"], e["g"]
    xs, ys = [q[0] for q in g], [q[1] for q in g]
    a, b = celda(min(xs), min(ys)), celda(max(xs), max(ys))
    if (b[0] - a[0]) * (b[1] - a[1]) > 400:
        continue
    es_plaza = len(g) > 3 and (p.get("leisure") in ("park", "garden") or p.get("place") == "square")
    if p.get("amenity") in INTERES or p.get("railway") in ("station", "halt") or p.get("club") or p.get("leisure") == "sports_centre" or p.get("office") == "government" or "station" in (p.get("disused:railway"), p.get("abandoned:railway")):
        for i in range(a[0] - 1, b[0] + 2):
            for j in range(a[1] - 1, b[1] + 2):
                edif.add((i, j))
    if es_plaza:
        for i in range(a[0], b[0] + 1):
            for j in range(a[1], b[1] + 1):
                plaza.add((i, j))
SENDA = {"footway", "pedestrian", "path", "steps", "cycleway"}
ini, n = time.time(), [0, 0]
with open(sys.argv[3], "w", encoding="utf-8", newline="\n") as f:
    for o in osmium.FileProcessor(sys.argv[1], osmium.osm.NODE | osmium.osm.WAY).with_locations("flex_mem").with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.KeyFilter("building", "highway")):
        t = o.tags
        b = 1 if "building" in t else 0
        if not b and t.get("highway") not in SENDA:
            continue
        try:
            g = [[round(q.lon, 7), round(q.lat, 7)] for q in o.nodes]
        except osmium.InvalidLocationError:
            continue
        donde = edif if b else plaza
        if not any(celda(*q) in donde for q in g):
            continue
        f.write(json.dumps({"b": b, "id": o.id, "g": g, "p": {k: t[k] for k in ("name", "building", "height", "building:levels", "highway", "surface", "footway") if k in t}}, ensure_ascii=False, separators=(",", ":")) + "\n")
        n[b] += 1
print("senderos y edificios", n, round(time.time() - ini), "s")
