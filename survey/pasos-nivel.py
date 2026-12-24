# Pasos a nivel del extracto de OSM, sorteados: nombre,lat,lon,rumbo de la calle que cruza.  python -I survey/pasos-nivel.py semilla cuantos
import sys, random, math, osmium
from osmium.filter import KeyFilter, TagFilter, IdFilter
f = "survey/cache/osm/argentina-latest.osm.pbf"
P = {n.id: (n.location.lat, n.location.lon) for n in osmium.FileProcessor(f, osmium.osm.NODE).with_filter(TagFilter(("railway", "level_crossing")))}
R = []
for w in osmium.FileProcessor(f, osmium.osm.WAY).with_filter(TagFilter(*[("highway", t) for t in ("primary", "secondary", "tertiary", "residential", "trunk")])):
    ids = [n.ref for n in w.nodes]
    R += [(i, w.tags["highway"], w.tags.get("name", ""), ids[k - 1] if k else ids[k + 1]) for k, i in enumerate(ids) if i in P]
random.seed(int(sys.argv[1])); el = random.sample(sorted(R), int(sys.argv[2]))
loc = {n.id: (n.location.lat, n.location.lon) for n in osmium.FileProcessor(f, osmium.osm.NODE).with_filter(IdFilter([e[3] for e in el]))}
for k, (i, t, nom, v) in enumerate(el):
    a, b = loc[v], P[i]; dx, dy = (b[1] - a[1]) * math.cos(math.radians(a[0])), b[0] - a[0]; L_ = math.hypot(dx, dy) or 1; q = 14 / 111320
    print(f"x{k},{b[0] - dy / L_ * q:.5f},{b[1] - dx / L_ * q / math.cos(math.radians(b[0])):.5f},{round(math.degrees(math.atan2(dx, dy))) % 360},14  # {t} {nom}")
print("total", len(R), file=sys.stderr)
