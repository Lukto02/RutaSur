// Las manos de quien maneja, cerradas sobre el aro: huesos y carne como cápsulas que se funden (un campo de distancias) y la piel, la superficie de ese
// campo. Se calcula una sola vez. En sus ejes: el aro pasa por el origen a lo largo de x, y sale del volante para afuera y z mira a quien maneja.
import * as T from "three";
import { de, MAT } from "./interior-malla.js";

const GR = Math.PI / 180,
  // Vuelta del aro: ángulo desde z (el lado de quien maneja) pasando por afuera, y a qué distancia del medio.
  en = (x, g, r) => [x, r * Math.sin(g * GR), r * Math.cos(g * GR)];
/** Dónde termina el antebrazo, en la mano derecha (la izquierda, espejada). */
export const MUNECA = [0.066, 0.006, 0.056];
const DEDOS = [[-0.033, 0], [-0.0115, 0.0015], [0.0095, 0.001], [0.029, -0.0025]].map(([x, l]) => [en(x * 0.92 + 0.001, 28, 0.0405 + l), en(x, 92, 0.0385 + l), en(x + 0.001, 158, 0.0285), en(x + 0.0015, 214, 0.0262)]),
  PULGAR = [[0.05, -0.012, 0.05], [0.021, -0.0215, 0.0405], [-0.008, -0.0165, 0.0335], [-0.03, -0.0095, 0.0305]],
  UNA = [-0.0335, -0.0125, 0.0385];
// Cápsulas [a, b, radio en a, radio en b, cuánto se funde].
const C = [];
DEDOS.forEach((D, i) => {
  const q = i === 3 ? 0.86 : 1;
  C.push([D[0], D[1], 0.0102 * q, 0.0092 * q, 0.004], [D[1], D[2], 0.0092 * q, 0.0085 * q, 0.0035], [D[2], D[3], 0.0085 * q, 0.0074 * q, 0.0035]);
  // El dorso: del nudillo a la muñeca, aplastado.
  C.push([D[0], [MUNECA[0] - 0.012, MUNECA[1] + 0.012 - i * 0.008, MUNECA[2] - 0.002], 0.0108, 0.0135, 0.012]);
});
C.push([PULGAR[0], PULGAR[1], 0.0165, 0.0125, 0.012], [PULGAR[1], PULGAR[2], 0.0115, 0.0102, 0.005], [PULGAR[2], PULGAR[3], 0.0102, 0.0088, 0.004]);
C.push([MUNECA, [MUNECA[0] - 0.026, MUNECA[1] - 0.002, MUNECA[2] - 0.004], 0.0248, 0.0225, 0.014]);

// Aplanadas: la cuenta se hace decenas de miles de veces.
const Q = Float64Array.from(C.flatMap(([a, b, ra, rb, k]) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return [...a, ...d, 1 / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), ra, rb - ra, k]; }));
function campo(x, y, z) {
  let d = 1;
  for (let i = 0; i < Q.length; i += 10) {
    const px = x - Q[i], py = y - Q[i + 1], pz = z - Q[i + 2], bx = Q[i + 3], by = Q[i + 4], bz = Q[i + 5], k = Q[i + 9];
    let t = (px * bx + py * by + pz * bz) * Q[i + 6];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = px - t * bx, ey = py - t * by, ez = pz - t * bz, e = Math.sqrt(ex * ex + ey * ey + ez * ez) - Q[i + 7] - Q[i + 8] * t,
      h = k - Math.abs(d - e);
    if (e < d) d = e;
    if (h > 0) d -= (h * h * 0.25) / k;
  }
  // El aro hunde la palma: nunca entra más que su grueso.
  const a = 0.0158 - Math.sqrt(y * y + z * z);
  return d > a ? d : a;
}

