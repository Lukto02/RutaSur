# Carriles exclusivos de colectivo en el extracto de OSM: cuántos, dónde y cómo están etiquetados.  python -P survey/bus-osm.py
import osmium, collections, sys
C = collections.Counter(); K = collections.Counter(); km = collections.Counter(); ej = {}
class H(osmium.SimpleHandler):
    def way(self, w):
        t = w.tags; h = t.get("highway")
        if not h: return
        k = None
        if h == "busway": k = "busway"
        elif t.get("bus") == "designated" or t.get("psv") == "designated": k = "designated " + h + " access=" + t.get("access", "-")
        elif any(x in t for x in ("bus:lanes", "psv:lanes", "bus:lanes:forward", "lanes:bus", "lanes:psv")): k = "bus:lanes " + h
        elif any(t.get(x) in ("lane", "opposite_lane") for x in ("busway", "busway:left", "busway:right", "busway:both")): k = "busway=lane " + h
        if not k: return
        try: p = [(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        L = sum(((b[0]-a[0])*92)**2 + ((b[1]-a[1])*111)**2 for a, b in zip(p, p[1:]) ) and sum((((b[0]-a[0])*92)**2 + ((b[1]-a[1])*111)**2)**.5 for a, b in zip(p, p[1:]))
        C[k] += 1; km[k] += L; K[(k.split()[0], t.get("name", "-"))] += L
        ej.setdefault(k, (p[0], dict(t)))
        if h == "busway": C["  color " + str(t.get("colour") or t.get("surface:colour"))] += 1
H().apply_file("survey/cache/osm/argentina-latest.osm.pbf", locations=True, idx="flex_mem")
for k, v in C.most_common(30): print(v, round(km[k], 1), "km", k, ej.get(k, "") and str(ej[k])[:260])
print([(a, b, round(v, 1)) for (a, b), v in K.most_common(45)])
