"""MakeHuman (CC0) en numpy: malla base, cuerpos (targets), ropa (.mhclo) y pesos de los huesos. Lo usa gente-cuerpos.py."""
import json, glob, os, functools
import numpy as np

MH = os.path.join(os.path.dirname(__file__), "cache", "gente", "mh")


def obj(path):
    """v (n,3), vt (m,2), caras: lista de (grupo, [vi...], [ti...])."""
    v, t, f, g = [], [], [], ""
    for l in open(path, encoding="utf-8", errors="replace"):
        p = l.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            t.append([float(x) for x in p[1:3]])
        elif p[0] == "g":
            g = p[1] if len(p) > 1 else ""
        elif p[0] == "f":
            q = [x.split("/") for x in p[1:]]
            f.append((g, [int(x[0]) - 1 for x in q], [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in q]))
    return np.array(v), np.array(t or [[0, 0]]), f


BASE, BASE_T, BASE_F = obj(f"{MH}/base/base.obj")


@functools.lru_cache(None)
def target(name):
    d = np.zeros_like(BASE)
    for l in open(f"{MH}/targets/{name}.target"):
        if l[0] != "#" and l.strip():
            i, x, y, z = l.split()
            d[int(i)] += [float(x), float(y), float(z)]
    return d


def cuerpo(receta):
    return BASE + sum(w * target(n) for n, w in receta.items())


SKEL = json.load(open(f"{MH}/base/default.mhskel"))
PESOS = json.load(open(f"{MH}/base/default_weights.mhw"))["weights"]


def junta(v, hueso, punta="head"):
    return v[SKEL["joints"][SKEL["bones"][hueso][punta]]].mean(0)


class Prenda:
    """Una .mhclo: cada vértice, atado a uno o a tres de la malla base."""

    def __init__(self, carpeta):
        path = glob.glob(f"{MH}/*/*/{carpeta}/*.mhclo")[0]
        self.dir = os.path.dirname(path)
        self.nombre = carpeta
        self.esc = {}
        self.borra = set()
        ref, w, off = [], [], []
        modo = ""
        for l in open(path, encoding="utf-8", errors="replace"):
            p = l.split()
            if not p or p[0][0] == "#":
                continue
            if p[0] in ("x_scale", "y_scale", "z_scale"):
                self.esc[p[0][0]] = (int(p[1]), int(p[2]), float(p[3]))
            elif p[0] == "obj_file":
                archivo = p[1]
            elif p[0] == "material":
                self.material = p[1]
            elif p[0] in ("verts", "delete_verts", "weights"):
                modo = p[0]
            elif modo == "verts" and p[0].lstrip("-").isdigit():
                if len(p) == 1:
                    ref.append([int(p[0])] * 3), w.append([1, 0, 0]), off.append([0, 0, 0])
                else:
                    ref.append([int(x) for x in p[:3]]), w.append([float(x) for x in p[3:6]]), off.append([float(x) for x in p[6:9]] if len(p) > 6 else [0, 0, 0])
            elif modo == "delete_verts":
                it = iter(range(len(p)))
                i = 0
                while i < len(p):
                    if i + 2 < len(p) and p[i + 1] == "-":
                        self.borra.update(range(int(p[i]), int(p[i + 2]) + 1))
                        i += 3
                    else:
                        if p[i].isdigit():
                            self.borra.add(int(p[i]))
                        i += 1
        self.ref, self.w, self.off = np.array(ref), np.array(w), np.array(off)
        self.v0, self.t, self.f = obj(os.path.join(self.dir, archivo))
        assert len(self.v0) == len(self.ref), (carpeta, len(self.v0), len(self.ref))

    def en(self, v):
        s = np.ones(3)
        for k, eje in enumerate("xyz"):
            if eje in self.esc:
                a, b, d = self.esc[eje]
                s[k] = abs(v[a, k] - v[b, k]) / d
        return (v[self.ref] * self.w[:, :, None]).sum(1) + self.off * s

    def pesos(self, W):
        q = np.clip((W[self.ref] * self.w[:, :, None]).sum(1), 0, None)
        return q / np.maximum(q.sum(1, keepdims=True), 1e-9)

    def textura(self, sufijo="diffuse"):
        c = [p for p in glob.glob(self.dir + "/*.png") if sufijo in p.lower()]
        return c[0] if c else None

    def islas(self):
        """Componentes conexas de la malla: por cara, su número (de la más grande a la más chica)."""
        padre = list(range(len(self.v0)))

        def r(a):
            while padre[a] != a:
                padre[a] = padre[padre[a]]
                a = padre[a]
            return a

        for _, q, _ in self.f:
            for b in q[1:]:
                padre[r(b)] = r(q[0])
        raiz = [r(q[0]) for _, q, _ in self.f]
        cu = {}
        for x in raiz:
            cu[x] = cu.get(x, 0) + 1
        orden = {x: i for i, x in enumerate(sorted(cu, key=lambda x: -cu[x]))}
        return [orden[x] for x in raiz]
