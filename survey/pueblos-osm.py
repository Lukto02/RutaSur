# Paso 3 de los centros de los pueblos: elige la plaza principal de cada localidad, junta cada equipamiento con su edificio y escribe
# lo que lee pueblos-datos.js.
#   python -P -X utf8 survey/pueblos-osm.py survey/cache/pueblos/crudo.jsonl survey/cache/pueblos/cerca.jsonl public/pueblos
# Un JSON por tesela z11 (como public/osm/), con coordenadas enteras 0..262143 dentro de la tesela (~7 cm):
#   "p": [[tipo, extra, "pueblo", "nombre", [anillo x, z, ...], [[ancho dm, x, z, ...], ...] senderos, [[qué, x, z], ...] detalles], ...]
#        tipo: 0 plazoleta o plaza de barrio, 1 plaza principal; extra: [clase de localidad, población]
#        qué: 1 San Martín u otro ecuestre, 2 busto o estatua, 3 pirámide u obelisco, 4 mástil, 5 fuente, 6 juegos, 7 glorieta, 8 otro monumento
#   "e": [[tipo, x, z, ancho dm, fondo dm, giro (décimas de grado, 0 = el ancho va de este a oeste), marcas, pisos, alto dm, "nombre"], ...]
#        ancho 0: OSM sólo trae el punto (el edificio se busca en las huellas al cargar). Tipos y marcas, en TIPOS y abajo.
# Datos © OpenStreetMap contributors, ODbL: los archivos derivados quedan bajo la misma licencia.
import json, math, os, re, sys, unicodedata
from collections import defaultdict, Counter
import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree

Z, SCALE = 11, 262144
TIPOS = {"iglesia": 1, "culto": 2, "municipio": 3, "escuela": 4, "comisaria": 5, "hospital": 6, "bomberos": 7, "club": 8, "terminal": 9, "banco": 10, "estacion": 11, "tanque": 12}
# marcas: 1 da a la plaza principal, 2 es la iglesia principal del pueblo, 4 Salamone, 8 sala de salud, 16 estación en uso, 32 colonial o histórica (antes de 1870)
SALAMONE = [(-37.99, -61.355), (-37.543, -62.767), (-38.101, -62.223), (-37.846, -58.255), (-36.003, -58.255)]  # Pringles, Puan, Tornquist, Balcarce, Pila: sin etiqueta en OSM
R = 6371008.8
llano = lambda s: unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()

def tesela(lon, lat):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y

class Metros:
    """Metros locales alrededor de una latitud: x al este, y al norte."""
    def __init__(self, lon, lat):
        self.lon, self.lat, self.k = lon, lat, math.radians(1) * R
        self.c = math.cos(math.radians(lat)) * self.k
    def __call__(self, q):
        return ((q[0] - self.lon) * self.c, (q[1] - self.lat) * self.k)
    def ll(self, q):
        return (self.lon + q[0] / self.c, self.lat + q[1] / self.k)

def poligono(g):
    m = Metros(*g[0])
    p = Polygon([m(q) for q in g])
    return m, (p if p.is_valid else p.buffer(0))

def centro(g):
    if len(g) > 3 and g[0] == g[-1]:
        m, p = poligono(g)
        if p.area:
            return m.ll((p.centroid.x, p.centroid.y))
    return sum(q[0] for q in g) / len(g), sum(q[1] for q in g) / len(g)

def numero(v):
    m = re.match(r"\d+(\.\d+)?", v or "")
    return float(m.group()) if m else 0

EVANG = re.compile(r"evang|pentec|asamblea|bautista|adventist|jehov|mormon|santos de los ultimos|testigos|templo|ministerio|cristian[ao]s? |reino|metodist|nueva apostolica|salvacion|sinagoga|umbanda|filadelfia|universal|dios es|jesucristo|iglesia de dios|monte |cristo vive|jesus es|rey de reyes|vida")
CATOL = re.compile(r"parroqui|capilla|catedral|basilica|santuario|nuestra se|ntra|virgen|\bsan(ta|to)?\b|sagrad|inmaculada|convento|oratorio|ermita|merced|gruta|asuncion|catolic|purisima|maria aux")

