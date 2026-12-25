"""Los cuerpos y la ropa de la gente (gente-dibujo.js), hechos con MakeHuman y sus prendas (todo CC0).

   python survey/gente-cuerpos.py && node survey/gente-armar.mjs      -> public/gente/cuerpos.bin y ropa.webp

Baja a mano (sin cuenta) a survey/cache/gente/mh/: ver docs/ronda/gente.md. Cada cuerpo (hombre, mujer, gordo, viejo, chico...)
sale de la misma malla deformada, así que comparten triángulos: el sombreador elige de qué cuerpo lee cada vértice. Todos se llevan
al mismo esqueleto (cadera 0,90 m, rodilla 0,48, hombro 1,395...), que es el de paso.js: los pies caen igual en todos.
"""
import sys, os, json
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from PIL import Image, ImageFilter
from gente_mh import *

SAL = os.path.join(os.path.dirname(__file__), "cache", "gente", "armado")
os.makedirs(SAL, exist_ok=True)

# ------------------------------------------------------------------ cuerpos
def receta(g, razas, edades, pesos):
    r = {}
    for a, wa in edades.items():
        for z, wz in razas.items():
            r[f"{z}-{g}-{a}"] = wa * wz
        for p, wp in pesos.items():
            r[f"universal-{g}-{a}-averagemuscle-{p}"] = wa * wp
    return r

M, F = "male", "female"
MEZCLA = {"caucasian": 0.68, "asian": 0.22, "african": 0.10}
CRIOLLO = {"caucasian": 0.45, "asian": 0.45, "african": 0.10}
AV, MAX, MIN = "averageweight", "maxweight", "minweight"
# En este orden se mezclan de a dos vecinos (gente-dibujo.js, `cuerpo` con decimales): cuatro hombres, cuatro mujeres y los chicos.
CUERPOS = [
    ("flaco", receta(M, CRIOLLO, {"young": 1}, {AV: 0.5, MIN: 0.5})),
    ("hombre", receta(M, MEZCLA, {"young": 0.8, "old": 0.2}, {AV: 0.85, MAX: 0.15})),
    ("gordo", receta(M, MEZCLA, {"young": 0.45, "old": 0.55}, {MAX: 0.95, AV: 0.05})),
    ("viejo", receta(M, CRIOLLO, {"old": 1}, {AV: 0.75, MAX: 0.25})),
    ("flaca", receta(F, CRIOLLO, {"young": 1}, {AV: 0.6, MIN: 0.4})),
    ("mujer", receta(F, MEZCLA, {"young": 0.85, "old": 0.15}, {AV: 0.9, MAX: 0.1})),
    ("rellena", receta(F, CRIOLLO, {"young": 0.5, "old": 0.5}, {MAX: 0.85, AV: 0.15})),
    ("vieja", receta(F, MEZCLA, {"old": 1}, {AV: 0.6, MAX: 0.4})),
    ("chico", receta(M, MEZCLA, {"child": 1}, {AV: 1})),
    ("chica", receta(F, CRIOLLO, {"child": 1}, {AV: 1})),
]

# ------------------------------------------------------------------ esqueleto
HUESOS = ["tronco", "musloI", "piernaI", "musloD", "piernaD", "brazoI", "manoI", "brazoD", "manoD", "cabeza", "pieI", "pieD"]
def hueso_de(n):
    s = {"L": "I", "R": "D"}.get(n[-1]) if "." in n else None
    b = n.split(".")[0]
    if b.startswith(("upperleg",)): return "muslo" + s
    if b.startswith("lowerleg"): return "pierna" + s
    if b.startswith(("foot", "toe")): return "pie" + s
    if b.startswith("upperarm"): return "brazo" + s
    if b.startswith(("lowerarm", "wrist", "metacarpal", "finger")): return "mano" + s
    if b.startswith(("neck02", "neck03", "head", "jaw", "eye", "levator", "oculi", "orbicularis", "oris", "risorius", "special", "temporalis", "tongue")): return "cabeza"
    return "tronco"
W = np.zeros((len(BASE), len(HUESOS)))
for n, l in PESOS.items():
    k = HUESOS.index(hueso_de(n))
    for i, w in l:
        W[i, k] += w
W[W.sum(1) == 0, 0] = 1
W /= W.sum(1, keepdims=True)
# Los nudillos: para cada dedo, cuánto pesa en cada vértice del tramo j en adelante.
DEDOS = {}
for s in "LR":
    for d in range(1, 6):
        for j in (3, 2, 1):
            w = np.zeros(len(BASE))
            for k in range(j, 4):
                for i, x in PESOS[f"finger{d}-{k}.{s}"]:
                    w[i] += x
            DEDOS[d, j, s] = w

def rot(eje, a):
    eje = eje / np.linalg.norm(eje)
    K = np.array([[0, -eje[2], eje[1]], [eje[2], 0, -eje[0]], [-eje[1], eje[0], 0]])
    return np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K

def gira(v, w, c, eje, a):
    """Gira cada vértice a·w alrededor de (c, eje)."""
    eje = eje / np.linalg.norm(eje)
    q, th = v - c, (a * w)[:, None]
    r = q * np.cos(th) + np.cross(eje, q) * np.sin(th) + eje * (q @ eje)[:, None] * (1 - np.cos(th))
    return np.where(w[:, None] > 0, r + c, v)

def cierra(v):
    """La mano floja, con los dedos a medio cerrar (viene abierta)."""
    v = v.copy()
    for s in "LR":
        eje = junta(v, f"finger5-1.{s}") - junta(v, f"finger2-1.{s}")
        pulgar, punta, c = junta(v, f"finger1-3.{s}", "tail"), junta(v, f"finger3-3.{s}", "tail"), junta(v, f"finger3-1.{s}")
        sg = min((1, -1), key=lambda k: np.linalg.norm(rot(eje, k * 0.5) @ (punta - c) + c - pulgar))
        for d in range(2, 6):
            for j in (3, 2, 1):
                v = gira(v, DEDOS[d, j, s], junta(v, f"finger{d}-{j}.{s}"), eje, sg * {1: 0.26, 2: 0.42, 3: 0.3}[j])
        v = gira(v, DEDOS[1, 1, s], junta(v, f"finger1-1.{s}"), junta(v, f"finger1-2.{s}") - junta(v, f"lowerarm01.{s}"), 0.0)
    return v

