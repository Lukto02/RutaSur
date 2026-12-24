# Barrios populares del RENABAP (Registro Nacional de Barrios Populares, datos.gob.ar) partidos en un
# JSON por tesela z11 en public/villa/, como public/osm/ (villa.js pide la que toca).
#
#   curl -L -o datos/renabap/20231205_info_publica.geojson \
#     https://archivo.infraestructura.gob.ar/dataset/ssisu/20231205_info_publica.geojson
#   python -I -X utf8 survey/villa-datos.py datos/renabap/20231205_info_publica.geojson public/villa
#
# Formato: {"b": [[id, tipo, década, viviendas por ha, x, z, x, z, ...], ...]} con el anillo exterior en
# coordenadas enteras de la tesela z11 (0..65535; un barrio que cruza el borde sigue de largo y puede
# salir de ese rango). tipo: 0 villa, 1 asentamiento, 2 conjunto habitacional. década: 197 = 1970.
import json, math, os, sys
from collections import defaultdict

Z = 11
SCALE = 65536
KIND = {"Villa": 0, "Asentamiento": 1, "Conjunto habitacional unifamiliar": 2}


def frac(lon, lat):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


src, dst = sys.argv[1], sys.argv[2]
data = json.load(open(src, encoding="utf-8"))
out = defaultdict(list)
for f in data["features"]:
    p = f["properties"]
    if not f["geometry"]:
        continue
    dec = p.get("decada_de_creacion") or ""
    decade = int(dec[-4:-1]) if dec[-4:].isdigit() else 0
    area = max(1, p.get("superficie_m2") or 1)
    density = round((p.get("cantidad_viviendas_aproximadas") or 0) / (area / 10000))
    for poly in f["geometry"]["coordinates"]:
        ring = [frac(lon, lat) for lon, lat in poly[0]]
        xs = [a for a, _ in ring]
        ys = [b for _, b in ring]
        for i in range(int(min(xs)), int(max(xs)) + 1):
            for j in range(int(min(ys)), int(max(ys)) + 1):
                pts, last = [], None
                for a, b in ring:
                    q = (round((a - i) * SCALE), round((b - j) * SCALE))
                    # Menos de ~1 m (3 unidades) del anterior: no hace falta.
                    if last and abs(q[0] - last[0]) + abs(q[1] - last[1]) < 3:
                        continue
                    pts += q
                    last = q
                if len(pts) >= 6:
                    out[(i, j)].append([p["id_renabap"], KIND.get(p["clasificacion_barrio"], 1), decade, density] + pts)
os.makedirs(dst, exist_ok=True)
for (i, j), rows in out.items():
    with open(os.path.join(dst, f"{i}-{j}.json"), "w", encoding="utf-8", newline="") as fh:
        json.dump({"b": rows}, fh, separators=(",", ":"))
print(len(out), "teselas,", sum(len(r) for r in out.values()), "polígonos")
