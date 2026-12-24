# Metrobús y carriles de colectivo del extracto de OpenStreetMap de Argentina (Geofabrik): un JSON por tesela z11 en public/bus/.
#
#   python -P survey/bus-datos.py [survey/cache/osm/argentina-latest.osm.pbf] [public/bus]
#
# Necesita pyosmium. Datos © OpenStreetMap contributors, ODbL. Formato, con coordenadas enteras 0..65535 de la tesela (bus.js las lee):
#   {"n": [nombres],
#    "c": [[nombre (-1: sin), carriles, piso (1 hormigón, 3 asfalto, 0 sin dato), mano (1 única, 0 doble; más 2 en un puente), x, z, ...]]  calzadas exclusivas,
#    "p": [[carriles de ida, máscara, carriles de vuelta, máscara, x, z, ...]]  carriles pintados en una calle común: el bit 0 es el
#         carril de más a la derecha,
#    "e": [[corredor, nombre, x, z, rumbo (grados, el de la mano), lado (1 derecha), largo (dm), ancho (dm, 0 sin dato), refugio (0, 1), al eje (dm)]]}
# Las dársenas de las terminales (pasillos sueltos de menos de 400 m, sin nombre de corredor) no entran.
import json, math, os, re, sys
from collections import defaultdict

import osmium

src = sys.argv[1] if len(sys.argv) > 1 else "survey/cache/osm/argentina-latest.osm.pbf"
dst = sys.argv[2] if len(sys.argv) > 2 else "public/bus"
Z, SCALE = 11, 65536
DESIG = ("designated", "official", "only")
CORREDOR = re.compile(r"metro\s?b|metrob|metrofe|trasbordo|trambus|s[oó]lo bus|carril", re.I)
PISO = {"concrete": 1, "concrete:plates": 1, "concrete:lanes": 1, "cement": 1, "asphalt": 3}


def tile(lon, lat):
    n = 2**Z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def metros(p, lat):
    return (p[0] * 111320 * math.cos(math.radians(lat)), p[1] * 110950)


calles, pintadas, andenes, paradas = [], [], [], []


def mascara(v):
    # "yes|yes|designated" va de izquierda a derecha en el sentido de marcha; el bit 0 es el de la derecha.
    l = v.split("|")
    return len(l), sum(1 << k for k, q in enumerate(reversed(l)) if q in DESIG)


def num(v):
    return int(v) if v and v.isdigit() else 0


