# Fuentes públicas de elevación y cobertura del suelo para Ruta Sur, con caché en datos/cache/.
#
# Todo lo bajado es dato no confiable: se guarda en su propia carpeta de datos/cache/<fuente>/ y
# sólo se lee como imagen o raster (nunca se ejecuta). Los zip del IGN se abren con zipfile, sólo
# los .img/.ige/.rrd, y con nombres de archivo saneados.
#
# Uso como módulo (desde datos/, con el venv):  from fuentes import ZONAS, grilla, muestrear
import io
import math
import re
import time
import zipfile
from pathlib import Path

import numpy as np
import requests
from PIL import Image

AQUI = Path(__file__).resolve().parent
CACHE = AQUI / "cache"
UA = {"User-Agent": "RutaSur-datos/1.0 (herramienta de pruebas)"}

# Zonas de prueba: centro (lat, lon) y radio en metros. "pampa" es la RN 5 entre Chivilcoy y
# Alberti (llanura, terraplenes de ruta); "quebrada" la RN 9 en Tilcara (Jujuy).
ZONAS = {
    "escobar": (-34.3496, -58.7912, 1500),
    "cordoba": (-31.4167, -64.1833, 1500),
    "mendoza": (-32.8895, -68.8458, 1500),
    "potrerillos": (-32.9590, -69.1960, 1500),
    "bariloche": (-41.1335, -71.3103, 1500),
    "jujuy": (-24.1858, -65.2995, 1500),
    "quebrada": (-23.5770, -65.3960, 1500),
    "pampa": (-35.0250, -60.1260, 1500),
}


def _get(url, path, tries=3, ok404=False):
    """Baja url a path (si no está ya). Devuelve path, o None si el servidor dice 404."""
    path = Path(path)
    if path.exists() and path.stat().st_size > 0:
        return path
    if path.with_suffix(path.suffix + ".404").exists():
        return None
    path.parent.mkdir(parents=True, exist_ok=True)
    for k in range(tries):
        try:
            r = requests.get(url, headers=UA, timeout=120)
            if r.status_code == 404 and ok404:
                path.with_suffix(path.suffix + ".404").write_bytes(b"")
                return None
            r.raise_for_status()
            path.write_bytes(r.content)
            return path
        except requests.RequestException:
            if k == tries - 1:
                raise
            time.sleep(2 + 3 * k)


# ---------------------------------------------------------------- teselas Web Mercator (XYZ)
def lonlat_px(lon, lat, z, size):
    """Píxel global (con el centro del píxel en +0,5) de una tesela XYZ de `size` px."""
    n = 2**z * size
    x = (np.asarray(lon) + 180) / 360 * n
    la = np.radians(np.asarray(lat))
    y = (1 - np.arcsinh(np.tan(la)) / math.pi) / 2 * n
    return x, y


def terrarium(rgb):
    rgb = rgb.astype(np.float64)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768


