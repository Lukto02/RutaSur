"""¿Se puede saber el piso de una calle sin etiqueta por sus vecinas? Esconde cada calle etiquetada (y las de su mismo nombre) y la
predice con las k más cercanas. python survey/piso-vecinos.py"""
import osmium, numpy as np, collections
F = osmium.FileProcessor("survey/cache/osm/argentina-latest.osm.pbf", osmium.osm.WAY | osmium.osm.NODE).with_locations().with_filter(osmium.filter.KeyFilter("highway"))
P, Y, N, sin, tot = [], [], [], collections.Counter(), collections.Counter()
for w in F:
    if not w.is_way() or w.tags["highway"] not in ("residential", "tertiary"): continue
    n = [q for q in w.nodes if q.location.valid()]
    if len(n) < 2: continue
    m = n[len(n) // 2]; c = (round(m.lat), round(m.lon)); tot[c] += 1
    s = w.tags.get("surface", "")
    if not s: sin[c] += 1
    if s == "asphalt" or s.startswith("concrete"):
        P.append((m.lat * 111320, m.lon * 111320 * np.cos(np.radians(m.lat)))); Y.append(s != "asphalt"); N.append(hash(w.tags.get("name", "")) if w.tags.get("name") else id(w) % 10**9)
P, Y, N = np.array(P), np.array(Y), np.array(N)
print("calles", sum(tot.values()), "sin piso", sum(sin.values()), "etiquetadas", len(Y), "hormigón", Y.mean().round(2))
from scipy.spatial import cKDTree
d, i = cKDTree(P).query(P, 25)
for k, minimo, R in [(3, 3, 250), (5, 4, 250), (5, 5, 250), (7, 6, 300), (5, 4, 400), (7, 7, 400)]:
    ok = (N[i] != N[:, None]) & (d < R); ok[:, 0] = False
    orden = np.cumsum(ok, 1); usa = ok & (orden <= k)
    n = usa.sum(1); v = (usa & Y[i]).sum(1)
    pred = (n == k) & (v >= minimo)
    print(f"k {k} al menos {minimo} a {R} m: pasa a hormigón {pred.mean():.3f}; acierta {Y[pred].mean():.3f}; encuentra {pred[Y].mean():.3f} del hormigón; error total {(pred != Y).mean():.3f} contra {Y.mean():.3f} hoy")
