# Un punto con rumbo en la mitad de un tramo de cada Metrobús (para fotografiarlo).  python -P survey/bus-puntos.py
import osmium, math, collections
B = {}
class H(osmium.SimpleHandler):
    def way(self, w):
        t = w.tags; h = t.get("highway")
        if not (h == "busway" or (h == "service" and (t.get("bus") == "designated" or t.get("psv") == "designated"))): return
        n = t.get("name")
        if not n: return
        try: p = [(q.lon, q.lat) for q in w.nodes]
        except osmium.InvalidLocationError: return
        for a, b in zip(p, p[1:]):
            L = math.hypot((b[0]-a[0])*92000, (b[1]-a[1])*111000)
            if L > B.get(n, (0,))[0]: B[n] = (L, (a[1]+b[1])/2, (a[0]+b[0])/2, math.degrees(math.atan2((b[0]-a[0])*.82, b[1]-a[1])) % 360, dict(t))
H().apply_file("survey/cache/osm/argentina-latest.osm.pbf", locations=True, idx="flex_mem")
for n, (L, la, lo, r, t) in sorted(B.items(), key=lambda x: -x[1][0])[:40]: print(f"{la:.5f},{lo:.5f},{r:.0f} {L:.0f} m {n} | {t.get('surface')} lanes {t.get('lanes')} width {t.get('width')} colour {t.get('colour')}")
