# Compara fuentes de elevación en las zonas de prueba: ruido del terreno, perfil de las rutas de
# OSM (pendiente y curvatura vertical) y diferencia entre fuentes. Escribe una tabla en la consola,
# datos/cache/informes/dem-<zona>.json y un sombreado lado a lado en datos/cache/informes/dem-<zona>.png.
#
#   datos/.venv/Scripts/python -I datos/comparar_dem.py [zona ...]      (sin zonas: todas)
#
# Lo que importa para manejar: sobre una calzada de verdad la pendiente cambia despacio (curvas
# verticales de cientos de metros). Si el modelo trae ruido, árboles o casas, el perfil de la ruta
# sube y baja cada 30 m: "rms_curv" (segunda diferencia a 30 m, en %/30 m) lo mide.
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import fuentes as F  # noqa: E402

INF = F.CACHE / "informes"


def perfil(src, puntos, paso=10.0):
    """Alturas cada `paso` m a lo largo de una polilínea [(lat, lon)]."""
    lat0, lon0 = puntos[0]
    x, z = F.a_metros(lat0, lon0, [p[0] for p in puntos], [p[1] for p in puntos])
    d = np.concatenate([[0], np.cumsum(np.hypot(np.diff(x), np.diff(z)))])
    if d[-1] < 3 * paso:
        return None
    s = np.arange(0, d[-1], paso)
    la = np.interp(s, d, [p[0] for p in puntos])
    lo = np.interp(s, d, [p[1] for p in puntos])
    return src.muestrear(la, lo)


def sombreado(h, paso):
    gy, gx = np.gradient(h, paso)
    n = np.dstack([-gx, -gy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    luz = np.array([-1, -1, 1.5]) / np.linalg.norm([-1, -1, 1.5])
    s = np.clip(n @ luz, 0, 1)
    return (np.nan_to_num(s) * 255).astype(np.uint8)


def zona(nombre):
    lat, lon, radio = F.ZONAS[nombre]
    paso = 10.0
    x, z, la, lo = F.grilla(lat, lon, radio, paso)
    fuentes = {"terrarium": F.fuente_terrarium(), "mapterhorn": F.fuente_mapterhorn()}
    try:
        fuentes["copernicus"] = F.fuente_copernicus(lat, lon, radio)
    except Exception as e:  # noqa: BLE001
        print("  copernicus:", e)
    try:
        ign = F.fuente_ign(lat, lon)
        if ign:
            fuentes["ign-mdear30"] = ign
    except Exception as e:  # noqa: BLE001
        print("  ign:", e)
    alturas = {}
    for k, s in fuentes.items():
        alturas[k] = s.muestrear(la, lo)
    # Calles de OpenFreeMap (las mismas del juego); Overpass suele estar saturado.
    calles = [c for c in F.ofm_lineas(lat, lon, radio) if not c["brunnel"] and len(c["puntos"]) > 1]
    ref = alturas.get("copernicus", alturas["mapterhorn"])
    filas = {}
    for k, h in alturas.items():
        ok = ~np.isnan(h)
        # Ruido: laplaciano a 30 m (3 celdas) sobre la grilla.
        hh = h[::3, ::3]
        lap = (hh[1:-1, :-2] + hh[1:-1, 2:] + hh[:-2, 1:-1] + hh[2:, 1:-1] - 4 * hh[1:-1, 1:-1])
        curv, grades, n = [], [], 0
        for c in calles:
            p = perfil(fuentes[k], c["puntos"])
            if p is None or np.isnan(p).any():
                continue
            g = np.diff(p[::3]) / 30 * 100  # % cada 30 m
            if len(g) < 3:
                continue
            curv.extend(np.diff(g).tolist())
            grades.extend(np.abs(g).tolist())
            n += len(p)
        curv, grades = np.array(curv or [0.0]), np.array(grades or [0.0])
        filas[k] = dict(
            cobertura=float(ok.mean()),
            media=float(np.nanmean(h)),
            desv_vs_ref=float(np.nanmean(h - ref)),
            rms_vs_ref=float(np.sqrt(np.nanmean((h - ref) ** 2))),
            rms_laplaciano=float(np.sqrt(np.nanmean(lap**2))),
            calles_muestras=n,
            rms_curv=float(np.sqrt(np.mean(curv**2))),
            p95_pendiente=float(np.percentile(grades, 95)),
            max_pendiente=float(grades.max()),
            tramos_mas_8=float((grades > 8).mean()),
        )
    INF.mkdir(parents=True, exist_ok=True)
    (INF / f"dem-{nombre}.json").write_text(json.dumps(dict(zona=nombre, lat=lat, lon=lon, radio=radio, fuentes=filas), indent=1), encoding="utf8")
    # Sombreado lado a lado (300 px por fuente), con las calles en rojo.
    tiras = []
    for k, h in alturas.items():
        im = Image.fromarray(sombreado(np.nan_to_num(h, nan=np.nanmean(h)), paso)).convert("RGB").resize((300, 300))
        tiras.append(im)
    hoja = Image.new("RGB", (len(tiras) * 305, 300), "black")
    for n, im in enumerate(tiras):
        hoja.paste(im, (n * 305, 0))
    hoja.save(INF / f"dem-{nombre}.png")
    print(f"\n{nombre} ({lat}, {lon}) radio {radio} m, {len(calles)} caminos de OSM")
    print(f"{'fuente':14s} {'cob':>5s} {'media':>8s} {'dif':>6s} {'rms':>6s} {'lapl':>6s} {'curv':>6s} {'p95%':>6s} {'max%':>6s} {'>8%':>6s}")
    for k, f in filas.items():
        print(f"{k:14s} {f['cobertura']:5.2f} {f['media']:8.1f} {f['desv_vs_ref']:6.2f} {f['rms_vs_ref']:6.2f} {f['rms_laplaciano']:6.2f} "
              f"{f['rms_curv']:6.2f} {f['p95_pendiente']:6.1f} {f['max_pendiente']:6.1f} {f['tramos_mas_8']:6.3f}")
    return filas


if __name__ == "__main__":
    for n in sys.argv[1:] or list(F.ZONAS):
        try:
            zona(n)
        except Exception as e:  # noqa: BLE001
            print(n, "falló:", repr(e))
