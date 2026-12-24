"""Cuánto hormigón hay de verdad por zona: calles urbanas con `surface` en OSM, por celdas de 0,1 grados.
python survey/pisos-osm.py salida.json"""
import osmium, json, sys, collections
C = collections.defaultdict(lambda: [0, 0, 0])
F = osmium.FileProcessor("survey/cache/osm/argentina-latest.osm.pbf", osmium.osm.WAY | osmium.osm.NODE).with_locations().with_filter(osmium.filter.KeyFilter("surface")).with_filter(osmium.filter.KeyFilter("highway"))
K = {"residential", "tertiary", "secondary", "primary", "unclassified", "living_street"}
for w in F:
    if not w.is_way() or w.tags["highway"] not in K: continue
    s = w.tags["surface"]
    k = 1 if s.startswith("concrete") else 0 if s == "asphalt" else 2 if s in ("paved", "sett", "paving_stones", "cobblestone") else -1
    if k < 0: continue
    n = [q for q in w.nodes if q.location.valid()]
    if len(n) < 2: continue
    m = n[len(n) // 2]
    C[round(m.lat * 10), round(m.lon * 10)][k] += len(n)
json.dump({f"{a},{b}": v for (a, b), v in C.items()}, open(sys.argv[1], "w"))
def z(n, la, lo):
    t = [sum(C[round(la * 10) + i, round(lo * 10) + j][k] for i in (-1, 0, 1) for j in (-1, 0, 1)) for k in (0, 1, 2)]
    print(f"{n:14} asfalto {t[0]:7} hormigón {t[1]:6} ({100 * t[1] / max(1, t[0] + t[1]):.0f} %) otros {t[2]}")
for n, la, lo in [("La Plata", -34.92, -57.95), ("Mendoza", -32.89, -68.84), ("Lanús", -34.70, -58.39), ("Escobar", -34.35, -58.79), ("Rosario", -32.95, -60.65), ("Córdoba", -31.42, -64.19), ("Mar del Plata", -38.0, -57.55), ("Bahía Blanca", -38.72, -62.27), ("Tucumán", -26.83, -65.2), ("Salta", -24.79, -65.41), ("Santa Fe", -31.63, -60.7), ("Neuquén", -38.95, -68.06), ("Trelew", -43.25, -65.31), ("La Rioja", -29.41, -66.85), ("Resistencia", -27.45, -58.99), ("Posadas", -27.37, -55.9), ("Bariloche", -41.13, -71.3), ("Santa Rosa", -36.62, -64.29)]: z(n, la, lo)
print("país", [sum(v[k] for v in C.values()) for k in (0, 1, 2)], "celdas", len(C))
