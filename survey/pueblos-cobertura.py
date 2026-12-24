# Qué hay cargado en OpenStreetMap del equipamiento de cada pueblo (de survey/pueblos-crudo.py): 20 pueblos de regiones distintas y,
# al final, el porcentaje en todas las localidades del país por tamaño.
#   python -P -X utf8 survey/pueblos-cobertura.py survey/cache/pueblos/crudo.jsonl
import json, math, sys, collections
import numpy as np
from scipy.spatial import cKDTree
PUEBLOS = ["Guaminí", "Rauch", "Pigüé", "San Antonio de Areco", "Chascomús", "Rufino", "Esperanza", "Victorica", "Villa General Belgrano", "Cachi", "Humahuaca", "Tafí Viejo", "Belén", "San Rafael", "Oberá", "Presidencia Roque Sáenz Peña", "Mercedes", "Esquel", "Gobernador Gregores", "General Pico"]
def tipos(p):
    a, l, m, r = (p.get(k, "") for k in ("amenity", "leisure", "man_made", "railway"))
    out = []
    n = p.get("name", "").lower()
    if (l == "park" or p.get("place") == "square" or (l == "garden" and "plaza" in n)): out.append("plaza")
    if a == "place_of_worship" or p.get("building") in ("church", "chapel", "cathedral") or p.get("historic") == "church": out.append("templo")
    if a == "townhall" or p.get("building") == "townhall" or (p.get("office") == "government" and ("munic" in n or "comuna" in n)): out.append("municipio")
    for k, v in (("school", "escuela"), ("police", "comisaria"), ("hospital", "hospital"), ("clinic", "hospital"), ("fire_station", "bomberos"), ("bus_station", "terminal"), ("bank", "banco")):
        if a == k: out.append(v)
    if l in ("sports_centre", "stadium") or p.get("club"): out.append("club")
    if r in ("station", "halt") or p.get("building") == "train_station" or p.get("abandoned:railway") == "station" or p.get("disused:railway") == "station" or p.get("historic") == "railway_station": out.append("estacion")
    if m == "water_tower": out.append("tanque")
    if m == "silo": out.append("silo")
    if a == "fountain": out.append("fuente")
    if p.get("historic") in ("monument", "memorial") or p.get("tourism") == "artwork": out.append("monumento")
    if l == "playground": out.append("juegos")
    return out
T = ["plaza", "templo", "municipio", "escuela", "comisaria", "hospital", "bomberos", "terminal", "banco", "club", "estacion", "tanque", "silo", "fuente", "monumento", "juegos"]
pts, tip, poli, nom = [], [], [], []
for l in open(sys.argv[1], encoding="utf-8"):
    e = json.loads(l)
    for t in tipos(e["p"]):
        g = e["g"]
        pts.append((sum(q[0] for q in g) / len(g), sum(q[1] for q in g) / len(g))); tip.append(T.index(t)); poli.append(e["t"] == "w"); nom.append(bool(e["p"].get("name")))
K = 111320
f = lambda lon, lat: (lon * K * math.cos(math.radians(-35)), lat * K)
arbol = cKDTree([f(*p) for p in pts])
tip, poli = np.array(tip), np.array(poli)
lug = json.load(open("public/rutas/lugares.json", encoding="utf-8"))
print("pueblo".ljust(24), *(t[:7].rjust(7) for t in T))
for q in PUEBLOS:
    c = [x for x in lug if x[0] == q and x[1] <= 2]
    if not c: print(q, "no está"); continue
    x = max(c, key=lambda x: x[4])
    i = arbol.query_ball_point(f(x[3] / 1e5, x[2] / 1e5), 2500)
    print(q.ljust(24), *(f"{(tip[i] == k).sum()}/{((tip[i] == k) & poli[i]).sum()}".rjust(7) for k in range(len(T))), x[4])
print("\nPorcentaje de localidades con al menos uno (a 2,5 km ciudad y pueblo, 1,2 km villa)")
for c, n in enumerate(("ciudad", "pueblo", "villa")):
    L = [x for x in lug if x[1] == c]
    h = np.zeros(len(T))
    for x in L:
        i = arbol.query_ball_point(f(x[3] / 1e5, x[2] / 1e5), 1200 if c == 2 else 2500)
        for k in set(tip[i]): h[k] += 1
    print(f"{n} ({len(L)})".ljust(24), *(f"{100 * v / len(L):.0f}%".rjust(7) for v in h))
print("total".ljust(24), *(str((tip == k).sum()).rjust(7) for k in range(len(T))))
