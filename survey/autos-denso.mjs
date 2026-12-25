// De un modelo de millones de triángulos (con interior, tornillos y todo) al completo del juego: node survey/autos-denso.mjs [nombres...]
// Lee survey/cache/sketchfab/<de>/model.glb y los ajustes de DENSOS (autos-ajustes.mjs); deja <SALIDA>/<n>.glb. El liviano sale después, como los
// otros, con survey/autos-livianos.mjs. Para los que son pocos triángulos está survey/autos-pulir.mjs: acá sobra forma y hay que sacar sin romperla.
//   1. cada pieza suelta pasa a llamarse por lo que es (chapa, plastico, vidrio, faro...): models.js ya sabe qué hacer con cada una (PIEZAS);
//   2. se van las que no se ven de ningún lado, con el vidrio tomado como opaco: el interior lo arma interior.js;
//   3. se simplifica todo junto en dos pasadas, midiendo también las normales, y en el medio se sacan las caras de adentro;
//   4. las ruedas quedan en un cilindro que dice dónde van y de qué medida: las dibuja el juego.
import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier as Simple } from "meshoptimizer";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { DENSOS } from "./autos-ajustes.mjs";
import { acomoda, lee } from "./autos-mira.mjs";
const E = process.env,
  CACHE = E.CACHE || "survey/cache/sketchfab",
  SALIDA = E.SALIDA || "public/autos",
  args = process.argv.slice(2);
await Simple.ready;
// Para mirar el glb suelto (survey/autos-mira.mjs): en el juego mandan las PARTS de models.js.
const COLOR = { chapa: [0.4, 0.02, 0.02, 1], plastico: [0.035, 0.035, 0.037, 1], reja: [0.035, 0.035, 0.037, 1], negro: [0.02, 0.02, 0.02, 1], goma: [0.016, 0.016, 0.017, 1], fondo: [0.004, 0.004, 0.004, 1], cromo: [0.6, 0.61, 0.62, 1], metal: [0.3, 0.3, 0.31, 1], vidrio: [0.05, 0.07, 0.08, 0.5], faro: [0.6, 0.62, 0.64, 1], ambar: [0.6, 0.17, 0.01, 1], blanca: [0.6, 0.6, 0.6, 1], trasera: [0.36, 0.01, 0.01, 1] };

