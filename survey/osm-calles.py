# Agrega a public/osm/*.json (survey/osm-detalles.py), sin rehacer el resto, lo que se saca mirando la red entera:
#   "bn": pasos bajo nivel. [1, ancho dm, boca A, boca B, x, z, hondo cm, x, z, hondo cm, ...]: la calzada baja en trinchera,
#         pasa por debajo entre los puntos `boca A` y `boca B` y vuelve a subir. [0, x, z, x, z, ...]: túnel corto sin lugar
#         para las rampas (o sin nada arriba): va a nivel. Los de más de 300 m no van: el juego los sigue sin dibujar.
#   "nc": [[carriles, x, z, ...], ...] carriles de avenidas corregidos para que no salten a lo largo de una misma calle.
#   "sw": [[lados, x, z, ...], ...] veredas de OSM (sidewalk): 1 izquierda, 2 derecha, 3 las dos, 0 ninguna.
#   python -P survey/osm-vias.py survey/cache/osm/argentina-latest.osm.pbf survey/cache/osm-vias.jsonl.gz   (una vez)
#   python -P survey/osm-calles.py survey/cache/osm-vias.jsonl.gz public/osm
import gzip, json, math, os, sys
from collections import Counter, defaultdict
Z, SCALE = 11, 65536
LARGO = 300                 # un túnel más largo no se dibuja (montaña, subfluvial, autopistas soterradas)
HONDO, MINIMO = 4.5, 3.3    # m bajo la calle: 4 de luz más la losa; los más bajos, 2,8 (los "sapitos" del conurbano)
PENDIENTE, F = 0.15, 0.25   # la más empinada, y qué parte de la rampa son las curvas de cada punta
COLATERAL = 1.5             # medio ancho que le queda a la calle que corre pegada a la trinchera (el juego la angosta)
RAMPA = 75                  # m de rampa si sobra lugar (8 %)
ANCHO = {"motorway": 12, "trunk": 14, "primary": 12, "secondary": 10, "tertiary": 9}
EJES = {"primary", "secondary", "tertiary"}

def tile(lon, lat):
    n = 2 ** Z; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y
def dist(a, b):
    k = math.cos(math.radians((a[1] + b[1]) / 2e7)); return math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 0.0111195
clase = lambda w: w["h"].replace("_link", "")
mano = lambda w: 1 if w["t"].get("oneway") in ("yes", "1", "true") or w["t"].get("junction") in ("roundabout", "circular") else -1 if w["t"].get("oneway") == "-1" else 0
def carriles(w):
    v = w["t"].get("lanes", ""); return int(v) if v.isdigit() and 1 <= int(v) <= 8 else 0

def bajada(u):
    """0 arriba, 1 abajo: pendiente pareja con una curva en cada punta (F del largo cada una)."""
    u = max(0, min(1, u)); m = 1 / (1 - F)
    if u < F: return m * u * u / (2 * F)
    if u > 1 - F: return 1 - m * (1 - u) ** 2 / (2 * F)
    return m * (u - F / 2)