ALTO = 1.74
def canon(v):
    """Lleva v (dm, mirando a +z) al esqueleto del juego: metros, mirando a -z, brazos caídos. Devuelve la función."""
    piel = v[:13380]
    y0, y1 = piel[:, 1].min(), piel[:, 1].max()
    g = ALTO / (y1 - y0)
    q = lambda p: np.array([-p[0], p[1] - y0, -p[2]]) * g
    J = lambda n, t="head": q(junta(v, n, t))
    A = np.zeros((len(HUESOS), 3, 4))
    def pone(n, a0, a1, b0, b1, lado=1.0):
        a0, a1, b0, b1 = map(np.asarray, (a0, a1, b0, b1))
        da, db = a1 - a0, b1 - b0
        la, lb = np.linalg.norm(da), np.linalg.norm(db)
        ua, ub = da / la, db / lb
        c = np.cross(ua, ub)
        R = rot(c, np.arctan2(np.linalg.norm(c), ua @ ub)) if np.linalg.norm(c) > 1e-6 else np.eye(3)
        S = lado * np.eye(3) + (lb / la - lado) * np.outer(ua, ua)
        L = R @ S
        A[HUESOS.index(n)] = np.c_[L, b0 - L @ a0]
    cad = (J("upperleg01.L") + J("upperleg01.R")) / 2
    cue = J("neck01")
    # El tronco, derecho; el cuello queda donde cae su propio largo, a 1,475.
    pone("tronco", cad, cue, [0, 0.9, 0], [0, 1.475, 0.012])
    cb = J("neck02")
    ajuste = A[0][:, :3] @ cb + A[0][:, 3]
    cabeza = np.c_[np.eye(3), ajuste - cb]
    A[9] = cabeza
    for m, s, k in (("L", "I", -1), ("R", "D", 1)):
        pone("muslo" + s, J("upperleg01." + m), J("lowerleg01." + m), [k * 0.092, 0.9, 0], [k * 0.092, 0.48, 0])
        pone("pierna" + s, J("lowerleg01." + m), J("foot." + m), [k * 0.092, 0.48, 0], [k * 0.092, 0.09, 0])
        # El pie, sin girar: del tobillo a la suela.
        t = J("foot." + m)
        e = 0.09 / t[1]
        # y apenas para afuera, con la punta adelante
        d = J("foot." + m, "tail") - t
        R = rot(np.array([0, 1, 0]), np.arctan2(d[0], -d[2]) - k * 0.12)
        A[HUESOS.index("pie" + s)] = np.c_[R @ np.diag([1, e, 1]), np.array([k * 0.092, 0.09, 0]) - R @ np.diag([1, e, 1]) @ t]
        pone("brazo" + s, J("upperarm01." + m), J("lowerarm01." + m), [k * 0.186, 1.395, 0.004], [k * 0.222, 1.137, 0.008])
        pone("mano" + s, J("lowerarm01." + m), J("wrist." + m), [k * 0.222, 1.137, 0.008], [k * 0.236, 0.882, -0.03])
    def f(p, w):
        p = np.c_[-p[:, 0], p[:, 1] - y0, -p[:, 2]] * g
        P = np.c_[p, np.ones(len(p))]
        return np.einsum("nk,kij,nj->ni", w, A, P)
    return f

# ------------------------------------------------------------------ piezas
PIEZAS = []
class Pieza:
    """tri: índices a (vi, ti); pos(k): posiciones del cuerpo k; todo por esquina única (vi, ti)."""
    def __init__(self, nombre, tono, slot, mascara, pos, w, caras, uv, celda, desde=0, nml=None):
        key, tri = {}, []
        for vi, ti in caras:
            c = [key.setdefault((a, b), len(key)) for a, b in zip(vi, ti)]
            for i in range(1, len(c) - 1):
                tri.append([c[0], c[i], c[i + 1]])
        ks = list(key)
        self.nombre, self.tono, self.slot, self.mascara, self.celda = nombre, tono, slot, mascara, celda
        self.vi = np.array([a for a, _ in ks])
        self.uv = uv[[b for _, b in ks]]
        self.tri = np.array(tri)
        self.w = w[self.vi]
        self.P = [p[self.vi] for p in pos]
        # Las normales, con la malla entera (nml) o la propia, soldada por vértice.
        todas = nml or [(vi, ti) for vi, ti in caras]
        T = np.array([[vi[0], vi[i], vi[i + 1]] for vi, _ in todas for i in range(1, len(vi) - 1)])
        self.N = []
        for p in pos:
            n = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]])
            s = np.zeros_like(p)
            for k in range(3):
                np.add.at(s, T[:, k], n)
            self.N.append((s / np.maximum(np.linalg.norm(s, axis=1, keepdims=True), 1e-12))[self.vi])
        self.desde = desde
        PIEZAS.append(self)

VS = [cierra(cuerpo(r)) for _, r in CUERPOS]
CAN = [canon(v) for v in VS]
CUERPO_P = [c(v, W) for c, v in zip(CAN, VS)]

TONO = {"piel": 0, "arriba": 1, "abajo": 2, "pelo": 3, "zapato": 4, "cosas": 5, "tela": 6, "fijo": 7, "cara": 8, "banda": 9, "gorro": 10}
ARRIBA, ABAJO, CALZADO, PELO, GORRO, COSAS = range(6)
bit = lambda *n: sum(1 << i for i in n)
TOP = {"remera": 0, "camisa": 1, "campera": 2, "buzo": 3, "saco": 4, "guardapolvo": 5, "mameluco": 6, "musculosa": 7}
BAJO = {"jean": 0, "calza": 1, "bermuda": 2, "pollera": 3, "larga": 4, "mameluco": 5, "vestir": 6}
CALZA = {"zapatilla": 0, "zapato": 1, "bota": 2, "chatita": 3}
PELOS = {"pelado": 0, "corto": 1, "medio": 2, "largo": 3, "cola": 4, "melena": 5, "rapado": 6, "rodete": 7}
GORROS = {"nada": 0, "gorra": 1, "boina": 2, "sombrero": 3, "casco": 4, "lana": 5}
COSA = {"mochila": 0, "bolsa": 1, "paraguas": 2, "chaleco": 3, "celular": 4, "mate": 5, "escoba": 6, "baston": 7, "termo": 8, "cartera": 9, "silla": 10}