/** Índice de vértice por posición (0,1 mm) para cada esquina. */
function soldado(P, tol = 1e-4) {
  const n = P.length / 3, de = new Int32Array(n), tam = 1 << Math.ceil(Math.log2(n * 1.6)), tabla = new Int32Array(tam).fill(-1), Q = [new Int32Array(n), new Int32Array(n), new Int32Array(n)];
  let v = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.round(P[3 * i] / tol), b = Math.round(P[3 * i + 1] / tol), c = Math.round(P[3 * i + 2] / tol);
    let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791)) & (tam - 1);
    for (;;) {
      const j = tabla[h];
      if (j < 0) { tabla[h] = v; Q[0][v] = a; Q[1][v] = b; Q[2][v] = c; de[i] = v++; break; }
      if (Q[0][j] === a && Q[1][j] === b && Q[2][j] === c) { de[i] = j; break; }
      h = (h + 1) & (tam - 1);
    }
  }
  return { de, n: v };
}
/** Las piezas sueltas: por cara, a cuál pertenece, y la caja, el material y cuántas caras tiene cada una. */
export function piezas(T) {
  const { de, n } = soldado(T.P), padre = Int32Array.from({ length: n }, (_, i) => i),
    raiz = (i) => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  for (let f = 0; f < T.n; f++) { const a = raiz(de[3 * f]); padre[raiz(de[3 * f + 1])] = a; padre[raiz(de[3 * f + 2])] = a; }
  const id = new Map(), lista = [], cual = new Int32Array(T.n);
  for (let f = 0; f < T.n; f++) {
    // Dos materiales pegados son dos piezas.
    const k = raiz(de[3 * f]) * 512 + T.M[f];
    let q = id.get(k);
    if (q === undefined) id.set(k, (q = lista.length)), lista.push({ m: T.M[f], o: T.O[f], n: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
    const c = lista[q];
    c.n++;
    for (let i = 0; i < 9; i++) { const v = T.P[9 * f + i], e = i % 3; if (v < c.lo[e]) c.lo[e] = v; if (v > c.hi[e]) c.hi[e] = v; }
    cual[f] = q;
  }
  return { cual, lista };
}
const RUMBOS = [];
for (const [alto, n] of [[-12, 8], [4, 16], [24, 12], [50, 8]]) for (let k = 0; k < n; k++) RUMBOS.push([(k * 360) / n + alto, alto]);
RUMBOS.push([0.01, 89]);
/** Cuántos píxeles se ve cada grupo (de(cara)) dando la vuelta al auto. El vidrio tapa. */
function visto(T, mats, L, de, n, w = 1500) {
  const V = new Int32Array(n);
  for (const [rumbo, alto] of RUMBOS) for (const f of dibujaId(T, L, rumbo, alto, w)) if (f >= 0) V[de(f)]++;
  return V;
}
/** Lo mismo cara por cara, y de qué lado: ve, los píxeles; lado, de frente menos de atrás (según la normal que trae). T: { n, P, N }. */
export function caras(T, L, w = 2200) {
  const ve = new Int32Array(T.n), lado = new Int32Array(T.n);
  for (const [rumbo, alto] of RUMBOS) {
    const R = (rumbo * Math.PI) / 180, A = (alto * Math.PI) / 180, D = [Math.sin(R) * Math.cos(A), Math.sin(A), Math.cos(R) * Math.cos(A)];
    for (const f of dibujaId(T, L, rumbo, alto, w)) if (f >= 0) {
      let d = 0;
      for (let i = 0; i < 9; i++) d += T.N[9 * f + i] * D[i % 3];
      ve[f]++, (lado[f] += d < 0 ? -1 : 1);
    }
  }
  return { ve, lado };
}
// Como `dibuja`, sin colores: sólo qué cara se ve en cada píxel.
function dibujaId(T, L, rumbo, alto, w) {
  const h = Math.round(w * 0.55), R = (rumbo * Math.PI) / 180, A = (alto * Math.PI) / 180, D = [Math.sin(R) * Math.cos(A), Math.sin(A), Math.cos(R) * Math.cos(A)], X = [Math.cos(R), 0, -Math.sin(R)],
    Y = [D[1] * X[2] - D[2] * X[1], D[2] * X[0] - D[0] * X[2], D[0] * X[1] - D[1] * X[0]], esc = w / (1.12 * L), Z = new Float32Array(w * h).fill(-1e9), id = new Int32Array(w * h).fill(-1), P = T.P, q = new Float64Array(9), cy = 0.17 * L;
  for (let f = 0; f < T.n; f++) {
    for (let k = 0; k < 3; k++) {
      const a = P[9 * f + 3 * k], b = P[9 * f + 3 * k + 1] - cy, c = P[9 * f + 3 * k + 2];
      q[3 * k] = w / 2 + (a * X[0] + c * X[2]) * esc; q[3 * k + 1] = h / 2 - (a * Y[0] + b * Y[1] + c * Y[2]) * esc; q[3 * k + 2] = a * D[0] + b * D[1] + c * D[2];
    }
    const area = (q[3] - q[0]) * (q[7] - q[1]) - (q[4] - q[1]) * (q[6] - q[0]);
    if (Math.abs(area) < 1e-9) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(q[0], q[3], q[6]) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(q[0], q[3], q[6]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(q[1], q[4], q[7]) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(q[1], q[4], q[7]) - 0.5));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ((x + 0.5 - q[0]) * (q[7] - q[1]) - (y + 0.5 - q[1]) * (q[6] - q[0])) / area, v = ((q[3] - q[0]) * (y + 0.5 - q[1]) - (q[4] - q[1]) * (x + 0.5 - q[0])) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = q[2] + u * (q[5] - q[2]) + v * (q[8] - q[2]), i = y * w + x;
      if (z > Z[i]) (Z[i] = z), (id[i] = f);
    }
  }
  return id;
}
const filtra = (T, va) => {
  let n = 0;
  for (let f = 0; f < T.n; f++) if (va(f)) n++;
  const S = { ...T, n, P: new Float32Array(9 * n), N: new Float32Array(9 * n), U: new Float32Array(6 * n), M: new Int16Array(n), O: new Uint16Array(n), W: T.W && new Uint8Array(n) };
  let t = 0;
  for (let f = 0; f < T.n; f++) if (va(f)) {
    S.P.set(T.P.subarray(9 * f, 9 * f + 9), 9 * t); S.N.set(T.N.subarray(9 * f, 9 * f + 9), 9 * t); S.U.set(T.U.subarray(6 * f, 6 * f + 6), 6 * t);
    S.M[t] = T.M[f]; S.O[t] = T.O[f]; if (T.W) S.W[t] = T.W[f];
    t++;
  }
  return S;
};
/** Parte las caras que dé `va(f)` por el plano eje = v, para que `cara` pueda pintar cada lado de un color: el borde queda derecho y no en dientes. */
const corta = (T, cual, va, eje, v) => {
  const S = [], Q = [];
  for (let f = 0; f < T.n; f++) {
    const V = [0, 1, 2].map((k) => [...T.P.subarray(9 * f + 3 * k, 9 * f + 3 * k + 3), ...T.N.subarray(9 * f + 3 * k, 9 * f + 3 * k + 3), ...T.U.subarray(6 * f + 2 * k, 6 * f + 2 * k + 2)]), d = V.map((q) => q[eje] - v);
    if (!va(f) || Math.min(...d) > -1e-4 || Math.max(...d) < 1e-4) { S.push([V, f]); continue; }
    for (const s of [1, -1]) {
      const C = [];
      for (let k = 0; k < 3; k++) {
        const a = V[k], b = V[(k + 1) % 3], da = s * d[k], db = s * d[(k + 1) % 3];
        if (da >= 0) C.push(a);
        if (da > 0 !== db > 0 && da !== db) { const t = da / (da - db); C.push(a.map((q, i) => q + (b[i] - q) * t)); }
      }
      for (let k = 2; k < C.length; k++) S.push([[C[0], C[k - 1], C[k]], f]);
    }
  }
  const n = S.length, R = { ...T, n, P: new Float32Array(9 * n), N: new Float32Array(9 * n), U: new Float32Array(6 * n), M: new Int16Array(n), O: new Uint16Array(n) };
  S.forEach(([V, f], t) => {
    V.forEach((q, k) => { for (let i = 0; i < 3; i++) (R.P[9 * t + 3 * k + i] = q[i]), (R.N[9 * t + 3 * k + i] = q[3 + i]); R.U[6 * t + 2 * k] = q[6]; R.U[6 * t + 2 * k + 1] = q[7]; });
    (R.M[t] = T.M[f]), (R.O[t] = T.O[f]), Q.push(cual[f]);
  });
  return [R, Q];
};
/** Simplifica hasta `meta` caras. Un vértice por posición, normal, uv y material; el material manda en los bordes. */
function simplifica(T, meta, { normal = 0.35, uv = 0.3, pesos = null, modo = ["Prune"], errores = [0.0005, 0.001, 0.002, 0.003, 0.005, 0.008, 0.012] } = {}) {
  const { de, n: np } = soldado(T.P), tam = 1 << Math.ceil(Math.log2(3 * T.n * 1.6)), tabla = new Int32Array(tam).fill(-1), rep = new Int32Array(3 * T.n), I = new Uint32Array(3 * T.n),
    q = (v, k) => Math.round(v * k);
  let v = 0;
  const llave = (i) => { const f = Math.floor(i / 3), c = i % 3; return [de[i], q(T.N[3 * i], 24), q(T.N[3 * i + 1], 24), q(T.N[3 * i + 2], 24), q(T.U[6 * f + 2 * c], 2048), q(T.U[6 * f + 2 * c + 1], 2048), T.M[f]]; };
  for (let i = 0; i < 3 * T.n; i++) {
    const K = llave(i);
    let h = 0;
    for (const k of K) h = (Math.imul(h, 31) + Math.imul(k, 73856093)) | 0;
    h = (h ^ (h >>> 15)) & (tam - 1);
    for (;;) {
      const j = tabla[h];
      if (j < 0) { tabla[h] = v; rep[v] = i; I[i] = v++; break; }
      if (llave(rep[j]).every((x, k) => x === K[k])) { I[i] = j; break; }
      h = (h + 1) & (tam - 1);
    }
  }
  // Las posiciones soldadas, exactas: si no, meshopt ve una rendija.
  const base = new Int32Array(np).fill(-1), pos = new Float32Array(3 * v), atr = new Float32Array(6 * v), mat = new Int16Array(v);
  for (let j = 0; j < v; j++) {
    const i = rep[j], f = Math.floor(i / 3), c = i % 3;
    if (base[de[i]] < 0) base[de[i]] = i;
    for (let k = 0; k < 3; k++) (pos[3 * j + k] = T.P[3 * base[de[i]] + k]), (atr[6 * j + k] = T.N[3 * i + k]);
    mat[j] = T.M[f];
    const p = T.texturada(T.M[f]) ? 1 : 0;
    (atr[6 * j + 3] = p * T.U[6 * f + 2 * c]), (atr[6 * j + 4] = p * T.U[6 * f + 2 * c + 1]), (atr[6 * j + 5] = pesos?.(T.M[f]) ?? 0);
  }
  let out = I, error = 0;
  for (const e of errores) {
    [out, error] = Simple.simplifyWithAttributes(I, pos, 3, atr, 6, [normal, normal, normal, uv, uv, 0], null, Math.min(3 * meta, I.length), e, modo);
    if (out.length <= 3 * meta * 1.03) break;
  }
  const n = out.length / 3, S = { ...T, n, P: new Float32Array(9 * n), N: new Float32Array(9 * n), U: new Float32Array(6 * n), M: new Int16Array(n), O: new Uint16Array(n), W: null };
  for (let i = 0; i < out.length; i++) {
    const j = out[i], r = rep[j], f = Math.floor(r / 3), c = r % 3;
    S.P.set(pos.subarray(3 * j, 3 * j + 3), 3 * i); S.N.set(T.N.subarray(3 * r, 3 * r + 3), 3 * i);
    S.U[2 * i] = T.U[6 * f + 2 * c]; S.U[2 * i + 1] = T.U[6 * f + 2 * c + 1];
    if (i % 3 === 0) S.M[i / 3] = mat[j];
  }
  return { T: S, error: error * Simple.getScale(pos, 3) };
}
const conteo = (T) => { const c = {}; for (let f = 0; f < T.n; f++) c[T.nombres[T.M[f]]] = (c[T.nombres[T.M[f]]] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + " " + v).join(", "); };

