# Exporta una tesela z14 del juego para probar el relieve en node sin navegador (survey/relieve-tesela.mjs):
# las alturas de la tesela z12 de Mapterhorn que la contiene (512 × 512, Float32, sin acondicionar) y las
# calles del mapa base (OpenFreeMap) en metros con origen en la esquina de la tesela, como en world.js.
#
#   datos/.venv/Scripts/python -I -X utf8 datos/exportar_tesela.py nombre lat lon
#
# Escribe datos/cache/teselas/<nombre>.json y <nombre>.bin.
import json
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fuentes as F  # noqa: E402

WIDTHS = dict(motorway=12, trunk=14, primary=12, secondary=10, tertiary=9, minor=7, service=5, track=4)


def main(nombre, lat, lon):
    z = 14
    n = 2**z
    i = int((lon + 180) / 360 * n)
    r = math.radians(lat)
    j = int((1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n)
    S = 40075017 * math.cos(r) / n
    mh = F.fuente_mapterhorn()
    h = mh.tesela(i >> 2, j >> 2).astype(np.float32)
    capas = F.ofm_tesela(z, i, j)
    roads, streams = [], []
    L = capas.get("transportation", {})
    ext = L.get("extent", 4096)
    for f in L.get("features", []):
        p = f["properties"]
        if p.get("class") not in WIDTHS:
            continue
        g = f["geometry"]
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
        for ln in lines:
            for a, b in zip(ln, ln[1:]):
                roads.append([a[0] / ext * S, a[1] / ext * S, b[0] / ext * S, b[1] / ext * S, WIDTHS[p["class"]], p["class"],
                              1 if p.get("brunnel") == "bridge" else 0])
    W = capas.get("waterway", {})
    for f in W.get("features", []):
        g = f["geometry"]
        lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
        for ln in lines:
            streams.append(dict(cls=f["properties"].get("class"), pts=[[u / ext * S, v / ext * S] for u, v in ln]))
    out = F.CACHE / "teselas"
    out.mkdir(parents=True, exist_ok=True)
    h.tofile(out / f"{nombre}.bin")
    (out / f"{nombre}.json").write_text(json.dumps(dict(i=i, j=j, S=S, n=h.shape[0], roads=roads, streams=streams)), encoding="utf8")
    print(nombre, i, j, round(S, 1), len(roads), "tramos", len(streams), "cursos")


if __name__ == "__main__":
    main(sys.argv[1], float(sys.argv[2]), float(sys.argv[3]))