# La piel: sólo lo que alguna ropa deja ver.
piel = [(vi, ti) for g, vi, ti in BASE_F if g == "body"]
cen = lambda vi: W[vi].mean(0)
def uvc(ti): return BASE_T[ti].mean(0)
def boca(ti):
    u, v = uvc(ti)
    return (u > 0.72 and v < 0.16) or (u < 0.16 and 0.53 < v < 0.66)
piel = [f for f in piel if not boca(f[1])]
P0 = CUERPO_P[0]
grupos = {k: [] for k in ("cabeza", "mano", "ante", "brazo", "muslo", "canilla", "pie", "hombro")}
MANOW = np.zeros(len(BASE))
for n, l in PESOS.items():
    if n.startswith(("wrist", "metacarpal", "finger")):
        for i, x in l:
            MANOW[i] += x
for f in piel:
    vi = f[0]
    c, y = cen(vi), P0[vi].mean(0)
    k = HUESOS[int(c.argmax())]
    if k == "cabeza" or (k == "tronco" and y[1] > 1.33 and abs(y[0]) < 0.13): grupos["cabeza"].append(f)
    elif k[:4] == "mano": grupos["mano" if MANOW[vi].mean() > 0.35 else "ante"].append(f)
    elif k[:5] == "brazo": grupos["brazo"].append(f)
    elif k == "tronco" and y[1] > 1.2: grupos["hombro"].append(f)
    elif k[:5] == "muslo" and y[1] < 0.72: grupos["muslo"].append(f)
    elif k[:6] == "pierna": grupos["canilla"].append(f)
    elif k[:3] == "pie": grupos["pie"].append(f)
CARA = (0.625, 0.135, 0.998, 0.83)  # u0, v0, u1, v1 en la textura de la piel
corta = bit(TOP["remera"], TOP["musculosa"], TOP["mameluco"])
pierna = bit(BAJO["bermuda"], BAJO["pollera"])
TODO = 0xFFF
en_cara, resto = [], []
for f in grupos["cabeza"]:
    (en_cara if all(CARA[0] <= BASE_T[t][0] and CARA[1] <= BASE_T[t][1] <= CARA[3] for t in f[1]) else resto).append(f)
PL = dict(pos=CUERPO_P, w=W, uv=BASE_T, nml=piel)
Pieza("cara", "cara", PELO, TODO, caras=en_cara, celda="cara", **PL)
Pieza("cuello", "piel", PELO, TODO, caras=resto, celda="liso", **PL)
Pieza("mano", "piel", PELO, TODO, caras=grupos["mano"], celda="liso", **PL)
Pieza("ante", "piel", ARRIBA, corta, caras=grupos["ante"], celda="liso", **PL)
Pieza("brazo", "piel", ARRIBA, corta, caras=grupos["brazo"], celda="liso", **PL)
Pieza("hombro", "piel", ARRIBA, bit(TOP["musculosa"]), caras=grupos["hombro"], celda="liso", **PL)
Pieza("muslo", "piel", ABAJO, pierna, caras=grupos["muslo"], celda="liso", **PL)
Pieza("canilla", "piel", ABAJO, pierna, caras=grupos["canilla"], celda="liso", **PL)
Pieza("empeine", "piel", CALZADO, bit(CALZA["chatita"]), caras=[f for f in grupos["pie"] if P0[f[0]].mean(0)[1] > 0.035], celda="liso", **PL)

# La ropa.
TEX = {}
def prenda(nombre, carpeta, tono, slot, mascara, celda, islas=None, filtro=None, infla=0.0, w=None, tex=None, uvbox=None, forma=None):
    p = Prenda(carpeta)
    isl = p.islas()
    cu = [f for f, k in zip(p.f, isl) if islas is None or k in islas]
    w_ = p.pesos(W) if w is None else w(p)
    pos = [c(p.en(v), w_) for c, v in zip(CAN, VS)]
    if forma:
        pos = [forma(q) for q in pos]
    if filtro:
        cu = [f for f in cu if filtro(pos[0][f[1]].mean(0))]
    x = Pieza(nombre, tono, slot, mascara, pos, w_, [(a, b) for _, a, b in cu], p.t, celda)
    if infla:
        x.P = [q + n * (infla(q)[:, None] if callable(infla) else infla) for q, n in zip(x.P, x.N)]
    if celda not in TEX and celda != "liso":
        t = p.t[[b for _, _, ti in cu for b in ti]]
        bx = uvbox or (*(t.min(0) - 0.006), *(t.max(0) + 0.006))
        TEX[celda] = (tex or p.textura() or p.textura(""), bx)
    return p, x

rigido = lambda h: (lambda p: np.eye(len(HUESOS))[[HUESOS.index(h)] * len(p.v0)])
prenda("remera", "male_casualsuit06", "arriba", ARRIBA, bit(TOP["remera"]), "remera", islas=[0], infla=0.004)
prenda("camisa", "male_casualsuit03", "arriba", ARRIBA, bit(TOP["camisa"], TOP["guardapolvo"]), "camisa", islas=[0], tex="ao", infla=0.003)
prenda("campera", "male_casualsuit05", "arriba", ARRIBA, bit(TOP["campera"]), "campera", islas=[0, 2, 3])
prenda("buzo", "toigo_fisherman_sweater", "arriba", ARRIBA, bit(TOP["buzo"]), "buzo", infla=0.004)
prenda("saco", "male_elegantsuit01", "arriba", ARRIBA, bit(TOP["saco"]), "saco", islas=[0])
# La cintura del pantalón va siempre abajo de lo de arriba: se corta y se mete un centímetro para que no asome.
adentro = lambda y0=0.84: (lambda p: -0.013 * np.clip((p[:, 1] - y0) / 0.06, 0, 1))
CINTURA = lambda c: c[1] < 0.955
prenda("musculosa", "toigo_camisole_top", "arriba", ARRIBA, bit(TOP["musculosa"]), "musculosa", infla=lambda p: 0.004 + 0.02 * np.clip(1.02 - p[:, 1], 0, 0.1) / 0.1,
       forma=lambda p: np.c_[p[:, 0], np.where(p[:, 1] < 1.1, 1.1 - (1.1 - p[:, 1]) * 1.95, p[:, 1]), p[:, 2]])
