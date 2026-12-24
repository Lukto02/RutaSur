# Giros de OpenStreetMap que el mapa base no trae: los prohibidos y obligados (relaciones type=restriction), los carriles pintados
# con flecha (turn:lanes) y los carteles de las salidas (destination y el número de motorway_junction). Un JSON por tesela z11 en
# public/osm-giros/ para giros.js.   python -P survey/osm-giros.py survey/cache/osm/argentina-latest.osm.pbf public/osm-giros
# Coordenadas en 1/65536 de la tesela z11 (como public/osm; pueden caer afuera). Datos © OpenStreetMap contributors, ODbL.
#   "g": [[tipo, x, z, x, z, ...], ...]  tipo 1 = prohibido, 2 = obligado. Puntos: 12 m antes de la esquina, la esquina (o todo el
#        tramo del medio, si la relación pasa por una calle) y 12 m después.
#   "c": [[flechas, x, z, x, z], ...]    12 m antes y el final de la calle; flechas de izquierda a derecha ("left|through|right").
#   "s": [[cartel, x, z, x, z], ...]     comienzo de la rama y 12 m adentro; cartel "número;destino".
import json, math, os, sys
from collections import Counter, defaultdict
import osmium
from osmium.filter import EmptyTagFilter, IdFilter, KeyFilter, TagFilter

PBF, OUT = sys.argv[1], sys.argv[2]
U = 2048 * 65536
AUTOS = {"motorcar", "motor_vehicle", "vehicle", "access"}
CALLES = {k + s for k in ("motorway", "trunk", "primary", "secondary", "tertiary") for s in ("", "_link")} | {"unclassified", "residential", "living_street", "service", "road"}
cuenta = Counter()


def tipo(tags):
    # Con horario (restriction:conditional, hour_on) no: valen un rato. Las de camiones o colectivos, tampoco.
    v = tags.get("restriction") or tags.get("restriction:motorcar") or ""
    if any(k in tags for k in ("hour_on", "day_on")) or AUTOS & set(tags.get("except", "").replace(" ", "").split(";")):
        return 0
    return 1 if v.startswith("no_") else 2 if v.startswith("only_") else 0


rel, vias, nudos = [], {}, set()
for r in osmium.FileProcessor(PBF, osmium.osm.RELATION).with_filter(TagFilter(("type", "restriction"))):
    m = defaultdict(list)
    for x in r.members:
        m[x.role].append((x.type, x.ref))
    k, que = tipo(r.tags), r.tags.get("restriction", "?")
    if not k:
        cuenta["salteadas"] += 1
        continue
    if not m["from"] or not m["to"] or not m["via"]:
        cuenta["incompletas"] += 1
        continue
    for f in m["from"]:
        for t in m["to"]:
            if f[0] == t[0] == "w":
                rel.append((k, que, f[1], m["via"], t[1]))
print("relaciones", len(rel), dict(cuenta), flush=True)
usadas = {w for _, _, f, v, t in rel for w in [f, t, *(i for y, i in v if y == "w")]}
flechas, carteles = [], []
for w in osmium.FileProcessor(PBF, osmium.osm.WAY).with_filter(KeyFilter("highway")):
    k = w.tags.get("highway")
    if k not in CALLES:
        continue
    o = w.tags.get("oneway", "")
    mano = -1 if o in ("-1", "reverse") else 1 if o in ("yes", "1", "true") or (o != "no" and (w.tags.get("junction") in ("roundabout", "circular") or k == "motorway")) else 0
    ida, vuelta, d = w.tags.get("turn:lanes:forward") or (w.tags.get("turn:lanes") if mano >= 0 else None), w.tags.get("turn:lanes:backward") or (w.tags.get("turn:lanes") if mano < 0 else None), None
    if k.endswith("_link") and mano:
        d = w.tags.get("destination") or w.tags.get("destination:ref") or ""
    if w.id not in usadas and not ida and not vuelta and d is None:
        continue
    ref = [n.ref for n in w.nodes]
    if len(ref) < 2:
        continue
    vias[w.id] = (ref, mano)
    nudos.update(ref)
    if ida:
        flechas.append((ida, ref))
    if vuelta:
        flechas.append((vuelta, ref[::-1]))
    if d is not None:
        carteles.append((d, ref if mano > 0 else ref[::-1]))
print("vias", len(vias), "nudos", len(nudos), "flechas", len(flechas), flush=True)
pos = {}
for n in osmium.FileProcessor(PBF, osmium.osm.NODE).with_filter(IdFilter(nudos)):
    s = math.sin(math.radians(n.lat))
    pos[n.id] = ((n.lon + 180) / 360 * U, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * U)
