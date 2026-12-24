# Umbrales del detector de copas de ortho.worker.js sobre una imagen cruda (sin máscaras de casas):
# python umbrales.py imagen.jpg [salida.png]
import sys
import numpy as np
from PIL import Image

im = Image.open(sys.argv[1]).convert("RGB")
a = np.asarray(im).astype(np.float32)
H = a.shape[0] // 2
a = a[: 2 * H, : 2 * H].reshape(H, 2, H, 2, 3).mean((1, 3))
r, g, b = a[..., 0], a[..., 1], a[..., 2]
lum = 0.299 * r + 0.587 * g + 0.114 * b
exg = 2 * g - r - b
pad = np.pad(lum, 1, mode="edge")
win = np.stack([pad[1 + v : 1 + v + H, 1 + u : 1 + u + H] for v in (-1, 0, 1) for u in (-1, 0, 1)])
sd = win.std(0)
green = exg > 10 + lum * 0.05
print("verde %.1f %%" % (100 * green.mean()))
smooth = green & (sd < 4)
grass = np.median(lum[smooth]) if smooth.sum() >= 50 else 100
gsd = np.median(sd[green]) if green.sum() >= 50 else 4
dark = min(62, grass * 0.75)
tex = max(6.5, gsd * 1.4, grass * 0.09)
print("pasto liso: %d px, brillo mediano %.1f; sd mediana del verde %.1f" % (smooth.sum(), grass, gsd))
print("oscuro < %.1f, textura > %.1f, tope de brillo textura %.1f" % (dark, tex, max(grass * 0.95, 58)))
ok = green & (lum <= 150) & (lum >= 8)
textured = (sd > tex) & (lum < max(grass * 0.95, 58))
canopy = ok & (textured | (lum < dark))
print("copa %.1f %%" % (100 * canopy.mean()))
# Cómo es lo verde: brillo y textura por percentiles
for q in (10, 25, 50, 75, 90):
    print("  p%d: brillo %.0f  sd %.1f  exg %.0f" % (q, np.percentile(lum[green], q), np.percentile(sd[green], q), np.percentile(exg[green], q)))
if len(sys.argv) > 2:
    out = (np.asarray(im.resize((H, H))).astype(np.float32) * 0.5).astype(np.uint8)
    out[canopy] = [255, 40, 40]
    out[green & ~canopy] = [40, 220, 255]
    Image.fromarray(out).save(sys.argv[2])

# Variante: referencia del pasto no confiable (poco pasto liso) -> textura absoluta y tope 120.
reliable = smooth.sum() > 0.02 * H * H
if not reliable:
    canopy2 = ok & (((sd > 6.5) & (lum < 120)) | (lum < dark))
else:
    canopy2 = canopy
print("referencia confiable:", bool(reliable), "copa variante %.1f %%" % (100 * canopy2.mean()))
if len(sys.argv) > 3:
    out = (np.asarray(im.resize((H, H))).astype(np.float32) * 0.5).astype(np.uint8)
    out[canopy2] = [255, 40, 40]
    out[green & ~canopy2] = [40, 220, 255]
    Image.fromarray(out).save(sys.argv[3])