prenda("mameluco", "male_worksuit01", "abajo", ABAJO, bit(BAJO["mameluco"]), "mameluco", islas=[0, 2, 3, 4, 5], infla=0.007)
prenda("bajomameluco", "male_worksuit01", "arriba", ARRIBA, bit(TOP["mameluco"]), "liso", islas=[1], infla=0.005)
prenda("jean", "male_casualsuit06", "abajo", ABAJO, bit(BAJO["jean"], BAJO["vestir"]), "jean", islas=[1], filtro=CINTURA, infla=adentro())
prenda("calza", "female_sportsuit01", "abajo", ABAJO, bit(BAJO["calza"]), "calza", islas=[1], filtro=CINTURA, infla=lambda p: adentro()(p) + 0.002)
# La bermuda es el jean cortado arriba de la rodilla, un poco más suelto.
prenda("bermuda", "male_casualsuit06", "abajo", ABAJO, bit(BAJO["bermuda"]), "jean", islas=[1], filtro=lambda c: 0.5 < c[1] < 0.955, infla=lambda p: 0.009 * np.clip((0.86 - p[:, 1]) / 0.1, 0, 1) + adentro()(p))
def suelta(p):
    w = p.pesos(W)
    w[:, 1:5] *= 0.6
    w[:, 0] += 1 - w.sum(1)
    return w
prenda("pollera", "female_elegantsuit01", "abajo", ABAJO, bit(BAJO["pollera"]), "pollera", islas=[1], filtro=CINTURA, infla=adentro())
prenda("larga", "toigo_long_full_skirt", "abajo", ABAJO, bit(BAJO["larga"]), "larga", w=suelta, filtro=CINTURA, infla=adentro())
prenda("zapatilla", "shoes05", "zapato", CALZADO, bit(CALZA["zapatilla"]), "zapatilla")
prenda("zapato", "shoes01", "zapato", CALZADO, bit(CALZA["zapato"]), "zapato")
prenda("bota", "toigo_ankle_boots_male", "zapato", CALZADO, bit(CALZA["bota"]), "liso")
prenda("chatita", "toigo_ballet_flats", "zapato", CALZADO, bit(CALZA["chatita"]), "liso")
cab = rigido("cabeza")
prenda("corto", "short02", "pelo", PELO, bit(PELOS["corto"]), "corto", w=cab)
prenda("medio", "short04", "pelo", PELO, bit(PELOS["medio"]), "medio", w=cab)
prenda("largo", "long01", "pelo", PELO, bit(PELOS["largo"]), "largo", islas=[0, 1, 2, 3], w=cab)
prenda("cola", "ponytail01", "pelo", PELO, bit(PELOS["cola"]), "cola", islas=[0, 1, 2], w=cab)
prenda("tirante", "ponytail01", "pelo", PELO, bit(PELOS["rodete"]), "cola", islas=[1], w=cab)
prenda("melena", "bob02", "pelo", PELO, bit(PELOS["melena"]), "melena", w=cab)
prenda("gorra", "toigo_maga_hat", "gorro", GORRO, bit(GORROS["gorra"]), "liso", islas=[0, 1], w=cab)
prenda("sombrero", "fedora01", "gorro", GORRO, bit(GORROS["sombrero"]), "sombrero", w=cab)
_, OJ = prenda("ojos", "low-poly", "fijo", PELO, TODO, "ojos", w=cab, tex="ojo")

# ------------------------------------------------------------------ lo hecho por código
class Molde:
    """Piezas simples (tubos, cajas): vértices por cara y uv en el blanco liso."""
    def __init__(self):
        self.p, self.f = [], []
    def tubo(self, anillos, n=8, tapas=(1, 1), a0=0.0, a1=2 * np.pi):
        b, cerrado = len(self.p), abs(a1 - a0 - 2 * np.pi) < 1e-6
        m = n if cerrado else n + 1
        for (x, y, z, rx, rz) in anillos:
            for k in range(m):
                a = a0 + (a1 - a0) * k / n
                self.p.append([x + rx * np.sin(a), y, z + rz * np.cos(a)])
        for r in range(len(anillos) - 1):
            for k in range(n):
                i, j = b + r * m + k, b + r * m + (k + 1) % m
                self.f.append([i, j, j + m, i + m])
        for si, r in ((tapas[0], 0), (tapas[1], len(anillos) - 1)):
            if si and cerrado:
                q = [b + r * m + k for k in range(n)]
                self.f.append(q[::-1] if r == 0 else q)
        return self
    def caja(self, x0, x1, y0, y1, z0, z1, k=1.0, bisel=0.0):
        mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
        q = [[mx + (x - mx) * s, y, mz + (z - mz) * s] for y, s in ((y0, 1), (y1, k)) for x, z in ((x0, z0), (x1, z0), (x1, z1), (x0, z1))]
        for c in ([0, 1, 2, 3], [7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]):
            b = len(self.p)
            self.p += [q[i] for i in c]
            self.f.append([b, b + 1, b + 2, b + 3])
        return self
    def barra(self, a, c, r, n=6):
        """Un caño de a a c."""
        a, c = np.array(a, float), np.array(c, float)
        d = (c - a) / np.linalg.norm(c - a)
        u = np.cross(d, [1, 0, 0] if abs(d[0]) < 0.8 else [0, 0, 1])
        u /= np.linalg.norm(u)
        v, b = np.cross(d, u), len(self.p)
        for e in (a, c):
            for k in range(n):
                t = 2 * np.pi * k / n
                self.p.append(list(e + r * (np.cos(t) * u + np.sin(t) * v)))
        for k in range(n):
            i, j = b + k, b + (k + 1) % n
            self.f.append([i, j, j + n, i + n])
        return self
    def arreglo(self):
        return np.array(self.p, float)
def hecha(nombre, tono, slot, mascara, m, hueso, mover=None, parte=None):
    """m: Molde. hueso: nombre o índice (12: quieto en el piso). mover(k, p): dónde queda en el cuerpo k."""
    p = m.arreglo()
    w = np.zeros((len(p), 13))
    w[:, 12 if hueso == "piso" else HUESOS.index(hueso)] = 1
    pos = [mover(k, p) if mover else p for k in range(len(CUERPOS))]
    x = Pieza(nombre, tono, slot, mascara, pos, w, [(q, [0] * len(q)) for q in m.f], np.array([[0.5, 0.5]]), "liso")
    # Que las caras miren para afuera, sea cual sea el orden en que se escribieron.
    c = x.P[0].mean(0)
    return x
