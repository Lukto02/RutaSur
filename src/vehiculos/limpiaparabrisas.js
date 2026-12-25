// Los limpiaparabrisas del auto propio. Los modelos los traen pegados a la chapa (o no los traen): acá se sacan los suyos y se arman dos que barren.
// El vidrio se mide una vez en la chapa sana (molde.js) y se ajusta a una curva suave; cada cuadro que se mueven, el brazo y la goma se apoyan en ella.
// Son 500 triángulos y un dibujo.
import * as T from "three";
import { Malla, TERM } from "../taller/molde.js";
import { suma } from "./garaje.js";

// Dónde están los del modelo, para sacarlos: [y0, y1, z0, z1]. Los que no figuran no traen.
const DEL_MODELO = { gol: [0.95, 1.055, -0.995, -0.715], corolla: [0.865, 0.975, -1.075, -0.865], furgon: [1.065, 1.195, -1.3, -1.09] };
suma(DEL_MODELO, "escobillas");

/** Los triángulos de `g` (ejes del auto) que son escobillas del modelo: pedazos sueltos, negros y finos, enteros adentro de su lugar. */
export function escobillasDe(nombre, g) {
  const caja = DEL_MODELO[nombre],
    out = new Set();
  if (!caja) return out;
  const p = g.attributes.position.array,
    padre = new Map(),
    raiz = (k) => { while (padre.get(k) !== k) k = padre.get(k); return k; },
    clave = (v) => `${Math.round(p[3 * v] * 2000)},${Math.round(p[3 * v + 1] * 2000)},${Math.round(p[3 * v + 2] * 2000)}`,
    // (También los pedacitos: las bieletas y las puntas quedaban sueltas en el parabrisas.) Con un margen: lo que sigue más allá del borde es otra cosa (el burlete, la rejilla).
    M = 0.03,
    tris = [];
  for (let t = 0; t < p.length / 9; t++) {
    let y0 = 9, y1 = -9, z0 = 9, z1 = -9;
    for (let v = 3 * t; v < 3 * t + 3; v++) (y0 = Math.min(y0, p[3 * v + 1])), (y1 = Math.max(y1, p[3 * v + 1])), (z0 = Math.min(z0, p[3 * v + 2])), (z1 = Math.max(z1, p[3 * v + 2]));
    if (y1 < caja[0] - M || y0 > caja[1] + M || z1 < caja[2] - M || z0 > caja[3] + M) continue;
    const K = [3 * t, 3 * t + 1, 3 * t + 2].map(clave);
    for (const k of K) if (!padre.has(k)) padre.set(k, k);
    const a = raiz(K[0]);
    padre.set(raiz(K[1]), a);
    padre.set(raiz(K[2]), a);
    tris.push([t, K[0], y0, y1, z0, z1]);
  }
  const de = new Map();
  for (const [t, k, y0, y1, z0, z1] of tris) {
    const r = raiz(k), q = de.get(r) || de.set(r, { t: [], x: [9, -9], b: [9, -9, 9, -9] }).get(r);
    q.t.push(t);
    for (let v = 3 * t; v < 3 * t + 3; v++) (q.x[0] = Math.min(q.x[0], p[3 * v])), (q.x[1] = Math.max(q.x[1], p[3 * v]));
    q.b = [Math.min(q.b[0], y0), Math.max(q.b[1], y1), Math.min(q.b[2], z0), Math.max(q.b[3], z1)];
  }
  for (const { t, x, b } of de.values()) if (t.length > 15 && x[1] - x[0] < 1 && b[0] > caja[0] && b[1] < caja[1] && b[2] > caja[2] && b[3] < caja[3]) for (const q of t) out.add(q);
  return out;
}

