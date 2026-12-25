// Los cuerpos de los animales, hechos por código (sin modelos de nadie): volúmenes redondeados que se funden entre sí, como arcilla, pasados a malla y
// reducidos a dos niveles.      node survey/animales-cuerpos.mjs      -> public/animales/cuerpos.bin (lo lee src/rutas/animales-cuerpos.js)
//
// La trompa va hacia -z y las patas apoyan en y = 0. Cada parte lleva su color, si toma el pelo del animal y con qué se mueve.
import fs from "node:fs";
import { MeshoptSimplifier as S } from "meshoptimizer";
await S.ready;
const { hypot, max, min, abs, sin, cos, PI, exp, sqrt } = Math;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  suave = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => (v / 255) ** 2.2);
// tinte: 0 color propio, 1 el pelo, 2 ojo, 3 blanco en los "careta" (cara y panza de Hereford), si no el pelo.
const PELO = 1, OJO = 2, CARETA = 3;

class Cuerpo {
  constructor() {
    this.p = [];
    this.grupo = null;
  }
  // Tubo por puntos [x, y, z, r, (achatado en x)]; k: cuánto se funde con lo demás. mov: { hueso } de qué se cuelga.
  tubo(pts, { k = 0.05, color = null, tinte = PELO, mov = null, espejo = false } = {}) {
    for (const s of espejo ? [-1, 1] : [1])
      for (let i = 0; i < max(1, pts.length - 1); i++) {
        const a = pts[i],
          b = pts[i + 1] || a;
        this.p.push({ a: [s * a[0], a[1], a[2]], b: [s * b[0], b[1], b[2]], ra: a[3], rb: b[3], ax: a[4] || 1, bx: b[4] || 1, k, color: color === null ? null : hex(color), tinte, mov: typeof mov === "function" ? mov(s) : mov });
      }
    return this;
  }
}
// Distancia (aproximada) a un tubo cónico de sección ovalada: x se estira por el achatado antes de medir.
function dist(q, x, y, z) {
  const { a, b } = q,
    vx = b[0] - a[0], vy = b[1] - a[1], vz = b[2] - a[2],
    l = vx * vx + vy * vy + vz * vz,
    t = l > 0 ? clamp(((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) / l) : 0,
    e = q.ax + (q.bx - q.ax) * t,
    r = q.ra + (q.rb - q.ra) * t,
    d = hypot((x - a[0] - vx * t) / e, y - a[1] - vy * t, z - a[2] - vz * t);
  return (d - r) * min(1, e < 1 ? e + (1 - e) * 0.45 : 1);
}
function campo(C, x, y, z) {
  let d = 1e9;
  for (const q of C.p) {
    const e = dist(q, x, y, z),
      k = q.k,
      h = max(k - abs(d - e), 0) / k;
    d = min(d, e) - h * h * k * 0.25;
  }
  return C.grano ? d + C.grano(x, y, z) : d;
}
// Malla por celdas (surface nets): un vértice por celda cruzada, en el promedio de los cruces.
function malla(C, paso) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of C.p) for (const [p, r, e] of [[q.a, q.ra, q.ax], [q.b, q.rb, q.bx]]) for (let c = 0; c < 3; c++) {
    const m = r * (c ? 1 : max(1, e)) + 0.05;
    (lo[c] = min(lo[c], p[c] - m)), (hi[c] = max(hi[c], p[c] + m));
  }
  const n = lo.map((v, c) => Math.ceil((hi[c] - v) / paso) + 1),
    F = new Float32Array(n[0] * n[1] * n[2]),
    I = (i, j, k) => i + n[0] * (j + n[1] * k);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) F[I(i, j, k)] = campo(C, lo[0] + i * paso, lo[1] + j * paso, lo[2] + k * paso);
  const V = [], T = [], de = new Map(), L = [];
  for (let e = 0; e < 12; e++) {
    const c = e >> 2, u = (c + 1) % 3, w = (c + 2) % 3, a = [0, 0, 0], b = [0, 0, 0];
    (a[u] = b[u] = e & 1), (a[w] = b[w] = (e >> 1) & 1), (b[c] = 1);
    L.push([a, b]);
  }
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let s = 0;
    const p = [0, 0, 0];
    for (const [a, b] of L) {
      const f = F[I(i + a[0], j + a[1], k + a[2])], g = F[I(i + b[0], j + b[1], k + b[2])];
      if (f < 0 === g < 0) continue;
      const t = f / (f - g);
      for (let c = 0; c < 3; c++) p[c] += a[c] + (b[c] - a[c]) * t;
      s++;
    }
    if (!s) continue;
    de.set(I(i, j, k), V.length / 3);
    V.push(lo[0] + (i + p[0] / s) * paso, lo[1] + (j + p[1] / s) * paso, lo[2] + (k + p[2] / s) * paso);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const f = F[I(i, j, k)] < 0;
    for (let c = 0; c < 3; c++) {
      const o = [0, 0, 0], u = [0, 0, 0], w = [0, 0, 0];
      (o[c] = 1), (u[(c + 1) % 3] = 1), (w[(c + 2) % 3] = 1);
      if (f === F[I(i + o[0], j + o[1], k + o[2])] < 0) continue;
      const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => de.get(I(i - a * u[0] - b * w[0], j - a * u[1] - b * w[1], k - a * u[2] - b * w[2])));
      if (q.some((v) => v === undefined)) continue;
      f ? T.push(q[0], q[1], q[2], q[0], q[2], q[3]) : T.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  return { V: new Float32Array(V), T: new Uint32Array(T) };
}

