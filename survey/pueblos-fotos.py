# Fotos de referencia de Wikimedia Commons para mirar proporciones y colores (no entran al juego).
#   python survey/pueblos-fotos.py carpeta "búsqueda" ["búsqueda" ...]      → carpeta/<n>-<k>.jpg y una hoja por corrida
import io, json, sys, time, urllib.error, urllib.parse, urllib.request
from PIL import Image, ImageDraw
UA = {"User-Agent": "reference-photo-fetch/1.0 (generic script)"}
def get(u):
    # De a una y con pausa: Wikimedia contesta 429 a los pedidos en paralelo. Si lo pide, se espera lo que diga; a la segunda, se deja.
    time.sleep(1.5)
    for vuelta in range(2):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=25).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or vuelta:
                raise
            time.sleep(min(300, int(e.headers.get("Retry-After") or 60)))
dst, *busquedas = sys.argv[1:]
hoja = Image.new("RGB", (4 * 380, 300 * len(busquedas)), "white")
d = ImageDraw.Draw(hoja)
for n, b in enumerate(busquedas):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "generator": "search", "gsrsearch": b + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": 4, "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 500})
    try:
        ps = sorted(json.loads(get("https://commons.wikimedia.org/w/api.php?" + q)).get("query", {}).get("pages", {}).values(), key=lambda p: p["index"])
    except Exception as e:
        print(b, e); continue
    for k, p in enumerate(ps):
        i = p["imageinfo"][0]
        try:
            im = Image.open(io.BytesIO(get(i["thumburl"]))).convert("RGB")
        except Exception as e:
            print(p["title"], e); continue
        im.thumbnail((376, 276))
        hoja.paste(im, (k * 380, n * 300))
        d.text((k * 380 + 2, n * 300 + 280), p["title"][5:65].encode("latin1", "replace").decode("latin1"), fill="black")
        print(n, k, p["title"], i["extmetadata"].get("LicenseShortName", {}).get("value"))
hoja.save(f"{dst}/hoja-" + "".join(c for c in busquedas[0] if c.isalnum())[:24] + ".jpg", quality=80)
