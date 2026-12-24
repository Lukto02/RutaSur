"""Fotos de Wikimedia Commons con coordenadas cerca de un punto, con palabras de calle o ruta: python survey/commons-cerca.py carpeta nombre,lat,lon ..."""
import sys, json, os, re, urllib.request, urllib.parse, concurrent.futures as cf
UA = {"User-Agent": "map-check/1.0"}
def pide(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=25).read()
def busca(q):
    n, la, lo = q.split(",")
    u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(dict(action="query", format="json", generator="geosearch", ggscoord=f"{la}|{lo}", ggsradius=9000, ggslimit=300, ggsnamespace=6, prop="imageinfo|coordinates", iiprop="url", iiurlwidth=1000, colimit=300))
    try: return n, list(json.loads(pide(u)).get("query", {}).get("pages", {}).values())
    except Exception as e: return n, str(e)[:90]
if __name__ == "__main__":
    car = sys.argv[1]; os.makedirs(car, exist_ok=True); bien = re.compile(r"calle|ruta|avenida|camino|street|road|\bRN\b|\bRP\b|cuesta|esquina", re.I)
    with cf.ThreadPoolExecutor(3) as ex:
        for n, r in ex.map(busca, sys.argv[2:]):
            if isinstance(r, str): print(n, "error", r); continue
            b = [p for p in r if bien.search(p["title"]) and p.get("coordinates") and p.get("imageinfo") and re.search(r"\.jpe?g$", p["title"], re.I)]
            print(n, len(r), "de calle:", len(b))
            for k, p in enumerate(b[:3]):
                c = p["coordinates"][0]; print("   ", p["title"][5:70], c["lat"], c["lon"])
                try: open(f"{car}/{n}{k}.jpg", "wb").write(pide(p["imageinfo"][0].get("thumburl") or p["imageinfo"][0]["url"]))
                except Exception as e: print("     no bajó", str(e)[:60])
