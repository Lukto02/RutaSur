// Lo que se le hace a cada modelo de moto antes de usarlo (motos.js): ruedas nuevas, materiales por pieza y la versión liviana.
//
// Los modelos traían ruedas de ocho o diez lados, fijas, y la textura pintaba de blanco o del color de la moto el motor, el asiento, los
// espejos y el escape. Acá se sacan los triángulos de cada rueda, se arma otra por código (cubierta redonda, llanta, rayos o aletas, disco y
// maza; con `eje`, para que gire) y lo mal pintado se corrige por zona. La pata de apoyo la lleva sólo la estacionada.
import * as T from "three";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

// [z, radio, medio ancho de lo que se saca] de cada rueda, en metros con la trompa a +z. baja: cuánto flotaba; gira: la de atrás estaba en el
// aire (la Cub venía en el caballete), se la apoya. rayos: de alambre; si no, de aletas.
export const RUEDAS = {
  cub: { del: [0.7, 0.268, 0.072], tras: [-0.565, 0.272, 0.062], ancho: 0.034, gira: 0.052, rayos: true, derecha: { x: -0.045, y: 0.98, z: 0.34, cae: 0.45, giro: -0.47 } },
  wave: { del: [0.668, 0.283, 0.056], tras: [-0.599, 0.283, 0.056], ancho: 0.038, aletas: 5, disco: 0.108 },
  titan: { del: [0.695, 0.302, 0.054], tras: [-0.614, 0.302, 0.054], ancho: 0.043, aletas: 6, disco: 0.125 },
  fz: { del: [0.702, 0.302, 0.06], tras: [-0.653, 0.312, 0.08], ancho: 0.052, aletas: 5, disco: 0.14 },
  scooter: { del: [0.685, 0.22, 0.075], tras: [-0.591, 0.22, 0.078], ancho: 0.044, baja: 0.064, lisa: true },
};
export const EJE0 = [0, 0, 0, 1];
const NEGRO = { c: [0.018, 0.018, 0.019], rm: [0.62, 0] },
  GOMA = { c: [0.022, 0.022, 0.023], rm: [0.92, 0] },
  ALU = { c: [0.42, 0.43, 0.44], rm: [0.34, 0.8] },
  FUNDIDO = { c: [0.2, 0.205, 0.21], rm: [0.55, 0.55] },
  ACERO = { c: [0.5, 0.5, 0.51], rm: [0.28, 0.9] },
  ALETA = { c: [0.05, 0.051, 0.054], rm: [0.38, 0.4] };

