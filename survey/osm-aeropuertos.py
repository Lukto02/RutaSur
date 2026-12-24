# Saca del extracto de OpenStreetMap de Argentina (Geofabrik) los aeropuertos y aeródromos: pistas, calles de rodaje, plataformas,
# predio, terminales, hangares, torres, mangas y puestos de estacionamiento. Son los mismos objetos que la capa `aeroway` del mapa
# base, pero enteros (la tesela los trae cortados en el borde) y con ancho, superficie y edificios, que esa capa no dice.
#
#   curl -L -o survey/cache/osm/argentina-latest.osm.pbf https://download.geofabrik.de/south-america/argentina-latest.osm.pbf
#   python -P survey/osm-aeropuertos.py survey/cache/osm/argentina-latest.osm.pbf public/aeropuertos       (~1 minuto)
#
# Necesita pyosmium. Datos © OpenStreetMap contributors, ODbL. Escribe:
#   indice.json: [[id, nombre, lat, lon, medio ancho (m), medio alto (m)], ...]
#   <id>.json: { id, nombre, lat, lon, y todo en decímetros desde ahí, x al este, z al sur }
#     pistas [{ e: [x, z, ...], w, s: 0 asfalto 1 hormigón 2 tierra 3 pasto, r: "13/31", d: 1 si es un umbral desplazado }]
#     rodajes [{ e, w, s }], plataformas [[x, z, ...]], predio [[x, z, ...]], terminales, hangares [{ a, h }], torres [[x, z, h]],
#     mangas [[x, z, ...]], puestos [[x, z, ...]] (línea de guía; el último punto, donde para la nariz)
import json, math, os, re, sys

import osmium

OK = {"runway", "taxiway", "apron", "aerodrome", "terminal", "hangar", "tower", "control_tower", "jet_bridge", "parking_position"}
SUELO = {"concrete": 1, "concrete:plates": 1, "unpaved": 2, "ground": 2, "dirt": 2, "earth": 2, "gravel": 2, "compacted": 2, "fine_gravel": 2, "grass": 3, "grass_paver": 3, "scrub": 3}
K = 111319.5
# Anchos publicados que OSM no trae.
ANCHOS = {("aep", "13/31"): 40, ("eze", "11/29"): 60}


def leer(pbf):
    clave = osmium.filter.KeyFilter("aeroway")
    out = []
    for o in osmium.FileProcessor(pbf).with_areas(clave).with_locations().with_filter(clave):
        t = dict(o.tags)
        tipo = t["aeroway"]
        if tipo not in OK or t.get("disused") == "yes" or t.get("abandoned") == "yes":
            continue
        if o.is_node():
            if tipo in ("tower", "control_tower"):
                out.append((tipo, o.id, t, [(o.location.lat, o.location.lon)]))
        elif o.is_way():
            p = [(n.location.lat, n.location.lon) for n in o.nodes if n.location.valid()]
            if len(p) > 1:
                out.append((tipo, o.id, t, p))
        elif o.is_area() and not o.from_way():
            for r in o.outer_rings():
                out.append((tipo, o.orig_id(), t, [(n.lat, n.lon) for n in r]))
    return out


def numero(v):
    m = re.match(r"\s*(\d+(\.\d+)?)", v or "")
    return float(m.group(1)) if m else None


def caja(p):
    return min(a for a, _ in p), max(a for a, _ in p), min(b for _, b in p), max(b for _, b in p)


def cerca(a, b, m):
    da = m / K
    db = da / math.cos(math.radians(a[0]))
    return a[0] - da < b[1] and a[1] + da > b[0] and a[2] - db < b[3] and a[3] + db > b[2]


