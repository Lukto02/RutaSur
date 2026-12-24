"""Baja a public/mapa los cuadros del satélite (Sentinel-2 cloudless 2020, EOX, CC BY-NC-SA 4.0) de todo el país en zoom 6 a 8: la pantalla de
carga los muestra sin esperar a la red. Los rangos son los de DE_CASA (swoop.worker.js). No vuelve a bajar los que ya están."""
import os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "mapa")
RANGOS = {6: (18, 22, 35, 44), 7: (37, 45, 71, 88), 8: (75, 90, 143, 175)}
U = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/%d/%d/%d.jpg"


def baja(t):
    z, x, y = t
    f = os.path.join(D, "%d-%d-%d.jpg" % t)
    if os.path.exists(f):
        return 0
    for k in range(4):
        try:
            q = urllib.request.Request(U % (z, y, x), headers={"User-Agent": "Mozilla/5.0"})
            b = urllib.request.urlopen(q, timeout=20).read()
            assert b[:2] == b"\xff\xd8"
            open(f, "wb").write(b)
            return len(b)
        except Exception as e:
            err = e
            time.sleep(1 + k)
    print("falló", t, err)
    return 0


l = [(z, x, y) for z, (a, b, c, d) in RANGOS.items() for x in range(a, b + 1) for y in range(c, d + 1)]
with ThreadPoolExecutor(5) as e:
    r = list(e.map(baja, l))
print(len(l), "cuadros,", sum(1 for x in r if x), "nuevos,", sum(r) // 1024, "KB")
