# Saca del extracto de OpenStreetMap de Argentina (Geofabrik) lo que el mapa base de OpenMapTiles
# no trae: semáforos, PARE, CEDA EL PASO, sendas peatonales, las calles de hormigón o adoquín, la
# cantidad de carriles, lomos de burro, pasos a nivel, columnas de luz, árboles mapeados y pasarelas
# peatonales.
# Escribe un JSON por tesela z11 en public/osm/ (unos 16 km de lado; el juego pide la que toca).
#
#   curl -L -o survey/cache/osm/argentina-latest.osm.pbf \
#     https://download.geofabrik.de/south-america/argentina-latest.osm.pbf
#   python -P survey/osm-detalles.py survey/cache/osm/argentina-latest.osm.pbf public/osm
#
# Necesita pyosmium (pip install --user osmium). Datos © OpenStreetMap contributors, ODbL.
#
# Formato de cada archivo, con coordenadas enteras 0..65535 dentro de la tesela z11:
#   {"s": [x, z, ...] semáforos, "p": PARE, "g": CEDA EL PASO, "c": sendas,
#    "w": [[superficie, x, z, x, z, ...], ...] calles (1 = hormigón, 2 = adoquín, 3 = asfalto),
#    "n": [[carriles, x, z, ...], ...] calles con "lanes", "b": lomos de burro y mesetas,
#    "x": pasos a nivel, "xb": pasos a nivel con barrera, "l": columnas de luz, "t": árboles,
#    "tr": [[x, z, ...], ...] hileras de árboles, "fb": [[x, z, ...], ...] pasarelas peatonales}
import json, math, os, sys
from collections import defaultdict

import osmium

Z = 11
SCALE = 65536
# Calles por donde andan autos (sin veredas, ciclovías ni senderos).
ROADS = {
    "motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link", "secondary",
    "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street",
    "service", "road", "busway",
}
SURFACE = {
    "concrete": 1, "concrete:plates": 1, "concrete:lanes": 1, "cement": 1,
    "sett": 2, "cobblestone": 2, "unhewn_cobblestone": 2, "paving_stones": 2, "cobblestone:flattened": 2,
}
# El asfalto se guarda sólo en avenidas y rutas (3): sirve para no pasarlas a hormigón por la foto
# y para medir esa clasificación (en las calles comunes serían demasiados datos).
AVENUES = {
    "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary",
    "tertiary_link",
}


def tile(lon, lat):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    i, j = int(x), int(y)
    return i, j, min(SCALE - 1, int((x - i) * SCALE)), min(SCALE - 1, int((y - j) * SCALE))


out = defaultdict(lambda: {"s": [], "p": [], "g": [], "c": [], "w": [], "n": [], "b": [], "x": [],
                           "xb": [], "l": [], "t": [], "tr": [], "fb": []})
FOOT = {"footway", "path", "steps", "pedestrian", "cycleway"}
CALMING = {"bump", "hump", "table", "cushion", "yes", "speed_bump", "speed_hump"}
count = defaultdict(int)


class Handler(osmium.SimpleHandler):
    def point(self, n, key):
        i, j, x, z = tile(n.location.lon, n.location.lat)
        out[(i, j)][key] += [x, z]
        count[key] += 1

    def node(self, n):
        t = n.tags
        if t.get("traffic_calming") in CALMING:
            self.point(n, "b")
        if t.get("railway") == "level_crossing":
            barrier = t.get("crossing:barrier", t.get("crossing_barrier", ""))
            self.point(n, "xb" if barrier not in ("", "no") else "x")
        if t.get("highway") == "street_lamp":
            self.point(n, "l")
        if t.get("natural") == "tree":
            self.point(n, "t")
        kind = n.tags.get("highway")
        if kind not in ("traffic_signals", "stop", "give_way", "crossing"):
            return
        if kind == "crossing":
            # Sólo las pintadas: "marked", "zebra", "uncontrolled" (en OSM implica pintura) o con
            # semáforo; "unmarked" y las de piso sin pintura no.
            c = n.tags.get("crossing", "")
            markings = n.tags.get("crossing:markings", "")
            if markings == "no" or c in ("unmarked", "no", "informal"):
                return
            if not (c in ("marked", "zebra", "uncontrolled", "traffic_signals") or markings not in ("", "no")):
                return
        i, j, x, z = tile(n.location.lon, n.location.lat)
        key = {"traffic_signals": "s", "stop": "p", "give_way": "g", "crossing": "c"}[kind]
        out[(i, j)][key] += [x, z]
        count[key] += 1

    def way(self, w):
        if w.tags.get("natural") == "tree_row":
            pts = self.points(w)
            if pts:
                self.split(pts, "tr", None)
            return
        # Pasarelas: veredas, senderos o escaleras sobre un puente (unas 840 cruzan autopistas, rutas
        # y avenidas en el país; el juego arma sólo las que pasan sobre una calle).
        if w.tags.get("highway") in FOOT and w.tags.get("bridge") in ("yes", "viaduct"):
            pts = self.points(w)
            if pts:
                self.split(pts, "fb", None)
            return
        if w.tags.get("highway") not in ROADS:
            return
        lanes = w.tags.get("lanes", "")
        if lanes.isdigit() and 1 <= int(lanes) <= 8:
            pts = self.points(w)
            if pts:
                self.split(pts, "n", int(lanes))
        surface = w.tags.get("surface", "")
        code = SURFACE.get(surface)
        if surface == "asphalt" and w.tags.get("highway") in AVENUES:
            code = 3
        if not code:
            return
        pts = self.points(w)
        if not pts:
            return
        self.split(pts, "w", code)
        count["w%d" % code] += 1

    def points(self, w):
        try:
            pts = [(p.lon, p.lat) for p in w.nodes]
        except osmium.InvalidLocationError:
            return None
        return pts if len(pts) >= 2 else None

    def split(self, pts, key, code):
        # Se parte por tesela: cada tramo va a la tesela de su punto medio.
        for (a, b) in zip(pts, pts[1:]):
            i, j, _, _ = tile((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            ia, ja, xa, za = tile(*a)
            ib, jb, xb, zb = tile(*b)
            # Fuera de la tesela del medio, coordenadas relativas a ella (pueden pasar de 0..65535).
            xa += (ia - i) * SCALE
            za += (ja - j) * SCALE
            xb += (ib - i) * SCALE
            zb += (jb - j) * SCALE
            lst = out[(i, j)][key]
            head = [] if code is None else [code]
            if lst and lst[-1][: len(head)] == head and lst[-1][-2:] == [xa, za]:
                lst[-1] += [xb, zb]
            else:
                lst.append(head + [xa, za, xb, zb])
        count[key] += 1


src, dst = sys.argv[1], sys.argv[2]
Handler().apply_file(src, locations=True, idx="flex_mem")
os.makedirs(dst, exist_ok=True)
total = 0
for (i, j), data in out.items():
    data = {k: v for k, v in data.items() if v}
    text = json.dumps(data, separators=(",", ":"))
    total += len(text)
    with open(os.path.join(dst, f"{i}-{j}.json"), "w", encoding="utf-8") as f:
        f.write(text)
print("teselas", len(out), "bytes", total, dict(count))