/** Un forro pegado por adentro a la chapa y en la misma pieza que los paragolpes (el 405): simplificado, la atraviesa. que(f): 1 chapa, 2 lo que
 * puede ser forro. Devuelve qué caras quedan: se va lo que está a ras de la chapa o hasta 15 mm por adentro, y paralelo. */
function sinForro(T, que, paso = 0.006) {
  const G = new Map(), k = (x, y, z) => ((Math.floor(x / paso) + 2000) * 4096 + (Math.floor(y / paso) + 1000)) * 4096 + Math.floor(z / paso) + 2000, c = new Float32Array(3 * T.n), N = new Float32Array(3 * T.n);
  for (let f = 0; f < T.n; f++) {
    if (!que(f)) continue;
    const P = T.P.subarray(9 * f, 9 * f + 9), u = [P[3] - P[0], P[4] - P[1], P[5] - P[2]], w = [P[6] - P[0], P[7] - P[1], P[8] - P[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
    for (let i = 0; i < 3; i++) c[3 * f + i] = (P[i] + P[3 + i] + P[6 + i]) / 3;
    // Para afuera del auto, venga como venga.
    const s = n[0] * c[3 * f] + n[1] * (c[3 * f + 1] - 0.6) + n[2] * (c[3 * f + 2] - Math.max(-1, Math.min(1, c[3 * f + 2]))) < 0 ? -1 : 1;
    for (let i = 0; i < 3; i++) N[3 * f + i] = (s * n[i]) / l;
    if (que(f) !== 1) continue;
    const m = Math.min(60, Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...w)) / paso)));
    for (let a = 0; a <= m; a++) for (let b = 0; a + b <= m; b++) G.set(k(P[0] + (u[0] * a + w[0] * b) / m, P[1] + (u[1] * a + w[1] * b) / m, P[2] + (u[2] * a + w[2] * b) / m), f);
  }
  const fuera = new Uint8Array(T.n);
  for (let f = 0; f < T.n; f++) if (que(f) === 2) {
    const [x, y, z] = c.subarray(3 * f, 3 * f + 3);
    busca: for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let d = -2; d <= 2; d++) {
      const g = G.get(k(x + a * paso, y + b * paso, z + d * paso));
      if (g === undefined) continue;
      const q = [0, 1, 2].map((i) => N[3 * g + i]), h = (x - c[3 * g]) * q[0] + (y - c[3 * g + 1]) * q[1] + (z - c[3 * g + 2]) * q[2];
      if (h < 0.0015 && h > -0.015 && Math.abs(q[0] * N[3 * f] + q[1] * N[3 * f + 1] + q[2] * N[3 * f + 2]) > 0.85) { fuera[f] = 1; break busca; }
    }
  }
  return (f) => !fuera[f];
}

