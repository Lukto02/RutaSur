# GIF y tira de las capturas de costado de manejo-web.mjs (tira-NOMBRE-NN-lado.jpg):
#   python survey/gif-manejo.py [carpeta=survey/cache/manejo] [nombres=frena,mano,choque,lomo20,lomo50]
# Deja NOMBRE.gif (640 de ancho, 0,15 s por cuadro) y tira-NOMBRE.jpg (hasta seis cuadros en fila).
import glob
import os
import sys

from PIL import Image

d = sys.argv[1] if len(sys.argv) > 1 else "survey/cache/manejo"
names = (sys.argv[2] if len(sys.argv) > 2 else "frena,mano,choque,lomo20,lomo50").split(",")
for name in names:
    files = sorted(glob.glob(os.path.join(d, f"tira-{name}-[0-9][0-9]-lado.jpg")))
    if not files:
        print(name, "sin cuadros")
        continue
    frames = []
    for f in files:
        im = Image.open(f).convert("RGB")
        im = im.resize((640, round(im.height * 640 / im.width)))
        frames.append(im.quantize(colors=128, method=Image.Quantize.MEDIANCUT))
    out = os.path.join(d, name + ".gif")
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=150, loop=0)
    pick = files[:: max(1, len(files) // 6)][:6]
    ims = [Image.open(f).convert("RGB") for f in pick]
    ims = [im.resize((320, round(im.height * 320 / im.width))) for im in ims]
    strip = Image.new("RGB", (320 * len(ims), ims[0].height))
    for i, im in enumerate(ims):
        strip.paste(im, (320 * i, 0))
    strip.save(os.path.join(d, f"tira-{name}.jpg"), quality=85)
    print(name, len(files), "cuadros ->", out, os.path.getsize(out) // 1024, "KB")
