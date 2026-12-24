"""Calles de barrio sin piso cargado que son de hormigón, según sus vecinas (clave "we" de public/osm/*.json).
La mitad de las calles de barrio del país no tiene `surface` y salía toda de asfalto. Se predice con las 5 etiquetadas más cercanas (asfalto u
hormigón, a menos de 400 m): 4 o más de hormigón. Escondiendo etiquetas conocidas (piso-vecinos.py) acierta el 84 % de lo que marca y el error
total baja de 39 a 20 %. Una calle va entera: decide la mayoría de sus cuadras.
    python survey/osm-piso.py survey/cache/osm/argentina-latest.osm.pbf public/osm      (después de osm-detalles.py; se puede repetir)"""
import collections, glob, json, math, os, sys, time
import numpy as np, osmium
from scipy.spatial import cKDTree
Z, SCALE, R, K, MIN = 11, 65536, 400, 5, 4
def frac(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
F = osmium.FileProcessor(sys.argv[1], osmium.osm.WAY | osmium.osm.NODE).with_locations().with_filter(osmium.filter.KeyFilter("highway"))
P, Y, sin = [], [], []
for w in F:
    if not w.is_way() or w.tags["highway"] not in ("residential", "tertiary", "living_street"): continue
    s = w.tags.get("surface", "")
    con = s in ("concrete", "concrete:plates", "concrete:lanes", "cement")
    if s not in ("", "paved", "asphalt") and not con: continue
    n = [(q.lon, q.lat) for q in w.nodes if q.location.valid()]
    if len(n) < 2: continue
    lo, la = n[len(n) // 2]
    m = (la * 111320, lo * 111320 * math.cos(math.radians(la)))
    if s in ("", "paved"): sin.append((m, w.tags.get("name"), n))
    else: P.append(m); Y.append(con)
Y = np.array(Y)
d, i = cKDTree(np.array(P)).query(np.array([q[0] for q in sin]), K)
si = (d[:, -1] < R) & (Y[i].sum(1) >= MIN)
votos = collections.defaultdict(lambda: [0, 0])
clave = lambda k: (sin[k][1], round(sin[k][0][0] / 1500), round(sin[k][0][1] / 1500)) if sin[k][1] else k
for k, v in enumerate(si): votos[clave(k)][int(v)] += len(sin[k][2])
out, marcadas = collections.defaultdict(list), 0
for k, (_, _, n) in enumerate(sin):
    no, sí = votos[clave(k)]
    if sí <= no: continue
    marcadas += 1
    f = [frac(*q) for q in n]
    for a, b in zip(f, f[1:]):
        t = int((a[0] + b[0]) / 2), int((a[1] + b[1]) / 2)
        (xa, za, xb, zb) = (round((q[e] - t[e]) * SCALE) for q in (a, b) for e in (0, 1))
        l = out[t]
        if l and l[-1][-2:] == [xa, za]: l[-1] += [xb, zb]
        else: l.append([xa, za, xb, zb])
print("sin piso", len(sin), "pasan a hormigón", marcadas, "en", len(out), "teselas")
sumado = 0
for f in {os.path.basename(q)[:-5] for q in glob.glob(os.path.join(sys.argv[2], "*-*.json"))} | {f"{a}-{b}" for a, b in out}:
    r = os.path.join(sys.argv[2], f + ".json")
    viejo = json.load(open(r, encoding="utf8")) if os.path.exists(r) else {}
    data = {k: v for k, v in viejo.items() if k != "we"}
    l = out.get(tuple(map(int, f.split("-"))))
    if l: data["we"] = l; sumado += len(json.dumps(l, separators=(",", ":")))
    if data != viejo:
        # En el lugar: reemplazarlo falla si el servidor lo tiene abierto.
        for vez in range(40):
            try:
                with open(r, "w", encoding="utf8") as g: g.write(json.dumps(data, separators=(",", ":")))
                break
            except PermissionError:
                if vez == 39: raise
                time.sleep(0.25)
print("KB", sumado // 1024)
