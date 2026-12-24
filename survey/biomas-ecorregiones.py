# Mapa de biomas de la Argentina para Ruta Sur (biomes.js): rasteriza las ecorregiones de RESOLVE
# 2017 (Dinerstein et al. 2017, "An Ecoregion-Based Approach to Protecting Half the Terrestrial
# Realm", CC BY 4.0; la actualización de las ecorregiones terrestres de WWF de Olson et al. 2001) a una
# grilla de 0,025° (~2,5 km) y la guarda comprimida por corridas en public/biomas/ecorregiones.bin.
#
# Cada ecorregión de RESOLVE se lleva a uno de los biomas del juego (BIOMAS, abajo; los mismos ids
# que biomes.js), más el bit de costa atlántica (64): celda de tierra a menos de ~4 km del mar abierto
# (al sur de Punta Rasa: la costa del Río de la Plata no tiene médanos).
#
# Uso (con el venv de datos/):
#   1. bajar https://storage.googleapis.com/teow2016/Ecoregions2017.zip a survey/cache/ecorregiones/
#      (149 MB; es dato no confiable: sólo se leen el .shp y el .dbf como bytes, no se ejecuta nada)
#   2. datos\.venv\Scripts\python.exe -I -X utf8 survey\biomas-ecorregiones.py
#
# Formato del .bin (little endian): "BIO1", ancho y alto (uint16), lon0 y lat0 de la esquina
# noroeste y paso en grados (float32), y después pares (valor uint8, corrida uint8) por filas de
# norte a sur.
import struct
import sys
import zipfile
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
ZIP = AQUI / "cache" / "ecorregiones" / "Ecoregions2017.zip"
SALIDA = AQUI.parent / "public" / "biomas" / "ecorregiones.bin"
W0, E0, N0, S0 = -74.0, -53.0, -21.0, -56.0
PASO = 0.025

# Ids de biomes.js.
PAMPA, ESPINAL, MONTE, ESTEPA, BOSQUE, CHACO_SECO, CHACO_HUMEDO, YUNGAS, SELVA, DELTA, IBERA, PUNA, ALTOS_ANDES, CAMPOS = range(1, 15)
COSTA = 64
BIOMAS = {
    "Humid Pampas": PAMPA,
    "Espinal": ESPINAL,
    "Low Monte": MONTE,
    "High Monte": MONTE,
    "Patagonian steppe": ESTEPA,
    "Patagonian grasslands": ESTEPA,
    "Valdivian temperate forests": BOSQUE,
    "Magellanic subpolar forests": BOSQUE,
    "Dry Chaco": CHACO_SECO,
    "Humid Chaco": CHACO_HUMEDO,
    "Southern Andean Yungas": YUNGAS,
    "Bolivian montane dry forests": YUNGAS,
    "Alto Paraná Atlantic forests": SELVA,
    "Araucaria moist forests": SELVA,
    "Paraná flooded savanna": DELTA,
    "Southern Cone Mesopotamian savanna": IBERA,
    "Uruguayan savanna": CAMPOS,
    "Central Andean dry puna": PUNA,
    "Central Andean puna": PUNA,
    "Southern Andean steppe": ALTOS_ANDES,
    "Rock and Ice": ALTOS_ANDES,
    "Chilean Matorral": ALTOS_ANDES,
    "Atacama desert": PUNA,
    "Sechura desert": PUNA,
    "Central Andean wet puna": PUNA,
    "Chiquitano dry forests": CHACO_SECO,
    "Pantanal": CHACO_HUMEDO,
    "Cerrado": CHACO_HUMEDO,
    "Beni savanna": CHACO_HUMEDO,
}


def leer_dbf(b):
    n, cab, reg = struct.unpack("<IHH", b[4:12])
    campos, p = [], 32
    while b[p] != 0x0D:
        nombre = b[p : p + 11].split(b"\0")[0].decode("latin-1")
        campos.append((nombre, b[p + 16]))
        p += 32
    filas = []
    for k in range(n):
        o = cab + k * reg + 1
        fila = {}
        for nombre, largo in campos:
            crudo = b[o : o + largo]
            # El .dbf viene en latin-1 ("Alto Paraná"): en utf8 la "á" salía rota y no se reconocía.
            try:
                fila[nombre] = crudo.decode("utf8").strip()
            except UnicodeDecodeError:
                fila[nombre] = crudo.decode("latin-1").strip()
            o += largo
        filas.append(fila)
    return filas


def leer_shp(b, bbox):
    """Polígonos (lista de anillos [(lon, lat)]) por registro; None si no toca bbox."""
    out, p = [], 100
    W, S, E, N = bbox
    while p < len(b):
        _, largo = struct.unpack(">II", b[p : p + 8])
        c = p + 8
        tipo = struct.unpack("<i", b[c : c + 4])[0]
        p = c + largo * 2
        if tipo != 5:
            out.append(None)
            continue
        x0, y0, x1, y1 = struct.unpack("<4d", b[c + 4 : c + 36])
        if x1 < W or x0 > E or y1 < S or y0 > N:
            out.append(None)
            continue
        npartes, npuntos = struct.unpack("<ii", b[c + 36 : c + 44])
        partes = list(struct.unpack(f"<{npartes}i", b[c + 44 : c + 44 + 4 * npartes]))
        q = c + 44 + 4 * npartes
        pts = np.frombuffer(b[q : q + 16 * npuntos], dtype="<f8").reshape(-1, 2)
        partes.append(npuntos)
        out.append([pts[partes[k] : partes[k + 1]] for k in range(npartes)])
    return out