// Una malla sin índice con los atributos de motos.js.
class Piezas {
  p = [];
  n = [];
  c = [];
  rm = [];
  eje = [];
  e = EJE0;
  tri(a, b, d, na, nb, nd, m) {
    this.p.push(...a, ...b, ...d);
    this.n.push(...na, ...nb, ...nd);
    for (let i = 0; i < 3; i++) this.c.push(...m.c), this.rm.push(...m.rm), this.eje.push(...this.e);
  }
  // Perfil [[radio, x, material]...] girado alrededor del eje x en (y, z). Las normales, suaves salvo en quiebres de más de 50°.
  torno(perfil, y, z, segs) {
    const N = [];
    for (let i = 0; i + 1 < perfil.length; i++) {
      const dr = perfil[i + 1][0] - perfil[i][0], dx = perfil[i + 1][1] - perfil[i][1], l = Math.hypot(dr, dx) || 1;
      N.push([dx / l, -dr / l]);
    }
    const de = (i, j) => {
      const a = N[i], b = N[j];
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.64) return a;
      const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s);
      return [s[0] / l, s[1] / l];
    };
    for (let i = 0; i + 1 < perfil.length; i++) {
      const [r0, x0, m] = perfil[i], [r1, x1] = perfil[i + 1], n0 = de(i, i - 1), n1 = de(i, i + 1);
      for (let k = 0; k < segs; k++) {
        const a = (2 * Math.PI * k) / segs, b = (2 * Math.PI * (k + 1)) / segs,
          P = (r, x, t) => [x, y + r * Math.sin(t), z + r * Math.cos(t)],
          Q = (n, t) => [n[1], n[0] * Math.sin(t), n[0] * Math.cos(t)];
        if (r0 > 1e-4) this.tri(P(r0, x0, a), P(r0, x0, b), P(r1, x1, b), Q(n0, a), Q(n0, b), Q(n1, b), m);
        if (r1 > 1e-4) this.tri(P(r0, x0, a), P(r1, x1, b), P(r1, x1, a), Q(n0, a), Q(n1, b), Q(n1, a), m);
      }
    }
  }
  // Barra de sección rectangular o de tres lados entre dos puntos. w: lado a lo ancho del plano de la rueda; d: a lo largo de x.
  barra(a, b, w, d, m, lados = 4, w1 = w) {
    const u = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize(),
      x = new T.Vector3(1, 0, 0).addScaledVector(u, -u.x).normalize(),
      v = new T.Vector3().crossVectors(u, x);
    const P = (c, k, an) => {
      const t = (2 * Math.PI * (k + 0.5)) / lados, q = 1 / Math.cos(Math.PI / lados);
      return [0, 1, 2].map((i) => c[i] + ((x.getComponent(i) * Math.cos(t) * d) / 2 + (v.getComponent(i) * Math.sin(t) * an) / 2) * q);
    };
    for (let k = 0; k < lados; k++) {
      const t = (2 * Math.PI * (k + 1)) / lados, n = [0, 1, 2].map((i) => x.getComponent(i) * Math.cos(t) + v.getComponent(i) * Math.sin(t));
      this.tri(P(a, k, w), P(a, k + 1, w), P(b, k + 1, w1), n, n, n, m);
      this.tri(P(a, k, w), P(b, k + 1, w1), P(b, k, w1), n, n, n, m);
    }
  }
  geometria(blanco) {
    const g = new T.BufferGeometry(), n = this.p.length / 3, f = (k, a) => g.setAttribute(k, new T.Float32BufferAttribute(a, a.length / n));
    // El torno y las barras no cuidan el sentido: cada triángulo mira hacia donde va su normal.
    for (let i = 0; i < n; i += 3) {
      const v = (k) => new T.Vector3().fromArray(this.p, 3 * (i + k)), a = v(0), c = v(1).sub(a).cross(v(2).sub(a));
      let d = 0;
      for (let k = 0; k < 3; k++) d += c.dot(new T.Vector3().fromArray(this.n, 3 * (i + k)));
      if (d < 0) for (const q of [this.p, this.n]) for (let k = 0; k < 3; k++) [q[3 * (i + 1) + k], q[3 * (i + 2) + k]] = [q[3 * (i + 2) + k], q[3 * (i + 1) + k]];
    }
    f("position", this.p), f("normal", this.n), f("color", this.c), f("rm", this.rm), f("eje", this.eje);
    f("uv", Array.from({ length: 2 * n }, (_, i) => blanco[i % 2]));
    for (const k of ["tint", "lamp", "head"]) f(k, new Array(n).fill(0));
    return g;
  }
}