def enmano(p, a, s, c=(0.246, 0.8, -0.04)):
    """De un objeto derecho, apoyado en el origen, a la mano s (1 derecha) para que quede derecho con el brazo levantado a rad."""
    k, q = np.cos(-a), np.sin(-a)
    r = np.c_[p[:, 0], p[:, 1] * k - p[:, 2] * q, p[:, 1] * q + p[:, 2] * k]
    return r + np.array([s * c[0], c[1], c[2]])
torso = [q[(q[:, 1] > 1.05) & (q[:, 1] < 1.4) & (np.abs(q[:, 0]) < 0.12) & (W.argmax(1) == 0) & (np.arange(len(q)) < 13380)] for q in CUERPO_P]
ATRAS, ADELANTE = [q[:, 2].max() for q in torso], [q[:, 2].min() for q in torso]
craneo = [q[(np.arange(len(q)) < 13380) & (W[:, 9] > 0.9)] for q in CUERPO_P]
CR = [(q[:, 1].max(), (q[q[:, 1] > 1.6][:, 2].min() + q[q[:, 1] > 1.6][:, 2].max()) / 2, np.ptp(q[q[:, 1] > 1.6][:, 0]) / 2, np.ptp(q[q[:, 1] > 1.6][:, 2]) / 2) for q in craneo]
C = lambda n: bit(COSA[n])
en_craneo = lambda k, p: np.c_[p[:, 0] * CR[k][2], CR[k][0] + p[:, 1], CR[k][1] + p[:, 2] * CR[k][3]]
domo = lambda y0, dy, r, n=7: [(0, y0 + dy * np.sin(t), 0, r * np.cos(t) ** 0.8 + 1e-3, r * np.cos(t) ** 0.8 + 1e-3) for t in np.linspace(0, np.pi / 2, n)]
hecha("casco", "gorro", GORRO, bit(GORROS["casco"]), Molde().tubo([(0, -0.095, -0.12, 1.42, 1.5), (0, -0.085, -0.1, 1.36, 1.42), *domo(-0.085, 0.13, 1.24)], 16, (0, 0)), "cabeza", en_craneo)
hecha("lana", "gorro", GORRO, bit(GORROS["lana"]), Molde().tubo([(0, -0.115, 0.04, 1.13, 1.12), (0, -0.112, 0.04, 1.2, 1.18), (0, -0.065, 0.04, 1.2, 1.18), (0, -0.063, 0.04, 1.13, 1.12), *domo(-0.06, 0.095, 1.12)], 14, (0, 0)), "cabeza", en_craneo)
# La boina, por código: la "newsboy cap" de hats01 figura como CC0 en el paquete, pero su archivo dice AGPL3 y autor desconocido. No usarla.
hecha("boina", "gorro", GORRO, bit(GORROS["boina"]), Molde().tubo([(0, -0.085, 0.02, 1.07, 1.07), (0, -0.06, 0.02, 1.09, 1.09), (0, -0.05, 0.06, 1.34, 1.3), (0, -0.032, 0.09, 1.45, 1.38), (0, -0.008, 0.09, 1.36, 1.3), (0, 0.012, 0.06, 0.98, 0.95), (0, 0.021, 0.03, 0.5, 0.5), (0, 0.023, 0.02, 0.05, 0.05), (0, 0.034, 0.02, 0.03, 0.03)], 16, (0, 1)), "cabeza", en_craneo)
# Rapado: el cuero cabelludo de la textura alcanza. Rodete: el pelo tirante y la bola.
hecha("rodete", "pelo", PELO, bit(PELOS["rodete"]), Molde().tubo([(0, -0.055 + 0.04 * np.sin(t), 1.1, 0.55 * np.cos(t) + 1e-3, 0.42 * np.cos(t) + 1e-3) for t in np.linspace(-np.pi / 2, np.pi / 2, 7)], 10, (0, 0)), "cabeza", en_craneo)
# El faldón del guardapolvo: el cilindro que MakeHuman trae alrededor de las caderas.
fal = [f for g, *f in [(g, vi, ti) for g, vi, ti in BASE_F] if g == "helper-skirt" and 0.5 < CUERPO_P[0][f[0]].mean(0)[1] < 0.99]
WF = W.copy()
WF[:, 1:5] *= 0.75
WF[:, 0] += 1 - WF.sum(1)
FP = [c(v, WF) for c, v in zip(CAN, VS)]
if fal:
    fx = Pieza("faldon", "arriba", ARRIBA, bit(TOP["guardapolvo"]), FP, WF, fal, BASE_T, "liso")
    fx.P = [q + n * 0.016 for q, n in zip(fx.P, fx.N)]
mz = lambda k, p: p + [0, 0, ATRAS[k] - 0.1]
moch = Molde().tubo([(0, 1.0, 0.18, 0.125, 0.07), (0, 1.03, 0.19, 0.145, 0.09), (0, 1.2, 0.185, 0.15, 0.09), (0, 1.36, 0.17, 0.125, 0.07), (0, 1.42, 0.15, 0.07, 0.035)], 10).tubo([(0, 1.02, 0.26, 0.09, 0.03), (0, 1.05, 0.268, 0.1, 0.035), (0, 1.17, 0.265, 0.1, 0.035), (0, 1.2, 0.255, 0.085, 0.025)], 8)
hecha("mochila", "cosas", COSAS, C("mochila"), moch, "tronco", mz)
def tiras(k, p):
    # Apoyadas en la superficie de cada cuerpo (más la ropa): por adelante, por arriba del hombro y por la espalda.
    q, B = p.copy(), CUERPO_P[k][:13380]
    for i, (x, y, z) in enumerate(p):
        if abs(z) < 0.5:
            c = B[(np.abs(B[:, 0] - x) < 0.03) & (np.abs(B[:, 2] - z) < 0.04) & (B[:, 1] > 1.2) & (B[:, 1] < 1.5)]
            q[i, 1] = c[:, 1].max() + 0.022
        else:
            c = B[(np.abs(B[:, 0] - x) < 0.035) & (np.abs(B[:, 1] - y) < 0.035)]
            q[i, 2] = c[:, 2].min() - 0.026 if z < 0 else c[:, 2].max() + 0.024
    return q
