# Saca del extracto de OpenStreetMap de Argentina (Geofabrik) lo que usa roadside.js para lo que
# rodea las rutas y no trae el mapa base: peajes, mojones de kilómetro, límites de velocidad de las
# rutas, silos, cementerios, gomerías, corralones, controles policiales, monumentos y mástiles, y la
# lista de localidades del país (para los carteles de bienvenida y de destino).
#
#   python -P -X utf8 survey/rutas-osm.py survey/cache/osm/argentina-latest.osm.pbf public/rutas
#
# (el extracto se baja como dice survey/osm-detalles.py). Necesita pyosmium. Datos © OpenStreetMap
# contributors, ODbL.
#
# Escribe un JSON por tesela z11 (como public/osm/), con coordenadas enteras 0..65535 dentro de la
# tesela:
#   "tb": [[x, z, "nombre"], ...]  peajes (barrier=toll_booth; un nodo por calzada o un área)
#   "ms": [x, z, km×10, ...]       mojones (highway=milestone con distance, pk o name numérico)
#   "sp": [[km/h, x, z, x, z, ...], ...]  tramos de ruta con maxspeed (motorway a tertiary)
#   "si": [x, z, radio×10, ...]    silos y tanques de granos (man_made=silo, building=silo, ...)
#   "ce": [[x, z, x, z, ...], ...] cementerios (contorno)
#   "sh": [[x, z, tipo, "nombre"], ...]  1 gomería, 2 corralón, 3 parador o restaurante de ruta,
#                                         4 control policial o caminero, 5 taller mecánico
#   "mo": [x, z, tipo, ...]        1 monumento o memorial, 2 mástil, 3 obra de arte, 4 cartel o
#                                  portal de bienvenida (mapeado)
# y public/rutas/lugares.json: [[nombre, clase, lat×1e5, lon×1e5, población], ...] con clase
# 0 ciudad, 1 pueblo (town), 2 villa (village), 3 paraje (hamlet).
import json, math, os, re, sys
from collections import defaultdict

import osmium

Z = 11
SCALE = 65536
RUTAS = {"motorway", "trunk", "primary", "secondary", "tertiary", "motorway_link", "trunk_link", "primary_link"}
PLACES = {"city": 0, "town": 1, "village": 2, "hamlet": 3}


def tile(lon, lat):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    i, j = int(x), int(y)
    return i, j, min(SCALE - 1, int((x - i) * SCALE)), min(SCALE - 1, int((y - j) * SCALE))


def speed(v):
    m = re.match(r"^\s*(\d{2,3})\s*(km/h)?\s*$", v or "")
    return int(m.group(1)) if m and 10 <= int(m.group(1)) <= 140 else None


def km(t):
    for k in ("distance", "pk", "railway:position", "name", "ref"):
        v = (t.get(k) or "").replace(",", ".").replace("km", "").replace("Km", "").replace("KM", "").strip()
        if re.match(r"^\d{1,4}(\.\d)?$", v):
            return round(float(v) * 10)
    return None


def shop_kind(t):
    shop, amenity, name = t.get("shop", ""), t.get("amenity", ""), (t.get("name") or "").lower()
    if shop == "tyres" or "gomer" in name:
        return 1
    if shop in ("doityourself", "hardware", "building_materials", "trade") or t.get("trade") == "building_supplies" or "corral" in name:
        return 2
    if amenity in ("restaurant", "fast_food", "cafe") and re.search(r"parador|ruta|camioner", name):
        return 3
    if t.get("police") == "checkpoint" or (amenity == "police" and re.search(r"camin|control|puesto|destacamento|vial", name)):
        return 4
    if shop == "car_repair":
        return 5
    return None


def mark_kind(t):
    name = (t.get("name") or "").lower()
    if re.search(r"bienvenid|portal|arco de (acceso|entrada)", name) and (t.get("tourism") or t.get("man_made") or t.get("historic")):
        return 4
    if t.get("man_made") == "flagpole":
        return 2
    if t.get("historic") in ("monument", "memorial"):
        return 1
    if t.get("tourism") == "artwork":
        return 3
    return None


out = defaultdict(lambda: defaultdict(list))
places = []
count = defaultdict(int)