// Las cuatro patas: cadera, codo o rodilla, el pliegue (carpo o garrón) y el vaso. f: fase del trote; las de atrás suman 10 (el paso las corre).
function patas(C, { x, za, zb, y, yb = y, r, caña, vaso, pie = 0x2a2522, dedos = 0, color = null, tinte = PELO, abre = 0, garron = 0.1 }) {
  for (const [z, Y, atras] of [[za, y, 0], [zb, yb, 1]]) {
    const pliegue = atras ? Y * 0.5 : Y * 0.44,
      zp = atras ? z + garron * Y : z + 0.01,
      mov = (s) => ({ f: (atras ? (s > 0 ? 0 : PI) + 10 : s > 0 ? PI : 0), y: Y, z, ky: pliegue, kz: zp }),
      o = { mov, espejo: true, color, tinte, k: 0.04 };
    if (atras) {
      C.tubo([[x * 0.8, Y + 0.02, z - 0.02 * Y, r * 1.75, 0.62], [x, Y * 0.72, z - 0.05 * Y, r * 1.1, 0.75], [x * 1.02, pliegue + 0.03 * Y, zp - 0.02 * Y, caña * 1.35]], { ...o, k: 0.1 });
      C.tubo([[x * 1.02, pliegue + 0.04 * Y, zp + 0.012 * Y, caña * 1.3], [x + abre, Y * 0.12, z + 0.03 * Y, caña]], o);
    } else {
      C.tubo([[x * 0.85, Y + 0.04, z + 0.02, r * 1.35, 0.62], [x, Y * 0.72, z + 0.02 * Y, r * 0.85, 0.85], [x, pliegue, zp, caña * 1.3]], { ...o, k: 0.09 });
      C.tubo([[x, pliegue, zp, caña * 1.3], [x + abre, Y * 0.13, z, caña]], o);
    }
    const zf = atras ? z + 0.03 * Y : z;
    C.tubo([[x + abre, Y * 0.13, zf, caña * 1.18], [x + abre, vaso * 1.3, zf - 0.035 * Y, vaso * 0.95]], o);
    if (dedos) C.tubo([[x + abre, vaso * 0.75, zf - 0.02 * Y, vaso * 0.75], [x + abre, vaso * 0.6, zf - 0.02 * Y - vaso * 1.3, vaso * 0.6]], { ...o, k: 0.02, color: dedos === 1 ? color : pie, tinte: dedos === 1 ? tinte : 0 });
    else C.tubo([[x + abre, vaso * 0.95, zf - 0.04 * Y, vaso * 0.95], [x + abre, vaso * 0.35, zf - 0.055 * Y, vaso * 1.05]], { ...o, k: 0.012, color: pie, tinte: 0 });
  }
}
const ruido = (x, y, z) => sin(x * 1.7 + 3 * sin(z * 0.9)) * sin(y * 1.9 + 2 * sin(x * 1.1)) * sin(z * 1.8 + 2 * sin(y * 1.3));
// cuello: [y, z, giro al bajar la cabeza]; lo que va con él pesa según cuánto se aleja del pecho. cola: [y, z].
const ESPECIES = {
  vaca: { L: 2.3, cuello: [1.12, -0.5, -1.05], cola: [1.28, 0.95], paso: 0.014, arma(C, N, Q) {
    C.tubo([[0, 0.98, 0.72, 0.31, 0.86], [0, 0.93, 0.25, 0.37, 0.92], [0, 0.94, -0.2, 0.36, 0.86], [0, 1.0, -0.55, 0.28, 0.78]], { k: 0.14 });
    C.tubo([[0, 1.22, 0.78, 0.12, 1.5], [0, 1.24, 0.3, 0.1, 1.1], [0, 1.27, -0.38, 0.11, 0.9]], { k: 0.16 }); // lomo, anca y cruz
    C.tubo([[0.17, 1.24, 0.82, 0.07]], { k: 0.12, espejo: true });
    C.tubo([[0, 0.68, -0.68, 0.09, 0.6], [0, 0.62, -0.4, 0.1, 0.8], [0, 0.62, 0.2, 0.16, 1.1]], { k: 0.14, tinte: CARETA });
    C.tubo([[0, 1.05, -0.55, 0.25, 0.68], [0, 1.2, -0.82, 0.18, 0.62], [0, 1.29, -1.0, 0.135, 0.72]], { mov: N, k: 0.12 });
    C.tubo([[0, 0.8, -0.72, 0.05, 0.5], [0, 0.98, -0.94, 0.05, 0.5]], { mov: N, k: 0.1, tinte: CARETA }); // papada
    const c = { mov: N, tinte: CARETA, k: 0.05 };
    C.tubo([[0, 1.36, -1.03, 0.115, 0.95], [0, 1.29, -1.13, 0.115, 0.95], [0, 1.14, -1.34, 0.082, 0.95]], c);
    C.tubo([[0, 1.22, -1.06, 0.09, 0.9], [0, 1.08, -1.28, 0.055, 1]], c);
    C.tubo([[0, 1.115, -1.385, 0.066, 1.12]], { ...c, k: 0.03, tinte: 0, color: 0x6e5049 });
    C.tubo([[0.035, 1.135, -1.445, 0.013]], { mov: N, tinte: 0, color: 0x1d1413, k: 0.004, espejo: true });
    C.tubo([[0.085, 1.385, -1.0, 0.03], [0.17, 1.37, -0.98, 0.046, 1.2], [0.25, 1.335, -0.97, 0.02]], { mov: N, k: 0.02, espejo: true });
    C.tubo([[0.098, 1.31, -1.13, 0.024]], { mov: N, tinte: OJO, color: 0x15100c, k: 0.004, espejo: true });
    C.tubo([[0.1, 1.335, -1.125, 0.022], [0.09, 1.345, -1.09, 0.03]], { ...c, k: 0.03, espejo: true });
    patas(C, { x: 0.18, za: -0.46, zb: 0.72, y: 0.84, yb: 0.92, r: 0.125, caña: 0.042, vaso: 0.056 });
    C.tubo([[0, 0.63, 0.5, 0.125, 1.1]], { tinte: 0, color: 0xc99588, k: 0.06 });
    for (const s of [-1, 1]) for (const z of [0.45, 0.55]) C.tubo([[s * 0.055, 0.53, z, 0.017], [s * 0.055, 0.48, z, 0.014]], { tinte: 0, color: 0xc08478, k: 0.02 });
    C.tubo([[0, 1.25, 0.95, 0.035], [0, 1.0, 1.05, 0.022], [0, 0.62, 1.04, 0.018]], { mov: Q, k: 0.05 });
    C.tubo([[0, 0.6, 1.04, 0.022], [0, 0.48, 1.03, 0.038], [0, 0.36, 1.03, 0.012]], { mov: Q, k: 0.03, tinte: CARETA });
  } },
  caballo: { L: 2.25, cuello: [1.24, -0.48, -1.22], cola: [1.32, 0.82], paso: 0.014, arma(C, N, Q) {
    C.tubo([[0, 1.18, 0.6, 0.265, 0.9], [0, 1.1, 0.18, 0.265, 0.88], [0, 1.1, -0.22, 0.275, 0.84], [0, 1.14, -0.5, 0.23, 0.8]], { k: 0.13 });
    C.tubo([[0.09, 1.28, 0.62, 0.15]], { k: 0.12, espejo: true });
    C.tubo([[0, 1.39, -0.32, 0.07, 0.8]], { k: 0.14 });
    C.tubo([[0, 1.2, -0.48, 0.225, 0.6], [0, 1.42, -0.74, 0.15, 0.55], [0, 1.64, -0.92, 0.105, 0.66]], { mov: N, k: 0.12 });
    C.tubo([[0, 1.7, -0.95, 0.09, 0.85], [0, 1.62, -1.04, 0.1, 0.78], [0, 1.44, -1.24, 0.062, 0.86], [0, 1.37, -1.32, 0.055, 0.95]], { mov: N, k: 0.05 });
    C.tubo([[0, 1.55, -0.98, 0.085, 0.72], [0, 1.37, -1.26, 0.04, 0.95]], { mov: N, k: 0.05 });
    C.tubo([[0, 1.36, -1.345, 0.045, 1.05]], { mov: N, k: 0.03, tinte: 0, color: 0x3a2e2a });
    C.tubo([[0.028, 1.385, -1.385, 0.011]], { mov: N, tinte: 0, color: 0x120d0c, k: 0.004, espejo: true });
    C.tubo([[0, 1.66, -1.135, 0.022, 0.8], [0, 1.5, -1.25, 0.013, 0.8]], { mov: N, tinte: CARETA, k: 0.006 });
    C.tubo([[0.045, 1.77, -0.93, 0.026], [0.056, 1.86, -0.945, 0.024], [0.052, 1.92, -0.955, 0.006]], { mov: N, k: 0.02, espejo: true });
    C.tubo([[0.075, 1.625, -1.07, 0.019]], { mov: N, tinte: OJO, color: 0x120d0a, k: 0.004, espejo: true });
    C.tubo([[0.066, 1.655, -1.06, 0.022]], { mov: N, k: 0.03, espejo: true });
    // Crin, flequillo y cola.
    const crin = { mov: N, tinte: 0, color: 0x1d1613, k: 0.02 };
    C.tubo([[0.02, 1.43, -0.42, 0.035, 0.7], [0.035, 1.53, -0.6, 0.075, 0.42], [0.03, 1.68, -0.76, 0.08, 0.42], [0, 1.8, -0.9, 0.045, 0.6]], crin);
    C.tubo([[0, 1.78, -0.97, 0.028], [0, 1.69, -1.09, 0.012]], crin);
    patas(C, { x: 0.145, za: -0.42, zb: 0.64, y: 0.98, yb: 1.05, r: 0.115, caña: 0.034, vaso: 0.052 });
    C.tubo([[0, 1.33, 0.83, 0.035], [0, 1.18, 0.94, 0.06], [0, 0.85, 0.98, 0.075], [0, 0.5, 0.95, 0.03]], { mov: Q, tinte: 0, color: 0x1d1613, k: 0.03 });
  } },
  oveja: { L: 1.25, cuello: [0.7, -0.3, -1.0], cola: [0.74, 0.5], paso: 0.0105, lana: 1, arma(C, N, Q) {
    C.tubo([[0, 0.66, 0.3, 0.235, 1.02], [0, 0.645, 0, 0.25, 1.05], [0, 0.67, -0.26, 0.23, 0.95]], { k: 0.12 });
    C.tubo([[0, 0.72, -0.36, 0.15, 0.85], [0, 0.82, -0.47, 0.115, 0.85]], { mov: N, k: 0.09 });
    const c = { mov: N, tinte: 0, color: 0xd9cdb8, k: 0.03 };
    C.tubo([[0, 0.89, -0.52, 0.066, 0.9], [0, 0.85, -0.6, 0.064, 0.85], [0, 0.76, -0.71, 0.043, 0.9]], c);
    C.tubo([[0, 0.93, -0.49, 0.065, 0.95]], { mov: N, k: 0.03 }); // el copete
    C.tubo([[0, 0.742, -0.735, 0.03]], { ...c, color: 0x8d7566, k: 0.015 });
    C.tubo([[0.05, 0.885, -0.52, 0.02], [0.115, 0.87, -0.5, 0.026, 1.2], [0.165, 0.845, -0.49, 0.01]], { ...c, k: 0.012, espejo: true });
    C.tubo([[0.052, 0.862, -0.605, 0.0125]], { mov: N, tinte: OJO, color: 0x15100c, k: 0.003, espejo: true });
    patas(C, { x: 0.125, za: -0.23, zb: 0.32, y: 0.5, yb: 0.52, r: 0.075, caña: 0.024, vaso: 0.029, color: 0xc9bda8, tinte: 0 });
    C.tubo([[0, 0.72, 0.5, 0.05], [0, 0.56, 0.55, 0.035]], { mov: Q, k: 0.04 });
  }, grano: (x, y, z) => (y > 0.42 && z > -0.5 ? 0.0075 * ruido(x * 34, y * 34, z * 34) * suave(0.42, 0.5, y) : 0) },
  llama: { L: 1.6, cuello: [1.02, -0.36, -1.75], cola: [1.08, 0.58], paso: 0.0115, lana: 0.7, arma(C, N, Q) {
    C.tubo([[0, 0.98, 0.4, 0.235, 0.95], [0, 0.94, 0, 0.25, 0.98], [0, 0.97, -0.32, 0.225, 0.9]], { k: 0.12 });
    C.tubo([[0, 1.0, -0.42, 0.17, 0.78], [0, 1.24, -0.55, 0.115, 0.85], [0, 1.5, -0.6, 0.095, 0.85], [0, 1.62, -0.61, 0.085, 0.85]], { mov: N, k: 0.09 });
    C.tubo([[0, 1.69, -0.62, 0.075, 0.9], [0, 1.66, -0.7, 0.062, 0.85], [0, 1.61, -0.81, 0.042, 0.95]], { mov: N, k: 0.035 });
    C.tubo([[0, 1.605, -0.84, 0.032]], { mov: N, k: 0.015, tinte: 0, color: 0x4a3a32 });
    C.tubo([[0.04, 1.74, -0.6, 0.02], [0.052, 1.83, -0.585, 0.022], [0.044, 1.9, -0.59, 0.006]], { mov: N, k: 0.015, espejo: true });
    C.tubo([[0.055, 1.685, -0.705, 0.0145]], { mov: N, tinte: OJO, color: 0x120d0a, k: 0.003, espejo: true });
    // Las lanitas de colores de la señalada.
    C.tubo([[0.075, 1.78, -0.6, 0.02], [0.085, 1.72, -0.6, 0.012]], { mov: N, tinte: 0, color: 0xc4302b, k: 0.004 });
    C.tubo([[-0.075, 1.78, -0.6, 0.02], [-0.085, 1.72, -0.6, 0.012]], { mov: N, tinte: 0, color: 0xe0a52a, k: 0.004 });
    patas(C, { x: 0.135, za: -0.31, zb: 0.42, y: 0.8, yb: 0.82, r: 0.105, caña: 0.036, vaso: 0.034, dedos: 2, pie: 0x3a302a });
    C.tubo([[0, 1.1, 0.6, 0.06], [0, 0.98, 0.69, 0.055], [0, 0.86, 0.7, 0.025]], { mov: Q, k: 0.05 });
  }, grano: (x, y, z) => (y > 0.7 ? 0.007 * ruido(x * 24, y * 18, z * 24) * suave(0.7, 0.85, y) * (1 - suave(1.58, 1.64, y)) : 0) },
  guanaco: { L: 1.55, cuello: [1.0, -0.36, -1.7], cola: [1.06, 0.56], paso: 0.011, arma(C, N, Q) {
    const claro = { tinte: 0, color: 0xe9dfce };
    C.tubo([[0, 0.99, 0.38, 0.195, 0.88], [0, 0.96, 0, 0.2, 0.9], [0, 0.98, -0.3, 0.2, 0.85]], { k: 0.12 });
    C.tubo([[0, 0.83, 0.32, 0.09, 1.0], [0, 0.8, 0, 0.11, 1.05], [0, 0.82, -0.3, 0.1, 0.9]], { ...claro, k: 0.07 });
    C.tubo([[0, 1.02, -0.4, 0.14, 0.75], [0, 1.26, -0.54, 0.083, 0.85], [0, 1.52, -0.59, 0.064, 0.9], [0, 1.62, -0.6, 0.06, 0.9]], { mov: N, k: 0.09 });
    C.tubo([[0, 0.93, -0.52, 0.06, 0.7], [0, 1.2, -0.62, 0.035, 0.8]], { ...claro, mov: N, k: 0.05 });
    const gris = { mov: N, tinte: 0, color: 0x5b5551 };
    C.tubo([[0, 1.68, -0.61, 0.064, 0.9], [0, 1.65, -0.69, 0.054, 0.85], [0, 1.6, -0.79, 0.036, 0.95]], { ...gris, k: 0.03 });
    C.tubo([[0.04, 1.73, -0.6, 0.017], [0.056, 1.82, -0.585, 0.019], [0.05, 1.88, -0.59, 0.005]], { ...gris, k: 0.012, espejo: true });
    C.tubo([[0.048, 1.675, -0.695, 0.0145]], { mov: N, tinte: OJO, color: 0x120d0a, k: 0.003, espejo: true });
    patas(C, { x: 0.115, za: -0.3, zb: 0.4, y: 0.84, yb: 0.87, r: 0.085, caña: 0.024, vaso: 0.029, dedos: 2, pie: 0x3a302a });
    C.tubo([[0, 1.07, 0.56, 0.045], [0, 0.93, 0.62, 0.03]], { mov: Q, k: 0.04 });
  } },
  cabra: { L: 1.15, cuello: [0.68, -0.28, -1.0], cola: [0.76, 0.42], paso: 0.0095, arma(C, N, Q) {
    C.tubo([[0, 0.65, 0.28, 0.16, 0.9], [0, 0.6, 0, 0.185, 0.95], [0, 0.63, -0.24, 0.165, 0.85]], { k: 0.09 });
    C.tubo([[0, 0.68, -0.3, 0.115, 0.72], [0, 0.83, -0.44, 0.07, 0.75]], { mov: N, k: 0.07 });
    C.tubo([[0, 0.9, -0.47, 0.055, 0.85], [0, 0.865, -0.55, 0.052, 0.82], [0, 0.785, -0.67, 0.033, 0.95]], { mov: N, k: 0.03 });
    C.tubo([[0, 0.775, -0.695, 0.024]], { mov: N, k: 0.012, tinte: 0, color: 0x4a3c36 });
    C.tubo([[0, 0.765, -0.62, 0.018], [0, 0.66, -0.62, 0.006]], { mov: N, k: 0.015 });
    C.tubo([[0.025, 0.93, -0.48, 0.019], [0.045, 1.03, -0.42, 0.015], [0.075, 1.07, -0.31, 0.007]], { mov: N, k: 0.008, tinte: 0, color: 0x6a5f50, espejo: true });
    C.tubo([[0.045, 0.89, -0.47, 0.015], [0.11, 0.855, -0.46, 0.022, 1.2], [0.15, 0.81, -0.46, 0.008]], { mov: N, k: 0.012, espejo: true });
    C.tubo([[0.044, 0.875, -0.555, 0.0115]], { mov: N, tinte: OJO, color: 0x15100c, k: 0.003, espejo: true });
    patas(C, { x: 0.09, za: -0.22, zb: 0.3, y: 0.52, yb: 0.55, r: 0.062, caña: 0.02, vaso: 0.026 });
    C.tubo([[0, 0.76, 0.42, 0.024], [0, 0.85, 0.48, 0.018]], { mov: Q, k: 0.03 });
  } },
  perro: { L: 0.98, cuello: [0.52, -0.23, -0.75], cola: [0.55, 0.32], paso: 0.0078, arma(C, N, Q) {
    C.tubo([[0, 0.49, 0.22, 0.1, 0.85], [0, 0.47, 0.02, 0.105, 0.88], [0, 0.465, -0.17, 0.13, 0.85]], { k: 0.07 });
    C.tubo([[0, 0.4, -0.22, 0.07, 0.8]], { k: 0.07, tinte: CARETA });
    C.tubo([[0, 0.51, -0.24, 0.095, 0.75], [0, 0.61, -0.34, 0.07, 0.8]], { mov: N, k: 0.06 });
    C.tubo([[0, 0.67, -0.36, 0.063, 0.95], [0, 0.665, -0.41, 0.057, 0.92]], { mov: N, k: 0.03 });
    C.tubo([[0, 0.638, -0.45, 0.036, 0.95], [0, 0.625, -0.54, 0.025, 1]], { mov: N, k: 0.025, tinte: CARETA });
    C.tubo([[0, 0.638, -0.562, 0.0135, 1.15]], { mov: N, tinte: 0, color: 0x141110, k: 0.005 });
    C.tubo([[0.038, 0.71, -0.36, 0.022], [0.06, 0.755, -0.365, 0.017, 0.7], [0.075, 0.745, -0.395, 0.007]], { mov: N, k: 0.012, espejo: true });
    C.tubo([[0.031, 0.685, -0.452, 0.0095]], { mov: N, tinte: OJO, color: 0x15100c, k: 0.002, espejo: true });
    patas(C, { x: 0.068, za: -0.19, zb: 0.24, y: 0.42, yb: 0.45, r: 0.05, caña: 0.0165, vaso: 0.02, dedos: 1, garron: 0.16 });
    C.tubo([[0, 0.55, 0.32, 0.024], [0, 0.65, 0.42, 0.022], [0, 0.76, 0.43, 0.01]], { mov: Q, k: 0.03 });
  } },
  nandu: { L: 1.2, cuello: [1.04, -0.26, -1.6], cola: null, paso: 0.0105, lana: 0.8, arma(C, N) {
    C.tubo([[0, 0.92, 0.52, 0.06, 1.2], [0, 0.99, 0.28, 0.2, 0.95], [0, 1.02, 0.02, 0.235, 0.92], [0, 1.05, -0.22, 0.14, 0.85]], { k: 0.12 });
    C.tubo([[0.19, 1.1, -0.12, 0.06, 0.6], [0.225, 1.03, 0.16, 0.125, 0.4], [0.16, 0.86, 0.5, 0.05, 0.5]], { k: 0.03, tinte: 0, color: 0xb9b2a5, espejo: true });
    const c = { mov: N, tinte: 0, color: 0xcfc8bb, k: 0.05 };
    C.tubo([[0, 1.05, -0.26, 0.09, 0.8], [0, 1.2, -0.38, 0.045], [0, 1.42, -0.41, 0.032], [0, 1.54, -0.43, 0.032]], c);
    C.tubo([[0, 1.06, -0.33, 0.045, 1], [0, 1.18, -0.4, 0.03]], { ...c, color: 0x3a352f, k: 0.04 });
    C.tubo([[0, 1.57, -0.45, 0.038, 0.85], [0, 1.555, -0.49, 0.028, 0.85]], { ...c, k: 0.02, color: 0xa39a8a });
    C.tubo([[0, 1.55, -0.51, 0.016, 1.3], [0, 1.54, -0.595, 0.006, 1.6]], { ...c, k: 0.008, color: 0x7a6a50 });
    C.tubo([[0.03, 1.578, -0.478, 0.0105]], { mov: N, tinte: OJO, color: 0x120d0a, k: 0.002, espejo: true });
    const mov = (s) => ({ f: s > 0 ? 0 : PI, y: 0.9, z: 0.05, ky: 0.47, kz: 0.12, ave: 1 }), p = { mov, espejo: true, k: 0.04, tinte: 0, color: 0x9a9182 };
    C.tubo([[0.1, 0.92, 0.05, 0.11, 0.7], [0.1, 0.68, 0.04, 0.055], [0.1, 0.48, 0.12, 0.026]], { ...p, k: 0.07, tinte: PELO, color: null });
    C.tubo([[0.1, 0.48, 0.12, 0.024], [0.1, 0.06, 0.02, 0.018]], p);
    for (const a of [-0.35, 0, 0.35]) C.tubo([[0.1, 0.035, 0.015, 0.018], [0.1 + 0.14 * sin(a), 0.012, 0.015 - 0.15 * cos(a), 0.01]], { ...p, k: 0.015, color: 0x7a7264 });
  }, grano: (x, y, z) => (y > 0.8 && y < 1.3 && z > -0.2 ? 0.006 * sin(z * 60 + 9 * sin(x * 12)) * sin(y * 50 + x * 20) : 0) },
};
// Triángulos de cada nivel.
const NIVELES = { vaca: [2600, 560], caballo: [2600, 560], oveja: [2200, 460], llama: [2400, 500], guanaco: [2200, 500], cabra: [2000, 440], perro: [1900, 480], nandu: [2000, 460] };