salida = {}
for n in osmium.FileProcessor(PBF, osmium.osm.NODE).with_filter(EmptyTagFilter()).with_filter(TagFilter(("highway", "motorway_junction"))):
    if n.tags.get("ref"):
        salida[n.id] = n.tags["ref"]


def metros(y):
    return 40075016.686 / U / math.cosh(math.pi * (1 - 2 * y / U))


def hacia(ref, largo=12):
    """El punto a `largo` m del comienzo de esta lista de nudos."""
    p = [pos[i] for i in ref if i in pos]
    if len(p) < 2:
        return None
    falta = largo / metros(p[0][1])
    for a, b in zip(p, p[1:]):
        d = math.hypot(b[0] - a[0], b[1] - a[1])
        if d >= falta:
            return (a[0] + (b[0] - a[0]) * falta / d, a[1] + (b[1] - a[1]) * falta / d)
        falta -= d
    return p[-1]


def desde(ref, n, mano, sale):
    """El pedazo de calle que sale de n (sale) o que llega a n (al revés, desde n). None si no se sabe cuál es."""
    if ref[0] == n and ref[-1] != n:
        return ref
    if ref[-1] == n and ref[0] != n:
        return ref[::-1]
    if n not in ref:
        return None
    # La calle sigue de largo por el nudo (falta cortarla): sólo se sabe de qué lado con mano única.
    i = ref.index(n)
    if not mano:
        return None
    adelante = (mano > 0) == sale
    if ref[0] == ref[-1] and i in (0, len(ref) - 1):
        return ref if adelante else ref[::-1]
    return ref[i:] if adelante else ref[i::-1]


tiles = defaultdict(lambda: {"g": [], "c": [], "s": []})


def anotar(clave, cabeza, puntos, ancla):
    if any(p is None for p in puntos):
        return cuenta.update(["sin puntos " + clave])
    i, j = int(ancla[0] // 65536), int(ancla[1] // 65536)
    fila = [cabeza]
    for x, y in puntos:
        fila += [round(x - i * 65536), round(y - j * 65536)]
    if fila not in tiles[i, j][clave]:
        tiles[i, j][clave].append(fila)
        cuenta[clave] += 1


for k, que, f, via, t in rel:
    if f not in vias or t not in vias:
        cuenta["sin calle"] += 1
        continue
    (rf, mf), (rt, mt) = vias[f], vias[t]
    if via[0][0] == "n":
        camino = [via[0][1]]
    else:
        # Las calles del medio, encadenadas desde la de llegada.
        tramos, camino = [vias[i][0] for y, i in via if y == "w" and i in vias], None
        for n in rf if tramos else []:
            cadena, falta = [n], list(tramos)
            while falta:
                s = next((s for s in falta if cadena[-1] in (s[0], s[-1])), None)
                if not s:
                    break
                falta.remove(s)
                cadena += s[1:] if s[0] == cadena[-1] else s[-2::-1]
            if not falta and cadena[-1] in rt:
                camino = cadena
                break
    a = camino and desde(rf, camino[0], mf, False)
    b = camino and desde(rt, camino[-1], mt, True)
    if not a or not b or any(n not in pos for n in camino):
        cuenta["no se entiende " + que] += 1
        continue
    if a == b and len(camino) == 1 and que != "no_u_turn":
        cuenta["vuelve por la misma " + que] += 1
        continue
    cuenta["por calle" if len(camino) > 1 else "por nudo"] += 1
    anotar("g", k, [hacia(a), *(pos[n] for n in camino), hacia(b)], pos[camino[0]])
for q, ref in flechas:
    if ref[-1] in pos:
        anotar("c", q, [hacia(ref[::-1]), pos[ref[-1]]], pos[ref[-1]])
for d, ref in carteles:
    q = salida.get(ref[0], "")
    if ref[0] in pos and (d or q):
        anotar("s", q + ";" + d.replace(";", ", "), [pos[ref[0]], hacia(ref)], pos[ref[0]])
os.makedirs(OUT, exist_ok=True)
peso = 0
for (i, j), d in tiles.items():
    s = json.dumps({k: v for k, v in d.items() if v}, ensure_ascii=False, separators=(",", ":"))
    peso += len(s)
    open(os.path.join(OUT, f"{i}-{j}.json"), "w", encoding="utf8").write(s)
print(len(tiles), "teselas", peso // 1024, "KB", dict(cuenta))