class Teselas:
    """Mosaico perezoso de teselas XYZ decodificadas a un array 2D."""

    def __init__(self, nombre, url, z, size, decode, ext):
        self.nombre, self.url, self.z, self.size, self.decode, self.ext = nombre, url, z, size, decode, ext
        self.cache = {}

    def tesela(self, x, y):
        k = (x, y)
        if k not in self.cache:
            p = _get(self.url.format(z=self.z, x=x, y=y), CACHE / self.nombre / f"{self.z}-{x}-{y}.{self.ext}", ok404=True)
            self.cache[k] = None if p is None else self.decode(np.array(Image.open(p)))
        return self.cache[k]

    def muestrear(self, lat, lon, cercano=False):
        """Bilineal en (lat, lon) (arrays), o el píxel que lo contiene con cercano=True (clases).
        NaN donde no hay tesela."""
        px, py = lonlat_px(lon, lat, self.z, self.size)
        if cercano:
            px, py = np.floor(px), np.floor(py)
        else:
            px, py = px - 0.5, py - 0.5
        x0, y0 = np.floor(px).astype(np.int64), np.floor(py).astype(np.int64)
        fx, fy = px - x0, py - y0
        out = np.full(px.shape, np.nan)
        S = self.size

        def val(xx, yy):
            tx, ty = xx // S, yy // S
            v = np.full(xx.shape, np.nan)
            for a, b in set(zip(tx.ravel().tolist(), ty.ravel().tolist())):
                t = self.tesela(a, b)
                if t is None:
                    continue
                m = (tx == a) & (ty == b)
                v[m] = t[yy[m] - b * S, xx[m] - a * S]
            return v

        v00, v10, v01, v11 = val(x0, y0), val(x0 + 1, y0), val(x0, y0 + 1), val(x0 + 1, y0 + 1)
        out = (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy
        return out


def fuente_terrarium(z=12):
    """Mapzen Terrain Tiles (Terrarium, AWS). En la Argentina, SRTM. Con CORS."""
    return Teselas("terrarium", "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", z, 256, lambda a: terrarium(a[..., :3]), "png")


def fuente_mapterhorn(z=12):
    """Mapterhorn (Terrarium en WebP sin pérdida, 512 px). En la Argentina, Copernicus GLO-30. Con CORS."""
    return Teselas("mapterhorn", "https://tiles.mapterhorn.com/{z}/{x}/{y}.webp", z, 512, lambda a: terrarium(a[..., :3]), "webp")


# ---------------------------------------------------------------- rasters (COG / .img)
class Raster:
    """Raster en grados (EPSG:4326) leído con rasterio; bilineal por coordenadas de píxel."""

    def __init__(self, nombre, rutas):
        self.nombre, self.rutas = nombre, rutas
        self.datos = []

    def _abrir(self):
        if self.datos:
            return
        import rasterio

        for r in self.rutas:
            with rasterio.open(r) as ds:
                a = ds.read(1).astype(np.float64)
                if ds.nodata is not None:
                    a[a == ds.nodata] = np.nan
                a[a < -1000] = np.nan
                self.datos.append((a, ~ds.transform))

    def muestrear(self, lat, lon):
        self._abrir()
        lat, lon = np.asarray(lat, float), np.asarray(lon, float)
        out = np.full(lat.shape, np.nan)
        for a, inv in self.datos:
            col, fil = inv * (lon, lat)
            col, fil = col - 0.5, fil - 0.5
            c0, f0 = np.floor(col).astype(int), np.floor(fil).astype(int)
            m = (c0 >= 0) & (f0 >= 0) & (c0 < a.shape[1] - 1) & (f0 < a.shape[0] - 1) & np.isnan(out)
            fx, fy = col[m] - c0[m], fil[m] - f0[m]
            cc, ff = c0[m], f0[m]
            out[m] = (a[ff, cc] * (1 - fx) + a[ff, cc + 1] * fx) * (1 - fy) + (a[ff + 1, cc] * (1 - fx) + a[ff + 1, cc + 1] * fx) * fy
        return out


def copernicus_ruta(lat, lon):
    """Hoja de 1° de Copernicus GLO-30 (COG público en AWS, sin CORS)."""
    la, lo = math.floor(lat), math.floor(lon)
    ns = ("S%02d" % -la) if la < 0 else ("N%02d" % la)
    ew = ("W%03d" % -lo) if lo < 0 else ("E%03d" % lo)
    n = f"Copernicus_DSM_COG_10_{ns}_00_{ew}_00_DEM"
    return f"https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif", n


def fuente_copernicus(lat, lon, radio):
    """Recorte de Copernicus GLO-30 bajado por rangos (rasterio /vsicurl/) y guardado como GeoTIFF."""
    import rasterio
    from rasterio.windows import from_bounds

    url, n = copernicus_ruta(lat, lon)
    d = radio / 111320 * 1.3
    e = d / math.cos(math.radians(lat))
    out = CACHE / "copernicus" / f"{n}_{lat:.4f}_{lon:.4f}_{radio}.tif"
    if not out.exists():
        out.parent.mkdir(parents=True, exist_ok=True)
        with rasterio.open("/vsicurl/" + url) as ds:
            w = from_bounds(lon - e, lat - d, lon + e, lat + d, ds.transform)
            a = ds.read(1, window=w)
            prof = ds.profile.copy()
            prof.update(width=a.shape[1], height=a.shape[0], transform=ds.window_transform(w), driver="GTiff", compress="deflate")
            prof.pop("blockxsize", None), prof.pop("blockysize", None), prof.pop("tiled", None)
            with rasterio.open(out, "w", **prof) as o:
                o.write(a, 1)
    return Raster("copernicus", [out])


# ---------------------------------------------------------------- IGN: MDE-Ar
IGN_WMS = "https://wms.ign.gob.ar/geoserver/modelos-digitales-elevaciones/wms"


def ign_hojas(lat, lon, capa="mde_v2_30m"):
    """Hojas del IGN que cubren (lat, lon): [{archivo, link, bbox, nombre}]. capa: mde_v2_30m, mde_5m, mdt_5m…"""
    d = 0.002
    r = requests.get(
        IGN_WMS,
        params=dict(service="WMS", version="1.1.1", request="GetFeatureInfo", layers=capa, query_layers=capa, srs="EPSG:4326",
                    bbox=f"{lon - d},{lat - d},{lon + d},{lat + d}", width=11, height=11, x=5, y=5, info_format="application/json", feature_count=10),
        headers=UA, timeout=60,
    )
    r.raise_for_status()
    out = []
    for f in r.json().get("features", []):
        p = f["properties"]
        m = re.search(r'href="([^"]+)"', p.get("link") or "")
        out.append(dict(archivo=p.get("archivo"), nombre=p.get("nombre"), link=m and m.group(1).replace("&amp;", "&"), bbox=f.get("bbox")))
    return out


def fuente_ign(lat, lon, capa="mde_v2_30m"):
    """Baja (zip) y abre las hojas del MDE del IGN que cubren el punto. None si la descarga no es directa."""
    rutas = []
    for h in ign_hojas(lat, lon, capa):
        base = re.sub(r"[^\w.-]", "_", (h["archivo"] or "hoja").rsplit(".", 1)[0])
        carpeta = CACHE / ("ign-" + capa) / base
        img = next(iter(carpeta.glob("*.img")), None) if carpeta.exists() else None
        if img is None:
            if not h["link"]:
                continue
            r = requests.get(h["link"], headers=UA, timeout=600, allow_redirects=False)
            if r.status_code != 200 or not r.content.startswith(b"PK"):
                # El MDE de 5 m redirige a la página de preguntas frecuentes: hay que pedirlo por correo.
                print(f"  {capa} {h['archivo']}: sin descarga directa ({r.status_code})")
                continue
            carpeta.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(io.BytesIO(r.content)) as z:
                for info in z.infolist():
                    nombre = Path(info.filename).name
                    if not re.fullmatch(r"[\w.-]+\.(img|ige|rrd|aux\.xml|xml)", nombre, re.I):
                        continue
                    (carpeta / nombre).write_bytes(z.read(info))
            img = next(iter(carpeta.glob("*.img")), None)
        if img:
            rutas.append(img)
    return Raster("ign-" + capa, rutas) if rutas else None


# ---------------------------------------------------------------- cobertura del suelo
# ESA WorldCover 2021 v200 (10 m, CC BY 4.0). El COG de AWS no tiene CORS; el tiler de Planetary
# Computer sí, y devuelve la clase cruda en un PNG gris (nearest).
WC_CLASES = {10: "árboles", 20: "arbustos", 30: "pastizal", 40: "cultivo", 50: "construido", 60: "suelo desnudo",
             70: "nieve", 80: "agua", 90: "humedal", 95: "manglar", 100: "musgo"}


def worldcover_item(lat, lon):
    la, lo = math.floor(lat / 3) * 3, math.floor(lon / 3) * 3
    ns = ("S%02d" % -la) if la < 0 else ("N%02d" % la)
    ew = ("W%03d" % -lo) if lo < 0 else ("E%03d" % lo)
    return f"ESA_WorldCover_10m_2021_v200_{ns}{ew}"


def worldcover_url(z, x, y, item, escala=2):
    return (f"https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad/{z}/{x}/{y}@{escala}x"
            f"?collection=esa-worldcover&item={item}&assets=map&format=png")


def fuente_worldcover(lat, lon, z=14):
    item = worldcover_item(lat, lon)
    return Teselas("worldcover", worldcover_url("{z}", "{x}", "{y}", item).replace("%7B", "{").replace("%7D", "}"), z, 512,
                   lambda a: a[..., 0].astype(np.float64) if a.ndim == 3 else a.astype(np.float64), "png")


# ---------------------------------------------------------------- grilla local y OSM
def grilla(lat, lon, radio, paso):
    """Grilla cuadrada en metros alrededor del centro: (x, z, lat, lon) con x al este y z al sur."""
    n = int(2 * radio / paso) + 1
    v = np.linspace(-radio, radio, n)
    x, z = np.meshgrid(v, v)
    la = lat - z / 111320
    lo = lon + x / (111320 * math.cos(math.radians(lat)))
    return x, z, la, lo


def a_metros(lat0, lon0, lat, lon):
    return (np.asarray(lon) - lon0) * 111320 * math.cos(math.radians(lat0)), -(np.asarray(lat) - lat0) * 111320


OFM = None


def ofm_tesela(z, x, y):
    """Tesela vectorial de OpenFreeMap (la misma que usa el juego), decodificada con mapbox_vector_tile."""
    global OFM
    import gzip

    import mapbox_vector_tile

    if OFM is None:
        OFM = requests.get("https://tiles.openfreemap.org/planet", headers=UA, timeout=60).json()["tiles"][0]
    p = _get(OFM.format(z=z, x=x, y=y), CACHE / "ofm" / f"{z}-{x}-{y}.pbf", ok404=True)
    if p is None:
        return {}
    b = p.read_bytes()
    if b[:2] == b"\x1f\x8b":
        b = gzip.decompress(b)
    return mapbox_vector_tile.decode(b, default_options={"y_coord_down": True})


def ofm_lineas(lat, lon, radio, capa="transportation", clases=("motorway", "trunk", "primary", "secondary", "tertiary")):
    """Líneas de una capa de OpenFreeMap z14 alrededor del punto: [{clase, brunnel, props, puntos[(lat, lon)]}]."""
    z = 14
    d = radio / 111320
    e = d / math.cos(math.radians(lat))
    x0, y0 = lonlat_px(lon - e, lat + d, z, 1)
    x1, y1 = lonlat_px(lon + e, lat - d, z, 1)
    out = []
    for tx in range(int(x0), int(x1) + 1):
        for ty in range(int(y0), int(y1) + 1):
            L = ofm_tesela(z, tx, ty).get(capa)
            if not L:
                continue
            ext = L.get("extent", 4096)
            for f in L["features"]:
                p = f["properties"]
                if clases and p.get("class") not in clases:
                    continue
                g = f["geometry"]
                lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
                for ln in lines:
                    pts = []
                    for u, v in ln:
                        gx, gy = (tx + u / ext) / 2**z, (ty + v / ext) / 2**z
                        lo = gx * 360 - 180
                        la = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * gy))))
                        pts.append((la, lo))
                    out.append(dict(clase=p.get("class"), brunnel=p.get("brunnel"), props=p, puntos=pts))
    return out


