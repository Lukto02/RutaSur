"""Fotos de calle de KartaView (CC BY-SA 4.0, sólo para mirar) alrededor de un punto. La API busca hasta 500 m: se prueba una grilla de 3 x 3 a 900 m.
python survey/kartaview.py [carpeta] nombre,lat,lon ..."""
import sys, json, os, urllib.request, concurrent.futures as cf
UA = {"User-Agent": "map-check/1.0"}
def pide(u):
    return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=20).read()
def busca(q):
    n, la, lo = q
    try:
        return n, json.loads(pide(f"https://api.kartaview.org/2.0/photo/?lat={la:.5f}&lng={lo:.5f}&radius=500&itemsPerPage=20")).get("result", {}).get("data") or []
    except Exception as e:
        return n, str(e)[:90]
if __name__ == "__main__":
    pts = [a.split(",") for a in sys.argv[1:] if a.count(",") == 2]; car = next((a for a in sys.argv[1:] if a.count(",") != 2), None)
    tareas = [(n, float(a) + i * .008, float(o) + j * .009) for n, a, o in pts for i in (-1, 0, 1) for j in (-1, 0, 1)]
    hay = {n: [] for n, _, _ in pts}; mal = {}
    with cf.ThreadPoolExecutor(5) as ex:
        for n, r in ex.map(busca, tareas):
            if isinstance(r, str): mal[n] = r
            else: hay[n] += r
    for n, r in hay.items():
        print(n, len(r), mal.get(n, ""), [(p.get("lat"), p.get("lng"), p.get("heading"), (p.get("shotDate") or "")[:10]) for p in r[:1]])
        if car and r:
            os.makedirs(car, exist_ok=True); u = r[0].get("fileurlLTh") or r[0].get("fileurlProc") or r[0].get("fileurl")
            if u: open(f"{car}/{n}.jpg", "wb").write(pide(u))
