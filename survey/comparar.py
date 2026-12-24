# Recorte en perspectiva de una panorámica 360 (equirectangular) para compararla con la escena del
# juego. Uso: python comparar.py pano.jpg azimut_pano rumbo fov_vertical ancho alto salida.jpg [juego.jpg]
# azimut_pano: rumbo (grados desde el norte) del centro de la panorámica. rumbo: hacia dónde mirar.
# Si se pasa la captura del juego, arma la imagen lado a lado (foto arriba, juego abajo).
import sys

import numpy as np
from PIL import Image, ImageDraw


def view(pano, center, heading, fov, w, h, pitch=0.0):
    src = np.asarray(pano.convert("RGB"), dtype=np.uint8)
    H, W = src.shape[:2]
    f = (h / 2) / np.tan(np.radians(fov) / 2)
    u, v = np.meshgrid(np.arange(w) - w / 2 + 0.5, np.arange(h) - h / 2 + 0.5)
    # Rayo de la cámara: x a la derecha, y arriba, z adelante; con cabeceo (pitch) hacia abajo.
    x, y, z = u, -v, np.full_like(u, f)
    p = np.radians(pitch)
    y, z = y * np.cos(p) + z * np.sin(p), -y * np.sin(p) + z * np.cos(p)
    yaw = np.arctan2(x, z) + np.radians(heading - center)
    lat = np.arctan2(y, np.hypot(x, z))
    col = ((yaw / (2 * np.pi) + 0.5) % 1.0) * W
    row = (0.5 - lat / np.pi) * H
    col = np.clip(col.astype(int), 0, W - 1)
    row = np.clip(row.astype(int), 0, H - 1)
    return Image.fromarray(src[row, col])


if __name__ == "__main__":
    pano, center, heading, fov, w, h, out = sys.argv[1:8]
    img = view(Image.open(pano), float(center), float(heading), float(fov), int(w), int(h))
    if len(sys.argv) > 8:
        game = Image.open(sys.argv[8]).convert("RGB").resize((int(w), int(h)))
        both = Image.new("RGB", (int(w), int(h) * 2 + 4), "white")
        both.paste(img, (0, 0))
        both.paste(game, (0, int(h) + 4))
        d = ImageDraw.Draw(both)
        d.text((10, 10), "FOTO (Panoramax)", fill="yellow")
        d.text((10, int(h) + 14), "JUEGO", fill="yellow")
        img = both
    img.save(out, quality=90)