function rueda(b, z, R, r, dobla, liviana) {
  const w = r.ancho, y = R, rl = R * (r.lisa ? 0.56 : 0.78), lejos = liviana === 2, segs = lejos ? 9 : liviana ? 14 : 30;
  b.e = [0, y, z, dobla ? 3 : 2];
  // Cubierta: del talón de un lado al del otro, redonda arriba.
  const cub = [], N = lejos ? 3 : liviana ? 5 : 9;
  cub.push([rl, -w * 0.72, GOMA]);
  for (let i = 0; i <= N; i++) {
    const t = -1.25 + (2.5 * i) / N;
    cub.push([rl + (R - rl) * (0.42 + 0.58 * Math.cos(t * 0.98)) , w * Math.sin(t) / Math.sin(1.25), GOMA]);
  }
  cub.push([rl, w * 0.72, GOMA]);
  const mayor = Math.max(...cub.map((q) => q[0]));
  for (const q of cub) if (q[0] > rl) q[0] = rl + ((q[0] - rl) * (R - rl)) / (mayor - rl);
  b.torno(cub, y, z, segs);
  const llanta = r.rayos ? ACERO : r.lisa ? ALU : ALETA;
  if (r.lisa) {
    for (const s of [-1, 1]) b.torno([[rl, s * w * 0.72, llanta], [rl * 0.86, s * w * 0.7, llanta], [rl * 0.7, s * w * 0.35, llanta], [rl * 0.36, s * w * 0.4, llanta], [rl * 0.3, s * w * 0.75, FUNDIDO], [0, s * w * 0.78, FUNDIDO]], y, z, lejos ? 6 : liviana ? 10 : 24);
    return;
  }
  if (lejos) {
    b.torno([[rl + 0.002, -w * 0.6, llanta], [rl - 0.02, 0, llanta], [rl + 0.002, w * 0.6, llanta]], y, z, segs);
    for (let k = 0; k < 5; k++) b.barra([0, y, z], [0, y + rl * Math.sin(k * 1.2566), z + rl * Math.cos(k * 1.2566)], r.rayos ? 0.012 : 0.034, r.rayos ? 0.012 : w, llanta, 3);
    b.torno([[0.07, -w, FUNDIDO], [0.07, w, FUNDIDO]], y, z, 5);
    return;
  }
  for (const s of [-1, 1]) b.torno([[rl + 0.002, s * w * 0.74, llanta], [rl - 0.012, s * w * 0.72, llanta], [rl - 0.02, s * w * 0.3, llanta], [rl - 0.022, 0, llanta]], y, z, segs);
  const maza = r.rayos ? 0.052 : 0.036;
  const ms = liviana ? 8 : 16;
  b.torno([[0, -w * 1.02, FUNDIDO], [maza * 0.7, -w * 1.02, FUNDIDO], [maza, -w * 0.8, FUNDIDO], [maza, w * 0.8, FUNDIDO], [maza * 0.7, w * 1.02, FUNDIDO], [0, w * 1.02, FUNDIDO]], y, z, ms);
  const P = (r1, a, x) => [x, y + r1 * Math.sin(a), z + r1 * Math.cos(a)];
  if (r.rayos) {
    const n = liviana ? 12 : 36;
    for (let k = 0; k < n; k++) {
      const a = (2 * Math.PI * k) / n, s = k % 2 ? 1 : -1, q = (k >> 1) % 2 ? 0.5 : -0.5;
      b.barra(P(maza, a + q, s * w * 0.7), P(rl - 0.018, a, 0), liviana ? 0.005 : 0.0032, liviana ? 0.005 : 0.0032, ACERO, 3);
    }
  } else
    for (let k = 0; k < r.aletas; k++) {
      const a = (2 * Math.PI * k) / r.aletas;
      b.barra(P(maza * 0.8, a, 0), P(rl - 0.016, a + 0.16, 0), 0.05, w * 0.75, ALETA, 4, 0.026);
    }
  // Freno: disco perforado adelante, campana atrás.
  if (r.disco && dobla) {
    const x = -w * 1.0;
    b.torno([[r.disco * 0.66, x - 0.002, ACERO], [r.disco, x - 0.002, ACERO], [r.disco, x + 0.002, ACERO], [r.disco * 0.66, x + 0.002, ACERO]], y, z, liviana ? 12 : 28);
    for (let k = 0; k < 5; k++) b.barra(P(maza * 0.7, k * 1.2566, x), P(r.disco * 0.7, k * 1.2566 + 0.25, x), 0.014, 0.004, ALETA);
    if (!liviana)
      for (let k = 0; k < 24; k++) {
        const c = P(r.disco * (k % 2 ? 0.76 : 0.89), k * 0.2618, x), h = 0.0055;
        for (const s of [-1, 1]) {
          const n = [s, 0, 0], X = x + s * 0.0024, q = [[-h, 0], [0, h], [h, 0], [0, -h]].map(([u, v]) => [X, c[1] + u, c[2] + v]);
          b.tri(q[0], q[1], q[2], n, n, n, NEGRO), b.tri(q[0], q[2], q[3], n, n, n, NEGRO);
        }
      }
    // El caliper no gira.
    b.e = [0, y, z, 1];
    b.barra(P(r.disco * 0.86, 0.75, x), P(r.disco * 0.86, 1.35, x), 0.05, 0.036, NEGRO);
  } else {
    const x = w * 1.0;
    b.torno([[r.disco ? 0.075 : 0.068, x * 0.2, FUNDIDO], [r.disco ? 0.075 : 0.068, x * 0.98, FUNDIDO], [0.05, x * 1.12, FUNDIDO], [0, x * 1.12, FUNDIDO]], y, z, liviana ? 10 : 22);
  }
}
/** Las dos ruedas de un tipo, en el lugar de las del modelo. liviana: 1 la de siempre; 2 la de lejos. */
export function ruedas(tipo, blanco, liviana = false) {
  const r = RUEDAS[tipo], b = new Piezas();
  rueda(b, r.del[0], r.del[1], r, true, liviana);
  rueda(b, r.tras[0], r.tras[1], r, false, liviana);
  return b.geometria(blanco);
}
/** La pata de costado de la estacionada: del cuadro al piso con la moto recostada 10° a su izquierda (+x). */
export function pata(blanco) {
  const b = new Piezas();
  b.barra([0.07, 0.27, -0.02], [0.215, 0.045, -0.1], 0.018, 0.018, NEGRO);
  b.barra([0.2, 0.043, -0.13], [0.23, 0.047, -0.07], 0.03, 0.012, NEGRO);
  return b.geometria(blanco);
}

