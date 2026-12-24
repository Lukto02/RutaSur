# Agrega a public/osm/*.json (survey/osm-detalles.py) lo que faltaba para frenar el tránsito, sin rehacer el resto:
#   "b": también las lomas dibujadas como línea y las series cortas (mini_bumps, speed_cushion);
#   "bd": badenes (traffic_calming=dip, hazard=dip): el canal de hormigón que cruza la calle;
#   "br": bandas sonoras (rumble_strip);
#   "bm": calles en mal estado (smoothness bad o peor): [[nivel 1 a 3, x, z, x, z, ...], ...].
#   python -P survey/osm-lomos.py survey/cache/osm/argentina-latest.osm.pbf public/osm
import json, math, os, sys
from collections import defaultdict
import osmium
Z, SCALE = 11, 65536
LOMO = {"bump", "hump", "table", "cushion", "yes", "speed_bump", "speed_hump", "mini_bumps", "double_hump"}
MAL = {"bad": 1, "very_bad": 2, "horrible": 3, "very_horrible": 3}
def tile(lon, lat):
    n = 2 ** Z; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return int(x), int(y), min(SCALE - 1, int((x - int(x)) * SCALE)), min(SCALE - 1, int((y - int(y)) * SCALE))
out = defaultdict(lambda: {"b": [], "bd": [], "br": [], "bm": []})
def punto(lon, lat, k):
    i, j, a, b = tile(lon, lat); out[(i, j)][k] += [a, b]
def clase(t):
    c = t.get("traffic_calming")
    return "b" if c in LOMO else "bd" if c == "dip" or t.get("hazard") == "dip" else "br" if c == "rumble_strip" else None
class H(osmium.SimpleHandler):
    def node(self, n):
        k = clase(n.tags)
        if k: punto(n.location.lon, n.location.lat, k)
    def way(self, w):
        k = clase(w.tags); mal = MAL.get(w.tags.get("smoothness")) if "highway" in w.tags else None
        if not k and not mal: return
        try: p = [(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        # Una línea corta es la loma misma, cruzada en la calle: va su punto medio. Larga, es toda la calle: no se sabe dónde.
        if k and len(p) >= 2 and math.hypot((p[0][0] - p[-1][0]) * 90000, (p[0][1] - p[-1][1]) * 111000) < 30: punto((p[0][0] + p[-1][0]) / 2, (p[0][1] + p[-1][1]) / 2, k)
        if mal:
            for a, b in zip(p, p[1:]):
                i, j, _, _ = tile((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); q = []
                for c in (a, b):
                    ic, jc, x, z = tile(*c); q += [x + (ic - i) * SCALE, z + (jc - j) * SCALE]
                out[(i, j)]["bm"].append([mal] + q)
H().apply_file(sys.argv[1], locations=True, idx="flex_mem")
suma = defaultdict(int)
for (i, j), d in out.items():
    f = os.path.join(sys.argv[2], f"{i}-{j}.json")
    data = json.load(open(f, encoding="utf8")) if os.path.exists(f) else {}
    for k, v in d.items():
        if v: data[k] = v; suma[k] += len(v) // (1 if k == "bm" else 2)
    with open(f, "w", encoding="utf8") as g: g.write(json.dumps(data, separators=(",", ":")))
print("teselas", len(out), dict(suma))