def tipo_de(p):
    a, n = p.get("amenity", ""), llano(p.get("name", ""))
    if a in ("place_of_worship", "monastery") or p.get("building") in ("church", "chapel", "cathedral"):
        d = p.get("denomination", "")
        if p.get("religion", "christian") not in ("christian",) or a == "monastery" and not n:
            return "culto"
        if re.search("gruta|ermita|gauchito|difunta", n):
            return None
        if "catholic" in d:
            return "iglesia"
        if d:
            return "culto"
        if CATOL.search(n) and not EVANG.search(n):
            return "iglesia"
        return "culto" if EVANG.search(n) else "iglesia"
    if a == "townhall" or p.get("building") == "townhall" or (p.get("office") == "government" and re.search(r"^(municipalidad|comuna|palacio municipal|delegacion municipal|sociedad de fomento|comision (municipal|de fomento))", n)):
        return "municipio"
    if a == "school" and not re.search("jardin|instituto de|academia|manejo|ingles", n): return "escuela"
    if a == "police": return "comisaria"
    if a == "hospital" or (a == "clinic" and re.search("hospital|sala|centro de salud|caps|posta|unidad sanitaria|centro de atencion", n)): return "hospital"
    if a == "fire_station": return "bomberos"
    if a == "bus_station": return "terminal"
    if a == "bank" and not re.search("cajero", n): return "banco"
    if (p.get("leisure") == "sports_centre" or p.get("club")) and re.search(r"\bclub\b|social y deport|atletic|sociedad (italiana|espanola)", n) and "country" not in n: return "club"
    if p.get("railway") in ("station", "halt") or p.get("disused:railway") == "station" or p.get("abandoned:railway") == "station":
        return None if re.search("subte|metro", n) else "estacion"
    if p.get("man_made") == "water_tower": return "tanque"
    return None

plazas, elems, puntos = [], [], []
for l in open(sys.argv[1], encoding="utf-8"):
    e = json.loads(l)
    p, g = e["p"], e["g"]
    n = llano(p.get("name", ""))
    cerrado = len(g) > 3 and g[0] == g[-1]
    if cerrado and (p.get("leisure") in ("park", "garden") or p.get("place") == "square"):
        m, q = poligono(g)
        if q.geom_type == "Polygon" and 700 < q.area < 60000:
            c = m.ll((q.centroid.x, q.centroid.y))
            q = q.simplify(0.8)
            plazas.append({"g": [m.ll(v) for v in q.exterior.coords], "c": c, "a": q.area, "n": p.get("name", ""), "ll": n, "caja": q.area / max(1, q.minimum_rotated_rectangle.area), "sal": "alamone" in p.get("architect", "")})
        continue
    c = centro(g)
    q = None
    if p.get("amenity") == "fountain": q = 5
    elif p.get("leisure") == "playground": q = 6
    elif p.get("leisure") == "bandstand" or p.get("shelter_type") == "gazebo" or "glorieta" in n: q = 7
    elif p.get("man_made") == "flagpole" or "mastil" in n: q = 4
    elif p.get("historic") in ("monument", "memorial") or p.get("tourism") == "artwork":
        q = 3 if re.search("piramide|obelisco", n) or p.get("memorial") == "obelisk" else 1 if re.search("ecuestre", n) or ("san martin" in n and p.get("historic") == "monument") else 2 if re.search("busto|estatua|san martin|belgrano|sarmiento|evita|per[o]n|moreno|rosas|madre", n) or p.get("memorial") in ("bust", "statue") or p.get("artwork_type") in ("statue", "bust") else 0 if p.get("memorial") in ("plaque", "stolperstein") else 8
    if q: puntos.append((c, q))
    t = tipo_de(p)
    if t: elems.append({"t": t, "c": c, "g": g if cerrado else None, "ed": cerrado and "building" in p, "p": p, "n": p.get("name", ""), "ll": n})
print(len(plazas), "plazas", Counter(e["t"] for e in elems))

edif, sendas = [], []
for l in open(sys.argv[2], encoding="utf-8"):
    e = json.loads(l)
    if e["b"]:
        if len(e["g"]) > 3:
            q = Polygon(e["g"])
            if q.is_valid and q.area: edif.append((q, e))
    else: sendas.append(e)
arbol = STRtree([q for q, _ in edif])

def rect(g):
    m, q = poligono(g)
    if q.is_empty or q.area < 12: return None
    v = list(q.minimum_rotated_rectangle.exterior.coords)
    a, b = math.dist(v[0], v[1]), math.dist(v[1], v[2])
    ang = math.degrees(math.atan2(v[1][1] - v[0][1], v[1][0] - v[0][0])) % 180
    cx, cy = sum(p[0] for p in v[:4]) / 4, sum(p[1] for p in v[:4]) / 4
    return {"c": m.ll((cx, cy)), "w": a, "d": b, "ang": ang, "lleno": q.area / (a * b), "a": q.area}

