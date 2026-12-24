# Cobertura del suelo y cursos de agua de una zona: ESA WorldCover 2021 (el mismo tiler que usa el
# juego, cobertura.js) y las líneas de agua del mapa base (OpenFreeMap, capa waterway).
#
#   datos/.venv/Scripts/python -I -X utf8 datos/cobertura_zona.py [zona ...]      (sin zonas: todas)
#
# Escribe la fracción de cada clase en la consola y en datos/cache/informes/cobertura-<zona>.json, y
# una imagen con los colores oficiales de WorldCover en datos/cache/informes/cobertura-<zona>.png.
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fuentes as F  # noqa: E402

INF = F.CACHE / "informes"
# Paleta de la leyenda de WorldCover.
COLORES = {10: (0, 100, 0), 20: (255, 187, 34), 30: (255, 255, 76), 40: (240, 150, 255), 50: (250, 0, 0),
           60: (180, 180, 180), 70: (240, 240, 240), 80: (0, 100, 200), 90: (0, 150, 160), 95: (0, 207, 117),
           100: (250, 230, 160)}


def zona(nombre, paso=10.0):
    lat, lon, radio = F.ZONAS[nombre]
    wc = F.fuente_worldcover(lat, lon)
    x, z, la, lo = F.grilla(lat, lon, radio, paso)
    # El píxel que contiene cada punto: las clases no se interpolan.
    c = wc.muestrear(la, lo, cercano=True)
    c = np.nan_to_num(c, nan=0).round().astype(int)
    valid = np.isin(c, list(F.WC_CLASES))
    hist = {F.WC_CLASES[k]: round(float((c == k).mean()), 3) for k in F.WC_CLASES if (c == k).any()}
    agua = F.ofm_lineas(lat, lon, radio, capa="waterway", clases=("river", "stream", "canal", "drain", "ditch"))
    cursos = {}
    for a in agua:
        cursos[a["clase"]] = cursos.get(a["clase"], 0) + 1
    INF.mkdir(parents=True, exist_ok=True)
    (INF / f"cobertura-{nombre}.json").write_text(json.dumps(dict(zona=nombre, clases=hist, cursos=cursos), indent=1, ensure_ascii=False), encoding="utf8")
    img = np.zeros(c.shape + (3,), np.uint8)
    for k, col in COLORES.items():
        img[c == k] = col
    img[~valid] = (0, 0, 0)
    Image.fromarray(img).resize((400, 400), Image.NEAREST).save(INF / f"cobertura-{nombre}.png")
    print(f"{nombre}: {hist}  cursos de agua: {cursos}")


if __name__ == "__main__":
    for n in sys.argv[1:] or list(F.ZONAS):
        try:
            zona(n)
        except Exception as e:  # noqa: BLE001
            print(n, "falló:", repr(e))
