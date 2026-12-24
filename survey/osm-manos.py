# Una pasada por el extracto de OpenStreetMap: cuántas calles traen cada dato y, en unas zonas de prueba, la mano de cada una para
# compararla con la del mapa base (survey/manos.mjs).   python -P survey/osm-manos.py survey/cache/osm/argentina-latest.osm.pbf salida.json
import json, sys
from collections import Counter
import osmium
ZONAS = {"centro": (-34.6045, -58.3820), "palermo": (-34.5845, -58.4290), "escobar": (-34.3475, -58.7975), "lomas": (-34.7610, -58.4040), "laplata": (-34.9205, -57.9536),
         "rosario": (-32.9468, -60.6393), "cordoba": (-31.4135, -64.1836), "mendoza": (-32.8895, -68.8458), "mdp": (-38.0005, -57.5562), "salta": (-24.7890, -65.4100), "bariloche": (-41.1335, -71.3103), "panamericana": (-34.4850, -58.5640)}
R = 0.0065
CALLES = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street", "service", "road"}
total, tags, calma, giros = Counter(), Counter(), Counter(), Counter()
zonas = {k: [] for k in ZONAS}
class H(osmium.SimpleHandler):
    def node(self, n):
        c = n.tags.get("traffic_calming")
        if c: calma["nodo " + c] += 1
        if n.tags.get("hazard"): calma["hazard " + n.tags["hazard"]] += 1
    def relation(self, r):
        if r.tags.get("type") == "restriction": giros[r.tags.get("restriction", "?")] += 1
    def way(self, w):
        k = w.tags.get("highway")
        if w.tags.get("traffic_calming"): calma["via " + w.tags["traffic_calming"]] += 1
        if k not in CALLES: return
        total[k] += 1
        for t in ("oneway", "width", "lanes", "smoothness", "surface", "sidewalk", "maxspeed", "tracktype", "parking:both", "parking:right"):
            if t in w.tags: tags[t] += 1
        if "smoothness" in w.tags: tags["smoothness=" + w.tags["smoothness"]] += 1
        try: p = [(round(n.lat, 7), round(n.lon, 7)) for n in w.nodes]
        except osmium.InvalidLocationError: return
        o = w.tags.get("oneway", "")
        d = -1 if o in ("-1", "reverse") else 1 if o in ("yes", "1", "true") or (o != "no" and (w.tags.get("junction") in ("roundabout", "circular") or k == "motorway")) else 0
        for z, (a, b) in ZONAS.items():
            if any(abs(x - a) < R and abs(y - b) < R for x, y in p):
                zonas[z].append({"k": k, "n": w.tags.get("name", ""), "o": d, "w": w.tags.get("width"), "l": w.tags.get("lanes"), "p": p})
H().apply_file(sys.argv[1], locations=True, idx="flex_mem")
json.dump(zonas, open(sys.argv[2], "w", encoding="utf8"))
print("vias", sum(total.values()), dict(total)); print("datos", dict(tags)); print("calma", dict(calma.most_common(25))); print("giros", dict(giros.most_common(12)))
