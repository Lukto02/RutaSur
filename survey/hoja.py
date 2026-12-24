# Junta capturas en una hoja: python survey/hoja.py salida.jpg columnas a.jpg b.jpg ...
import sys
from PIL import Image
out, n, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f).convert("RGB") for f in files]
w = 1640 // n; h = w * ims[0].height // ims[0].width
o = Image.new("RGB", (n * w, -(-len(ims) // n) * h))
for i, im in enumerate(ims): o.paste(im.resize((w - 3, h - 3)), (i % n * w, i // n * h))
o.save(out, quality=88)
