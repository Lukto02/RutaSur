"""Fotos reales de la calle (Panoramax, 360) cerca de un punto, recortadas hacia los lados o adelante, para mirar frentes. No entra nada al juego.
  python survey/fotos-calle.py salida.jpg nombre,lat,lon[,lados] ...     lados: i (izquierda), d (derecha), f (adelante); por defecto "id"
Una fila por punto; con RADIO=0.004 (grados) busca más lejos. Pide Pillow y numpy."""
import sys, os, io, json, math, urllib.request
import numpy as np
from PIL import Image, ImageDraw
R = float(os.environ.get("RADIO", "0.003")); W, H = 640, 400
def baja(u): return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "map-check/1.0"}), timeout=40).read()
def recorte(im, rumbo, cabeceo=8, fov=80):
    f = W / 2 / math.tan(math.radians(fov / 2)); x, y = np.meshgrid(np.arange(W) - W / 2, H / 2 - np.arange(H)); p = math.radians(cabeceo)
    d = np.stack([x, y * math.cos(p) + f * math.sin(p), f * math.cos(p) - y * math.sin(p)], -1); d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    lon = np.arctan2(d[..., 0], d[..., 2]) + math.radians(rumbo); lat = np.arcsin(d[..., 1]); h, w = im.shape[:2]
    return im[np.clip(((0.5 - lat / math.pi) * h).astype(int), 0, h - 1), ((lon / (2 * math.pi) + 0.5) % 1 * w).astype(int) % w]
filas = []
for q in sys.argv[2:]:
    n, la, lo, *r = q.split(","); la, lo = float(la), float(lo); lados = r[0] if r else "id"
    try:
        fs = json.loads(baja(f"https://api.panoramax.xyz/api/search?limit=100&bbox={lo-R},{la-R},{lo+R},{la+R}"))["features"]
        fs = [f for f in fs if (f["properties"].get("pers:interior_orientation") or {}).get("field_of_view") == 360]
        if not fs: print(n, "sin fotos"); continue
        f = min(fs, key=lambda f: math.hypot(f["geometry"]["coordinates"][0] - lo, f["geometry"]["coordinates"][1] - la)); o, a = f["geometry"]["coordinates"][:2]
        A = f["assets"]; im = np.asarray(Image.open(io.BytesIO(baja((A.get("sd") or A["hd"])["href"]))).convert("RGB"))
        fila = [Image.fromarray(recorte(im, {"i": -90, "d": 90, "f": 0}[c])) for c in lados]; ImageDraw.Draw(fila[0]).text((6, 6), f"{n} {a:.5f},{o:.5f} rumbo {f['properties'].get('view:azimuth')}", fill="yellow")
        filas.append(fila); print(n, f"{a:.6f},{o:.6f}", f["properties"].get("view:azimuth"))
    except Exception as e: print(n, "ERROR", str(e)[:120])
if filas:
    s = Image.new("RGB", (W * max(map(len, filas)), H * len(filas)))
    for j, fila in enumerate(filas):
        for i, im in enumerate(fila): s.paste(im, (i * W, j * H))
    s.save(sys.argv[1], quality=86)
