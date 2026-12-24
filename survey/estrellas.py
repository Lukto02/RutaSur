"""public/cielo/estrellas.bin desde el Yale Bright Star Catalogue 5 (dominio público, http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz en
survey/cache/bsc). 8 bytes por estrella: x, y, z ecuatoriales J2000 (int16), (magnitud+2)*30 y (B-V+0,4)*100. Correr con python -I."""
import gzip, math, os, struct
out = []
for l in gzip.open("survey/cache/bsc/bsc5.dat.gz", "rt", encoding="latin1"):
    try:
        ra = (int(l[75:77]) + int(l[77:79]) / 60 + float(l[79:83]) / 3600) * 15
        de = (int(l[84:86]) + int(l[86:88]) / 60 + int(l[88:90]) / 3600) * (-1 if l[83] == "-" else 1)
        m = float(l[102:107])
    except ValueError:
        continue
    try: bv = float(l[109:114])
    except ValueError: bv = 0.4
    if m <= 5.7: out.append((m, ra, de, bv))
out.sort()  # de más a menos brillante: las primeras alcanzan para una ciudad
os.makedirs("public/cielo", exist_ok=True)
with open("public/cielo/estrellas.bin", "wb") as f:
    for m, ra, de, bv in out:
        a, d = math.radians(ra), math.radians(de)
        f.write(struct.pack("<hhhBB", *(round(32767 * v) for v in (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))), max(0, min(255, round((m + 2) * 30))), max(0, min(255, round((bv + 0.4) * 100)))))
print(len(out), "estrellas")
