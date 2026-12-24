# Bocas de subte (railway=subway_entrance) del extracto de OpenStreetMap de Argentina, con la línea y la estación más
# cercanas. Escribe public/subte.json: { bocas: [[lat, lon, letra de línea, estación], ...] }, unos KB para todo el país.
#
#   python -P survey/subte-osm.py survey/cache/osm/argentina-latest.osm.pbf public/subte.json
#
# Necesita pyosmium. Datos © OpenStreetMap contributors, ODbL.
import json, math, re, sys
import osmium

bocas, estaciones, vias = [], [], []


class H(osmium.SimpleHandler):
    def node(self, n):
        t = n.tags
        if t.get("railway") == "subway_entrance":
            bocas.append((n.location.lat, n.location.lon, dict(t)))
        elif t.get("station") == "subway" or t.get("subway") == "yes" and t.get("railway") in ("station", "stop"):
            estaciones.append((n.id, n.location.lat, n.location.lon, dict(t)))

    def way(self, w):
        if w.tags.get("railway") == "subway":
            m = re.search(r"\b(?:L[ií]nea\s+)?([A-H])\b", w.tags.get("name", "") + " " + w.tags.get("ref", ""))
            if m:
                for n in w.nodes:
                    if n.location.valid():
                        vias.append((n.location.lat, n.location.lon, m.group(1)))


H().apply_file(sys.argv[1], locations=True)


def d(a, b, c, e):
    return math.hypot((a - c) * 111320, (b - e) * 111320 * math.cos(math.radians(a)))


out, falta = [], 0
for la, lo, t in bocas:
    e = min(estaciones, key=lambda s: d(la, lo, s[1], s[2]), default=None)
    v = min(vias, key=lambda s: d(la, lo, s[0], s[1]), default=None)
    nombre = e[3].get("name", "") if e and d(la, lo, e[1], e[2]) < 260 else ""
    linea = v[2] if v and d(la, lo, v[0], v[1]) < 220 else ""
    m = re.search(r"\b([A-H])\b", t.get("ref", "") + " " + t.get("line", ""))
    if m:
        linea = m.group(1)
    if not nombre or not linea:
        falta += 1
    out.append([round(la, 6), round(lo, 6), linea, re.sub(r"\s*\(.*\)", "", nombre)])
out.sort()
json.dump({"bocas": out}, open(sys.argv[2], "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "bocas,", falta, "sin línea o estación;", len(estaciones), "estaciones,", len(vias), "puntos de vía")