class Handler(osmium.SimpleHandler):
    def at(self, lon, lat):
        return tile(lon, lat)

    def node(self, n):
        t = n.tags
        if not len(t):
            return
        lon, lat = n.location.lon, n.location.lat
        i, j, x, z = tile(lon, lat)
        o = out[(i, j)]
        if t.get("place") in PLACES and t.get("name"):
            pop = t.get("population", "").replace(".", "").replace(" ", "")
            places.append([t["name"], PLACES[t["place"]], round(lat * 1e5), round(lon * 1e5), int(pop) if pop.isdigit() else 0])
            count["lugares"] += 1
        if t.get("barrier") == "toll_booth":
            o["tb"].append([x, z, t.get("name", "")])
            count["tb"] += 1
        if t.get("highway") == "milestone":
            k = km(t)
            if k is not None:
                o["ms"] += [x, z, k]
                count["ms"] += 1
        if t.get("man_made") in ("silo", "storage_tank") and (t.get("man_made") == "silo" or t.get("content") in ("grain", "cereal")):
            o["si"] += [x, z, 40]
            count["si"] += 1
        s = shop_kind(t)
        if s:
            o["sh"].append([x, z, s, t.get("name", "")])
            count["sh%d" % s] += 1
        m = mark_kind(t)
        if m:
            o["mo"] += [x, z, m]
            count["mo%d" % m] += 1

    def area_center(self, w):
        try:
            pts = [(p.lon, p.lat) for p in w.nodes]
        except osmium.InvalidLocationError:
            return None
        if len(pts) < 3:
            return None
        lon = sum(p[0] for p in pts) / len(pts)
        lat = sum(p[1] for p in pts) / len(pts)
        return pts, lon, lat

    def way(self, w):
        t = w.tags
        if not len(t):
            return
        hw = t.get("highway")
        if hw in RUTAS:
            v = speed(t.get("maxspeed"))
            if v:
                try:
                    pts = [(p.lon, p.lat) for p in w.nodes]
                except osmium.InvalidLocationError:
                    return
                self.split(pts, "sp", v)
                count["sp"] += 1
            return
        silo = t.get("man_made") == "silo" or t.get("building") == "silo" or (
            t.get("man_made") == "storage_tank" and t.get("content") in ("grain", "cereal"))
        cem = t.get("landuse") == "cemetery" or t.get("amenity") == "grave_yard"
        s = shop_kind(t) if (t.get("shop") or t.get("amenity") or t.get("police")) else None
        m = mark_kind(t)
        toll = t.get("barrier") == "toll_booth"
        if not (silo or cem or s or m or toll):
            return
        c = self.area_center(w)
        if not c:
            return
        pts, lon, lat = c
        i, j, x, z = tile(lon, lat)
        o = out[(i, j)]
        if silo:
            # Radio por el área (casi siempre un círculo de 8 a 24 puntos).
            R = 6371000
            xs = [math.radians(p[0]) * R * math.cos(math.radians(lat)) for p in pts]
            ys = [math.radians(p[1]) * R for p in pts]
            area = abs(sum(xs[k] * ys[k + 1] - xs[k + 1] * ys[k] for k in range(len(pts) - 1))) / 2
            r = math.sqrt(area / math.pi) if area > 0 else 4
            if 1 <= r <= 25:
                o["si"] += [x, z, round(r * 10)]
                count["si"] += 1
        if cem:
            ring = []
            for p in pts:
                ia, ja, xa, za = tile(*p)
                ring += [xa + (ia - i) * SCALE, za + (ja - j) * SCALE]
            o["ce"].append(ring)
            count["ce"] += 1
        if s:
            o["sh"].append([x, z, s, t.get("name", "")])
            count["sh%d" % s] += 1
        if m:
            o["mo"] += [x, z, m]
            count["mo%d" % m] += 1
        if toll:
            o["tb"].append([x, z, t.get("name", "")])
            count["tb"] += 1

    def split(self, pts, key, code):
        # Como en osm-detalles.py: cada tramo va a la tesela de su punto medio.
        for (a, b) in zip(pts, pts[1:]):
            i, j, _, _ = tile((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            ia, ja, xa, za = tile(*a)
            ib, jb, xb, zb = tile(*b)
            xa += (ia - i) * SCALE
            za += (ja - j) * SCALE
            xb += (ib - i) * SCALE
            zb += (jb - j) * SCALE
            lst = out[(i, j)][key]
            if lst and lst[-1][0] == code and lst[-1][-2:] == [xa, za]:
                lst[-1] += [xb, zb]
            else:
                lst.append([code, xa, za, xb, zb])


src, dst = sys.argv[1], sys.argv[2]
Handler().apply_file(src, locations=True, idx="flex_mem")
os.makedirs(dst, exist_ok=True)
total = 0
for (i, j), data in out.items():
    data = {k: v for k, v in data.items() if v}
    if not data:
        continue
    text = json.dumps(data, separators=(",", ":"), ensure_ascii=False)
    total += len(text.encode("utf-8"))
    with open(os.path.join(dst, f"{i}-{j}.json"), "w", encoding="utf-8", newline="") as f:
        f.write(text)
places.sort(key=lambda p: (p[1], -p[4]))
with open(os.path.join(dst, "lugares.json"), "w", encoding="utf-8", newline="") as f:
    f.write(json.dumps(places, separators=(",", ":"), ensure_ascii=False))
print("teselas", len(out), "bytes", total, dict(count))
