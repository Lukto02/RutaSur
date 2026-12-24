"""Color medio (RGB) de asfalto, costado y cielo en los pares foto/juego de comparar-lote.mjs.   python survey/colores-par.py carpeta"""
import sys, glob, numpy as np
from PIL import Image
Z = {"asfalto": (0.40, 0.66, 0.50, 0.74), "costado": (0.86, 0.60, 0.99, 0.70), "cielo alto": (0.3, 0.02, 0.7, 0.12), "cielo bajo": (0.3, 0.36, 0.7, 0.42)}
T = {}
for f in sorted(glob.glob(sys.argv[1] + "/s*_?.jpg")):
    im = np.asarray(Image.open(f).convert("RGB")).astype(float); H = im.shape[0] // 2
    for k, (a, b, c, d) in Z.items():
        v = [np.median(p[int(b*H):int(d*H), int(a*p.shape[1]):int(c*p.shape[1])].reshape(-1, 3), axis=0) for p in (im[:H], im[H:2*H])]
        T.setdefault(k, []).append(v); print(f[-8:-4], k.ljust(11), "foto", v[0].astype(int), "juego", v[1].astype(int))
print(); [print(k.ljust(11), "mediana foto", np.median([x[0] for x in v], axis=0).astype(int), "juego", np.median([x[1] for x in v], axis=0).astype(int)) for k, v in T.items()]