def main():
    from rasterio import features
    from rasterio.transform import from_origin
    from scipy import ndimage

    # El .shp (243 MB) se saca del zip una sola vez; leerlo del zip en cada corrida tardaba.
    carpeta = ZIP.parent
    if not (carpeta / "Ecoregions2017.shp").exists():
        if not ZIP.exists():
            sys.exit(f"falta {ZIP}")
        with zipfile.ZipFile(ZIP) as z:
            for n in ("Ecoregions2017.shp", "Ecoregions2017.dbf"):
                (carpeta / n).write_bytes(z.read(n))
    dbf = leer_dbf((carpeta / "Ecoregions2017.dbf").read_bytes())
    shp = leer_shp((carpeta / "Ecoregions2017.shp").read_bytes(), (W0 - 1, S0 - 1, E0 + 1, N0 + 1))
    ancho, alto = round((E0 - W0) / PASO), round((N0 - S0) / PASO)
    tr = from_origin(W0, N0, PASO, PASO)
    formas, vistas = [], {}
    for fila, anillos in zip(dbf, shp):
        if anillos is None:
            continue
        nombre = fila.get("ECO_NAME", "")
        valor = BIOMAS.get(nombre)
        vistas[nombre] = valor
        if not valor:
            continue
        # Los anillos tal cual en un solo polígono: GDAL rellena par-impar, así que los huecos quedan
        # huecos sin buscar a qué exterior pertenece cada uno (con shapely no terminaba en 11 minutos).
        rings = [a.tolist() for a in anillos if len(a) >= 4]
        if rings:
            formas.append(({"type": "Polygon", "coordinates": rings}, valor))
    grilla = features.rasterize(formas, out_shape=(alto, ancho), transform=tr, fill=0, dtype="uint8")
    # Mar abierto: lo que no es ninguna ecorregión y toca el borde este o sur de la grilla.
    mar = grilla == 0
    etiquetas, _ = ndimage.label(mar)
    borde = set(np.unique(np.concatenate([etiquetas[:, -1], etiquetas[-1, :]]))) - {0}
    oceano = np.isin(etiquetas, list(borde))
    # Huecos chicos sin ecorregión (lagos, bordes): el bioma de la celda vecina más cercana.
    if (mar & ~oceano).any():
        idx = ndimage.distance_transform_edt(mar, return_distances=False, return_indices=True)
        relleno = grilla[idx[0], idx[1]]
        grilla = np.where(mar & ~oceano, relleno, grilla)
    cerca = ndimage.distance_transform_edt(~oceano) * PASO * 111 < 4.2
    lat = N0 - (np.arange(alto) + 0.5) * PASO
    atlantico = (lat < -36.25)[:, None]
    costa = cerca & ~oceano & (grilla > 0) & atlantico
    grilla = grilla | np.where(costa, COSTA, 0).astype(np.uint8)
    # Corridas por filas.
    cuerpo = bytearray()
    for fila in grilla:
        v, n = int(fila[0]), 0
        for x in fila.tolist():
            if x == v and n < 255:
                n += 1
            else:
                cuerpo += bytes((v, n))
                v, n = x, 1
        cuerpo += bytes((v, n))
    SALIDA.parent.mkdir(parents=True, exist_ok=True)
    SALIDA.write_bytes(b"BIO1" + struct.pack("<HHfff", ancho, alto, W0, N0, PASO) + bytes(cuerpo))
    print(f"{SALIDA}: {ancho}x{alto}, {len(cuerpo) + 20} bytes")
    for nombre, valor in sorted(vistas.items(), key=lambda kv: str(kv[1])):
        print(f"  {valor}\t{nombre}")
    cuenta = np.bincount((grilla & 63).ravel(), minlength=16)
    print("celdas por bioma:", {k: int(c) for k, c in enumerate(cuenta) if c}, "costa:", int(costa.sum()))
    # Vista para revisar (no va al juego).
    try:
        from PIL import Image

        pal = np.array([[30, 60, 120], [120, 170, 60], [170, 160, 80], [190, 150, 90], [200, 190, 150], [30, 90, 50], [150, 130, 60],
                        [80, 130, 60], [40, 110, 50], [20, 80, 30], [90, 170, 170], [70, 150, 120], [190, 120, 80], [230, 230, 230],
                        [130, 190, 110], [0, 0, 0]], dtype=np.uint8)
        img = pal[np.minimum(grilla & 63, 15)]
        img[(grilla & COSTA) > 0] = [255, 220, 120]
        Image.fromarray(img).save(AQUI / "cache" / "ecorregiones" / "vista.png")
    except Exception as e:  # noqa: BLE001
        print("sin vista:", e)


if __name__ == "__main__":
    main()
