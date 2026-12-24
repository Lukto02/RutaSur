"""Techos y viviendas por departamento (Censo INDEC 2022) para regional: public/regiones/techos.bin.

Fuentes (se bajan a survey/cache/regiones/):
- cuadros 1.x "hogares por material de los pisos según cubierta exterior del techo, por departamento"
  (censo/c2022_<prov>_hogares_c1_<n>.xlsx) y 3.x "tipo de vivienda" (censo/c2022_<prov>_vivienda_c3_<n>.xlsx),
  de https://www.indec.gob.ar/Nivel4/Tema/2/41/165;
- límites de departamentos de georef (deptos.geojson, https://infra.datos.gob.ar/georef/departamentos.geojson).
Uso: datos/.venv/Scripts/python survey/regiones-techos.py   (además del entorno de datos/ hace falta openpyxl)
Formato: "TEC1", ancho u16, alto u16, cantidad u16, 0 u16, oeste f32, norte f32, paso f32; por departamento 8 bytes
(techo en 1/250: cubierta (membrana, baldosa, teja), losa a la vista, chapa, caña o barro; chapa sin cielorraso;
vivienda: casa, rancho y casilla, departamento); y la grilla por filas en corridas [departamento + 1 u16, largo u8].
"""
import json
import re
import struct
import sys
import unicodedata
from pathlib import Path

import numpy as np
import openpyxl
from rasterio import features
from rasterio.transform import from_origin
from scipy import ndimage

AQUI = Path(__file__).resolve().parent
CACHE = AQUI / "cache" / "regiones"
SALIDA = AQUI.parent / "public" / "regiones" / "techos.bin"
W0, N0, W1, S1, PASO = -73.7, -21.7, -53.5, -55.2, 0.05
PROV = dict(caba="02", bsas="06", catamarca="10", cordoba="14", corrientes="18", chaco="22", chubut="26", entrerios="30",
            formosa="34", jujuy="38", lapampa="42", larioja="46", mendoza="50", misiones="54", neuquen="58", rionegro="62",
            salta="66", sanjuan="70", sanluis="74", santacruz="78", santafe="82", santiago="86", tucuman="90", tdf="94")

# Nombres del censo que no coinciden con los del mapa.
ALIAS = {"coronel de marina l rosales": "coronel de marina leonardo rosales", "1o de mayo": "1 de mayo"}


def limpio(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def techos():
    out = {}
    for f in sorted((CACHE / "censo").glob("*_hogares_c1_*.xlsx")):
        prov = PROV[f.name.split("_")[1]]
        wb = openpyxl.load_workbook(f, read_only=True)
        for ws in wb.worksheets:
            filas = [[c for c in r if c not in (None, "")] for r in ws.iter_rows(values_only=True)]
            filas = [r for r in filas if r]
            titulo = next((limpio(r[0]) for r in filas if limpio(r[0]).startswith("cuadro")), "")
            m = re.search(r"(?:departamento|partido|comuna)s? (.+?) total de hogares", titulo)
            if not m or not re.match(r"cuadro \d+ \d+ \d+", titulo):
                continue
            t = [0.0] * 5
            for r in filas:
                k = limpio(r[0])
                v = num(r[1]) if len(r) > 1 else 0
                if k.startswith("baldosa"):
                    t[0] += v
                elif k.startswith("losa"):
                    t[1] += v
                elif k.startswith("chapa de metal"):
                    t[2] += v
                    if " sin " in k:
                        t[4] += v
                elif k.startswith("chapa de carton"):
                    t[3] += v
            nombre = m[1]
            if prov == "02":
                nombre = "comuna " + nombre.replace("comuna ", "")
            out[(prov, ALIAS.get(nombre, nombre))] = t
    return out


def viviendas():
    out = {}
    for f in sorted((CACHE / "censo").glob("*_vivienda_c3_*.xlsx")):
        prov = PROV[f.name.split("_")[1]]
        wb = openpyxl.load_workbook(f, read_only=True)
        for r in wb.worksheets[-1].iter_rows(values_only=True):
            r = [c for c in r if c not in (None, "")]
            if len(r) > 7 and re.fullmatch(r"\d{4,5}", str(r[0])):
                total = num(r[2]) or 1
                out[(prov, ALIAS.get(limpio(r[1]), limpio(r[1])))] = [num(r[3]) / total, (num(r[4]) + num(r[5])) / total, num(r[6]) / total]
    return out


def main():
    T, V = techos(), viviendas()
    print(len(T), "departamentos con techo,", len(V), "con tipo de vivienda")
    geo = json.loads((CACHE / "deptos.geojson").read_text(encoding="utf8"))
    tabla, formas, faltan = [], [], []
    for f in geo["features"]:
        p = f["properties"]
        k = (p["provincia"]["id"], limpio(p["nombre"]))
        t = T.get(k)
        if not t:
            faltan.append(k)
            continue
        s = sum(t[:4]) or 1
        v = V.get(k, [0.8, 0.05, 0.15])
        tabla.append([t[0] / s, t[1] / s, t[2] / s, t[3] / s, t[4] / s, *v])
        formas.append((f["geometry"], len(tabla)))
    usados = {(f["properties"]["provincia"]["id"], limpio(f["properties"]["nombre"])) for f in geo["features"]}
    print("sin censo:", faltan)
    print("sin mapa:", [k for k in T if k not in usados])
    ancho, alto = round((W1 - W0) / PASO), round((N0 - S1) / PASO)
    g = features.rasterize(formas, out_shape=(alto, ancho), transform=from_origin(W0, N0, PASO, PASO), fill=0, dtype="uint16")
    # Bordes (costas, límites simplificados): el departamento más cercano hasta 5 celdas (~25 km).
    d, idx = ndimage.distance_transform_edt(g == 0, return_indices=True)
    g = np.where((g == 0) & (d < 5), g[idx[0], idx[1]], g)
    cuerpo = bytearray()
    for fila in g:
        v, n = int(fila[0]), 0
        for x in fila.tolist():
            if x == v and n < 255:
                n += 1
            else:
                cuerpo += struct.pack("<HB", v, n)
                v, n = x, 1
        cuerpo += struct.pack("<HB", v, n)
    filas = b"".join(bytes(min(250, round(x * 250)) for x in t) for t in tabla)
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_bytes(b"TEC1" + struct.pack("<HHHHfff", ancho, alto, len(tabla), 0, W0, N0, PASO) + filas + bytes(cuerpo))
    print(SALIDA, SALIDA.stat().st_size, "bytes", ancho, alto)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    main()