export async function densa(n, A) {
  const t0 = Date.now(), dice = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0).padStart(4) + " s", ...a);
  let T = await lee(`${CACHE}/${A.de || n}/model.glb`, { fuera: (m, nodo) => A.fuera?.test(m) || A.fueraNodo?.test(nodo.getName()) });
  dice(n, "leído:", T.n);
  acomoda(T, { L: 1, yaw: A.yaw || 0 });
  // La medida, por la carrocería: una antena o un gancho no cuentan.
  const mats0 = T.mats.map((m) => m.getName());
  {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let f = 0; f < T.n; f++) if (!A.nomide?.test(mats0[T.M[f]])) for (let i = 0; i < 9; i++) (lo[i % 3] = Math.min(lo[i % 3], T.P[9 * f + i])), (hi[i % 3] = Math.max(hi[i % 3], T.P[9 * f + i]));
    const k = A.L / (hi[2] - lo[2]), c = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2];
    for (let i = 0; i < T.P.length; i++) T.P[i] = (T.P[i] - c[i % 3]) * k;
  }
  // 1. Qué es cada pieza.
  const nombres = [], num = (s) => (nombres.includes(s) ? nombres.indexOf(s) : nombres.push(s) - 1);
  let { cual, lista } = piezas(T);
  const ruedas = [[], [], [], []];
  lista.forEach((c, i) => {
    c.medio = c.lo.map((v, k) => (v + c.hi[k]) / 2);
    (c.nombre = mats0[c.m]), (c.nodo = T.nodos[c.o]);
    const w = A.ruedas?.findIndex(([x, y, z, r]) => Math.abs(Math.abs(c.medio[0]) - x) < 0.2 && Math.hypot(c.medio[1] - y, c.medio[2] - z) < r + 0.02 && c.hi[1] < y + r + 0.03 && c.lo[2] > z - r - 0.03 && c.hi[2] < z + r + 0.03 && Math.min(Math.abs(c.lo[0]), Math.abs(c.hi[0])) > 0.3) ?? -1;
    if (w >= 0) return ruedas[2 * w + (c.medio[0] > 0 ? 1 : 0)].push(i), (c.es = -2);
    const es = A.es(c);
    c.es = es ? num(es) : -1;
    if (es && A.mueve) c.mueve = A.mueve(c);
  });
  if (E.PIEZAS) {
    const re = new RegExp(E.PIEZAS);
    lista.forEach((c, i) => re.test(c.nombre) && console.log(String(i).padStart(5), c.nombre.padEnd(14), c.nodo.slice(0, 28).padEnd(28), String(c.n).padStart(7), "x", c.lo[0].toFixed(3), c.hi[0].toFixed(3), " y", c.lo[1].toFixed(3), c.hi[1].toFixed(3), " z", c.lo[2].toFixed(3), c.hi[2].toFixed(3), c.es === -2 ? "RUEDA" : nombres[c.es] ?? "fuera"));
    return null;
  }
  const texturas = new Map();
  T.texturada = (m) => texturas.has(m);
  lista.forEach((c) => c.es >= 0 && A.textura?.includes(nombres[c.es]) && T.mats[c.m].getBaseColorTexture() && texturas.set(c.es, T.mats[c.m]));
  if (A.forro) {
    const va = sinForro(T, (f) => (lista[cual[f]].es < 0 ? 0 : nombres[lista[cual[f]].es] === "chapa" ? 1 : A.forro.test(nombres[lista[cual[f]].es]) ? 2 : 0)), antes = T.n;
    cual = cual.filter((_, f) => va(f));
    T = filtra(T, va);
    dice("forro:", antes - T.n);
  }
  // 2. Lo que no se ve de ningún lado.
  const V = visto(T, null, A.L, (f) => cual[f], lista.length);
  // Lo que asoma: los píxeles vistos contra los de su caja. Por las rendijas de los burletes se cuela un poco de cada butaca y cada parlante.
  const asoma = (c, i) => V[i] / (RUMBOS.length * (1500 / (1.12 * A.L)) ** 2 * ((c.hi[0] - c.lo[0]) * (c.hi[1] - c.lo[1]) + (c.hi[1] - c.lo[1]) * (c.hi[2] - c.lo[2]) + (c.hi[0] - c.lo[0]) * (c.hi[2] - c.lo[2])) / 3 + 1e-9),
    queda = lista.map((c, i) => c.es >= 0 && V[i] > (A.minimo ?? 12) && asoma(c, i) > (A.asoma ?? 0.02));
  dice("piezas:", lista.length, "quedan:", queda.filter(Boolean).length);
  if (E.VISTAS) lista.forEach((c, i) => c.es >= 0 && V[i] > 12 && c.n > +E.VISTAS && console.log(String(i).padStart(5), queda[i] ? "si" : "NO", asoma(c, i).toFixed(3), c.nombre.padEnd(12), nombres[c.es].padEnd(9), String(c.n).padStart(6), "x", c.lo[0].toFixed(3), c.hi[0].toFixed(3), " y", c.lo[1].toFixed(3), c.hi[1].toFixed(3), " z", c.lo[2].toFixed(3), c.hi[2].toFixed(3)));
  if (A.mueve) for (let f = 0; f < T.n; f++) { const d = lista[cual[f]].mueve; if (d) for (let i = 0; i < 9; i++) T.P[9 * f + i] += d[i % 3]; }
  for (let f = 0; f < T.n; f++) T.M[f] = lista[cual[f]].es;
  for (const [re, eje, v] of A.corta || []) [T, cual] = corta(T, cual, (f) => T.M[f] >= 0 && re.test(nombres[T.M[f]]), eje, v);
  // Cara por cara, si hace falta: lo de adentro que el autor dejó del color de la chapa.
  if (A.cara) for (let f = 0; f < T.n; f++) if (T.M[f] >= 0) { const q = [0, 1, 2].map((k) => (T.P[9 * f + k] + T.P[9 * f + 3 + k] + T.P[9 * f + 6 + k]) / 3), u = [3, 4, 5].map((k) => T.P[9 * f + k] - T.P[9 * f + k - 3]), v = [6, 7, 8].map((k) => T.P[9 * f + k] - T.P[9 * f + k - 6]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1,
    es = A.cara(nombres[T.M[f]], ...q, N.map((a) => a / l)); if (es) T.M[f] = es === "nada" ? -1 : num(es); }
  // Una arista viva del modelo que en el auto es una curva: `alisa` devuelve la normal que va en ese punto.
  if (A.alisa) for (let f = 0; f < T.n; f++) if (T.M[f] >= 0) for (let i = 9 * f; i < 9 * f + 9; i += 3) {
    const N = A.alisa(nombres[T.M[f]], ...T.P.subarray(i, i + 3), T.N.subarray(i, i + 3));
    if (N) { const l = Math.hypot(...N); for (let k = 0; k < 3; k++) T.N[i + k] = N[k] / l; }
  }
  T.nombres = nombres;
  T = filtra(T, (f) => T.M[f] >= 0 && queda[cual[f]]);
  dice("quedan:", T.n, "·", conteo(T));
  if (E.VISTAS) return null;
  // 3. Primera pasada, caras de adentro, segunda.
  let r = simplifica(T, 160000, { errores: [0.0002, 0.0004, 0.0007, 0.001], modo: A.modo });
  dice("primera:", r.T.n, "error", (1000 * r.error).toFixed(1), "mm");
  T = r.T;
  {
    // Una cara que no se ve pero toca a una que sí, se queda: si no, los cantos quedan calados.
    const { ve: W, lado } = caras(T, A.L), { de, n: nv } = soldado(T.P), junto = new Uint8Array(nv);
    // Las piezas que el autor dejó del revés se ven siempre de atrás: se les da vuelta la normal. Por paño (caras que siguen lisas una con otra),
    // no cara por cara: las sueltas que se ven por adentro de una ventanilla cortaban la chapa y el simplificador la rompía.
    const padre = Int32Array.from({ length: T.n }, (_, f) => f), raiz = (f) => { while (padre[f] !== f) f = padre[f] = padre[padre[f]]; return f; }, liso = new Map();
    for (let i = 0; i < 3 * T.n; i++) {
      const f = Math.floor(i / 3), l = liso.get(de[i]) || liso.set(de[i], []).get(de[i]), j = l.find((j) => T.N[3 * i] * T.N[3 * j] + T.N[3 * i + 1] * T.N[3 * j + 1] + T.N[3 * i + 2] * T.N[3 * j + 2] > 0.8);
      j === undefined ? l.push(i) : (padre[raiz(f)] = raiz(Math.floor(j / 3)));
    }
    const voto = new Float64Array(T.n);
    for (let f = 0; f < T.n; f++) voto[raiz(f)] += lado[f];
    let vueltas = 0;
    for (let f = 0; f < T.n; f++) if (voto[raiz(f)] < 0) { vueltas++; for (let i = 9 * f; i < 9 * f + 9; i++) T.N[i] *= -1; }
    dice("del revés:", vueltas);
    for (let f = 0; f < T.n; f++) if (W[f]) for (let k = 0; k < 3; k++) junto[de[3 * f + k]] = 1;
    const antes = T.n;
    T = filtra(T, (f) => W[f] || (junto[de[3 * f]] + junto[de[3 * f + 1]] + junto[de[3 * f + 2]] >= 2));
    dice("de adentro:", antes - T.n);
  }
  r = simplifica(T, A.tris, { normal: A.normal, uv: A.uv, modo: A.modo });
  dice("final:", r.T.n, "error", (1000 * r.error).toFixed(1), "mm ·", conteo(r.T));
  T = r.T;
  // Las normales miran para el lado de la cara: el material es de dos caras y una al revés sale negra.
  for (let f = 0; f < T.n; f++) {
    const p = T.P.subarray(9 * f, 9 * f + 9), u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], w = [p[6] - p[0], p[7] - p[1], p[8] - p[2]], c = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      N = T.N.subarray(9 * f, 9 * f + 9), s = [0, 1, 2].reduce((a, k) => a + c[k] * (N[k] + N[3 + k] + N[6 + k]), 0);
    if (s < 0) for (const [a, L] of [[T.P, 3], [T.N, 3], [T.U, 2]]) for (let k = 0; k < L; k++) { const i = L * (3 * f + 1) + k, j = L * (3 * f + 2) + k; [a[i], a[j]] = [a[j], a[i]]; }
  }
  // 4. Las ruedas, en un cilindro de catorce lados (con menos de 300 vértices, prepare las toma por una pieza suelta).
  const rejas = {};
  const cajas = ruedas.map((l) => {
    if (!l.length) return null;
    // La cubierta es la más alta; lo demás (el disco, la masa) no agranda la caja.
    const g = l.map((i) => lista[i]).sort((a, b) => b.hi[1] - b.lo[1] - (a.hi[1] - a.lo[1]))[0];
    return { lo: g.lo, hi: g.hi };
  });
  // 5. El glb.
  const doc = new Document(), buf = doc.createBuffer(), malla = doc.createMesh(n), io = new NodeIO().registerExtensions(ALL_EXTENSIONS),
    ac = (a, t) => doc.createAccessor().setType(t).setArray(new Float32Array(a)).setBuffer(buf);
  for (let m = 0; m < nombres.length; m++) {
    const P = [], N = [], U = [];
    for (let f = 0; f < T.n; f++) if (T.M[f] === m) for (let k = 0; k < 3; k++) P.push(...T.P.subarray(9 * f + 3 * k, 9 * f + 3 * k + 3)), N.push(...T.N.subarray(9 * f + 3 * k, 9 * f + 3 * k + 3)), U.push(...T.U.subarray(6 * f + 2 * k, 6 * f + 2 * k + 2));
    if (!P.length) continue;
    const mat = doc.createMaterial(nombres[m]).setBaseColorFactor(texturas.has(m) ? [1, 1, 1, 1] : COLOR[nombres[m]] || [0.5, 0.5, 0.5, 1]).setAlphaMode(nombres[m] === "vidrio" ? "BLEND" : "OPAQUE").setRoughnessFactor(0.5).setMetallicFactor(nombres[m] === "cromo" ? 1 : 0), prim = doc.createPrimitive().setAttribute("POSITION", ac(P, "VEC3")).setAttribute("NORMAL", ac(N, "VEC3")).setMaterial(mat);
    if (texturas.has(m)) {
      const t = texturas.get(m).getBaseColorTexture();
      mat.setBaseColorTexture(doc.createTexture(nombres[m]).setImage(t.getImage()).setMimeType(t.getMimeType()));
      // Adentro de 0 a 1: el atlas de models.js no repite.
      const base = [Infinity, Infinity];
      for (let i = 0; i < U.length; i++) base[i % 2] = Math.min(base[i % 2], Math.floor(U[i] + 1e-4));
      prim.setAttribute("TEXCOORD_0", ac(U.map((v, i) => v - base[i % 2]), "VEC2"));
    }
    malla.addPrimitive(prim);
  }
  // Las rejillas: el fondo negro y las barras, cada una con su cara y su canto de arriba, siguiendo la comba del frente.
  // cae: cuánto se va para adelante por metro de alto (la del 404 mira para abajo).
  for (const [x, y0, y1, z, comba, filas, columnas, w, es, atras = 0.03, cae = 0, punta = 0] of A.rejas || []) {
    const zeta = (a) => z - comba * (a / x) ** 2, inclina = (p) => p.flatMap(([a, b, c]) => [a, b, c + cae * (b - y0)]), pone = (p, n) => { const g = (rejas[es] ||= { P: [], N: [] }); g.P.push(...inclina(p)); for (let i = 0; i < 3; i++) g.N.push(...n); },
      cara = (a, b, c, d, n, q = pone) => { q([a, b, c], n); q([a, c, d], n); }, tramos = 8, X = (i) => -x + (2 * x * i) / tramos,
      hondo = (p, n) => { const g = (rejas.fondo ||= { P: [], N: [] }); g.P.push(...inclina(p)); for (let i = 0; i < 3; i++) g.N.push(...n); };
    for (let i = 0; i < tramos; i++) {
      const [a, b] = [X(i), X(i + 1)], [za, zb] = [zeta(a), zeta(b)];
      cara([a, y0, za - atras], [b, y0, zb - atras], [b, y1, zb - atras], [a, y1, za - atras], [0, 0, 1], hondo);
      for (let f = 0; f < filas; f++) {
        const y = y0 + ((f + 0.5) * (y1 - y0)) / filas;
        cara([a, y - w, za], [b, y - w, zb], [b, y + w, zb], [a, y + w, za], [0, 0.25, 0.97]);
        cara([a, y + w, za], [b, y + w, zb], [b, y + w, zb - 0.02], [a, y + w, za - 0.02], [0, 1, 0]);
      }
    }
    for (let c = 0; c < columnas; c++) {
      // punta: el radio de las esquinas, si la boca es redondeada (la del 404).
      const a = -x + ((c + 0.5) * 2 * x) / columnas, zc = zeta(a) - 0.001, e = Math.max(0, Math.abs(a) - x + punta), m = punta - Math.sqrt(punta * punta - e * e), a0 = y0 + m, a1 = y1 - m;
      cara([a - w, a0, zc], [a + w, a0, zc], [a + w, a1, zc], [a - w, a1, zc], [0, 0, 1]);
      for (const s of [-1, 1]) cara(...(s > 0 ? [[a + w, a0, zc], [a + w, a0, zc - 0.02], [a + w, a1, zc - 0.02], [a + w, a1, zc]] : [[a - w, a0, zc - 0.02], [a - w, a0, zc], [a - w, a1, zc], [a - w, a1, zc - 0.02]]), [s, 0, 0]);
    }
  }
  for (const [a, b, c, d, es] of A.tapas || []) {
    const g = (rejas[es] ||= { P: [], N: [] }), [u, v] = [b, d].map((q) => q.map((k, i) => k - a[i])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    for (const q of [a, b, c, a, c, d]) g.P.push(...q), g.N.push(...n.map((k) => k / l));
  }
  // Discos apenas abombados, sin dibujo: [y, z, radio x, radio y, cuánto se echa para atrás por metro de alto, cuánto sale el centro, es].
  for (const [y, z, rx, ry, cae, sale, es] of A.discos || []) {
    const g = (rejas[es] ||= { P: [], N: [] }), s = 20, en = (k) => { const [a, b] = [Math.sin((k / s) * 2 * Math.PI), Math.cos((k / s) * 2 * Math.PI)]; return [[-rx * a, y + ry * b, z - cae * ry * b], [-0.25 * a, 0.25 * b + cae, 0.96]]; };
    for (let k = 0; k < s; k++) for (const [p, n] of [[[0, y, z + sale], [0, cae, 1]], en(k), en(k + 1)]) g.P.push(...p), g.N.push(...n);
  }
  for (const [es, r] of Object.entries(rejas)) malla.addPrimitive(doc.createPrimitive().setAttribute("POSITION", ac(r.P, "VEC3")).setAttribute("NORMAL", ac(r.N, "VEC3")).setMaterial(doc.createMaterial(es).setBaseColorFactor(COLOR[es]).setRoughnessFactor(0.6).setMetallicFactor(0)));
  const g = { P: [], N: [] };
  cajas.forEach((c) => {
    if (!c) return;
    const { lo, hi } = c, y = (lo[1] + hi[1]) / 2, z = (lo[2] + hi[2]) / 2, r = (hi[1] - lo[1]) / 2, s = 14, en = (k, x) => [x, y + r * Math.sin((k / s) * 2 * Math.PI), z + r * Math.cos((k / s) * 2 * Math.PI)];
    for (let k = 0; k < s; k++) for (const q of [[en(k, lo[0]), en(k, hi[0]), en(k + 1, hi[0])], [en(k, lo[0]), en(k + 1, hi[0]), en(k + 1, lo[0])]]) for (const p of q) g.P.push(...p), g.N.push(0, (p[1] - y) / r, (p[2] - z) / r);
    console.log("     rueda", [(lo[0] + hi[0]) / 2, y, z, r].map((v) => v.toFixed(3)).join(" "), "ancho", (hi[0] - lo[0]).toFixed(3));
  });
  if (g.P.length) malla.addPrimitive(doc.createPrimitive().setAttribute("POSITION", ac(g.P, "VEC3")).setAttribute("NORMAL", ac(g.N, "VEC3")).setMaterial(doc.createMaterial("goma").setBaseColorFactor(COLOR.goma).setRoughnessFactor(0.9).setMetallicFactor(0)));
  doc.createScene().addChild(doc.createNode(n).setMesh(malla));
  await doc.transform(weld(), dedup({ propertyTypes: ["Accessor", "Texture"] }), prune(), textureCompress({ encoder: sharp, targetFormat: "webp", resize: [512, 512], quality: 90 }));
  const bin = await io.writeBinary(doc);
  mkdirSync(SALIDA, { recursive: true });
  writeFileSync(`${SALIDA}/${n}.glb`, bin);
  dice(`${SALIDA}/${n}.glb`, Math.round(bin.length / 1024), "KB");
}
if (process.argv[1]?.endsWith("autos-denso.mjs")) for (const n of args.length ? args : Object.keys(DENSOS)) await densa(n, DENSOS[n]);