let hecha = null;
/** La derecha, con índice y normales. */
function derecha() {
  if (hecha) return hecha;
  const K = 0.0054, O = [-0.05, -0.044, -0.042], N = [28, 18, 23],
    F = new Float32Array(N[0] * N[1] * N[2]), en_ = (i, j, k) => (k * N[1] + j) * N[0] + i, cual = new Int32Array(F.length).fill(-1), P = [], I = [];
  // Primero uno de cada tres: donde la piel queda lejos, los del medio no hacen falta.
  const G = new Float32Array(F.length);
  for (let k = 0; k < N[2]; k += 3) for (let j = 0; j < N[1]; j += 3) for (let i = 0; i < N[0]; i += 3) {
    const d = campo(O[0] + (i + 1) * K, O[1] + (j + 1) * K, O[2] + (k + 1) * K);
    if (Math.abs(d) > 3.2 * K) for (let c = k; c < k + 3 && c < N[2]; c++) for (let b = j; b < j + 3 && b < N[1]; b++) for (let a = i; a < i + 3 && a < N[0]; a++) G[en_(a, b, c)] = d;
  }
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[en_(i, j, k)] = G[en_(i, j, k)] || campo(O[0] + i * K, O[1] + j * K, O[2] + k * K);
  // Redes de superficie: un vértice por celda cruzada, en el medio de sus cruces.
  for (let k = 0; k + 1 < N[2]; k++) for (let j = 0; j + 1 < N[1]; j++) for (let i = 0; i + 1 < N[0]; i++) {
    let n = 0, x = 0, y = 0, z = 0;
    const v = (a, b, c) => F[en_(i + a, j + b, k + c)];
    for (let e = 0; e < 3; e++) for (let p = 0; p < 2; p++) for (let q = 0; q < 2; q++) {
      const A = [0, 0, 0], B = [0, 0, 0];
      A[(e + 1) % 3] = B[(e + 1) % 3] = p; A[(e + 2) % 3] = B[(e + 2) % 3] = q; B[e] = 1;
      const f = v(...A), g = v(...B);
      if (f < 0 === g < 0) continue;
      const t = f / (f - g);
      x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; n++;
    }
    if (!n) continue;
    cual[en_(i, j, k)] = P.length / 3;
    P.push(O[0] + (i + x / n) * K, O[1] + (j + y / n) * K, O[2] + (k + z / n) * K);
  }
  const S = [1, N[0], N[0] * N[1]];
  for (let k = 1; k + 1 < N[2]; k++) for (let j = 1; j + 1 < N[1]; j++) for (let i = 1; i + 1 < N[0]; i++) {
    const c = en_(i, j, k);
    for (let e = 0; e < 3; e++) {
      const f = F[c], g = F[c + S[e]];
      if (f < 0 === g < 0) continue;
      const u = S[(e + 1) % 3], w = S[(e + 2) % 3], q = [cual[c - u - w], cual[c - w], cual[c], cual[c - u]];
      if (q.some((x) => x < 0)) continue;
      f < 0 ? I.push(q[0], q[1], q[2], q[0], q[2], q[3]) : I.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  const g = new T.BufferGeometry(), normales = new Float32Array(P.length), h = 0.0012;
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = [P[i], P[i + 1], P[i + 2]], a = campo(x + h, y, z) - campo(x - h, y, z), b = campo(x, y + h, z) - campo(x, y - h, z), c = campo(x, y, z + h) - campo(x, y, z - h), l = Math.hypot(a, b, c) || 1;
    normales[i] = a / l; normales[i + 1] = b / l; normales[i + 2] = c / l;
  }
  g.setAttribute("position", new T.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new T.BufferAttribute(normales, 3));
  g.setIndex(I);
  return (hecha = g);
}
/** Agrega la mano a la malla `t` en los ejes que tenga puestos. s: 1 la derecha, -1 la izquierda. */
export function mano(t, s, piel) {
  let g = derecha();
  if (s < 0) {
    g = g.clone().scale(-1, 1, 1);
    const i = g.index.array;
    for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  }
  const B = new T.Color(piel), tono = (r, v) => de(MAT.piel, new T.Color(B.r * v * (1 + r), B.g * v * (1 - 0.35 * r), B.b * v * (1 - 0.45 * r)).getHex()), base = tono(0, 1), rosa = tono(0.16, 0.97), una = de(MAT.satinado, 0xe0b6a4), pliegue = tono(0.12, 0.8),
    nudos = [...DEDOS.flatMap((D) => [D[0], D[1], D[2]]), PULGAR[2]];
  t.pone(g, (m) => {
    const x = m.x * s;
    if (Math.hypot((x - UNA[0]) * 0.8, m.y - UNA[1], m.z - UNA[2]) < 0.0062) return una;
    let d = 1;
    for (const n of nudos) d = Math.min(d, Math.hypot(x - n[0], m.y - n[1], m.z - n[2]));
    // Entre los dedos, la sombra de la piel que se junta.
    if (m.y > -0.004) for (let i = 0; i < 3; i++) if (Math.abs(x - (DEDOS[i][1][0] + DEDOS[i + 1][1][0]) / 2) < 0.002 && Math.hypot(m.y, m.z) < 0.046) return pliegue;
    return d < 0.0125 ? rosa : base;
  });
  return t;
}