# ------------------------------------------------------------------ el edificio de cada cosa
con = Counter()
for e in elems:
    e["r"], e["alto"], e["pisos"] = None, numero(e["p"].get("height")), int(numero(e["p"].get("building:levels")))
    pol, prop = None, None
    if e["ed"]: pol = e["g"]
    else:
        zona = Polygon(e["g"]) if e["g"] else Point(e["c"])
        if e["g"] and not zona.is_valid: zona = zona.buffer(0)
        mejor = 0
        for k in arbol.query(zona, predicate="intersects"):
            q, b = edif[k]
            # En un predio (una escuela, un hospital), el edificio más grande que está adentro.
            v = q.intersection(zona).area if e["g"] else 1
            if e["g"] and v < 0.6 * q.area: continue
            if v > mejor: mejor, pol, prop = v, b["g"], b["p"]
    if prop:
        e["alto"] = e["alto"] or numero(prop.get("height"))
        e["pisos"] = e["pisos"] or int(numero(prop.get("building:levels")))
    if pol: e["r"] = rect(pol)
    if e["r"]: e["c"] = e["r"]["c"]
    con[e["t"], bool(e["r"])] += 1
print("con edificio:", {t: f"{con[t, True]}/{con[t, True] + con[t, False]}" for t in TIPOS})
# Lo mismo cargado dos veces (el punto y el edificio): queda el que trae el edificio.
K = Metros(-64, -36)
elems.sort(key=lambda e: (not e["r"], e["t"] == "iglesia" and not e["n"], -len(e["n"])))
xy = np.array([K(e["c"]) for e in elems])
ar, fuera = cKDTree(xy), set()
for i, e in enumerate(elems):
    if i in fuera: continue
    for k in ar.query_ball_point(xy[i], 45 if e["t"] != "banco" else 12):
        t = elems[k]["t"]
        if k > i and (t == e["t"] or {t, e["t"]} == {"iglesia", "culto"} and math.dist(xy[i], xy[k]) < 12): fuera.add(k)
elems = [e for i, e in enumerate(elems) if i not in fuera]
print("repetidos", len(fuera), "quedan", len(elems))

# ------------------------------------------------------------------ la plaza principal de cada localidad
lug = [x for x in json.load(open("public/rutas/lugares.json", encoding="utf-8")) if x[1] <= 3]
pxy = np.array([K(p["c"]) for p in plazas])
ap = cKDTree(pxy)
por = {t: cKDTree(np.array([K(e["c"]) for e in elems if e["t"] == t])) for t in ("iglesia", "municipio")}
monu = cKDTree(np.array([K(c) for c, q in puntos if q in (1, 2, 3, 4, 8)]))
NOMBRE = re.compile(r"san martin|25 de mayo|independencia|\bmayo\b|belgrano|principal|central|9 de julio|libertad|mitre|rivadavia|sarmiento|centenario")
pral = {}
for x in sorted(lug, key=lambda x: (x[1], -x[4])):
    q = K((x[3] / 1e5, x[2] / 1e5))
    mejor, cual = -4.0 if x[1] == 3 else 0.5, None
    for k in ap.query_ball_point(q, (2200, 1500, 900, 500)[x[1]]):
        p = plazas[k]
        if k in pral or p["a"] < 2200 or p["a"] > 48000 or p["caja"] < 0.55: continue
        rad = math.sqrt(p["a"]) * 0.71
        s = math.dist(q, pxy[k]) / (260 if x[1] < 2 else 150) - 3 * p["ll"].startswith("plaza") - 1.5 * bool(NOMBRE.search(p["ll"])) - 2 * (p["caja"] > 0.88) - 3 * bool(por["iglesia"].query_ball_point(pxy[k], rad + 75)) - 3.5 * bool(por["municipio"].query_ball_point(pxy[k], rad + 75)) - bool(monu.query_ball_point(pxy[k], rad)) + 3 * bool(re.search("plazoleta|deport|cancha|polidep|paseo|bouleva", p["ll"]))
        if s < mejor: mejor, cual = s, k
    if cual is not None: pral[cual] = x
print("plaza principal:", Counter(x[1] for x in pral.values()), "de", Counter(x[1] for x in lug))

