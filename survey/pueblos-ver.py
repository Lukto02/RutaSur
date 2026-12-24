# Qué hay en public/pueblos/ cerca de un lugar: python -X utf8 survey/pueblos-ver.py lat lon [metros]
import json, math, sys
lat, lon = float(sys.argv[1]), float(sys.argv[2]); R = float(sys.argv[3]) if len(sys.argv) > 3 else 700
n = 2048; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
i, j = int(x), int(y); m = 40075017 * math.cos(math.radians(lat)) / n / 262144
d = json.load(open(f"public/pueblos/{i}-{j}.json", encoding="utf-8"))
T = " iglesia culto municipio escuela comisaria hospital bomberos club terminal banco estacion tanque".split(" ")
X, Y = (x - i) * 262144, (y - j) * 262144
for p in d.get("p", []):
    a = p[4]; u, v = sum(a[::2]) / (len(a) / 2), sum(a[1::2]) / (len(a) / 2); D = math.hypot(u - X, v - Y) * m
    if D < R: print(f"{D:5.0f} m plaza{'*' if p[0] else ''} {p[2]} {p[3]!r} sendas {len(p[5])} detalles {[q[0] for q in p[6]]}")
for e in d.get("e", []):
    D = math.hypot(e[1] - X, e[2] - Y) * m
    if D < R: print(f"{D:5.0f} m {T[e[0]]} {e[3]/10}x{e[4]/10} giro {e[5]/10} marcas {e[6]} pisos {e[7]} {e[9]!r}")