/** Lector de una textura: tex(u, v) → [r, g, b] lineal. */
export function lector(img) {
  const c = img.getContext ? img : Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (c !== img) ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height).data, lin = (v) => Math.pow(v / 255, 2.2);
  return (u, v) => {
    const i = 4 * (Math.min(c.height - 1, Math.max(0, Math.floor(v * c.height))) * c.width + Math.min(c.width - 1, Math.max(0, Math.floor(u * c.width))));
    return [lin(px[i]), lin(px[i + 1]), lin(px[i + 2])];
  };
}

// La Cub venía con el manubrio girado unos 27° (y la rueda, la horquilla y el canasto con él): andaba derecho mirando de costado. Se enderezan las
// piezas sueltas de adelante alrededor del eje de la dirección.
function endereza(g, { x, y, z, cae, giro }) {
  const p = g.attributes.position.array, nn = g.attributes.normal.array, n = p.length / 3, ids = new Map(), par = [], V = new Int32Array(n);
  const f = (i) => {
    while (par[i] !== i) i = par[i] = par[par[i]];
    return i;
  };
  for (let i = 0; i < n; i++) {
    const k = Math.round(p[3 * i] * 1e3) + "," + Math.round(p[3 * i + 1] * 1e3) + "," + Math.round(p[3 * i + 2] * 1e3);
    if (!ids.has(k)) ids.set(k, par.push(par.length) - 1);
    V[i] = ids.get(k);
  }
  for (let i = 0; i < n; i += 3) (par[f(V[i])] = f(V[i + 1])), (par[f(V[i + 1])] = f(V[i + 2]));
  const caja = new Map(), q = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const r = f(V[i]);
    if (!caja.has(r)) caja.set(r, new T.Box3());
    caja.get(r).expandByPoint(q.fromArray(p, 3 * i));
  }
  const M = new T.Matrix4().makeTranslation(0, y, z).multiply(new T.Matrix4().makeRotationAxis(new T.Vector3(0, Math.cos(cae), -Math.sin(cae)), giro)).multiply(new T.Matrix4().makeTranslation(-x, -y, -z)),
    N = new T.Matrix3().getNormalMatrix(M);
  for (let i = 0; i < n; i++) {
    const b = caja.get(f(V[i])), c = (b.min.z + b.max.z) / 2;
    if (b.min.z > 0.1 && (c > 0.42 || b.min.y > 0.6)) q.fromArray(p, 3 * i).applyMatrix4(M).toArray(p, 3 * i), q.fromArray(nn, 3 * i).applyMatrix3(N).normalize().toArray(nn, 3 * i);
    else p[3 * i] -= x;
  }
}

/**
 * Deja la geometría de `prepare` sin ruedas ni pata, apoyada en el piso, y con los materiales corregidos. tex: `lector` del atlas del modelo.
 */
