# Color de las fotos contra el juego en los pares de survey/comparar.mjs (la foto arriba, el juego abajo):
#   python survey/color-fotos.py survey/cache/t11/f-*.jpg
# Por par y en promedio: croma (Lab) mediana y percentil 90, luminosidad p5/p50/p95, y lo mismo sólo de lo
# naranja (ladrillo, teja) y de lo verde (hojas, pasto). Mira el 70 % del medio: sin cielo ni el capó.
import sys, glob, numpy as np
from PIL import Image
def lab(im):
    a = np.asarray(im.convert("RGB"), float) / 255
    a = np.where(a > .04045, ((a + .055) / 1.055) ** 2.4, a / 12.92)
    x = a @ np.array([[.4124,.2126,.0193],[.3576,.7152,.1192],[.1805,.0722,.9505]]) / [.9505, 1, 1.089]
    f = np.where(x > .008856, np.cbrt(x), 7.787 * x + 16 / 116)
    return 116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])
def medir(im):
    w, h = im.size
    L, a, b = lab(im.crop((0, int(h * .2), w, int(h * .85))).resize((400, 190)))
    C, H = np.hypot(a, b), np.degrees(np.arctan2(b, a)) % 360
    nar, ver = (H > 25) & (H < 65) & (C > 14), (H > 95) & (H < 165) & (C > 10)
    m = lambda s: np.median(C[s]) if s.mean() > .01 else np.nan
    return [np.median(C), np.percentile(C, 90), *np.percentile(L, [5, 50, 95]), m(nar), 100 * nar.mean(), m(ver), 100 * ver.mean(),
            np.median(H[ver]) if ver.mean() > .01 else np.nan]
F, J = [], []
for p in [q for a in sys.argv[1:] for q in glob.glob(a)]:
    if p.endswith(("-juego.jpg", "-pano.jpg")): continue
    im = Image.open(p); w, h = im.size
    if h < 1.05 * w: continue  # no es un par
    f, j = medir(im.crop((0, 0, w, h // 2))), medir(im.crop((0, h // 2, w, h)))
    F.append(f); J.append(j)
    if len(F) <= 8: print(p.split("\\")[-1].split("/")[-1]); print("  foto ", *(f"{v:6.1f}" for v in f)); print("  juego", *(f"{v:6.1f}" for v in j))
print(f"{len(F)} pares ·  C50  C90   L5   L50   L95  Cnaranja %  Cverde %  tono-verde")
print("  foto ", *(f"{v:6.1f}" for v in np.nanmedian(F, 0))); print("  juego", *(f"{v:6.1f}" for v in np.nanmedian(J, 0)))
