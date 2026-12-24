# Alturas de los edificios de la Ciudad de Buenos Aires (Tejido urbano, GCBA, CC-BY 2.5 AR) en una grilla de 2,5 m:
#   python -I survey/tejido-urbano.py tejido.zip public/tejido
# https://data.buenosaires.gob.ar/dataset/tejido-urbano . Deja teselas de 512 x 512 (alturas en un byte, comprimidas con deflate) e indice.json.
# Byte: 0 sin edificio; hasta 100, medio metro cada uno; de ahí, 50 m + 1,5 m cada uno.
import sys, zipfile, zlib, json, os
import numpy as np
from PIL import Image, ImageDraw
O, N, E, S = -58.5350, -34.5250, -58.3320, -34.7080
PASO = 2.5
KX, KZ = 111320 * np.cos(np.radians(34.6167)), 111195.0
W, H = int((E - O) * KX / PASO) + 1, int((N - S) * KZ / PASO) + 1
LADO = 512

def main(entra, sale):
    z = zipfile.ZipFile(entra)
    d = z.read("tejido/tejido.dbf"); n = int.from_bytes(d[4:8], "little"); hl = int.from_bytes(d[8:10], "little"); rl = int.from_bytes(d[10:12], "little")
    t = np.frombuffer(d, "S1", n * rl, hl).reshape(n, rl)
    alto = np.array([float(x or 0) for x in t[:, 62:86].copy().view("S24").ravel()])  # borrado 1 + id 10 + smp 50 + consolidad 1
    tipo = t[:, 121:146].copy().view("S25").ravel()
    print("volúmenes", n, "alturas p50 p90 p99 máx", np.percentile(alto, [50, 90, 99, 100]))
    u, c = np.unique(tipo, return_counts=True); print(dict(zip(u, c)))
    x = np.frombuffer(z.read("tejido/tejido.shx"), ">i4", offset=100).reshape(-1, 2)
    p = z.read("tejido/tejido.shp")
    im = Image.new("L", (W, H)); dr = ImageDraw.Draw(im); malos = 0
    for k in np.argsort(alto, kind="stable"):
        h = alto[k]
        if not 1.5 < h < 300: malos += 1; continue
        a = int(x[k, 0]) * 2 + 8
        if int.from_bytes(p[a:a + 4], "little") not in (5, 15): malos += 1; continue
        partes = int.from_bytes(p[a + 36:a + 40], "little"); np_ = int.from_bytes(p[a + 40:a + 44], "little")
        fin = int.from_bytes(p[a + 48:a + 52], "little") if partes > 1 else np_
        q = np.frombuffer(p, "<f8", 2 * fin, a + 44 + 4 * partes).reshape(-1, 2)  # el primer anillo; los patios quedan tapados
        v = np.column_stack(((q[:, 0] - O) * KX / PASO - 0.5, (N - q[:, 1]) * KZ / PASO - 0.5))
        dr.polygon([tuple(e) for e in v], fill=int(round(h * 2)) if h <= 50 else min(255, 100 + int(round((h - 50) / 1.5))))
    g = np.asarray(im); print("descartados", malos, "con edificio", (g > 0).mean())
    os.makedirs(sale, exist_ok=True); lista = []; total = 0
    for j in range(0, H, LADO):
        for i in range(0, W, LADO):
            b = np.zeros((LADO, LADO), np.uint8); r = g[j:j + LADO, i:i + LADO]; b[:r.shape[0], :r.shape[1]] = r
            if not b.any(): continue
            s = zlib.compress(b.tobytes(), 9); total += len(s); lista.append(f"{i // LADO}_{j // LADO}")
            open(f"{sale}/{i // LADO}_{j // LADO}.bin", "wb").write(s)
    json.dump(dict(oeste=O, norte=N, kx=KX, kz=KZ, paso=PASO, lado=LADO, teselas=lista), open(f"{sale}/indice.json", "w"))
    print("teselas", len(lista), "KB", total // 1024)
    m = lambda b: b / 2 if b <= 100 else 50 + (b - 100) * 1.5
    for nombre, la, lo in [("Kavanagh 120", -34.59556, -58.37472), ("Santa Fe y Godoy Cruz", -34.57800, -58.42800), ("Congreso 80", -34.60983, -58.39264), ("Barrio Parque Avellaneda, casas", -34.6480, -58.4790)]:
        a, b = int((lo - O) * KX / PASO), int((N - la) * KZ / PASO); w = g[b - 24:b + 24, a - 24:a + 24]; w = w[w > 0]
        print(nombre, "en 60 m: mediana", m(np.median(w)) if len(w) else None, "p90", m(np.percentile(w, 90)) if len(w) else None, "máx", m(w.max()) if len(w) else None)
main(*sys.argv[1:])
