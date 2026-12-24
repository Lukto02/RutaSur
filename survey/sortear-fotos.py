"""Sortea fotos reales de la calle (Panoramax, 360) por todo el país y escribe los lugares para comparar-lote.mjs, sin repetir los ya vistos.
  python survey/sortear-fotos.py semilla cuantas [ciudad]      -> una línea "nombre,lat,lon"; lo visto queda en survey/azar-visto.txt"""
import sys, json, random, os, math, urllib.request
import concurrent.futures as cf
sem, n = int(sys.argv[1]), int(sys.argv[2]); random.seed(sem)
VISTO = os.path.join(os.path.dirname(__file__), "azar-visto.txt")
visto = [tuple(map(float, l.split(",")[1:3])) for l in open(VISTO, encoding="utf8")] if os.path.exists(VISTO) else []
# Cajas de 0,6° por el país; pesan igual ciudad y campo porque se sortea la caja, no la foto.
CIUDAD = len(sys.argv) > 3
def busca(_c):
    lat, lon = _c; d = 0.012 if CIUDAD else 0.3
    u = f"https://api.panoramax.xyz/api/search?limit=60&bbox={lon-d:.3f},{lat-d:.3f},{lon+d:.3f},{lat+d:.3f}"
    try: f = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-check/1.0"}), timeout=15))["features"]
    except Exception: return None
    f = [x for x in f if x["properties"].get("pers:interior_orientation", {}).get("field_of_view") == 360 and x["properties"].get("view:azimuth") is not None]
    return f
# Con "ciudad": cascos y barrios de ciudades grandes, medianas y chicas de todas las regiones, corridos al azar hasta 4 km.
CIUDADES = [(-34.61,-58.44),(-34.70,-58.39),(-34.52,-58.60),(-34.77,-58.63),(-34.92,-57.95),(-38.00,-57.56),(-38.72,-62.27),(-37.32,-59.13),(-31.41,-64.18),(-32.41,-63.24),(-33.12,-64.35),(-32.95,-60.66),(-31.63,-60.70),(-31.74,-60.52),(-32.48,-58.23),(-27.47,-58.83),(-27.37,-55.90),(-27.45,-58.99),(-26.18,-58.17),(-24.79,-65.41),(-24.19,-65.30),(-26.82,-65.22),(-27.79,-64.26),(-28.47,-65.78),(-29.41,-66.85),(-31.54,-68.53),(-32.89,-68.84),(-34.61,-68.33),(-33.30,-66.34),(-36.62,-64.29),(-38.95,-68.06),(-41.14,-71.30),(-40.81,-63.00),(-43.25,-65.31),(-45.87,-67.50),(-42.91,-71.32),(-51.62,-69.22),(-54.80,-68.30),(-53.79,-67.70),(-35.45,-60.88),(-34.35,-58.80)]
cand = [(a + random.uniform(-.035, .035), o + random.uniform(-.035, .035)) for a, o in random.sample(CIUDADES * 2, min(82, n * 5))] if CIUDAD else []
while not CIUDAD and len(cand) < n * 9:
    lat = random.uniform(-54.9, -22); lon = random.uniform(-72, -54)
    este = -57.5 if -39 < lat < -33 else -54 if lat > -29 else -58 if lat > -33 else -62 if lat > -42 else -65.5
    oeste = -70.3 if lat > -38 else -71.6
    if lat > -29: oeste = -68.5
    if oeste < lon < este: cand.append((lat, lon))
out = []
with cf.ThreadPoolExecutor(5) as ex:
    for f in ex.map(busca, cand):
        if not f: continue
        x = random.choice(f); lon, lat = x["geometry"]["coordinates"][:2]
        if any(math.hypot(lat - a, lon - b) < 0.02 for a, b in visto) or any(math.hypot(lat - a, lon - b) < 0.1 for _, a, b in out): continue
        out.append((f"s{sem}_{len(out)}", lat, lon))
out = out[:n]
with open(VISTO, "a", encoding="utf8") as h:
    for k, a, b in out: h.write(f"{k},{a:.5f},{b:.5f}\n")
print(" ".join(f"{k},{a:.5f},{b:.5f}" for k, a, b in out))
