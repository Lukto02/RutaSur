# A qué pendiente aparece la roca: cobertura de ESA WorldCover (10 m) contra la pendiente del DEM de
# Mapterhorn en laderas reales. Para los umbrales del sombreador del suelo (world.js: tierra, pasto, roca).
#
#   datos/.venv/Scripts/python -I -X utf8 datos/pendiente_cobertura.py
#
# Por zona y por franja de pendiente: fracción de árboles, arbustos, pasto, suelo desnudo (o casi) y
# construido. La pendiente se mide con diferencias centrales a ±30 m (el DEM es de 30 m).
import math
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fuentes as F  # noqa: E402

ZONAS = {
    "copina": (-31.5642, -64.7003, 3000),
    "uspallata": (-32.5905, -69.3505, 3000),
    "bariloche": (-41.1450, -71.3600, 3000),
}
CLASES = {10: "árbol", 20: "arbusto", 30: "pasto", 60: "desnudo", 50: "construido"}
BANDAS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 50, 90]


def zona(nombre, lat, lon, radio, paso=15.0):
    dem = F.fuente_mapterhorn()
    wc = F.fuente_worldcover(lat, lon)
    x, z, la, lo = F.grilla(lat, lon, radio, paso)
    d = 30.0
    kx = 111320 * math.cos(math.radians(lat))
    h = lambda dx, dz: dem.muestrear(la - dz / 111320, lo + dx / kx)  # noqa: E731
    gx = (h(d, 0) - h(-d, 0)) / (2 * d)
    gz = (h(0, d) - h(0, -d)) / (2 * d)
    pend = np.degrees(np.arctan(np.hypot(gx, gz)))
    c = np.nan_to_num(wc.muestrear(la, lo, cercano=True), nan=0).round().astype(int)
    print(f"\n{nombre} ({lat}, {lon}), {c.size} puntos")
    print("pendiente   n      " + "  ".join(f"{v:>9}" for v in CLASES.values()))
    for a, b in zip(BANDAS, BANDAS[1:]):
        m = (pend >= a) & (pend < b)
        n = int(m.sum())
        if n < 30:
            continue
        fr = [100 * float((c[m] == k).mean()) for k in CLASES]
        print(f"{a:>2}-{b:<2}°  {n:>6}  " + "  ".join(f"{v:8.1f}%" for v in fr))


if __name__ == "__main__":
    for k, (la, lo, r) in ZONAS.items():
        zona(k, la, lo, r)
