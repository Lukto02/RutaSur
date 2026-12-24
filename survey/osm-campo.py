# Saca del extracto de OpenStreetMap de Argentina (Geofabrik) lo del campo que el mapa base no trae o trae cortado: aerogeneradores,
# invernaderos, parques solares, molinos de agua y para qué son los montes frutales. Lo usa campo-datos.js.
#
#   python -P survey/osm-campo.py survey/cache/osm/argentina-latest.osm.pbf public/campo       (~2 minutos)
#
# Necesita pyosmium y red (la altura de cada aerogenerador sale de los Terrain Tiles de Mapzen en AWS, los mismos de horizon.js).
# Datos © OpenStreetMap contributors, ODbL. Escribe:
#   eolicos.json: { v: [[lat, lon, altura del buje (m), diámetro del rotor (m), cota (m)], ...] }, todo el país (se ven de muy lejos);
#   <x>-<y>.json, uno por tesela z11, coordenadas de 0 a 262143 adentro de la tesela:
#     i [[tipo, x, z, ...], ...]: invernaderos; 0, una nave o un grupo dibujado como edificio; 1, un predio (se llena)
#     s [[x, z, ...], ...]: parques solares; m [x, z, ...]: molinos de agua; f [[qué, x, z, ...], ...]: montes frutales (QUE)
import io, json, math, os, re, sys, urllib.request
from collections import Counter, defaultdict

import osmium

Z, LADO = 11, 262144
QUE = {"olive": 1, "olives": 1, "grape": 2, "wine_grapes": 2, "grapes": 2, "lemon": 3, "orange": 3, "citrus": 3, "mandarin": 3, "tangerine": 3, "grapefruit": 3,
       "apple": 4, "pear": 4, "peach": 5, "plum": 5, "cherry": 5, "apricot": 5, "walnut": 6, "pecan": 6, "nut": 6, "almond": 6, "yerba_mate": 7, "tea": 8}


def frac(lat, lon):
    n = 2 ** Z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def numero(*vs):
    for v in vs:
        m = re.match(r"\s*(\d+([.,]\d+)?)", v or "")
        if m:
            return float(m.group(1).replace(",", "."))
    return None


def main(pbf, dir):
    F = osmium.filter.TagFilter(("building", "greenhouse"), ("landuse", "greenhouse_horticulture"), ("power", "generator"), ("power", "plant"),
                                ("landuse", "orchard"), ("landuse", "vineyard"), ("man_made", "windpump"))
    out = defaultdict(lambda: {"i": [], "s": [], "m": [], "f": []})
    viento, cuenta = [], Counter()

    def pone(k, p, cabeza=None):
        x = sum(frac(*q)[0] for q in p) / len(p)
        y = sum(frac(*q)[1] for q in p) / len(p)
        i, j = int(x), int(y)
        plano = []
        for q in p:
            a, b = frac(*q)
            plano += [round((a - i) * LADO), round((b - j) * LADO)]
        d = out[(i, j)]
        if k == "m":
            d[k] += plano
        else:
            d[k].append(([cabeza] if cabeza is not None else []) + plano)
        cuenta[k] += 1

    for o in osmium.FileProcessor(pbf).with_areas(F).with_locations().with_filter(F):
        t = dict(o.tags)
        if t.get("disused") == "yes" or t.get("abandoned") == "yes":
            continue
        if o.is_node():
            p = (o.location.lat, o.location.lon)
            if t.get("generator:source") == "wind":
                viento.append((p, t))
            elif t.get("man_made") == "windpump":
                pone("m", [p])
        elif o.is_area():
            aros = [[(n.lat, n.lon) for n in r][:-1] for r in o.outer_rings()]
            for p in aros:
                if len(p) < 3:
                    continue
                if t.get("building") == "greenhouse":
                    pone("i", p, 0)
                elif t.get("landuse") == "greenhouse_horticulture":
                    pone("i", p, 1)
                elif t.get("power") == "plant" and t.get("plant:source") == "solar":
                    pone("s", p)
                elif t.get("landuse") in ("orchard", "vineyard"):
                    dichos = [v.strip().replace("_trees", "") for k in ("trees", "crop", "produce") for v in re.split(r"[;,]", t.get(k, ""))]
                    q = 2 if t["landuse"] == "vineyard" else next((QUE[v] for v in dichos if v in QUE), 0)
                    pone("f", p, q)
                    cuenta["f%d" % q] += 1
    cotas = {}

    def cota(lat, lon, z=12):
        from PIL import Image
        n = 2 ** z
        x = (lon + 180) / 360 * n
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        k = (int(x), int(y))
        if k not in cotas:
            b = urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{k[0]}/{k[1]}.png", timeout=30).read()
            cotas[k] = Image.open(io.BytesIO(b)).convert("RGB")
        r, g, b = cotas[k].getpixel((int((x - k[0]) * 256), int((y - k[1]) * 256)))
        return round(r * 256 + g + b / 256 - 32768)

    v, vistos = [], set()
    # Uno solo en el campo y sin ningún dato es casi siempre el de una casa: sin otro a menos de 3 km no va.
    solo = lambda la, lo: not any((la, lo) != q and abs(q[0] - la) < 0.027 and abs(q[1] - lo) < 0.036 for q, _ in viento)
    for (la, lo), t in viento:
        k = (round(la, 4), round(lo, 4))
        if k in vistos:
            continue
        vistos.add(k)
        rotor = numero(t.get("rotor:diameter"))
        buje = numero(t.get("height:hub"))
        alto = numero(t.get("height"))
        kw = numero(t.get("generator:output:electricity")) or 0
        if rotor is None and buje is None and alto is None and not kw and not t.get("manufacturer") and not t.get("operator") and not t.get("generator:type"):
            cuenta["sin datos"] += 1
            if solo(la, lo):
                cuenta["sueltos"] += 1
                continue
        # Chico: el de una casa o un instituto. Sin datos, el tamaño corriente de los parques argentinos (Vestas V117 a V150).
        if (rotor and rotor < 8) or (alto and alto < 25 and not rotor) or t.get("location") == "roof":
            cuenta["chicos"] += 1
            continue
        if rotor is None:
            m = re.search(r"\b(?:V|E|N|B|SG \d\.\d-|AW)-?(\d{2,3})\b", (t.get("model") or t.get("generator:model") or ""))
            rotor = float(m.group(1)) if m and 30 < int(m.group(1)) < 200 else None
        rotor = rotor if rotor and rotor < 200 else None
        # `height` a veces es el del buje y a veces el de la punta de la pala: con el rotor puesto, el que da una torre de proporción normal.
        if buje is None and alto:
            buje = alto - rotor / 2 if rotor and alto > rotor * 1.2 else alto
        if rotor is None:
            rotor = 126 if buje is None else min(150, max(40, buje * 1.25))
        if buje is None or buje < rotor / 2 + 8:
            buje = max(rotor / 2 + 15, min(120, rotor * 0.78))
        v.append([round(la, 5), round(lo, 5), round(buje), round(rotor), cota(la, lo)])
    v.sort()
    os.makedirs(dir, exist_ok=True)
    with open(os.path.join(dir, "eolicos.json"), "w", encoding="utf8") as g:
        g.write(json.dumps({"v": v}, separators=(",", ":")))
    for (i, j), d in out.items():
        with open(os.path.join(dir, f"{i}-{j}.json"), "w", encoding="utf8") as g:
            g.write(json.dumps({k: q for k, q in d.items() if q}, separators=(",", ":")))
    print("aerogeneradores", len(v), "teselas", len(out), dict(cuenta))


main(sys.argv[1], sys.argv[2])
