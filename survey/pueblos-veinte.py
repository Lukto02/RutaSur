# Los 20 pueblos de prueba con el centro de su plaza principal, para survey/pueblos-lugar.mjs: python -X utf8 survey/pueblos-veinte.py
import json, glob, math, re, unicodedata
P = ["Guaminí", "Rauch", "Pigüé", "San Antonio de Areco", "Chascomús", "Rufino", "Esperanza", "Victorica", "Villa General Belgrano", "Cachi", "Humahuaca", "Tafí Viejo", "Belén", "San Rafael", "Oberá", "Presidencia Roque Sáenz Peña", "Mercedes", "Esquel", "Gobernador Gregores", "General Pico"]
pl = {}
for f in glob.glob("public/pueblos/*-*.json"):
    i, j = map(int, re.findall(r"(\d+)-(\d+)\.json", f)[0])
    for p in json.load(open(f, encoding="utf8")).get("p", []):
        if p[0] and p[2] in P:
            a = p[4]; x = (i + sum(a[::2]) / (len(a) / 2) / 262144) / 2048; y = (j + sum(a[1::2]) / (len(a) / 2) / 262144) / 2048
            q = (p[1][1], math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y)))), x * 360 - 180)
            pl[p[2]] = max(pl.get(p[2], (0,)), q)
for n in P:
    k = re.sub(r"\W+", "", unicodedata.normalize("NFD", n).encode("ascii", "ignore").decode())
    if n in pl: print("%s,%.5f,%.5f" % (k, *pl[n][1:]))
