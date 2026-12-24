# Promedio sRGB de recuadros de una imagen (para comparar foto y juego en la misma zona).
#   python -I survey/medir.py imagen.jpg x0,y0,x1,y1 [x0,y0,x1,y1 ...]
# Las coordenadas van en fracciones (0-1) del ancho y el alto.
import sys
from PIL import Image

img = Image.open(sys.argv[1]).convert("RGB")
W, H = img.size
for box in sys.argv[2:]:
    x0, y0, x1, y1 = (float(v) for v in box.split(","))
    crop = img.crop((int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H)))
    px = list(crop.getdata())
    n = len(px)
    mean = [sum(p[i] for p in px) / n for i in range(3)]
    print(box, " ".join(f"{v:5.1f}" for v in mean))