ti = Molde()
for s in (-1, 1):
    pts = [(1.08, 1.0), (1.3, 1.0), (1.4, 1.0), (1.5, 0.035), (1.5, -0.03), (1.4, -1.0), (1.33, -1.0), (1.24, -1.0), (1.15, -1.0), (1.08, -1.0)]
    b = len(ti.p)
    for y, z in pts:
        ti.p += [[s * 0.108, y, z], [s * 0.146, y - 0.01, z]]
    ti.f += [[b + 2 * i, b + 2 * i + 1, b + 2 * i + 3, b + 2 * i + 2] for i in range(len(pts) - 1)]
hecha("tiras", "cosas", COSAS, C("mochila"), ti, "tronco", tiras)
bol = Molde().tubo([(0, -0.37, 0, 0.09, 0.05), (0, -0.35, 0, 0.125, 0.065), (0, -0.2, 0.005, 0.13, 0.06), (0, -0.08, 0, 0.1, 0.035), (0, 0.0, 0, 0.02, 0.012)], 9)
hecha("bolsa", "cosas", COSAS, C("bolsa"), bol, "manoI", lambda k, p: np.c_[p[:, 2], p[:, 1], p[:, 0]] + [-0.246, 0.8, -0.04])
hecha("cartera", "cosas", COSAS, C("cartera"), Molde().caja(-0.05, 0.05, 0.84, 1.03, -0.12, 0.12, 0.8).barra((0, 1.02, -0.08), (-0.075, 1.475, 0.0), 0.007, 4).barra((0, 1.02, 0.08), (-0.075, 1.475, 0.0), 0.007, 4), "tronco", lambda k, p: p + [0.215, 0, 0.02])
pa = Molde().barra((0.12, 1.12, -0.3), (0.1, 2.02, -0.24), 0.008, 5)
hecha("mango", "zapato", COSAS, C("paraguas"), pa, "tronco")
hecha("paraguas", "tela", COSAS, C("paraguas"), Molde().tubo([(0.1, 1.82, -0.24, 0.55, 0.55), (0.1, 1.93, -0.24, 0.42, 0.42), (0.1, 2.0, -0.24, 0.22, 0.22), (0.1, 2.03, -0.24, 0.004, 0.004)], 10, (0, 0)), "tronco")
def cinto(y, a, h=0.05):
    """Una banda pegada al buzo, a la altura y: en 20 rumbos, lo que asoma cada cuerpo."""
    def f(k, p):
        q = CUERPO_P[k][(np.abs(CUERPO_P[k][:, 1] - y) < 0.04) & (W[:, 0] > 0.6) & (np.arange(len(BASE)) < 13380)]
        rx, rz, cz = np.abs(q[:, 0]).max() + a, np.ptp(q[:, 2]) / 2 + a, (q[:, 2].min() + q[:, 2].max()) / 2
        return np.c_[p[:, 0] * rx, p[:, 1], p[:, 2] * rz + cz]
    return Molde().tubo([(0, y - h / 2, 0, 1, 1), (0, y + h / 2, 0, 1, 1)], 18, (0, 0)), f
for y in (1.08, 1.24):
    m, f = cinto(y, 0.028)
    hecha(f"banda{y}", "banda", COSAS, C("chaleco"), m, "tronco", f)
hecha("celular", "fijo", COSAS, C("celular"), Molde().caja(-0.037, 0.037, 0, 0.15, -0.005, 0.005), "manoD", lambda k, p: enmano(p, 2.2, 1, (0.243, 0.79, -0.055)))
mate = Molde().tubo([(0, -0.05, 0, 0.018, 0.018), (0, -0.035, 0, 0.034, 0.034), (0, 0.0, 0, 0.039, 0.039), (0, 0.03, 0, 0.03, 0.03), (0, 0.035, 0, 0.034, 0.034)], 9)
hecha("mate", "fijo", COSAS, C("mate"), mate, "manoD", lambda k, p: enmano(p, 1.95, 1, (0.235, 0.775, -0.075)))
hecha("bombilla", "banda", COSAS, C("mate"), Molde().barra((0, 0.0, 0), (0, 0.11, 0.045), 0.0045, 4), "manoD", lambda k, p: enmano(p, 1.95, 1, (0.235, 0.775, -0.075)))
hecha("termo", "cosas", COSAS, C("termo"), Molde().tubo([(0, 0, 0, 0.044, 0.044), (0, 0.2, 0, 0.046, 0.046), (0, 0.225, 0, 0.034, 0.034), (0, 0.29, 0, 0.03, 0.03)], 9), "tronco", lambda k, p: np.c_[p[:, 0], p[:, 1] * 0.94 - p[:, 2] * 0.34, p[:, 1] * 0.34 + p[:, 2] * 0.94] + [-0.245, 1.08, -0.08])
hecha("escoba", "cosas", COSAS, C("escoba"), Molde().barra((0.1, 1.28, -0.2), (-0.02, 0.24, -0.66), 0.012, 6), "tronco")
hecha("paja", "tela", COSAS, C("escoba"), Molde().tubo([(-0.03, 0.02, -0.72, 0.17, 0.05), (-0.028, 0.12, -0.7, 0.14, 0.04), (-0.02, 0.26, -0.66, 0.03, 0.025)], 8), "tronco")
hecha("baston", "zapato", COSAS, C("baston"), Molde().barra((0, -0.8, 0), (0, 0.02, 0), 0.011, 6).barra((0, 0.02, -0.03), (0, 0.02, 0.07), 0.013, 6), "manoD", lambda k, p: enmano(p, 0.42, 1))
si = Molde()
for s in (-1, 1):
    si.barra((s * 0.21, 0, -0.36), (s * 0.2, 0.42, -0.33), 0.018, 5).barra((s * 0.23, 0, 0.14), (s * 0.2, 0.43, 0.08), 0.018, 5).barra((s * 0.2, 0.42, 0.08), (s * 0.19, 0.86, 0.17), 0.018, 5).barra((s * 0.235, 0.43, -0.32), (s * 0.25, 0.64, -0.3), 0.015, 5).barra((s * 0.25, 0.64, -0.3), (s * 0.215, 0.66, 0.12), 0.02, 5)