/** El parabrisas como superficie: P(x, s) con s metros vidrio arriba desde el pie, y la normal. M: Molde; cuello: el z del pie. */
export function vidrio(M, cuello) {
  // Por el medio: el pie es donde la chapa empieza a subir de golpe.
  const y = (x, z) => M.arriba(x, z, 0.015),
    sube = (z) => (y(0.12, z + 0.05) - y(0.12, z)) / 0.05;
  let z0 = cuello - 0.3;
  while (z0 < cuello + 0.4 && ![0, 0.05, 0.1, 0.15].every((d) => sube(z0 + d) > 0.32)) z0 += 0.01;
  z0 += 0.03;
  // Entre el capó y el vidrio algunos modelos traen un hueco: ahí se medía el piso y el parabrisas quedaba torcido (Fuego, 405). Se sigue hasta pasarlo.
  for (let z = z0; z < z0 + 0.12; z += 0.01) if (!(y(0.12, z + 0.01) - y(0.12, z) < 0.06)) (z0 = z + 0.01);
  let z1 = z0 + 0.1;
  while (z1 < z0 + 0.8 && sube(z1) > 0.3) z1 += 0.01;
  z1 -= 0.03;
  const a = y(0.12, z0), b = y(0.12, z1), L = Math.hypot(b - a, z1 - z0), up = [(b - a) / L, (z1 - z0) / L], n = [up[1], -up[0]],
    // Lo que el vidrio se aparta del plano: d = c0 + c1 x² + c2 s + c3 s² + c4 x² s + c5 x⁴, por mínimos cuadrados.
    base = (x, s) => [1, x * x, s, s * s, x * x * s, x ** 4],
    todas = [];
  for (let i = -12; i <= 12; i++)
    for (let k = 0; k <= 10; k++) {
      const x = i * 0.05, s = (L * (0.04 + 0.92 * k)) / 10;
      let d = 0, bien = true;
      for (let q = 0; q < 7; q++) {
        const err = y(x, z0 + s * up[1] + d * n[1]) - (a + s * up[0] + d * n[0]);
        if (!(Math.abs(err) < 0.3)) { bien = false; break; }
        d += err * n[0];
      }
      if (!bien || Math.abs(d) > 0.22) continue;
      todas.push([base(x, s), d]);
    }
  if (todas.length < 60) return null;
  const ajusta = (l) => {
    const A = Array.from({ length: 6 }, () => new Array(7).fill(0)), C = new Array(6).fill(0);
    for (const [B, d] of l) for (let r = 0; r < 6; r++) { for (let c = 0; c < 6; c++) A[r][c] += B[r] * B[c]; A[r][6] += B[r] * d; }
    for (let r = 0; r < 6; r++) {
      A[r][r] += 1e-9;
      for (let q = r + 1; q < 6; q++) { const f = A[q][r] / A[r][r]; for (let c = r; c < 7; c++) A[q][c] -= f * A[r][c]; }
    }
    for (let r = 5; r >= 0; r--) { let v = A[r][6]; for (let c = r + 1; c < 6; c++) v -= A[r][c] * C[c]; C[r] = v / A[r][r]; }
    return C;
  };
  // Lo que se aparta (el parante, una escobilla del modelo, el burlete) no es vidrio: afuera, y de nuevo.
  let C = ajusta(todas);
  for (const tope of [0.03, 0.015, 0.01]) {
    const quedan = todas.filter(([B, d]) => Math.abs(B.reduce((q, v, i) => q + v * C[i], 0) - d) < tope);
    if (quedan.length > 60) C = ajusta(quedan);
  }
  // Dónde asoma el vidrio en cada x: en las puntas, que van curvadas, el capó o el torpedo lo tapan más arriba que en el medio.
  const pie = (x) => { for (let s = 0; s < 0.2; s += 0.005) { const [, h, z] = V.P(x, s); if ([-0.03, 0, 0.03].every((d) => !(y(x + d, z) > h + 0.012))) return s; } return 0; },
    V = { L, z0, z1, pie, n: [0, n[0], n[1]], d: (x, s) => base(x, s).reduce((q, v, i) => q + v * C[i], 0), P(x, s, h = 0) { const d = this.d(x, s) + h; return [x, a + s * up[0] + d * n[0], z0 + s * up[1] + d * n[1]]; } };
  return V;
}

