// La puerta del patrullero cuando se baja el agente (agentes.js). El auto del tránsito es una malla sola y no tiene puerta: se le recorta la chapa
// de ese lado, se la dibuja aparte girando en la bisagra y abajo queda el hueco oscuro, con los mismos triángulos.
import * as T from "three";

/**
 * Recorta de `g` (la trompa a -z) lo que queda adentro de los planos [[eje, signo, valor], ...] (signo · p[eje] >= signo · valor), con todos sus
 * atributos. Devuelve una geometría sin índice con el origen en `centro`, o null si no hay nada. Los triángulos cruzados se parten en el borde.
 */
export function recorte(g, planos, centro = [0, 0, 0], acepta = () => true) {
  const A = Object.entries(g.attributes).filter(([, a]) => !a.isInstancedBufferAttribute),
    P = g.attributes.position,
    I = g.index,
    n = I ? I.count : P.count,
    get = ["getX", "getY", "getZ", "getW"],
    lee = (i) => A.map(([, a]) => Array.from({ length: a.itemSize }, (_, k) => a[get[k]](i))),
    iP = A.findIndex(([k]) => k === "position"),
    out = A.map(() => []);
  const [ej] = [planos.map(([e, s, v]) => (q) => s * (q[iP][e] - v))];
  for (let t = 0; t < n; t += 3) {
    const ix = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k));
    // Barato primero: casi todos los triángulos quedan enteros afuera.
    if (planos.some(([e, s, v]) => ix.every((i) => s * (P[get[e]](i) - v) < 0))) continue;
    let poli = ix.map(lee);
    if (!acepta(poli.map((q) => q[iP]))) continue;
    for (const f of ej) {
      const sale = [];
      for (let k = 0; k < poli.length; k++) {
        const a = poli[k],
          b = poli[(k + 1) % poli.length],
          fa = f(a),
          fb = f(b);
        if (fa >= 0) sale.push(a);
        if (fa * fb < 0) {
          const u = fa / (fa - fb);
          // Los que son un código y no una medida (la rueda, la luz) no se mezclan: el del que está adentro.
          sale.push(a.map((v, j) => v.map((x, m) => (A[j][0] === "eje" ? (fa >= 0 ? a : b)[j][m] : x + (b[j][m] - x) * u))));
        }
      }
      poli = sale;
      if (poli.length < 3) break;
    }
    for (let k = 1; k + 1 < poli.length; k++) for (const v of [poli[0], poli[k], poli[k + 1]]) v.forEach((x, j) => out[j].push(...(j === iP ? x.map((c, m) => c - centro[m]) : x)));
  }
  if (!out[iP].length) return null;
  const r = new T.BufferGeometry();
  A.forEach(([k, a], j) => {
    const C = a.array.constructor,
      // Los normalizados vuelven a su escala.
      m = a.normalized ? { Uint8Array: 255, Int8Array: 127, Uint16Array: 65535, Int16Array: 32767 }[C.name] || 1 : 1;
    r.setAttribute(k, new T.BufferAttribute(C.from(out[j], (v) => (m > 1 ? Math.round(v * m) : v)), a.itemSize, a.normalized));
  });
  return r;
}

/** Dónde está la puerta de adelante: detrás de la rueda de adelante. lado: 1 derecha, -1 izquierda. */
export function medidas(g, L, W) {
  const e = g.attributes.eje;
  let del = -0.29 * L;
  if (e) {
    let z = 0,
      n = 0;
    for (let i = 0; i < e.count; i++) if (e.getW(i) > 2.5) (z += e.getZ(i)), n++;
    if (n) del = z / n;
  }
  return { z0: del + 0.52, z1: del + 1.58, y0: 0.27, x: 0.3 * W };
}

const TOPE = 1.05; // rad, abierta del todo
export class Puerta {
  constructor(root) {
    this.root = root;
    this.armadas = new Map();
    this.m = new T.Matrix4();
    this.r = new T.Matrix4();
    this.color = new T.Color();
    this.en = null;
  }
  arma(g, lado) {
    const key = g.mesh.name + lado;
    if (this.armadas.has(key)) return this.armadas.get(key);
    const geo = g.mesh.geometry,
      { z0, z1, y0, x } = medidas(geo, g.L, g.model?.W || 1.75),
      eje = [lado * (g.model?.W || 1.75) * 0.47, 0, z0],
      // Del costado: lo que mira para afuera (o es vidrio de ese lado), no el tablero ni el piso.
      chapa = recorte(geo, [[0, lado, lado * x], [1, 1, y0], [2, 1, z0], [2, -1, z1]], eje, ([a, b, c]) => {
        const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
          ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
          nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        return lado * nx > 0.45 * Math.hypot(nx, ny, nz);
      });
    let r = null;
    if (chapa) {
      for (const [k, v] of [["brake", [0, 0, 0, 1]], ["dent", [0, 0, 0, 0]]]) if (geo.attributes[k]) chapa.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(v), 4));
      const malla = new T.InstancedMesh(chapa, g.mesh.material, 1),
        // El hueco: los mismos triángulos, casi negros, encima de la chapa del auto; y el tapizado, por adentro de la puerta.
        plano = (o) => {
          const q = new T.BufferGeometry();
          q.setAttribute("position", chapa.attributes.position);
          q.setAttribute("normal", chapa.attributes.normal);
          return new T.Mesh(q, o);
        },
        hueco = plano(new T.MeshBasicMaterial({ color: 0x15171a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 })),
        forro = plano(new T.MeshLambertMaterial({ color: 0x2b2d30, side: T.BackSide }));
      malla.setColorAt(0, this.color.setRGB(1, 1, 1));
      malla.castShadow = malla.receiveShadow = true;
      for (const o of [malla, hueco, forro]) {
        o.frustumCulled = false;
        o.matrixAutoUpdate = o.visible = false;
        o.name = "puerta del patrullero";
        this.root.add(o);
      }
      r = { malla, hueco, forro, eje, lado };
    }
    this.armadas.set(key, r);
    return r;
  }
  /** que: { c (el patrullero), lado, k de 0 a 1 } o null. Va después de city.draw: usa la pose con que se dibujó. */
  update(que) {
    const s = que?.k > 0.001 ? que.c.slot : null,
      a = s?.g?.model ? this.arma(s.g, que.lado) : null;
    if (this.en && this.en !== a) for (const o of [this.en.malla, this.en.hueco, this.en.forro]) o.visible = false;
    this.en = a;
    if (!a) return;
    s.g.mesh.getMatrixAt(s.i, this.m);
    s.g.mesh.getColorAt(s.i, this.color);
    a.malla.setColorAt(0, this.color);
    a.malla.instanceColor.needsUpdate = true;
    this.m.multiply(this.r.makeTranslation(...a.eje));
    a.hueco.matrix.copy(this.m);
    // La bisagra adelante: el borde de atrás sale para afuera.
    this.m.multiply(this.r.makeRotationY(a.lado * TOPE * que.k));
    a.malla.matrix.copy(this.m);
    a.forro.matrix.copy(this.m);
    for (const o of [a.malla, a.hueco, a.forro]) (o.visible = true), (o.matrixWorldNeedsUpdate = true);
  }
}