si.caja(-0.21, 0.21, 0.405, 0.43, -0.36, 0.09)
for i in range(4):
    x = -0.14 + i * 0.093
    si.caja(x - 0.033, x + 0.033, 0.44, 0.86, 0.125, 0.14)
hecha("silla", "tela", COSAS, C("silla"), si, "piso", lambda k, p: np.c_[p[:, 0], p[:, 1], p[:, 2] + np.where(p[:, 1] > 0.43, (p[:, 1] - 0.43) * 0.1, 0)])

# ------------------------------------------------------------------ texturas
# rgb: el detalle sobre su promedio (0,5 = el color de la persona) donde a = 1; donde a = 0, el color tal cual (corbata, camisa de abajo).
# En el pelo, a es la opacidad.
CELDAS = {"cara": (1024, 448), "remera": (384, 256), "jean": (448, 320), "calza": (160, 128), "camisa": (384, 384), "campera": (448, 448), "saco": (448, 448), "mameluco": (448, 384),
          "buzo": (256, 256), "musculosa": (256, 192), "pollera": (192, 96), "larga": (224, 224), "zapatilla": (256, 256), "zapato": (192, 192), "corto": (256, 256), "medio": (256, 256), "largo": (224, 288),
          "cola": (288, 288), "melena": (256, 224), "sombrero": (160, 128), "ojos": (64, 64), "liso": (16, 16)}
AN = 2048
def lin(x): return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
def recorte(path, bx, tam):
    im = Image.open(path)
    im = im.convert("RGBA")
    w, h = im.size
    u0, v0, u1, v1 = bx
    q = im.crop((round(u0 * w), round((1 - v1) * h), round(u1 * w), round((1 - v0) * h)))
    return np.asarray(q.resize(tam, Image.LANCZOS)).astype(float) / 255
def zona(celda, tam):
    """Qué píxeles usa la malla (para el promedio y para rellenar afuera, que si no se cuela el fondo en los niveles chicos)."""
    from PIL import ImageDraw
    m = Image.new("L", tam)
    d = ImageDraw.Draw(m)
    for p in PIEZAS:
        if p.celda == celda:
            q = local(p) * [tam[0], tam[1]]
            q[:, 1] = tam[1] - q[:, 1]
            for t in p.tri:
                d.polygon([tuple(q[i]) for i in t], fill=255, outline=255)
    return np.asarray(m) > 0
def local(p):
    bx = TEX[p.celda][1]
    return (p.uv - [bx[0], bx[1]]) / [bx[2] - bx[0], bx[3] - bx[1]]
def rellena(rgb, m):
    """Estira los bordes hacia afuera de la zona usada."""
    out, k = rgb.copy(), m.astype(float)
    ac, aw = out * k[..., None], k.copy()
    for r in (2, 4, 8, 16):
        def bl(a):
            for e in (0, 1):
                q = np.cumsum(np.pad(a, [(r + 1, r) if i == e else (0, 0) for i in (0, 1)]), e)
                n = a.shape[e]
                a = (np.take(q, range(2 * r + 1, 2 * r + 1 + n), e) - np.take(q, range(n), e)) / (2 * r + 1)
            return a
        ww = bl(aw)
        cc = np.stack([bl(ac[..., i]) for i in range(3)], -1)
        falta = (k == 0) & (ww > 1e-3)
        out[falta] = cc[falta] / ww[falta][:, None]
        k[falta] = 1
        ac, aw = out * (k > 0)[..., None], (k > 0).astype(float)
    return out
TEX["cara"] = (None, CARA)

def cejas():
    """Las cejas vienen como una malla aparte: a qué lugar de la textura de la cara va cada una."""
    p = Prenda("eyebrow006")
    uvv = np.zeros((len(BASE), 2))
    for vi, ti in en_cara:
        uvv[vi] = BASE_T[ti]
    return p, (uvv[p.ref] * p.w[:, :, None]).sum(1)
def pinta_cejas(img, tam, fuerza):
    p, q = cejas()
    t = np.asarray(Image.open(p.textura("")).convert("RGBA").resize((512, 512), Image.LANCZOS)).astype(float) / 255
    bx = CARA
    for _, vi, ti in p.f:
        for a in range(1, len(vi) - 1):
            A = [(q[vi[k]] - [bx[0], bx[1]]) / [bx[2] - bx[0], bx[3] - bx[1]] * tam for k in (0, a, a + 1)]
            B = [p.t[ti[k]] for k in (0, a, a + 1)]
            x0, x1 = int(min(c[0] for c in A)), int(max(c[0] for c in A)) + 1
            y0, y1 = int(min(c[1] for c in A)), int(max(c[1] for c in A)) + 1
            M_ = np.array([[A[1][0] - A[0][0], A[2][0] - A[0][0]], [A[1][1] - A[0][1], A[2][1] - A[0][1]]])
            if abs(np.linalg.det(M_)) < 1e-9: continue
            I = np.linalg.inv(M_)
            for x in range(max(x0, 0), min(x1 + 1, tam[0])):
                for y in range(max(y0, 0), min(y1 + 1, tam[1])):
                    s, r = I @ [x + 0.5 - A[0][0], y + 0.5 - A[0][1]]
                    if s < -0.02 or r < -0.02 or s + r > 1.02: continue
                    uv = B[0] + s * (B[1] - B[0]) + r * (B[2] - B[0])
                    c = t[min(511, max(0, int((1 - uv[1]) * 512))), min(511, max(0, int(uv[0] * 512)))]
                    j = tam[1] - 1 - y
                    k = c[3] * fuerza
                    img[j, x, :3] = img[j, x, :3] * (1 - k) + np.array([0.13, 0.09, 0.07]) * k

