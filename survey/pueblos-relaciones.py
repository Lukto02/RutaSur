# Paso 1b: las plazas (y los edificios públicos) cargados como multipolígono. Los suma a crudo.jsonl con su anillo de afuera.
#   python -P -X utf8 survey/pueblos-relaciones.py argentina-latest.osm.pbf survey/cache/pueblos/crudo.jsonl
import json, math, sys, time
import osmium
CLAVES = ("name", "amenity", "leisure", "place", "building", "religion", "denomination", "architect", "start_date", "building:levels", "height", "historic")
ini = time.time()
def area(g):
    m = 111320; k = math.cos(math.radians(g[0][1])); x0, y0 = g[0]
    return abs(sum((a[0] - x0) * (b[1] - y0) - (b[0] - x0) * (a[1] - y0) for a, b in zip(g, g[1:] + g[:1]))) / 2 * m * m * k
def casco(ps):
    ps = sorted(set(map(tuple, ps)))
    def media(ps):
        h = []
        for p in ps:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h[:-1]
    h = media(ps) + media(ps[::-1])
    return [list(p) for p in h + h[:1]]
rel, partes = [], {}
for r in osmium.FileProcessor(sys.argv[1], osmium.osm.RELATION).with_filter(osmium.filter.KeyFilter("leisure", "place", "amenity")):
    t = r.tags
    if t.get("type") != "multipolygon" or not (t.get("leisure") in ("park", "garden") or t.get("place") == "square" or t.get("amenity") in ("townhall", "place_of_worship", "school", "hospital")):
        continue
    a = [m.ref for m in r.members if m.type == "w" and m.role != "inner"]
    if 0 < len(a) < 30:
        rel.append((r.id, {k: t[k] for k in CLAVES if k in t}, a))
        for w in a: partes[w] = None
print(len(rel), "relaciones", round(time.time() - ini), "s")
for w in osmium.FileProcessor(sys.argv[1], osmium.osm.NODE | osmium.osm.WAY).with_locations("flex_mem").with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.IdFilter(partes.keys())):
    try: partes[w.id] = [[round(q.lon, 7), round(q.lat, 7)] for q in w.nodes]
    except osmium.InvalidLocationError: pass
n = 0
with open(sys.argv[2], "a", encoding="utf-8", newline="\n") as f:
    for i, p, a in rel:
        # Encadena las vías hasta cerrar cada anillo.
        quedan = [partes[w] for w in a if partes[w]]
        anillos = []
        while quedan:
            g = list(quedan.pop())
            while g[0] != g[-1]:
                for k, q in enumerate(quedan):
                    if q[0] == g[-1]: g += q[1:]; break
                    if q[-1] == g[-1]: g += q[::-1][1:]; break
                else: break
                quedan.pop(k)
            if g[0] == g[-1] and len(g) > 3:
                anillos.append(g)
        # Una plaza cortada por sus senderos son varios anillos: si juntos llenan su contorno, va el contorno.
        if len(anillos) > 1:
            c = casco([q for g in anillos for q in g])
            if area(c) < 2 * sum(area(g) for g in anillos) and area(c) < 1e5: anillos = [c]
        for g in anillos:
            f.write(json.dumps({"t": "w", "id": -i, "g": g, "p": p}, ensure_ascii=False, separators=(",", ":")) + "\n")
            n += 1
print("anillos", n, round(time.time() - ini), "s")