def main(pbf, dir):
    objetos = [(t, i, g, p, caja(p)) for t, i, g, p in leer(pbf)]
    # Grupos: predios y pistas que se tocan (300 m); lo demás va al grupo más cercano.
    grupos = []
    for o in [o for o in objetos if o[0] in ("aerodrome", "runway")]:
        toca = [g for g in grupos if any(cerca(o[4], q[4], 0 if "aerodrome" in (o[0], q[0]) else 300) for q in g)]
        nuevo = [o] + [q for g in toca for q in g]
        grupos = [g for g in grupos if not any(g is t for t in toca)] + [nuevo]
    grupos = [g for g in grupos if any(o[0] == "runway" for o in g)]
    cajas = [caja([(o[4][k], o[4][l]) for o in g for k, l in ((0, 2), (1, 3))]) for g in grupos]
    for o in objetos:
        if o[0] in ("aerodrome", "runway"):
            continue
        for g, c in zip(grupos, cajas):
            if cerca(o[4], c, 250):
                g.append(o)
                break
    os.makedirs(dir, exist_ok=True)
    for f in os.listdir(dir):
        if f.endswith(".json"):
            os.remove(os.path.join(dir, f))
    indice, usados = [], set()
    for g, _ in sorted(zip(grupos, cajas), key=lambda q: q[1]):
        c = caja([(o[4][k], o[4][l]) for o in g for k, l in ((0, 2), (1, 3))])
        lat, lon = (c[0] + c[1]) / 2, (c[2] + c[3]) / 2
        e = math.cos(math.radians(lat))
        plano = lambda p: [v for a, b in p for v in (round((b - lon) * K * e * 10), round((lat - a) * K * 10))]
        largo = lambda p: sum(math.hypot((a[0] - b[0]) * K, (a[1] - b[1]) * K * e) for a, b in zip(p, p[1:]))
        ficha = max((o[2] for o in g if o[0] == "aerodrome"), key=lambda t: ("iata" in t) * 4 + ("icao" in t) * 2 + ("name" in t), default={})
        id = re.sub(r"[^a-z0-9]", "", (ficha.get("iata") or ficha.get("icao") or "").lower()) or "a%d" % min(o[1] for o in g if o[0] == "runway")
        if id in usados:
            id += "b"
        usados.add(id)
        rodaje = any(o[0] in ("taxiway", "apron") for o in g)
        d = {"id": id, "nombre": ficha.get("name", ""), "lat": round(lat, 6), "lon": round(lon, 6)}
        for t, i, tag, p, _ in sorted(g, key=lambda o: (o[0], o[1])):
            cerrado = p[0] == p[-1] and len(p) > 3
            if t == "runway" and not (cerrado and tag.get("area") == "yes"):
                if cerrado:  # la superficie de la pista, dibujada aparte del eje
                    d.setdefault("plataformas", []).append(plano(p[:-1]))
                    continue
                s = SUELO.get(tag.get("surface"))
                if s is None:
                    s = 0 if tag.get("surface") or ("iata" in ficha and rodaje) or (largo(p) > 1300 and rodaje) else 2
                w = numero(tag.get("width")) or ((45 if largo(p) > 1900 else 30) if s < 2 else 20)
                d.setdefault("pistas", []).append({"e": plano(p), "w": min(80, max(10, w)), "s": s, "r": tag.get("ref", ""), **({"d": 1} if tag.get("runway") == "displaced_threshold" else {})})
            elif t in ("runway", "apron") or (t == "taxiway" and cerrado and tag.get("area") == "yes"):
                if cerrado:
                    d.setdefault("plataformas", []).append(plano(p[:-1]))
            elif t == "taxiway":
                d.setdefault("rodajes", []).append({"e": plano(p), "w": min(40, max(6, numero(tag.get("width")) or 0)) if numero(tag.get("width")) else 0, **({"s": SUELO[tag["surface"]]} if tag.get("surface") in SUELO else {})})
            elif t == "aerodrome" and cerrado:
                d.setdefault("predio", []).append(plano(p[:-1]))
            elif t in ("terminal", "hangar") and cerrado:
                d.setdefault("terminales" if t == "terminal" else "hangares", []).append({"a": plano(p[:-1]), "h": numero(tag.get("height")) or 0})
            elif t in ("tower", "control_tower"):
                a, b = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
                d.setdefault("torres", []).append(plano([(a, b)]) + [numero(tag.get("height")) or 0])
            elif t == "jet_bridge":
                d.setdefault("mangas", []).append(plano(p))
            elif t == "parking_position" and len(p) > 1:
                d.setdefault("puestos", []).append(plano(p))
        if "pistas" not in d:  # sólo la superficie dibujada, sin eje: no se sabe para dónde va
            continue
        # El ancho de los rodajes sin dato sale del de la pista.
        for q in d["pistas"]:
            q["w"] = ANCHOS.get((id, q["r"]), q["w"])
        for q in d["pistas"]:  # el umbral desplazado, del ancho de su pista
            if "d" in q:
                q["w"] = max((o["w"] for o in d["pistas"] if "d" not in o and {tuple(o["e"][:2]), tuple(o["e"][-2:])} & {tuple(q["e"][:2]), tuple(q["e"][-2:])}), default=q["w"])
        ancho = max(q["w"] for q in d["pistas"])
        for r in d.get("rodajes", []):
            r["w"] = r["w"] or (18 if ancho >= 40 else 15 if ancho >= 28 else 10)
        xs = [abs(v) / 10 for k in ("pistas", "rodajes") for q in d.get(k, []) for v in q["e"][::2]] + [abs(v) / 10 for a in d.get("predio", []) + d.get("plataformas", []) for v in a[::2]]
        zs = [abs(v) / 10 for k in ("pistas", "rodajes") for q in d.get(k, []) for v in q["e"][1::2]] + [abs(v) / 10 for a in d.get("predio", []) + d.get("plataformas", []) for v in a[1::2]]
        indice.append([id, d["nombre"], d["lat"], d["lon"], math.ceil(max(xs)), math.ceil(max(zs))])
        json.dump(d, open(os.path.join(dir, id + ".json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(indice, open(os.path.join(dir, "indice.json"), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    print(len(indice), "aeródromos;", max(indice, key=lambda q: q[4] + q[5]))


main(*sys.argv[1:3])