def pasos(vias, rieles):
    T = [w for w in vias if w["t"].get("tunnel") not in (None, "no") and w["h"] not in ("service", "track")]
    es = {w["i"] for w in T}
    celda = lambda p: (p[0] // 50000, p[1] // 50000)
    cerca = {(a + i, b + j) for w in T for p in w["p"] for a, b in [celda(p)] for i in (-1, 0, 1) for j in (-1, 0, 1)}
    todas = [w for w in vias + rieles if any(celda(p) in cerca for p in w["p"])]
    uso, grilla, segs = defaultdict(list), defaultdict(set), []
    for w in todas:
        for k, p in enumerate(w["p"]):
            if w["h"]: uso[p].append((w, k))
        for p, q in zip(w["p"], w["p"][1:]):
            for a in range(min(p[0], q[0]) // 5000 - 1, max(p[0], q[0]) // 5000 + 2):
                for b in range(min(p[1], q[1]) // 5000 - 1, max(p[1], q[1]) // 5000 + 2): grilla[(a, b)].add(len(segs))
            segs.append((w, p, q))
    vistos, salida, cuenta = set(), [], Counter()
    for w in T:
        if w["i"] in vistos: continue
        vistos.add(w["i"]); cad = list(w["p"]); suyas = {w["i"]}
        for fin in (1, 0):
            while True:
                sig = [(q, k) for q, k in uso[cad[-1] if fin else cad[0]] if q["i"] in es and q["i"] not in vistos and k in (0, len(q["p"]) - 1)]
                if not sig: break
                q, k = sig[0]; vistos.add(q["i"]); suyas.add(q["i"]); pts = q["p"][::-1] if k else q["p"]
                cad = cad + pts[1:] if fin else pts[1:][::-1] + cad
        L = sum(dist(a, b) for a, b in zip(cad, cad[1:]))
        if L >= LARGO: cuenta["largo"] += 1; continue
        # Las calles que siguen a cada lado, hasta el primer nudo de tres ramas.
        def sigue(e, ant):
            out, d = [], 0
            while d < 130:
                ramas = [(q["p"][j], q) for q, k in uso[e] for j in (k - 1, k + 1) if 0 <= j < len(q["p"]) and q["p"][j] != ant]
                if len(ramas) != 1: return out, True
                n, q = ramas[0]; suyas.add(q["i"]); out.append(n); d += dist(e, n); ant, e = e, n
                if n in out[:-1] or n in cad: return out, True
            return out, False
        A, nudoA = sigue(cad[0], cad[1]); B, nudoB = sigue(cad[-1], cad[-2])
        P = A[::-1] + cad + B; s = [0]
        for a, b in zip(P, P[1:]): s.append(s[-1] + dist(a, b))
        t0, t1, fin = s[len(A)], s[len(A) + len(cad) - 1], s[-1]
        # Lo que cruza por arriba (sin nudo) y el medio ancho que deja lo que corre al lado.
        una = mano(w); n = carriles(w) or (1 if una and clase(w) not in EJES else 2)
        ancho = min(ANCHO.get(clase(w), 7), max(4.6 if una else 7, n * 3.3 + 1)); falta = 2 if una else 2.6
        cruces, libre = [], []
        o = P[0]; kx = math.cos(math.radians(o[1] / 1e7)) * 0.0111195; m = lambda p: ((p[0] - o[0]) * kx, (p[1] - o[1]) * 0.0111195)
        medio = lambda q: 3.2 if q["r"] else ANCHO.get(clase(q), 7) / 2 * (0.8 if mano(q) else 1)
        motor = False
        for i, (a, b) in enumerate(zip(P, P[1:])):
            (ax, ay), (bx, by) = m(a), m(b); l = s[i + 1] - s[i]
            if l < 0.05: continue
            ux, uy = (bx - ax) / l, (by - ay) / l
            ids = set().union(*(grilla.get((u, v), ()) for u in range(min(a[0], b[0]) // 5000, max(a[0], b[0]) // 5000 + 1) for v in range(min(a[1], b[1]) // 5000, max(a[1], b[1]) // 5000 + 1)))
            for q, c, d in (segs[k] for k in ids):
                if q["i"] in suyas or c in (a, b) or d in (a, b): continue
                if q["r"] and q["t"].get("tunnel") not in (None, "no"): continue
                (cx, cy), (dx, dy) = m(c), m(d); vx, vy = dx - cx, dy - cy; lv = math.hypot(vx, vy)
                if lv < 0.05: continue
                seno = (ux * vy - uy * vx) / lv; tun = q["i"] in es
                if abs(seno) > 0.05 and not tun:
                    t = ((cx - ax) * vy - (cy - ay) * vx) / (seno * lv); u = ((cx - ax) * uy - (cy - ay) * ux) / (seno * lv)
                    if -0.01 <= t <= l and 0 <= u <= 1:
                        cruces.append((s[i] + t, (medio(q) + 1.5) / max(0.35, abs(seno)) + ancho / 2 * min(2, abs(math.sqrt(max(0, 1 - seno * seno)) / seno)), q["i"]))
                        motor |= clase(q) in ("motorway", "trunk") and q["t"].get("bridge") in (None, "no"); continue
                if q["r"] or abs(seno) > 0.64: continue
                for t in range(0, int(l) + 1, 2):
                    x, y = ax + ux * t - cx, ay + uy * t - cy; k = max(0, min(1, (x * vx + y * vy) / lv / lv)); e = math.hypot(x - vx * k, y - vy * k)
                    if e < 14: libre.append((s[i] + t, e / 2 - 0.35 if tun else e - min(medio(q), COLATERAL) - 0.5, tun, q["i"]))
        nombre = w["t"].get("name", ""); donde = (round(cad[0][1] / 1e7, 5), round(cad[0][0] / 1e7, 5))
        def nivel(por):
            cuenta[por] += 1
            if motor: cuenta["sin dibujar: autopista arriba"] += 1; return
            if clase(w) in ("motorway", "trunk"): cuenta["sin dibujar: autopista o ruta"] += 1; return
            salida.append((0, cad, nombre, donde))
        def ensayo(lejos, seguir):
            tapa = [c for c in cruces if t0 - lejos <= c[0] <= t1 + lejos]
            if not tapa: return None
            h0, h1 = min(c[0] - c[1] for c in tapa), max(c[0] + c[1] for c in tapa); arriba = {c[2] for c in tapa}
            # La que pasa por arriba en diagonal o dobla ahí nomás: la losa llega hasta donde se despega.
            for x, e, tun, q in sorted(libre, key=lambda c: abs(c[0] - (h0 + h1) / 2)) if seguir else ():
                if q in arriba and e < falta and h0 - 6 < x < h1 + 6: h0, h1 = min(h0, x - 1), max(h1, x + 1)
            estorbo = [c[:2] for c in cruces if c not in tapa] + [(x, 1) for x, e, tun, _ in libre if e < falta and (tun or not h0 < x < h1)]
            a0 = max([6 if nudoA else 0] + [x + r for x, r in estorbo if x < (h0 + h1) / 2])
            b0 = min([fin - (6 if nudoB else 0)] + [x - r for x, r in estorbo if x >= (h0 + h1) / 2])
            # La boca, donde la tiene OSM si queda lugar para la rampa; si no, más cerca de lo que pasa por arriba.
            c0 = min(h0, max(min(t0, h0), min(h0, a0 + RAMPA))); c1 = max(h1, min(max(t1, h1), max(h1, b0 - RAMPA)))
            RA, RB = min(RAMPA, c0 - a0), min(RAMPA, b0 - c1)
            return min(HONDO, PENDIENTE * (1 - F) * min(RA, RB)), c0 - c1, c0, c1, RA, RB
        v = [q for lejos in (8, 30, 60) for seguir in (False, True) for q in [ensayo(lejos, seguir)] if q]
        if not v: nivel("a nivel: nada arriba"); continue
        D, _, c0, c1, RA, RB = max(v)
        if D < MINIMO: nivel("a nivel: sin lugar para la rampa"); continue
        hw = min([ancho / 2] + [e for x, e, tun, _ in libre if (tun or not c0 < x < c1) and c0 - RA < x < c1 + RB])
        marcas = {round(x, 2) for x in s} | {c0, c1, c0 - RA, c1 + RB} | {c0 - RA * k / 20 for k in range(1, 20)} | {c1 + RB * k / 20 for k in range(1, 20)}
        pts, bocas = [], []
        for x in sorted(marcas):
            if x < -0.01 or x > fin + 0.01 or (pts and x - pts[-1][3] < 0.3 and x not in (c0, c1)): continue
            i = max(0, min(len(P) - 2, sum(v <= x for v in s) - 1)); f = max(0, min(1, (x - s[i]) / ((s[i + 1] - s[i]) or 1)))
            h = D * (bajada((x - c0 + RA) / RA) if x < c0 else bajada((c1 + RB - x) / RB) if x > c1 else 1)
            if x in (c0, c1): bocas.append(len(pts))
            pts.append((P[i][0] + (P[i + 1][0] - P[i][0]) * f, P[i][1] + (P[i + 1][1] - P[i][1]) * f, h, x))
        cuenta["trinchera"] += 1
        salida.append((1, pts, nombre, donde, round(2 * hw, 1), bocas, round(D, 2), round(RA), round(RB), round(c1 - c0), una))
    return salida, cuenta

def continuos(vias):
    """Carriles de avenidas a lo largo de cada calle (nombre, clase y mano): el dato que falta lo toma del tramo más cercano
    (hasta 1 km), los pedazos cortos se igualan al vecino más largo y los cambios caen en una bocacalle."""
    grado, por = Counter(), defaultdict(list)
    for w in vias:
        if w["h"] == "service" or w["h"] == "track": continue
        for k, p in enumerate(w["p"]): grado[p] += 1 if k in (0, len(w["p"]) - 1) else 2
        if w["h"] in EJES and (w["t"].get("name") or w["t"].get("ref")) and w["t"].get("junction") is None and w["t"].get("bridge") in (None, "no"):
            por[(w["t"].get("name") or w["t"].get("ref"), w["h"], abs(mano(w)))].append(w)
    cambios, c = [], Counter()
    for lista in por.values():
        puntas = defaultdict(list)
        for w in lista: puntas[w["p"][0]].append(w); puntas[w["p"][-1]].append(w)
        usadas = set()
        for w0 in lista:
            if w0["i"] in usadas: continue
            def otra(w, e):
                (ax, ay), (bx, by) = (w["p"][-2], w["p"][-1]) if w["p"][-1] == e else (w["p"][1], w["p"][0])
                mejor, cs = None, 0.7
                for q in puntas[e]:
                    if q["i"] in usadas or q is w: continue
                    n = q["p"][1] if q["p"][0] == e else q["p"][-2]; vx, vy = n[0] - e[0], n[1] - e[1]
                    k = ((bx - ax) * vx + (by - ay) * vy) / (math.hypot(bx - ax, by - ay) * math.hypot(vx, vy) or 1)
                    if k > cs: mejor, cs = q, k
                return mejor
            usadas.add(w0["i"]); cad = [w0]
            for fin in (1, 0):
                e = w0["p"][-1] if fin else w0["p"][0]; w = w0
                while (q := otra(w, e)):
                    usadas.add(q["i"]); e = q["p"][-1] if q["p"][0] == e else q["p"][0]; w = q; cad.append(q) if fin else cad.insert(0, q)
            n = [carriles(w) for w in cad]
            if not any(n) or len(cad) < 2: continue
            L = [sum(dist(a, b) for a, b in zip(w["p"], w["p"][1:])) for w in cad]
            viejo = list(n); x = [0]
            for l in L: x.append(x[-1] + l)
            for k in range(len(n)):
                if viejo[k]: continue
                v = [(max(x[j] - x[k + 1], x[k] - x[j + 1], 0), j) for j in range(len(n)) if viejo[j]]
                if min(v)[0] < 1000: n[k] = viejo[min(v)[1]]
            def corridas():
                r = []
                for k, v in enumerate(n):
                    if r and r[-1][0] == v: r[-1][2] = k + 1; r[-1][3] += L[k]
                    else: r.append([v, k, k + 1, L[k]])
                return r
            while True:
                r = corridas(); vecino = lambda q: max((r[j] for j in (q - 1, q + 1) if 0 <= j < len(r)), key=lambda e: e[3])
                # Dos carriles de diferencia tienen que durar 400 m para ser ciertos; uno solo, un kilómetro.
                corta = min((q for q in range(len(r)) if len(r) > 1 and r[q][3] < (400 if abs(vecino(q)[0] - r[q][0]) > 1 else 1000)), key=lambda q: r[q][3], default=None)
                if corta is None: break
                gana = vecino(corta)[0]
                for k in range(r[corta][1], r[corta][2]): n[k] = gana
            # Un cambio a mitad de cuadra se corre hasta la bocacalle más cercana (con el valor de la corrida que se alarga).
            for k in range(1, len(n)):
                if n[k] == n[k - 1]: continue
                junta = lambda j: next((p for p in (cad[j - 1]["p"][0], cad[j - 1]["p"][-1]) if p in (cad[j]["p"][0], cad[j]["p"][-1])), None)
                if grado[junta(k)] > 2: continue
                j = k
                while j < len(n) and j - k < 6 and grado[junta(j)] <= 2 and n[j] == n[k]: j += 1
                if j < len(n) and n[j] == n[k]:
                    for i in range(k, j): n[i] = n[k - 1]
            for k, w in enumerate(cad):
                if n[k] and n[k] != viejo[k]: cambios.append((n[k], w["p"])); c["sin dato" if not viejo[k] else "corregido"] += 1
    return cambios, c

if __name__ == "__main__":
    vias, rieles = [], []
    for l in gzip.open(sys.argv[1], "rt", encoding="utf8"):
        d = json.loads(l); d["p"] = [tuple(p) for p in d["p"]]
        if d["r"]: rieles.append(d)
        elif d["h"] != "footway" and len(d["p"]) > 1: vias.append(d)
    out = defaultdict(lambda: {"bn": [], "nc": [], "sw": []})
    p, c = pasos(vias, rieles); print("bajo nivel", dict(c))
    if os.environ.get("LISTA"): json.dump([[q[0], q[2], q[3], *q[4:]] for q in p], open(os.environ["LISTA"], "w", encoding="utf8"), ensure_ascii=False)
    def rel(q, i, j):
        x, y = tile(q[0] / 1e7, q[1] / 1e7); return [round((x - i) * SCALE), round((y - j) * SCALE)]
    for q in p:
        t = [tile(e[0] / 1e7, e[1] / 1e7) for e in q[1]]; r = 0.01
        for i in range(int(min(x for x, _ in t) - r), int(max(x for x, _ in t) + r) + 1):
            for j in range(int(min(y for _, y in t) - r), int(max(y for _, y in t) + r) + 1):
                if q[0]: out[(i, j)]["bn"].append([1, round(q[4] * 10), *q[5], *(v for e in q[1] for v in (*rel(e, i, j), round(e[2] * 100)))])
                else: out[(i, j)]["bn"].append([0, *(v for e in q[1] for v in rel(e, i, j))])
    def partir(pts, key, code):
        for a, b in zip(pts, pts[1:]):
            x, y = tile((a[0] + b[0]) / 2e7, (a[1] + b[1]) / 2e7); i, j = int(x), int(y); A, B = rel(a, i, j), rel(b, i, j); l = out[(i, j)][key]
            if l and l[-1][0] == code and l[-1][-2:] == A: l[-1] += B
            else: l.append([code, *A, *B])
    n, c = continuos(vias); print("carriles", dict(c))
    for v, pts in n: partir(pts, "nc", v)
    LADO = {"both": 3, "yes": 3, "right": 2, "left": 1, "no": 0, "none": 0, "separate": 3}
    cs = Counter()
    for w in vias:
        t = w["t"]; v = LADO.get(t.get("sidewalk", t.get("sidewalk:both", "")))
        if v is None and ("sidewalk:left" in t or "sidewalk:right" in t): v = (LADO.get(t.get("sidewalk:left"), 0) > 0) + 2 * (LADO.get(t.get("sidewalk:right"), 0) > 0)
        if v is None or w["h"] in ("service", "track", "motorway"): continue
        partir(w["p"], "sw", v); cs[v] += 1
    print("veredas", dict(cs))
    if len(sys.argv) < 3: sys.exit()
    for (i, j), d in out.items():
        f = os.path.join(sys.argv[2], f"{i}-{j}.json"); data = json.load(open(f, encoding="utf8")) if os.path.exists(f) else {}
        for k, v in d.items():
            data.pop(k, None)
            if v: data[k] = v
        with open(f, "w", encoding="utf8") as g: g.write(json.dumps(data, separators=(",", ":")))
    print("teselas", len(out))