def pintada(t):
    """(carriles de ida, máscara, carriles de vuelta, máscara) o None."""
    una = t.get("oneway") in ("yes", "1", "-1")
    n = num(t.get("lanes"))
    nf = num(t.get("lanes:forward")) or (n if una else n // 2)
    nb = 0 if una else num(t.get("lanes:backward")) or n // 2
    f = b = 0
    for k in ("bus", "psv"):
        if una and f"{k}:lanes" in t:
            nf, f = mascara(t[f"{k}:lanes"])
        if f"{k}:lanes:forward" in t:
            nf, f = mascara(t[f"{k}:lanes:forward"])
        if f"{k}:lanes:backward" in t:
            nb, b = mascara(t[f"{k}:lanes:backward"])
        if not f and num(t.get(f"lanes:{k}")) and una:
            f = (1 << num(t[f"lanes:{k}"])) - 1
        if not f and num(t.get(f"lanes:{k}:forward")):
            f = (1 << num(t[f"lanes:{k}:forward"])) - 1
        if not b and num(t.get(f"lanes:{k}:backward")):
            b = (1 << num(t[f"lanes:{k}:backward"])) - 1
    if not f and not b:
        if una and (t.get("busway") == "lane" or t.get("busway:right") == "lane" or t.get("busway:both") == "lane"):
            f = 1
        elif una and t.get("busway:left") == "lane":
            f = 1 << max(0, (nf or 2) - 1)
        elif not una:
            if t.get("busway") == "lane" or t.get("busway:both") == "lane":
                f = b = 1
            elif t.get("busway:right") == "lane":
                f = 1
            elif t.get("busway:left") == "lane":
                b = 1
    # Todo el ancho para colectivos: no hay carril que marcar, es una calle de ellos.
    if f and nf and f == (1 << nf) - 1 and nf > 1:
        f = 0
    if not f and not b:
        return None
    if t.get("oneway") == "-1":
        return (nb, 0, nf, f)
    return (nf, f, nb, b)


claves = ("highway", "public_transport")
for o in osmium.FileProcessor(src).with_locations().with_filter(osmium.filter.KeyFilter(*claves)):
    t = {k.k: k.v for k in o.tags}
    if o.is_node():
        if t.get("highway") == "bus_stop" or (t.get("public_transport") == "platform" and t.get("railway") is None):
            if t.get("train") != "yes" and t.get("subway") != "yes":
                paradas.append(((o.location.lon, o.location.lat), t))
        continue
    if not o.is_way():
        continue
    h = t.get("highway")
    anden = t.get("public_transport") == "platform" or h == "platform"
    if not anden and not h:
        continue
    bus = h == "busway" or (t.get("bus") in DESIG or t.get("psv") in DESIG)
    marcada = any(k.startswith(("bus:lanes", "psv:lanes", "lanes:bus", "lanes:psv", "busway")) for k in t)
    if not (anden or bus or marcada):
        continue
    try:
        p = [(q.lon, q.lat) for q in o.nodes]
    except osmium.InvalidLocationError:
        continue
    if len(p) < 2:
        continue
    if anden:
        if "railway" not in t and t.get("train") != "yes" and t.get("subway") != "yes":
            andenes.append((p, t))
    # Exclusiva: calle propia (busway o service) para colectivos y nadie más.
    elif h == "busway" or (h == "service" and bus):
        if t.get("service") in ("parking_aisle", "driveway") or t.get("tunnel") == "yes" or "construction" in t or t.get("area") == "yes":
            continue
        if re.match(r"plataforma|d[aá]rsena", t.get("name", ""), re.I) or t.get("surface") in ("unpaved", "dirt", "gravel"):
            continue
        calles.append((p, t))
    elif marcada and not h.endswith("_link") and h not in ("construction", "footway", "cycleway"):
        q = pintada(t)
        if q:
            pintadas.append((p, q))

# Componentes: los pasillos sin nombre valen si son parte de un corredor.
padre = {}


def raiz(a):
    while padre.setdefault(a, a) != a:
        padre[a] = a = padre[padre[a]]
    return a


largo = defaultdict(float)
corredor = defaultdict(bool)
L = lambda p: sum(math.dist(metros(a, a[1]), metros(b, a[1])) for a, b in zip(p, p[1:]))
for p, t in calles:
    for q in p[1:]:
        padre[raiz(q)] = raiz(p[0])
for p, t in calles:
    r = raiz(p[0])
    largo[r] += L(p)
    corredor[r] |= t["highway"] == "busway" or bool(CORREDOR.search(t.get("name", "")))
antes = len(calles)
calles = [(p, t) for p, t in calles if corredor[raiz(p[0])] or largo[raiz(p[0])] > 400 and t.get("name", "") != ""or largo[raiz(p[0])] > 1200]


# Tramos en metros por celdas de 40 m, para ubicar los andenes.
celdas = defaultdict(list)
for k, (p, t) in enumerate(calles):
    una = t.get("oneway") in ("yes", "1", "-1") or t["highway"] == "busway"
    for a, b in zip(p, p[1:]):
        if t.get("oneway") == "-1":
            a, b = b, a
        A, B = metros(a, a[1]), metros(b, a[1])
        d = math.dist(A, B)
        if d < 0.5:
            continue
        for s in {(int((A[0] + (B[0] - A[0]) * q / d) // 40), int(a[1] * 110950 + (b[1] - a[1]) * 110950 * q / d) // 40) for q in [*range(0, int(d), 15), d]}:
            celdas[s].append((a, b, k, una))


def ubicar(p, R):
    """La mano más cercana que lo tiene a su derecha (los colectivos abren de ese lado); en una de doble mano, cualquiera."""
    cx, cz = int(metros(p, p[1])[0] // 40), int(p[1] * 110950) // 40
    best = None
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            for a, b, k, una in celdas.get((cx + i, cz + j), ()):
                A, B, P = metros(a, p[1]), metros(b, p[1]), metros(p, p[1])
                dx, dy = B[0] - A[0], B[1] - A[1]
                l2 = dx * dx + dy * dy
                q = ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / l2
                if q < -0.02 or q > 1.02:
                    continue
                lado = (dx * (P[1] - A[1]) - dy * (P[0] - A[0])) / math.sqrt(l2)  # + a la izquierda
                if abs(lado) > R or (una and lado > 0.4):
                    continue
                if best is None or abs(lado) < best[0]:
                    best = (abs(lado), k, 1 if lado <= 0 else -1, (a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q), math.degrees(math.atan2(dx, dy)) % 360)
    return best


estaciones = []


def cerca(e, m):
    return next((o for o in estaciones if o["lado"] == e["lado"] and abs((o["rumbo"] - e["rumbo"] + 180) % 360 - 180) < 40 and math.dist(metros(o["p"], e["p"][1]), metros(e["p"], e["p"][1])) < m + o["largo"] / 2), None)


for p, t in andenes:
    lat = p[0][1]
    M = [metros(q, lat) for q in p]
    ext = max(((a, b) for a in range(len(M)) for b in range(a)), key=lambda q: math.dist(M[q[0]], M[q[1]]))
    d = math.dist(M[ext[0]], M[ext[1]])
    if d < 8 or d > 160:
        continue
    A, B = M[ext[0]], M[ext[1]]
    u = ((B[0] - A[0]) / d, (B[1] - A[1]) / d)
    lados = [-(q[0] - A[0]) * u[1] + (q[1] - A[1]) * u[0] for q in M]
    ancho = max(lados) - min(lados)
    if ancho > 14:
        continue
    # Centro del rectángulo (en grados).
    s = (max(lados) + min(lados)) / 2
    c = ((A[0] + B[0]) / 2 - u[1] * s, (A[1] + B[1]) / 2 + u[0] * s)
    centro = (c[0] / (111320 * math.cos(math.radians(lat))), c[1] / 110950)
    q = ubicar(centro, 10)
    if not q:
        continue
    # A lo largo de la calzada (si no, es el andén de otra cosa).
    ang = math.degrees(math.atan2(u[0], u[1]))
    if abs((ang - q[4] + 90) % 180 - 90) > 20:
        continue
    e = dict(p=q[3], k=q[1], lado=q[2], rumbo=q[4], eje=q[0], largo=d, ancho=ancho if p[0] == p[-1] else 0, nombre=t.get("name", ""), refugio=t.get("shelter") != "no" and t.get("covered") != "no")
    o = cerca(e, -2)
    if not o:
        estaciones.append(e)
        continue
    o["nombre"] = o["nombre"] or e["nombre"]

# Las paradas sueltas: las seguidas de la misma vereda (una por línea) son una estación.
sueltas = []
for p, t in paradas:
    q = ubicar(p, 9)
    if not q:
        continue
    e = dict(p=q[3], k=q[1], lado=q[2], rumbo=q[4], eje=q[0], largo=0, ancho=0, nombre=t.get("name", ""), refugio=t.get("shelter") != "no")
    o = cerca(e, 6)
    if o:
        o["nombre"] = o["nombre"] or e["nombre"]
        continue
    sueltas.append(e)
while sueltas:
    g = [sueltas.pop()]
    for a in g:
        for b in sueltas[:]:
            if b["lado"] == a["lado"] and abs((b["rumbo"] - a["rumbo"] + 180) % 360 - 180) < 30 and math.dist(metros(a["p"], a["p"][1]), metros(b["p"], a["p"][1])) < 32:
                g.append(b)
                sueltas.remove(b)
    lat = g[0]["p"][1]
    ext = max((math.dist(metros(a["p"], lat), metros(b["p"], lat)), i, j) for i, a in enumerate(g) for j, b in enumerate(g))
    A, B = g[ext[1]]["p"], g[ext[2]]["p"]
    medio = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
    m = min(g, key=lambda a: math.dist(a["p"], medio))
    nombres = [a["nombre"] for a in g if a["nombre"]]
    # Una parada sola en OSM no dice el largo: 36 m entran dos coches, lo común en los corredores del Gran Buenos Aires.
    estaciones.append({**m, "p": medio if len(g) > 1 else m["p"], "largo": min(110, max(36, ext[0] + 16)), "nombre": max(set(nombres), key=nombres.count) if nombres else "", "refugio": any(a["refugio"] for a in g)})

out = defaultdict(lambda: dict(n=[], c=[], p=[], e=[]))


def nombre(d, s):
    if not s:
        return -1
    if s not in d["n"]:
        d["n"].append(s)
    return d["n"].index(s)


def partir(p, clave, cabeza):
    # Cada tramo, a la tesela de su punto medio.
    for a, b in zip(p, p[1:]):
        (xa, ya), (xb, yb) = tile(*a), tile(*b)
        i, j = int((xa + xb) / 2), int((ya + yb) / 2)
        d = out[(i, j)]
        h = cabeza(d)
        q = [round((v - o) * SCALE) for v, o in ((xa, i), (ya, j), (xb, i), (yb, j))]
        l = d[clave]
        if l and l[-1][: len(h)] == h and l[-1][-2:] == q[:2]:
            l[-1] += q[2:]
        else:
            l.append(h + q)


alta = lambda t: t.get("bridge", "no") != "no" or num(t.get("layer")) > 0 or t.get("covered") == "yes"
for p, t in calles:
    una = t.get("oneway") in ("yes", "1", "-1") or t["highway"] == "busway"
    if t.get("oneway") == "-1":
        p = p[::-1]
    partir(p, "c", lambda d: [nombre(d, t.get("name", "")), num(t.get("lanes")), PISO.get(t.get("surface"), 0), int(una) + 2 * alta(t)])
for p, q in pintadas:
    partir(p, "p", lambda d: list(q))
for e in estaciones:
    x, y = tile(*e["p"])
    d = out[(int(x), int(y))]
    d["e"].append([nombre(d, calles[e["k"]][1].get("name", "")), nombre(d, e["nombre"]), round(x % 1 * SCALE), round(y % 1 * SCALE), round(e["rumbo"]), e["lado"], round(e["largo"] * 10), round(e["ancho"] * 10), int(e["refugio"]), round(e["eje"] * 10)])

os.makedirs(dst, exist_ok=True)
for f in os.listdir(dst):
    if f.endswith(".json"):
        os.remove(os.path.join(dst, f))
total = 0
for (i, j), d in out.items():
    s = json.dumps({k: v for k, v in d.items() if v}, separators=(",", ":"), ensure_ascii=False)
    total += len(s.encode())
    with open(os.path.join(dst, f"{i}-{j}.json"), "w", encoding="utf-8") as f:
        f.write(s)
# Qué teselas hay, para no pedir las que no.
with open(os.path.join(dst, "indice.json"), "w") as f:
    json.dump(sorted(f"{i}-{j}" for i, j in out), f, separators=(",", ":"))
km = lambda l: round(sum(L(p) for p, _ in l) / 1000, 1)
print("teselas", len(out), "bytes", total, "| exclusivas", len(calles), "de", antes, km(calles), "km | pintadas", len(pintadas), km(pintadas), "km | estaciones", len(estaciones))
if os.environ.get("VER"):
    import pickle

    pickle.dump((calles, pintadas, estaciones), open(os.environ["VER"], "wb"))