mono = cKDTree(np.array([K(c) for c, _ in puntos]))
sen = STRtree([__import__("shapely").LineString(s["g"]) if len(s["g"]) > 1 else Point(s["g"][0]) for s in sendas])
out = defaultdict(lambda: {"p": [], "e": []})
def aca(c):
    x, y = tesela(*c)
    i, j = int(x), int(y)
    def f(q):
        a, b = tesela(*q)
        return [round((a - i) * SCALE), round((b - j) * SCALE)]
    return i, j, f
nsen = 0
for k, p in enumerate(plazas):
    x = pral.get(k)
    if not x and not (p["ll"].startswith(("plaza", "plazoleta")) and 900 < p["a"] < 30000): continue
    i, j, f = aca(p["c"])
    anillo = [v for q in p["g"][:-1] for v in f(q)]
    pol = Polygon(p["g"])
    pol = pol if pol.is_valid else pol.buffer(0)
    s, largo = [], 0
    m = Metros(*p["c"])
    for h in sen.query(pol, predicate="intersects"):
        g = sen.geometries[h].intersection(pol)
        for q in getattr(g, "geoms", [g]):
            if q.geom_type != "LineString": continue
            L = sum(math.dist(m(a), m(b)) for a, b in zip(q.coords, q.coords[1:]))
            if L < 4: continue
            largo += L
            s.append([40 if sendas[h]["p"].get("highway") == "pedestrian" else 28] + [v for c in q.coords for v in f(c)])
    # Con menos senderos que medio lado, lo cargado es una vereda suelta: el trazado se arma al cargar.
    if largo < 1.5 * math.sqrt(p["a"]): s = []
    nsen += bool(s)
    d = []
    for h in mono.query_ball_point(pxy[k], math.sqrt(p["a"]) * 1.2):
        c, q = puntos[h]
        if pol.contains(Point(c)): d.append([q] + f(c))
    d.sort()
    out[(i, j)]["p"].append([1 if x else 0, [x[1], x[4]] if x else 0, x[0] if x else "", p["n"], anillo, s, d[:12]])
npl = sum(len(o["p"]) for o in out.values())
print("plazas que salen", npl, "con senderos de OSM", nsen)

# ------------------------------------------------------------------ edificios
pk = list(pral)
apr = cKDTree(pxy[pk])
salam = cKDTree(np.array([K((b, a)) for a, b in SALAMONE]))
iglesia = {}
filas = []
for e in elems:
    q = K(e["c"])
    d, h = apr.query(q)
    m = 0
    cual = pk[h]
    if d < math.sqrt(plazas[cual]["a"]) * 0.71 + 70:
        m |= 1
        if e["t"] == "iglesia" and (cual not in iglesia or iglesia[cual][0] > (bool(re.search("capilla", e["ll"])), d)): iglesia[cual] = ((bool(re.search("capilla", e["ll"])), d), e)
    if e["t"] == "municipio" and ("alamone" in e["p"].get("architect", "") or salam.query(q)[0] < 1500 and re.search("municip", e["ll"])): m |= 4
    if e["t"] == "hospital" and e["p"].get("amenity") == "clinic": m |= 8
    if e["t"] == "estacion" and e["p"].get("train") == "yes": m |= 16
    y = numero(e["p"].get("start_date"))
    if 1500 < y < 1870: m |= 32
    e["m"] = m
for _, e in iglesia.values(): e["m"] |= 2
for e in elems:
    if e["t"] == "iglesia" and re.search("catedral|basilica", e["ll"]): e["m"] |= 2
cta = Counter()
for e in elems:
    i, j, f = aca(e["c"])
    r = e["r"]
    # Una planta en L o con patios no se reemplaza por una caja: queda la huella y sólo se le pone el frente.
    w, d, ang = (round(r["w"] * 10), round(r["d"] * 10), round(-r["ang"] * 10) % 1800) if r else (0, 0, 0)
    if r and r["lleno"] < 0.72: w, d = -w, -d
    out[(i, j)]["e"].append([TIPOS[e["t"]], *f(e["c"]), w, d, ang, e["m"], min(60, e["pisos"]), min(900, round(e["alto"] * 10)), e["n"][:60]])
    cta[e["t"]] += 1
os.makedirs(sys.argv[3], exist_ok=True)
total = 0
for (i, j), o in sorted(out.items()):
    t = json.dumps({k: v for k, v in o.items() if v}, separators=(",", ":"), ensure_ascii=False)
    total += len(t.encode())
    with open(os.path.join(sys.argv[3], f"{i}-{j}.json"), "w", encoding="utf-8", newline="") as f: f.write(t)
print("teselas", len(out), "bytes", total, dict(cta), "Salamone", sum(1 for e in elems if e["m"] & 4))
