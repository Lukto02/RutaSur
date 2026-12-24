# Lee un .hdr (RGBE) y guarda un recorte ampliado: python survey/leer-hdr.py cielo.hdr salida.jpg u0 v0 u1 v1
import sys, numpy as np
from PIL import Image
f, out, *c = sys.argv[1:]
d = open(f, "rb").read(); i = d.index(b"\n\n") + 2; j = d.index(b"\n", i); _, H, _, W = d[i:j].split(); H, W = int(H), int(W); p = j + 1
a = np.zeros((H, W, 4), np.uint8)
for y in range(H):
    p += 4
    for k in range(4):
        x = 0
        while x < W:
            n = d[p]; p += 1
            if n > 128: a[y, x:x + n - 128, k] = d[p]; p += 1; x += n - 128
            else: a[y, x:x + n, k] = np.frombuffer(d[p:p + n], np.uint8); p += n; x += n
rgb = a[..., :3] * np.exp2(a[..., 3:4].astype(float) - 136)
print("tamaño", W, H)
u0, v0, u1, v1 = map(float, c)
r = rgb[int(v0 * H):int(v1 * H), int(u0 * W):int(u1 * W)]
m = np.clip((r / np.percentile(r, 99)) ** (1 / 2.2), 0, 1)
im = Image.fromarray((m * 255).astype(np.uint8)); s = max(1, 1100 // im.width); im.resize((im.width * s, im.height * s), Image.NEAREST).save(out)