const bloques = [], cabeza = { v: 1, especies: {} };
let off = 0;
const pone = (arr) => {
  const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), r = Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]), d = [off, arr.length];
  (off += r.length), bloques.push(r);
  return d;
};
for (const [nombre, E] of Object.entries(ESPECIES)) {
  const C = new Cuerpo(), N = { cuello: 1 }, Q = { cola: 1 };
  E.arma(C, N, Q);
  C.grano = E.grano;
  const { V, T } = malla(C, E.paso), n = V.length / 3, e = 0.004,
    nor = new Float32Array(3 * n), col = new Float32Array(3 * n), tin = new Uint8Array(n), hue = new Float32Array(4 * n), dob = new Float32Array(4 * n);
  let base = 1e9;
  for (let i = 1; i < V.length; i += 3) base = min(base, V[i]);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [V[3 * i], V[3 * i + 1], V[3 * i + 2]],
      g = [campo(C, x + e, y, z) - campo(C, x - e, y, z), campo(C, x, y + e, z) - campo(C, x, y - e, z), campo(C, x, y, z + e) - campo(C, x, y, z - e)],
      l = hypot(...g) || 1;
    for (let c = 0; c < 3; c++) nor[3 * i + c] = g[c] / l;
    // De quién es: la parte más cercana.
    let q = null, d = 1e9, pata = null, dp = 1e9, dt = 1e9, dc = 1e9, dq = 1e9;
    for (const o of C.p) {
      const u = dist(o, x, y, z);
      if (u < d) (d = u), (q = o);
      if (o.mov?.ky) u < dp && ((dp = u), (pata = o.mov));
      else if (o.mov?.cuello) dc = min(dc, u);
      else if (o.mov?.cola) dq = min(dq, u);
      else dt = min(dt, u);
    }
    // Sombra propia: cuánto espacio libre hay hacia afuera (panza, entrepiernas, abajo de la cabeza).
    let ao = 0;
    for (const r of [0.04, 0.1, 0.2]) ao += clamp(campo(C, x + nor[3 * i] * r, y + nor[3 * i + 1] * r, z + nor[3 * i + 2] * r) / r) / 3;
    ao = 0.5 + 0.5 * ao;
    const m = q.color || [1, 1, 1], sombra = ao * (0.9 + 0.1 * suave(-0.6, 0.6, nor[3 * i + 1]));
    for (let c = 0; c < 3; c++) col[3 * i + c] = clamp(m[c] * sombra);
    tin[i] = q.tinte;
    // Con qué se mueve. [fase, y, z del giro, giro del cuello] y [y, z del pliegue, cuánto gira, cuánto se pliega].
    const izq = x < 0;
    if (pata && dp < min(dt, dc, dq) + 0.09 && y < pata.y + 0.12) {
      // La pata más cercana de su lado.
      const w = clamp(0.5 + (dt - dp) / 0.12) * (1 - suave(pata.y - 0.04, pata.y + 0.14, y));
      hue.set([pata.f, pata.y, pata.z, pata.ave ? 0.001 : 0], 4 * i);
      dob.set([pata.ky, pata.kz, max(w, 1 - suave(pata.y * 0.72, pata.y * 0.95, y)), 1 - suave(pata.ky - 0.05 * pata.y, pata.ky + 0.05 * pata.y, y)], 4 * i);
    } else if (dc < min(dt, dq) + 0.12) {
      const [cy, cz, giro] = E.cuello;
      // Se dobla de a poco desde el pecho: cerca de la base casi nada.
      const a = hypot(y - cy, z - cz);
      hue.set([0, cy, cz, giro], 4 * i);
      dob.set([0, 0, clamp(0.5 + (dt - dc) / 0.14) * suave(0.02, 0.26 * E.L / 1.6 + 0.08, a), 0], 4 * i);
    } else if (dq < dt) {
      hue.set([0, E.cola[0], E.cola[1], 9], 4 * i); // 9: la cola
      dob.set([0, 0, clamp(hypot(y - E.cola[0], z - E.cola[1]) / 0.4), 0], 4 * i);
    }
    if (izq) hue[4 * i + 3] = hue[4 * i + 3];
  }
  // Apoya en el piso.
  for (let i = 1; i < V.length; i += 3) V[i] -= base;
  const at = new Float32Array(9 * n);
  for (let i = 0; i < n; i++) at.set([nor[3 * i], nor[3 * i + 1], nor[3 * i + 2], col[3 * i], col[3 * i + 1], col[3 * i + 2], tin[i], dob[4 * i + 3], hue[4 * i + 1] ? 1 : 0], 9 * i);
  const r = (cabeza.especies[nombre] = { niveles: [] });
  let idx = T;
  const usa = new Map(), lista = [];
  const L = NIVELES[nombre].map((t) => {
    [idx] = S.simplifyWithAttributes(idx, V, 3, at, 9, [0.25, 0.25, 0.25, 0.8, 0.8, 0.8, 0.8, 0.3, 0.3], null, 3 * t, 0.3, ["Prune"]);
    return Uint16Array.from(idx, (i) => (usa.has(i) || (usa.set(i, lista.length), lista.push(i)), usa.get(i)));
  });
  r.pos = pone(Float32Array.from(lista.flatMap((i) => [V[3 * i], V[3 * i + 1], V[3 * i + 2]])));
  r.nor = pone(Int8Array.from(lista.flatMap((i) => [...nor.subarray(3 * i, 3 * i + 3), 0].map((v) => Math.round(v * 127)))));
  // El color, en raíz (8 bits lineales no alcanzan para lo oscuro) y el tinte.
  r.col = pone(Uint8Array.from(lista.flatMap((i) => [...[...col.subarray(3 * i, 3 * i + 3)].map((v) => Math.round(sqrt(v) * 255)), tin[i]])));
  r.hue = pone(Float32Array.from(lista.flatMap((i) => [...hue.subarray(4 * i, 4 * i + 4)])));
  r.dob = pone(Float32Array.from(lista.flatMap((i) => [...dob.subarray(4 * i, 4 * i + 4)])));
  r.niveles = L.map(pone);
  let [a, b] = [1e9, -1e9];
  for (const i of lista) (a = min(a, V[3 * i + 2])), (b = max(b, V[3 * i + 2]));
  console.log(nombre, "de", T.length / 3, "a", L.map((l) => l.length / 3).join(" / "), "triángulos,", lista.length, "vértices, largo", (b - a).toFixed(2));
}
let j = Buffer.from(JSON.stringify(cabeza));
j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]);
const largo = Buffer.alloc(4);
largo.writeUInt32LE(j.length);
fs.mkdirSync("public/animales", { recursive: true });
fs.writeFileSync("public/animales/cuerpos.bin", Buffer.concat([largo, j, ...bloques]));
console.log((fs.statSync("public/animales/cuerpos.bin").size / 1024).toFixed(0), "KB");