export function taller(tipo, g, blanco, tex) {
  const r = RUEDAS[tipo], A = g.attributes, n = A.position.count / 3;
  if (r.derecha) endereza(g, r.derecha);
  if (r.baja) g.translate(0, -r.baja, 0);
  if (r.gira) {
    const [z] = r.del, an = -r.gira / (z - r.tras[0]);
    g.translate(0, 0, -z).rotateX(an).translate(0, 0, z);
  }
  const p = A.position.array, nn = A.normal.array, uv = A.uv.array, col = A.color.array, tint = A.tint.array, rm = A.rm.array, head = A.head.array, lamp = A.lamp.array;
  const queda = [];
  const pone = (t, m, tn = 0) => {
    for (let v = 3 * t; v < 3 * t + 3; v++) uv.set(blanco, 2 * v), col.set(m.c, 3 * v), rm.set(m.rm, 2 * v), (tint[v] = tn);
  };
  const PINTURA = { c: [1, 1, 1], rm: [0.24, 0.15] };
  for (let t = 0; t < n; t++) {
    let fuera = false;
    for (const [z, R, x] of [r.del, r.tras]) {
      let d = true;
      for (let v = 0; v < 3 && d; v++) {
        const i = 9 * t + 3 * v;
        const q = Math.hypot(p[i + 2] - z, p[i + 1] - R);
        d = q < R + (r.derecha && z > 0 && p[i + 1] < (tint[3 * t] > 0.5 ? 0.42 : 0.62) ? 0.06 : 0.02) && (Math.abs(p[i]) < x || (r.derecha && z > 0 && q > 0.55 * R && Math.abs(p[i]) < 0.135));
      }
      fuera ||= d;
    }
    const m = (k, a = p) => (a[9 * t + k] + a[9 * t + 3 + k] + a[9 * t + 6 + k]) / 3, x = Math.abs(m(0)), y = m(1), z = m(2), ny = m(1, nn);
    // El caballete o la pata del modelo: lo que llega al piso en el medio.
    if (z > r.tras[0] + r.tras[1] && z < r.del[0] - r.del[1] && y < 0.13) fuera = true;
    if (fuera) continue;
    queda.push(t);
    if (head[3 * t] > 0.5 || lamp[3 * t] > 0.5) continue;
    const c = tex((uv[6 * t] + uv[6 * t + 2] + uv[6 * t + 4]) / 3, (uv[6 * t + 1] + uv[6 * t + 3] + uv[6 * t + 5]) / 3).map((v, k) => v * col[9 * t + k]),
      rojo = c[0] > (tipo === "titan" ? 0.02 : 0.1) && c[1] < (tipo === "wave" || (y < 0.55 && tipo !== "titan") ? 0.6 : tipo === "titan" ? 0.3 : 0.14) * c[0], lum = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], pintado = tint[3 * t] > 0.5,
      claro = !pintado && lum > 0.25;
    if (tipo === "titan") {
      if (pintado && ((y > 1.0 && z < 0.42) || (y < 0.46 && z < 0.4))) pone(t, NEGRO);
      else if (z < -0.08 && z > -0.62 && y > 0.74 && x < 0.13 && ny > 0.3) pone(t, { ...NEGRO, rm: [0.8, 0] });
      else if (y < 0.6 && z > 0.5 && x > 0.06) pone(t, y < 0.42 ? FUNDIDO : ACERO);
      else if (claro && y < 0.64 && z < 0.4) pone(t, y > 0.42 ? FUNDIDO : ALU);
      else if (pintado || rojo) pone(t, PINTURA, 1);
    } else if (tipo === "wave") {
      if ((z < 0.12 && z > -0.74 && y > 0.62 && x < 0.14 && ny > 0.4) || (y > 0.93 && x > 0.2) || (!pintado && !rojo && lum < 0.2 && y > 0.45)) pone(t, { ...NEGRO, rm: [0.8, 0] });
      else if (z > 0.5 && y < 0.6 && x > 0.062) pone(t, y < 0.42 ? FUNDIDO : ACERO);
      else if (y < 0.47 && z < 0.42 && (pintado || lum > 0.12) && (z < -0.2 || y < 0.36)) pone(t, claro ? ALU : FUNDIDO);
      else if (pintado || rojo || (lum > 0.1 && y > 0.4 && !(z > 0.3 && y > 0.8 && x < 0.09))) pone(t, PINTURA, 1);
    } else if (tipo === "scooter") {
      const azul = c[2] > 1.15 * c[0] && !pintado;
      if (pintado || (rojo && z > -0.8) || (y < 0.54 && y > 0.3 && x > 0.05 && lum > 0.04 && (z > 0.5 || z < -0.3) && (c[0] > 1.25 * c[1] || lum > 0.35)) || (azul && y > 0.75 && z > 0.3 && lum > 0.02)) pone(t, PINTURA, 1);
      else if (azul) pone(t, y > 0.62 ? ALU : FUNDIDO);
    } else if (tipo === "cub") {
      // La chapa roja, con mugre horneada: todo rojo es pintura (el voto de texel dejaba manchas rojas en una Cub azul).
      if (pintado || (c[0] > 0.012 && c[1] < 0.4 * c[0])) pone(t, { c: [0.92, 0.92, 0.92], rm: [0.32, 0.1] }, 1);
    }
  }
  const out = new T.BufferGeometry();
  for (const [k, a] of Object.entries(A)) {
    const s = 3 * a.itemSize, arr = new Float32Array(queda.length * s);
    queda.forEach((t, i) => arr.set(a.array.subarray(t * s, t * s + s), i * s));
    out.setAttribute(k, new T.BufferAttribute(arr, a.itemSize));
  }
  return out;
}