export const PARADO = 0.06, GIRA = 1.62; // hasta dónde suben; el ángulo de descanso, casi acostados
/** Los dos, en sus propias medidas: cada vértice guarda [r a lo largo, costado, alto]. ancho: medio parabrisas en el pie. */
export function escobillas(V, uv) {
  const m = new Malla(uv),
    // El brazo del conductor (izquierda) y el del acompañante barren para el mismo lado, como en casi todos.
    largo = Math.min(0.52, V.L * 0.86),
    partes = [];
  const de = (eje, dibuja) => { const n = () => m.partes.reduce((s, q) => s + q.p.length / 3, 0), a = n(); dibuja(); partes.push({ eje, s0: 0.015 + Math.max(V.pie(eje), V.pie(eje + largo) - largo * Math.sin(PARADO)), a, b: n() }); };
  for (const eje of [-0.52, 0.03])
    de(eje, () => {
      const l = largo, tira = (P, w, h, term) => m.cano(P.map(([r, alto]) => [[r, -w, alto], [r, -w * 0.7, alto + h], [r, w * 0.7, alto + h], [r, w, alto]]), term, { pliegue: 0.5 }),
        N = 10, a = 0.16 * l, b = l * 1.02;
      // El eje con su tuerca, el brazo que se levanta y cae al medio de la escobilla, y la goma apoyada en el vidrio.
      m.torno([0, 0, -0.006], [0, 0, 1], [[0.017, 0], [0.016, 0.018], [0.009, 0.026], [0, 0.027]], TERM.negro, { seg: 12 });
      tira([[-0.012, 0.01], [0.05, 0.014], [0.12, 0.019], [0.3 * l, 0.022], [0.6 * l, 0.013]], 0.0055, 0.005, TERM.negro);
      tira(Array.from({ length: N + 1 }, (_, i) => { const t = i / N; return [a + (b - a) * t, 0.008 + 0.004 * Math.sin(Math.PI * t)]; }), 0.005, 0.0045, TERM.negro);
      tira(Array.from({ length: N + 1 }, (_, i) => [a - 0.008 + (b - a + 0.016) * (i / N), 0.0008]), 0.0028, 0.0075, TERM.goma);
    });
  const g = m.geometria();
  // Por dónde pasa la goma: los ejes, y desde y hasta qué radio.
  g.userData = { barrido: { ejes: partes.flatMap((q) => [q.eje, q.s0]), r0: 0.16 * largo, r1: 1.02 * largo, parado: PARADO, gira: GIRA }, partes, plano: g.attributes.position.array.slice(), normales: g.attributes.normal.array.slice() };
  return g;
}
/** Pone las escobillas en el ángulo a (0 acostadas, 1 arriba del todo). */
export function barre(g, V, a) {
  const { partes, plano, normales } = g.userData, p = g.attributes.position.array, n = g.attributes.normal.array,
    giro = PARADO + a * GIRA, c = Math.cos(giro), s = Math.sin(giro);
  for (const { eje, s0, a: v0, b: v1 } of partes)
    for (let v = 3 * v0; v < 3 * v1; v += 3) {
      const r = plano[v], w = plano[v + 1], q = V.P(eje + r * c - w * s, s0 + r * s + w * c, plano[v + 2]);
      (p[v] = q[0]), (p[v + 1] = q[1]), (p[v + 2] = q[2]);
      // La normal, del plano del vidrio: alcanza para algo tan fino.
      const nr = normales[v], nw = normales[v + 1], nh = normales[v + 2], x = nr * c - nw * s, u = nr * s + nw * c;
      (n[v] = x), (n[v + 1] = u * -V.n[2] + nh * V.n[1]), (n[v + 2] = u * V.n[1] + nh * V.n[2]);
    }
  g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
}
/** El motor: cuánto hay que barrer según lo que llueve. Devuelve el ángulo 0 a 1; al parar la lluvia termina la pasada y descansa. */
export class Motor {
  constructor() {
    this.f = 0; // fase: 0 a 1 ida y vuelta
    this.espera = 0;
    // Cuánto hace que arrancó la pasada y cuánto dura, y lo mismo de la anterior: con eso las gotas saben cuándo las barrieron (parabrisas.js).
    this.t = this.a = 1e3;
    this.D = this.aD = 1.35;
  }
  anda(dt, lluvia) {
    this.t += dt;
    this.a += dt;
    if (!(this.f > 0)) {
      this.espera -= dt;
      if (lluvia < 0.06 || this.espera > 0) return 0;
      this.a = this.t;
      this.aD = this.D;
      this.t = dt;
      // Garúa, de a una pasada; lluvia, seguido; aguacero, rápido.
      this.D = lluvia > 0.65 ? 0.78 : 1.35;
    }
    this.f = this.t / this.D;
    if (this.f >= 1) (this.f = 0), (this.espera = lluvia < 0.3 ? 2.6 : 0.02);
    return 0.5 - 0.5 * Math.cos(this.f * 2 * Math.PI);
  }
}
