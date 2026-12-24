"""Personas por hogar (censo 2010, provincia de Buenos Aires) en una grilla: public/hogar/<i11>-<j11>.json.

    python survey/hogar-datos.py radios-censales-geojson.zip

Fuente: "Radios censales", catalogo.datos.gba.gob.ar (CC BY 4.0). Cada archivo es una tesela z11 de 128 x 128 celdas z18 (~125 m):
"g" es una letra por celda, de 0 (3,1 personas por hogar o menos, o campo) a 9 (3,9 o mas). Lo lee villa.js (hogares).
"""
import json, math, os, sys, zipfile
Z = 1 << 18
fx = lambda lon: (lon + 180) / 360 * Z
fy = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * Z
z = zipfile.ZipFile(sys.argv[1])
F = json.loads(z.read(next(n for n in z.namelist() if n.endswith("json"))).decode("utf8", "ignore"))["features"]
T, celdas = {}, 0
for f in F:
    G, p = f["geometry"], f["properties"]
    hog, pob = float(p["hogares"] or 0), float(p["totalpobl"] or 0)
    if not G or hog < 20: continue
    nivel = max(0, min(9, round((pob / hog - 3.1) / 0.8 * 9)))
    if not nivel: continue
    pols = [[[(fx(q[0]), fy(q[1])) for q in r] for r in P] for P in (G["coordinates"] if G["type"] == "MultiPolygon" else [G["coordinates"]])]
    area = sum(abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(P[0], P[0][1:]))) / 2 for P in pols)
    lat = G["coordinates"][0][0][0][1] if G["type"] == "MultiPolygon" else G["coordinates"][0][0][1]
    m = 40075016 * math.cos(math.radians(lat)) / Z
    if hog / (area * m * m / 1e4) < 4: continue  # hogares por hectarea: el campo y las quintas no
    for P in pols:
        ys = [q[1] for q in P[0]]
        for cy in range(int(min(ys)), int(max(ys)) + 1):
            y = cy + 0.5
            xs = sorted((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] for r in P for a, b in zip(r, r[1:]) if (a[1] > y) != (b[1] > y))
            for a, b in zip(xs[::2], xs[1::2]):
                for cx in range(math.ceil(a - 0.5), math.floor(b - 0.5) + 1):
                    T.setdefault((cx >> 7, cy >> 7), bytearray(b"0" * 16384))[(cy & 127) * 128 + (cx & 127)] = 48 + nivel
                    celdas += 1
os.makedirs("public/hogar", exist_ok=True)
for (i, j), g in T.items():
    json.dump({"g": g.decode()}, open(f"public/hogar/{i}-{j}.json", "w"), separators=(",", ":"))
print(len(T), "archivos,", celdas, "celdas")
