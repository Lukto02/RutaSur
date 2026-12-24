# Busca en public/rutas/ (survey/rutas-osm.py) lo que hay de un tipo cerca de un lugar, para elegir
# entradas que mirar (survey/rutas.json):
#   python -I -X utf8 survey/rutas-buscar.py tb [lat lon radio_km]
#   python -I -X utf8 survey/rutas-buscar.py sh 4 -34.6 -58.4 200     (tipo de "sh" o "mo")
# Imprime lat, lon y lo que haya (nombre, km, radio).
import glob, json, math, os, sys

key = sys.argv[1]
args = sys.argv[2:]
kind = int(args.pop(0)) if key in ("sh", "mo") and args and len(args) in (1, 4) else None
lat0, lon0, radius = (float(args[0]), float(args[1]), float(args[2])) if len(args) >= 3 else (-34.6, -58.4, 300)
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "rutas")


def ll(i, j, x, z):
    fi, fj = i + x / 65536, j + z / 65536
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * fj / 2048)))), fi / 2048 * 360 - 180


out = []
for f in glob.glob(os.path.join(here, "*-*.json")):
    i, j = map(int, os.path.basename(f)[:-5].split("-"))
    d = json.load(open(f, encoding="utf-8"))
    v = d.get(key, [])
    if key in ("tb", "sh", "ce", "sp"):
        items = v
    else:
        step = 3
        items = [v[n : n + step] for n in range(0, len(v), step)]
    for it in items:
        if key == "ce":
            x, z, rest = it[0], it[1], []
        elif key == "sp":
            x, z, rest = it[1], it[2], [it[0]]
        else:
            x, z, rest = it[0], it[1], it[2:]
        if kind is not None and rest and rest[0] != kind:
            continue
        lat, lon = ll(i, j, x, z)
        dist = math.hypot((lat - lat0) * 111, (lon - lon0) * 111 * math.cos(math.radians(lat0)))
        if dist <= radius:
            out.append((round(dist), round(lat, 6), round(lon, 6), rest))
out.sort()
for o in out[:80]:
    print(*o)
print(len(out), "en total")