def celda(n, tam):
    if n == "liso":
        return np.dstack([np.full((tam[1], tam[0], 3), 0.5), np.ones((tam[1], tam[0]))])
    if n == "cara":
        out = []
        for s in ("young_caucasian_male", "old_caucasian_male", "young_caucasian_female", "old_caucasian_female"):
            t = (tam[0] // 4, tam[1])
            f = [x for x in glob.glob(f"{MH}/makehuman_system_assets/skins/{s}/*.png")][0]
            a = recorte(f, CARA, t)
            pinta_cejas(a, t, 0.95 if "_male" in s else 0.8)
            L = lin(a[..., :3])
            mej = lambda a, b: L[int(t[1] * a):int(t[1] * b), int(t[0] * 0.62):int(t[0] * 0.8)].reshape(-1, 3)
            m = np.median(np.r_[mej(0.36, 0.42), mej(0.58, 0.64)], 0)
            out.append(np.dstack([np.clip(L / m * 0.5, 0, 1), np.ones((t[1], t[0]))]))
        z = zona("cara", (tam[0] // 4, tam[1]))
        z[int(tam[1] * 0.86):, int(tam[0] / 4 * 0.9):] = False  # ahí la textura original trae la dirección de la página
        return np.concatenate([np.dstack([rellena(o[..., :3], z), o[..., 3]]) for o in out], 1)
    path, bx = TEX[n]
    if path == "ojo":
        path = f"{MH}/makehuman_system_assets/eyes/materials/brown_eye.png"
    if path == "ao":
        path = f"{MH}/makehuman_system_assets/clothes/male_casualsuit03/male_casualsuit03_ao.png"
    a = recorte(path, bx, tam)
    L = lin(a[..., :3])
    z = zona(n, tam)
    lum = L @ [0.21, 0.72, 0.07]
    if n in ("corto", "medio", "largo", "cola", "melena"):
        k = z & (a[..., 3] > 0.5)
        d = np.clip(0.5 * (lum / np.median(lum[k])) ** 0.55, 0, 1)
        return np.dstack([rellena(np.dstack([d] * 3), k), a[..., 3]])
    if n in ("ojos",):
        return np.dstack([L, np.zeros(lum.shape)])
    tinte = np.ones(lum.shape)
    if n == "saco":
        # Camisa y corbata, como vienen: lo claro y lo que tiene color.
        sat = a[..., :3].max(-1) - a[..., :3].min(-1)
        tinte = 1 - np.clip((np.maximum(lum * 3, sat * 5) - 0.35) * 4, 0, 1)
    if n == "campera":
        sat = a[..., 0] - a[..., 1]
        # La camisa a rayas que asoma: queda gris clara, lisa.
        k = np.asarray(Image.fromarray(((sat > 0.05) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(2))) / 255.0
        tinte = 1 - k
        L = L * (1 - k)[..., None] + np.array([0.42, 0.43, 0.45]) * k[..., None]
    if n == "remera":
        # Fuera el dibujo del pecho: lo que tiene color o es más oscuro que la tela.
        sat = a[..., :3].max(-1) - a[..., :3].min(-1)
        k = np.asarray(Image.fromarray((((sat > 0.04) | (lum < 0.55)) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7))) > 0
        lum = np.where(k, np.median(lum[z]), lum)
    if n == "zapatilla":
        # La suela y las tiras claras quedan blancas; el color es para la capellada.
        tinte = 1 - np.clip((lum / np.percentile(lum[z], 97) - 0.62) * 6, 0, 1)
        L = np.dstack([np.clip(lum / np.percentile(lum[z], 97), 0, 1) * 0.72] * 3)
    # Sobre lo que se ve: en el calzado, el interior oscuro bajaba el promedio y el color salía quemado.
    med = np.percentile(lum[z & (tinte > 0.9)], {"zapatilla": 80, "zapato": 70}.get(n, 50))
    ex = {"jean": 0.8, "saco": 0.7, "camisa": 0.9, "larga": 0.5, "musculosa": 0.0, "zapatilla": 0.8}.get(n, 1)
    d = np.clip(0.5 * (np.maximum(lum, 1e-4) / med) ** ex, 0, 1)
    rgb = np.dstack([d] * 3) * tinte[..., None] + L * (1 - tinte)[..., None]
    return np.dstack([rellena(rgb, z), tinte])

orden = sorted(CELDAS, key=lambda n: -CELDAS[n][1])
sitio, x, y, h = {}, 0, 0, 0
for n in orden:
    w_, h_ = CELDAS[n]
    if x + w_ + 4 > AN:
        x, y, h = 0, y + h + 4, 0
    sitio[n] = (x, y)
    x, h = x + w_ + 4, max(h, h_)
AL = (y + h + 7) // 8 * 8
atlas = np.zeros((AL, AN, 4))
atlas[..., :3], atlas[..., 3] = 0.5, 1
for n, (x, y) in sitio.items():
    w_, h_ = CELDAS[n]
    atlas[y:y + h_, x:x + w_] = celda(n, (w_, h_))
Image.fromarray(np.dstack([srgb(atlas[..., :3]) * 255, atlas[..., 3] * 255]).round().astype(np.uint8), "RGBA").save(f"{SAL}/ropa.png")
print("atlas", AN, AL)

# ------------------------------------------------------------------ salida para gente-armar.mjs
meta, blob = {"atlas": [AN, AL], "cara": CELDAS["cara"][0] / 4 / AN, "cuerpos": [n for n, _ in CUERPOS], "piezas": []}, []
for p in PIEZAS:
    x, y = sitio[p.celda]
    w_, h_ = CELDAS[p.celda]
    if p.celda == "cara": w_ = w_ // 4
    uv = np.full((len(p.vi), 2), 0.5) if p.celda == "liso" else np.clip(local(p), 0, 1)
    U = np.c_[(x + 1 + uv[:, 0] * (w_ - 2)) / AN, (y + 1 + (1 - uv[:, 1]) * (h_ - 2)) / AL]
    w = p.w if p.w.shape[1] == 13 else np.c_[p.w, np.zeros(len(p.w))]
    o = np.argsort(-w, 1)
    a, b = o[:, 0], o[:, 1]
    wa, wb = w[np.arange(len(w)), a], w[np.arange(len(w)), b]
    r = {"nombre": p.nombre, "tono": TONO[p.tono], "slot": p.slot, "mascara": p.mascara, "n": len(p.vi), "tri": len(p.tri)}
    meta["piezas"].append(r)
    blob += [p.tri.astype("<u4"), U.astype("<f4"), a.astype("<f4"), b.astype("<f4"), (wb / (wa + wb)).astype("<f4")]
    blob += [q.astype("<f4") for P_, N_ in zip(p.P, p.N) for q in (P_, N_)]
json.dump(meta, open(f"{SAL}/piezas.json", "w"))
with open(f"{SAL}/piezas.bin", "wb") as f:
    for b in blob:
        f.write(b.tobytes())
print(sum(p["tri"] for p in meta["piezas"]), "triángulos en", len(PIEZAS), "piezas")