/** La misma malla en unos `meta` triángulos, con su textura: la que anda en el tránsito y la de media distancia. */
const hechas = new WeakMap(); // el piloto va con y sin chaleco, y el acompañante es uno para todas
export function aligerar(g, meta, error = 0.03) {
  if (!hechas.has(g)) hechas.set(g, reduce(g, meta, error));
  return hechas.get(g);
}
function reduce(g, meta, error) {
  const A = g.attributes, n = A.position.count;
  if (n / 3 <= meta) return g;
  // Posiciones juntas (4 mm); con los atributos aparte, cada costura de textura era un borde que no se podía tocar.
  const ids = new Map(), indice = new Uint32Array(n), P = [], S = [];
  for (let i = 0; i < n; i++) {
    // Todo en un número (menos de 2^53): con textos tardaba el triple.
    const q = A.position.array,
      k = ((Math.round(q[3 * i] * 400) + 512) * 1024 + Math.round(q[3 * i + 1] * 400) + 128) * 1024 + Math.round(q[3 * i + 2] * 400) + 512 + (((A.tint.array[i] * 301 + Math.round(A.uv.array[2 * i] * 300)) * 301 + Math.round(A.uv.array[2 * i + 1] * 300)) % 4194304) * 2 ** 31;
    let id = ids.get(k);
    if (id === undefined) ids.set(k, (id = P.length / 3)), P.push(...A.position.array.subarray(3 * i, 3 * i + 3)), S.push({ i, n: [0, 0, 0] });
    for (let c = 0; c < 3; c++) S[id].n[c] += A.normal.array[3 * i + c];
    indice[i] = id;
  }
  const V = Float32Array.from(S.flatMap(({ i }) => [A.uv.array[2 * i], A.uv.array[2 * i + 1], A.color.array[3 * i], A.color.array[3 * i + 1], A.color.array[3 * i + 2], A.tint.array[i]]));
  const [idx] = MeshoptSimplifier.simplifyWithAttributes(indice, Float32Array.from(P), 3, V, 6, [0.6, 0.6, 0.1, 0.1, 0.1, 0.2], null, meta * 3, error, ["Permissive"]);
  const out = new T.BufferGeometry(), m = idx.length;
  for (const [k, a] of Object.entries(A)) {
    const s = a.itemSize, arr = new Float32Array(m * s);
    for (let i = 0; i < m; i++) {
      const q = S[idx[i]];
      if (k === "normal") {
        const l = Math.hypot(...q.n) || 1;
        for (let c = 0; c < 3; c++) arr[3 * i + c] = q.n[c] / l;
      } else arr.set(a.array.subarray(q.i * s, q.i * s + s), i * s);
    }
    out.setAttribute(k, new T.BufferAttribute(arr, s));
  }
  return out;
}