def osm_calles(lat, lon, radio, clases="motorway|trunk|primary|secondary|tertiary"):
    """Caminos de OSM (Overpass) alrededor del punto: [{id, highway, ref, name, puntos[(lat, lon)], bridge, tunnel, embankment, cutting}]."""
    d = radio / 111320
    e = d / math.cos(math.radians(lat))
    bbox = f"{lat - d},{lon - e},{lat + d},{lon + e}"
    out = CACHE / "osm" / f"calles_{lat:.4f}_{lon:.4f}_{radio}_{abs(hash(clases)) % 9999}.json"
    if not out.exists():
        q = f'[out:json][timeout:60];way["highway"~"^({clases})(_link)?$"]({bbox});out geom tags;'
        out.parent.mkdir(parents=True, exist_ok=True)
        for k in range(3):
            try:
                r = requests.post("https://overpass-api.de/api/interpreter", data={"data": q}, headers=UA, timeout=180)
                r.raise_for_status()
                out.write_bytes(r.content)
                break
            except requests.RequestException:
                if k == 2:
                    raise
                time.sleep(10)
    import json

    d = json.loads(out.read_text(encoding="utf8"))
    calles = []
    for w in d.get("elements", []):
        t = w.get("tags", {})
        calles.append(dict(id=w["id"], highway=t.get("highway"), ref=t.get("ref"), name=t.get("name"),
                           puntos=[(g["lat"], g["lon"]) for g in w.get("geometry", [])],
                           bridge=t.get("bridge") not in (None, "no"), tunnel=t.get("tunnel") not in (None, "no"),
                           embankment=t.get("embankment") == "yes", cutting=t.get("cutting") == "yes"))
    return calles
