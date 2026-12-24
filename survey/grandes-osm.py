# Uso real de los edificios de más de 1500 m² del país: por su etiqueta, por el predio más chico que lo contiene o por el comercio que tiene
# adentro. Escribe public/grandes.json: {uso: [lat*1e4, lon*1e4, ...]} con diferencias.   python -P survey/grandes-osm.py
import osmium, math, json, collections, sys
import shapely
from shapely import STRtree
fab = osmium.geom.WKBFactory()
def uso(t):
    s, a, b, l, u = (t.get(k, "") for k in ("shop", "amenity", "building", "leisure", "landuse"))
    if t.get("aeroway") or a in ("bus_station",) or b in ("train_station", "hangar") and b != "hangar" or t.get("railway") == "station": return "terminal"
    if s in ("supermarket", "mall", "doityourself", "wholesale", "hardware", "department_store", "furniture") or b in ("retail", "supermarket") or u == "retail": return "hiper"
    if a in ("school", "university", "college", "kindergarten", "hospital", "clinic", "monastery", "townhall", "courthouse", "public_building", "prison", "police", "nursing_home", "social_facility", "research_institute", "library") or b in ("school", "hospital", "university", "public", "civic", "government", "college", "kindergarten", "dormitory", "barracks", "hotel") or t.get("office") == "government" or t.get("tourism") in ("hotel", "museum") or u in ("military", "education", "religious") or t.get("healthcare") == "hospital": return "inst"
    if b in ("industrial", "warehouse", "factory", "manufacture", "hangar") or u in ("industrial", "port", "depot", "railway") or t.get("man_made") == "works": return "galpon"
    if l in ("sports_centre", "stadium", "sports_hall", "ice_rink") or b in ("stadium", "sports_hall", "grandstand", "sports_centre"): return "deporte"
    if b in ("apartments", "residential", "office", "commercial"): return "pisos"
G, A, P = [], [], []
class H(osmium.SimpleHandler):
    def area(self, a):
        t = a.tags; k = uso(t); b = t.get("building")
        if not k and not b: return
        # La caja primero: armar la geometría de cada casa del país tardaba más de cinco minutos.
        x0 = y0 = 1e9; x1 = y1 = -1e9
        for r in a.outer_rings():
            for q in r: x0 = min(x0, q.lon); x1 = max(x1, q.lon); y0 = min(y0, q.lat); y1 = max(y1, q.lat)
        if (x1 - x0) * (y1 - y0) * 1.03e10 < 1500: return
        try: g = shapely.from_wkb(fab.create_multipolygon(a), on_invalid="ignore")
        except Exception: return
        if g is None: return
        c = g.representative_point(); m2 = g.area * math.cos(math.radians(c.y)) * 111320 * 110540
        if b and b != "roof" and m2 > 1500: G.append((c, k, m2))
        elif k and not b and m2 > 1500: A.append((g, k, m2))
    def node(self, n):
        k = uso(n.tags)
        if k and n.location.valid(): P.append((shapely.Point(n.location.lon, n.location.lat), k))
FILTRO = osmium.filter.KeyFilter("building", "amenity", "shop", "leisure", "landuse", "aeroway", "railway", "healthcare", "tourism", "office", "man_made")
H().apply_file("survey/cache/osm/argentina-latest.osm.pbf", locations=True, idx="flex_mem", filters=[FILTRO])
print("grandes", len(G), "predios", len(A), "puntos", len(P), file=sys.stderr)
T = STRtree([a[0] for a in A]); hay = collections.defaultdict(list)
for i, j in zip(*T.query([g[0] for g in G], predicate="within")): hay[i].append(A[j])
# El comercio adentro: el punto a menos de media planta del centro.
Q = STRtree([p[0] for p in P]); cerca = {}
for i, (c, k, m2) in enumerate(G):
    if k: continue
    r = math.sqrt(m2) * .5 / 111320
    l = Q.query(c.buffer(r), predicate="contains")
    if len(l): cerca[i] = P[min(l, key=lambda j: P[j][0].distance(c))][1]
out = collections.defaultdict(list); como = collections.Counter()
for i, (c, k, m2) in enumerate(G):
    via = "etiqueta"
    if not k and i in hay: k, via = min(hay[i], key=lambda a: a[2])[1], "predio"
    if not k and i in cerca: k, via = cerca[i], "punto"
    if k: out[k].append((round(c.y * 1e4), round(c.x * 1e4))); como[(k, via)] += 1
D = {}
for k, l in out.items():
    l.sort(); a = b = 0; D[k] = []
    for y, x in l: D[k] += [y - a, x - b]; a, b = y, x
open("public/grandes.json", "w").write(json.dumps(D, separators=(",", ":")))
print({k: len(v) for k, v in out.items()}, dict(como), "sin dato", len(G) - sum(map(len, out.values())), "bytes", len(json.dumps(D, separators=(",", ":"))))
