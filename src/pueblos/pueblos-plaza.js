// La plaza de un pueblo: senderos (los de OpenStreetMap o, si no están, diagonales, cruz y anillo), el monumento del medio, faroles,
// bancos, canteros, palmeras, fuente, glorieta, juegos y las letras con el nombre. Sin navegador: lo usan las pruebas.
import { MAT } from "./pueblos-kit.js";
import { CIUDAD, farol } from "./pueblos-edificios.js";
import { pick } from "../barrios/regional.js";

const { piedra: PIE, tabla: TAB, chapa: CHA, luz: LUZ, verde: VER, vidrio: VID, revoque: REV, baldosa: BAL } = MAT;
const de = (seed, sal, lista) => lista[pick(seed, sal, lista.length)];
const BRONCE = 0x4d5a45;

export function adentro(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [p, q] = ring[j];
    if (b > z !== q > z && x < ((p - a) * (z - b)) / (q - b) + a) c = !c;
  }
  return c;
}
/** Centro y superficie de un anillo. */
export function medida(ring) {
  let a = 0,
    x = 0,
    z = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [p, q] = ring[j],
      [r, s] = ring[i],
      f = p * s - r * q;
    a += f;
    x += (p + r) * f;
    z += (q + s) * f;
  }
  return a ? { area: Math.abs(a / 2), x: x / (3 * a), z: z / (3 * a) } : { area: 0, x: ring[0][0], z: ring[0][1] };
}
/** Las cuatro esquinas: los vértices más lejanos al centro, repartidos. */
export function esquinas(ring, c) {
  const v = ring.map((q) => ({ q, d: Math.hypot(q[0] - c.x, q[1] - c.z), a: Math.atan2(q[1] - c.z, q[0] - c.x) })).sort((a, b) => b.d - a.d),
    out = [];
  for (const p of v) {
    if (out.every((o) => Math.abs(Math.atan2(Math.sin(o.a - p.a), Math.cos(o.a - p.a))) > 0.75)) out.push(p);
    if (out.length === 4) break;
  }
  return out.sort((a, b) => a.a - b.a).map((p) => p.q);
}
/** El trazado de una plaza sin senderos cargados: [{ w, p: [[x, z], ...] }]. */
export function trazado(ring, c, R) {
  const e = esquinas(ring, c),
    out = [],
    hasta = (q, f) => [c.x + (q[0] - c.x) * f, c.z + (q[1] - c.z) * f];
  for (const q of e) {
    const L = Math.hypot(q[0] - c.x, q[1] - c.z);
    if (L > R + 6) out.push({ w: 3, p: [hasta(q, (R - 1) / L), hasta(q, 1 - 1 / L)] });
  }
  if (e.length === 4 && c.area > 5000)
    for (let k = 0; k < 4; k++) {
      const m = [(e[k][0] + e[(k + 1) % 4][0]) / 2, (e[k][1] + e[(k + 1) % 4][1]) / 2],
        L = Math.hypot(m[0] - c.x, m[1] - c.z);
      if (L > R + 6) out.push({ w: 2.4, p: [hasta(m, (R - 1) / L), hasta(m, 1 - 1 / L)] });
    }
  if (e.length > 2 && c.area > 3500) out.push({ w: 2.2, p: [...e, e[0]].map((q) => hasta(q, 0.58)) });
  return out;
}

/** ¿La plaza principal de una ciudad? Es un paseo embaldosado (La Rioja, Paraná, San Juan), no el césped con sendas de un pueblo. */
export const civica = (p) => !!p.principal && (p.poblacion || 0) > CIUDAD;
/** Los senderos de la plaza de una ciudad: los que haya, de 4,5 m, las diagonales si el mapa trae pocos y el paseo que la bordea. */
export function paseos(p, c, medio, R) {
  const largo = p.sendas.reduce((s, { p: q }) => s + q.reduce((t, b, k) => t + (k ? Math.hypot(b[0] - q[k - 1][0], b[1] - q[k - 1][1]) : 0), 0), 0),
    dentro = (q, m) => {
      const L = Math.hypot(q[0] - c.x, q[1] - c.z) || 1;
      return [c.x + (q[0] - c.x) * Math.max(0.5, 1 - m / L), c.z + (q[1] - c.z) * Math.max(0.5, 1 - m / L)];
    };
  return [
    ...p.sendas.map((s) => ({ w: Math.max(s.w, largo > 14 * Math.sqrt(c.area) ? s.w : 4.5), p: s.p })), // muchas: ya son el trazado fino de los canteros
    ...(largo < 4 * Math.sqrt(c.area) ? trazado(p.ring, medio, R).map((s) => ({ ...s, w: s.w + 1.5 })) : []),
    { w: 4.4, p: [...p.ring, p.ring[0]].map((q) => dentro(q, 3.4)) },
  ];
}

/** El medio (donde está el monumento de OSM si cae cerca), el radio de la rotonda y los senderos: los del mapa o los de siempre. */
export function centro(p) {
  const c = medida(p.ring),
    mon = p.detalles.filter((d) => d[0] <= 4 || d[0] === 8 || d[0] === 5).sort((a, b) => Math.hypot(a[1] - c.x, a[2] - c.z) - Math.hypot(b[1] - c.x, b[2] - c.z))[0],
    enMedio = mon && Math.hypot(mon[1] - c.x, mon[2] - c.z) < Math.sqrt(c.area) * 0.2,
    [mx, mz] = enMedio ? [mon[1], mon[2]] : [c.x, c.z],
    ciudad = civica(p) && c.area > 2500,
    R = ciudad ? Math.min(16, Math.max(6, Math.sqrt(c.area) * 0.15)) : Math.min(11, Math.max(4.5, Math.sqrt(c.area) * 0.11)),
    medio = { ...c, x: mx, z: mz };
  return { c, mon, enMedio, mx, mz, R, ciudad, sendas: ciudad ? paseos(p, c, medio, R) : p.sendas.length ? p.sendas : trazado(p.ring, medio, R) };
}
/**
 * Dónde van los árboles de la plaza: [[x, z], ...], en damero corrido, lejos de los senderos, del medio y de lo que marca OSM. Los planta
 * world.js con los de vereda: si la foto aérea mide copas ahí, quedan las medidas.
 */
export function arboleda(p, tope = 170) {
  const { c, mx, mz, R, sendas } = centro(p),
    out = [];
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (const [x, z] of p.ring) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));
  const paso = Math.max(9, Math.sqrt(c.area / tope)),
    muebles = p.detalles.filter((d) => d[1] !== mx).map((d) => [d[1], d[2], d[0] === 6 ? 9 : d[0] === 7 ? 7 : 4]);
  for (let i = 0; x0 + i * paso < x1; i++)
    for (let j = 0; z0 + j * paso < z1; j++) {
      const s = (Math.imul(i + 1, 73856093) ^ Math.imul(j + 1, 19349663) ^ p.seed) >>> 0,
        x = x0 + (i + 0.5 + (pick(s, 1, 100) / 100 - 0.5) * 0.6) * paso,
        z = z0 + (j + 0.5 + (pick(s, 2, 100) / 100 - 0.5) * 0.6) * paso;
      if (pick(s, 3, 100) >= 80 || !adentro(p.ring, x, z) || Math.hypot(x - mx, z - mz) < R + 6) continue;
      if (p.ring.some((a, k) => dist(x, z, a, p.ring[(k + 1) % p.ring.length]) < 2.5)) continue;
      if (sendas.some(({ w, p: q }) => q.some((b, k) => k && dist(x, z, q[k - 1], b) < w / 2 + 2)) || muebles.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue;
      out.push([x, z]);
    }
  return out;
}

const caballo = (k, y, col) => {
  // Caballo al paso con San Martín señalando: volúmenes simples, a escala 1,3 del natural.
  const o = { foco: 0.8 };
  k.torno(0, y + 1.75, 0, [[0, -0.5], [0.42, -0.4], [0.47, 0], [0.42, 0.38], [0, 0.5]], col, { lados: 8, ...o });
  k.caja(0, y + 1.42, 0, 0.72, 0.86, 1.9, col, { ...o, abajo: true });
  k.caja(0, y + 1.5, 0.98, 0.66, 0.74, 0.3, col, { ...o, abajo: true });
  k.barra([0, y + 1.95, -0.8], [0, y + 2.85, -1.45], 0.3, col, o).barra([0, y + 2.95, -1.3], [0, y + 2.6, -2.05], 0.2, col, o);
  k.barra([0, y + 3.05, -1.35], [0, y + 3.3, -1.4], 0.1, col, o).barra([0, y + 2.1, 1.1], [0, y + 1.0, 1.5], 0.13, col, o);
  for (const [x, a, b, s] of [[-0.25, -0.75, -0.7, 0], [0.25, -0.8, -1.35, 0.55], [-0.25, 0.85, 1.05, 0], [0.25, 0.85, 0.6, 0]]) {
    k.barra([x, y + 1.6, a], [x, y + 0.85 + s, (a + b) / 2 - (s ? 0.3 : 0)], 0.17, col, o);
    k.barra([x, y + 0.85 + s, (a + b) / 2 - (s ? 0.3 : 0)], [x, y + s * 0.6, b], 0.11, col, o);
  }
  // El jinete.
  k.caja(0, y + 2.25, 0.05, 0.5, 0.85, 0.36, col, o).torno(0, y + 3.15, 0.02, [[0.08, 0], [0.17, 0.12], [0.16, 0.32], [0, 0.4]], col, { lados: 7, ...o });
  k.caja(0, y + 3.46, 0.02, 0.62, 0.16, 0.26, col, o);
  for (const s of [-1, 1]) k.barra([s * 0.25, y + 2.35, 0], [s * 0.52, y + 1.75, -0.25], 0.13, col, o).barra([s * 0.52, y + 1.75, -0.25], [s * 0.5, y + 1.15, -0.1], 0.1, col, o);
  k.barra([0.28, y + 2.95, 0], [0.62, y + 3.35, -0.75], 0.09, col, o).barra([-0.28, y + 2.95, 0], [-0.3, y + 2.4, -0.4], 0.09, col, o);
};
/** El monumento del medio, mirando a -z del marco. Devuelve [radio que choca, alto]. */
export function monumento(k, l, tipo, seed) {
  const pie = de(seed, 31, [0xcfc8b8, 0xb9b2a4, 0xdcd6c8, 0xa49a8c]),
    o = { mat: PIE, foco: 0.7 };
  k.caja(0, -0.5, 0, 5, 0.85, 5, pie, o).caja(0, 0.35, 0, 4.1, 0.25, 4.1, pie, o);
  if (tipo === 1) {
    k.caja(0, 0.6, 0, 2.3, 0.5, 3.6, pie, o).caja(0, 1.1, 0, 1.8, 2.6, 3, pie, o).caja(0, 3.7, 0, 2.1, 0.25, 3.3, pie, o);
    k.caja(0, 2.1, -1.53, 1.1, 0.8, 0.06, BRONCE, { foco: 0.8 });
    caballo(k, 3.95, BRONCE);
    l.caja(0, -0.5, 0, 2, 4.4, 3.2, pie).caja(0, 4.8, 0, 0.8, 2.6, 2.4, BRONCE);
    return [2.5, 7.4];
  }
  if (tipo === 3) {
    // Pirámide, como la de Mayo: basamento y obelisco con una figura arriba.
    k.caja(0, 0.6, 0, 2.6, 1.5, 2.6, 0xf1ede2, { foco: 0.7, mat: REV }).caja(0, 2.1, 0, 2.9, 0.25, 2.9, 0xf1ede2, { foco: 0.7 });
    k.torno(0, 2.35, 0, [[1.25, 0], [0.55, 6.2], [0.7, 6.3], [0.7, 6.6], [0.3, 6.7], [0.3, 7]], 0xf1ede2, { lados: 4, facetas: true, giro: 45, foco: 0.7, mat: REV });
    k.torno(0, 9.3, 0, [[0.3, 0], [0.22, 0.7], [0.28, 1.1], [0.1, 1.35], [0.15, 1.5], [0, 1.75]], 0xf1ede2, { lados: 7, foco: 0.7 });
    l.torno(0, -0.5, 0, [[1.9, 0], [1.4, 2.8], [0.5, 9], [0, 11]], 0xf1ede2, { lados: 4, facetas: true, giro: 45, foco: 0.7 });
    return [2.5, 11];
  }
  if (tipo === 4) {
    k.caja(0, 0.6, 0, 1.6, 0.9, 1.6, pie, o).torno(0, 1.5, 0, [[0.13, 0], [0.05, 11.5], [0.12, 11.55], [0, 11.75]], 0xeeeeea, { lados: 6 });
    // La bandera, con el viento (panos.js).
    const [mx, mz] = k.mundo(0, 0);
    (k.panos ||= []).push({ p: [mx, k.o[1] + 11.35, mz], w: 2.6, h: 1.65 });
    l.barra([0, 0, 0], [0, 13, 0], 0.07, 0xeeeeea);
    return [1.2, 13];
  }
  // Busto o estatua sobre pedestal.
  k.caja(0, 0.6, 0, 1.5, 0.3, 1.5, pie, o).caja(0, 0.9, 0, 1.05, 1.7, 1.05, pie, o).caja(0, 2.6, 0, 1.25, 0.18, 1.25, pie, o).caja(0, 1.5, -0.54, 0.7, 0.55, 0.05, BRONCE, { foco: 0.7 });
  const B = { foco: 0.8 };
  if (pick(seed, 32, 2)) {
    k.torno(0, 2.78, 0, [[0.16, 0], [0.2, 0.1], [0.42, 0.45], [0.38, 0.62], [0.13, 0.72], [0.2, 0.9], [0.19, 1.12], [0, 1.28]], BRONCE, { lados: 9, ...B });
  } else {
    for (const s of [-1, 1]) k.barra([s * 0.17, 2.78, 0], [s * 0.15, 3.75, 0], 0.15, BRONCE, B);
    k.torno(0, 3.6, 0, [[0.3, 0], [0.26, 0.4], [0.36, 0.85], [0.12, 1.02], [0.17, 1.15], [0.16, 1.34], [0, 1.45]], BRONCE, { lados: 8, ...B });
    k.barra([0.3, 4.4, 0], [0.45, 3.85, -0.3], 0.09, BRONCE, B).barra([-0.3, 4.4, 0], [-0.4, 3.75, 0.05], 0.09, BRONCE, B);
  }
  l.caja(0, 0, 0, 1.1, 3.8, 1.1, pie);
  return [1.6, 5];
}
export function fuente(k, r = 3.6) {
  const c = 0xcfcabd;
  k.torno(0, -0.3, 0, [[r, 0], [r, 0.8], [r - 0.3, 0.8], [r - 0.35, 0.5]], c, { lados: 20, mat: PIE, foco: 0.4 });
  k.cara(Array.from({ length: 20 }, (_, i) => [(r - 0.3) * Math.cos((-i / 10) * Math.PI), 0.3, (r - 0.3) * Math.sin((-i / 10) * Math.PI)]), 0x3f6b74, { mat: VID });
  k.torno(0, 0.2, 0, [[0.45, 0], [0.25, 0.9], [1.3, 1.25], [1.35, 1.35], [0.2, 1.3], [0.16, 2], [0.65, 2.2], [0.68, 2.27], [0, 2.3]], c, { lados: 14, foco: 0.6 });
  k.torno(0, 2.45, 0, [[0.05, 0], [0.12, 0.5], [0, 0.95]], 0xdfeef2, { lados: 5, foco: 0.8 });
  return r;
}
export function glorieta(k, seed) {
  const r = 3.4,
    c = de(seed, 41, [0xf2efe6, 0x2f4a3a, 0xf2efe6]);
  k.torno(0, -0.4, 0, [[r + 0.5, 0], [r + 0.5, 1], [0, 1]], 0xb9b2a4, { lados: 8, facetas: true, mat: PIE });
  for (let i = 0; i < 8; i++) {
    const P = (t, h, q = r) => [Math.cos((t / 4) * Math.PI) * q, h, Math.sin((t / 4) * Math.PI) * q];
    k.barra(P(i, 0.6), P(i, 3.6), 0.09, c);
    k.barra(P(i, 3.5), P(i + 1, 3.5), 0.12, c);
    if (i !== 6) for (const h of [1.1, 1.5]) k.barra(P(i, h), P(i + 1, h), 0.04, c);
  }
  k.torno(0, 3.6, 0, [[r + 0.55, 0], [r * 0.45, 1.1], [0.2, 2.1], [0.1, 2.5], [0, 2.7]], de(seed, 42, [0x8d3a30, 0x6f7a7c, 0x4d6e5c]), { lados: 8, facetas: true, mat: CHA });
  k.torno(0, 3.58, 0, [[0, 0.02], [r + 0.5, 0]], 0xe6e0d2, { lados: 8, facetas: true });
  return r + 0.4;
}
export function palmera(k, x, y, z, seed, tipo) {
  // Fénix (penacho ancho), pindó (fina) o washingtonia; el tronco apenas ahusado y hojas de dos tramos.
  const h = tipo === "pindo" ? 6 + pick(seed, 1, 4) : 5 + pick(seed, 1, 4),
    r = tipo === "pindo" ? 0.16 : 0.32,
    n = tipo === "pindo" ? 9 : 14,
    L = tipo === "pindo" ? 2.4 : 3.3;
  k.torno(x, y - 0.3, z, [[r * 1.35, 0], [r, 0.8], [r * 0.9, h], [r * 1.5, h + 0.35], [0, h + 0.8]], 0x7d6b55, { lados: 7, mat: TAB });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * Math.PI + (seed % 7),
      sube = i % 2 ? 1.05 : 0.2,
      c = Math.cos(a),
      s = Math.sin(a),
      w = 0.42,
      P = (d, h2, e) => [x + c * d - s * e, y + h + 0.4 + h2, z + s * d + c * e],
      v = i % 2 ? 0x4c6b36 : 0x5d7a40;
    const q1 = [P(0.1, 0, -w * 0.4), P(L * 0.55, sube, -w), P(L * 0.55, sube, w), P(0.1, 0, w * 0.4)],
      q2 = [P(L * 0.55, sube, -w), P(L, sube - 1.1, -0.06), P(L, sube - 1.1, 0.06), P(L * 0.55, sube, w)];
    for (const q of [q1, q2]) k.cara(q, v, { mat: VER }).cara([...q].reverse(), v, { mat: VER });
  }
}
function banco(k, x, y, z, giro, c) {
  k.girado(x, z, giro, () => {
    for (const u of [-0.7, 0.7]) k.caja(u, y - 0.1, 0, 0.1, 0.5, 0.42, 0x9a968c);
    k.caja(0, y + 0.4, 0, 1.8, 0.06, 0.45, c, { mat: TAB, abajo: true }).caja(0, y + 0.52, 0.2, 1.8, 0.36, 0.05, c, { mat: TAB, abajo: true });
  });
}
export function juegos(k, seed) {
  // Arenero, hamacas, tobogán y calesita de caño, pintados de los colores de siempre.
  const c = de(seed, 51, [0xd9452f, 0x2f7f4a, 0x2f5f9e, 0xe0a52a]);
  k.cara([[-6, 0.07, 4.5], [6, 0.07, 4.5], [6, 0.07, -4.5], [-6, 0.07, -4.5]], 0xc9b48c);
  for (const [x, z, w, d] of [[0, -4.5, 12.2, 0.2], [0, 4.5, 12.2, 0.2], [-6, 0, 0.2, 9], [6, 0, 0.2, 9]]) k.caja(x, -0.15, z, w, 0.36, d, 0xb0aa9c);
  for (const u of [-4.6, -1.2]) for (const v of [-0.9, 0.9]) k.barra([u, 0, v], [u, 2.4, 0], 0.045, c);
  k.barra([-4.6, 2.4, 0], [-1.2, 2.4, 0], 0.05, c);
  for (const u of [-3.7, -2.1]) {
    for (const s of [-0.22, 0.22]) k.barra([u + s, 2.4, 0], [u + s, 0.55, 0.15], 0.012, 0x55585a);
    k.caja(u, 0.5, 0.15, 0.5, 0.05, 0.22, 0x2b2d2e, { abajo: true });
  }
  for (const v of [-0.3, 0.3]) k.barra([1, 0, v + 2], [1.4, 1.6, v + 2], 0.03, 0x2f5f9e).barra([1.9, 0, v + 2], [1.9, 1.6, v + 2], 0.03, 0x2f5f9e);
  k.caja(1.65, 1.55, 2, 0.6, 0.06, 0.64, 0xe0b52a, { abajo: true });
  for (const q of [[[1.95, 1.6, 2.3], [4.6, 0.25, 2.3], [4.6, 0.25, 1.7], [1.95, 1.6, 1.7]]]) k.cara(q, 0xd8dadb).cara([...q].reverse(), 0xb9bcbd);
  k.torno(3, 0.3, -2, [[1.2, 0], [1.2, 0.08], [0, 0.08]], 0xe0a52a, { lados: 10 });
  for (let i = 0; i < 5; i++) k.barra([3 + Math.cos(i * 1.257), 0.38, -2 + Math.sin(i * 1.257)], [3 + 0.4 * Math.cos(i * 1.257), 1.15, -2 + 0.4 * Math.sin(i * 1.257)], 0.025, 0x2f5f9e);
}

/**
 * Arma la plaza en k (cerca) y l (lejos), en coordenadas del mundo. p: { ring, sendas: [{ w, p }], detalles: [[qué, x, z]],
 * principal, pueblo, poblacion, estilo, seed, suelo(x, z), libre(x, z, r), cartel }. En pasos. Deja p.choques = [{ x, z, r }].
 */
export function* plaza(k, l, p) {
  const { c, mon, enMedio, mx, mz, R, sendas, ciudad } = centro(p),
    { seed, suelo, estilo, principal } = p,
    e = esquinas(p.ring, c),
    rumbo = e.length ? Math.atan2(e[0][0] - c.x, -(e[0][1] - c.z)) + Math.PI / 4 : 0,
    chica = c.area < 2500;
  const choques = (p.choques = []),
    choca = (x, z, r) => choques.push({ x, z, r });
  let tipo = enMedio ? mon[0] : 0;
  if (tipo === 8) tipo = 2;
  if (!tipo) {
    const u = pick(seed, 61, 100);
    tipo = !principal ? (u < 45 ? 4 : u < 80 ? 2 : 5) : p.poblacion > 12000 ? (u < 60 ? 1 : u < 80 ? 3 : 5) : p.poblacion > 2500 ? (u < 30 ? 1 : u < 60 ? 2 : u < 80 ? 3 : 4) : u < 55 ? 2 : u < 70 ? 3 : 4;
  }
  const col = { quebrada: [0xb59a78, 0xa8937a], noa: [0xb98a68, 0xb5a78f], cuyo: [0xb4704f, 0xbdb3a2], patagonia: [0xb0aba0, 0xa39c90], andino: [0x9d968a, 0xa8937a], nea: [0xa9583c, 0xb98a68] }[estilo] || [0xb87355, 0xc0b8a7, 0xc9b48c, 0xb5694a],
    piso = de(seed, 62, col),
    matPiso = ciudad ? BAL : estilo === "quebrada" || estilo === "andino" ? PIE : 0,
    // En la de una ciudad, más de todo: es donde la gente se sienta.
    topes = ciudad ? { faroles: 60, bancos: 72 } : { faroles: 34, bancos: 40 };
  // Senderos: tiras de 2 m (y al medio, las anchas) que siguen el suelo. Con las de 4 m el pasto asomaba entre punta y punta.
  k.en(0, 0, 0, 0);
  l.en(0, 0, 0, 0);
  // En la ciudad los canteros son de césped regado: entre los senderos quedaba la foto satelital borrosa (Paraná), aun donde el mapa base trae
  // pasto. En paños de 3,4 m: el borde dentado queda debajo del paseo.
  if (ciudad) {
    const u = 3.4,
      x0 = Math.min(...p.ring.map((q) => q[0])),
      x1 = Math.max(...p.ring.map((q) => q[0])),
      z0 = Math.min(...p.ring.map((q) => q[1])),
      z1 = Math.max(...p.ring.map((q) => q[1])),
      entra = (x, z) => adentro(p.ring, x, z) && p.ring.every((a, i) => dist(x, z, a, p.ring[(i + 1) % p.ring.length]) > 1.4),
      P = (x, z) => [x, suelo(x, z) + 0.03, z];
    for (let x = x0; x < x1; x += u) {
      for (let z = z0; z < z1; z += u)
        if (entra(x, z) && entra(x + u, z) && entra(x, z + u) && entra(x + u, z + u)) k.cara([P(x, z + u), P(x + u, z + u), P(x + u, z), P(x, z)], 0x66753f, { mat: VER });
      yield;
    }
  }
  const sobre0 = ciudad ? 0.075 : 0.055;
  for (const { w, p: q } of sendas) {
    for (let i = 1; i < q.length; i++) {
      const [a, b] = q[i - 1],
        [r, s] = q[i],
        L = Math.hypot(r - a, s - b);
      if (L < 0.3) continue;
      const ux = (r - a) / L,
        uz = (s - b) / L,
        n = Math.ceil(L / 2),
        V = w > 2.4 ? [w / 2, 0, -w / 2] : [w / 2, -w / 2],
        P = (t, v) => {
          const x = a + ux * t - uz * v,
            z = b + uz * t + ux * v;
          return [x, suelo(x, z) + sobre0, z];
        };
      for (let m = 0; m < n; m++) {
        const t0 = (m * L) / n - (m ? 0 : 0.4),
          t1 = ((m + 1) * L) / n + (m === n - 1 ? 0.4 : 0);
        for (let c = 1; c < V.length; c++) k.cara([P(t0, V[c - 1]), P(t1, V[c - 1]), P(t1, V[c]), P(t0, V[c])], piso, { mat: matPiso });
      }
    }
    yield;
  }
  // La rotonda del medio, con cantero y cordón.
  const y0 = suelo(mx, mz),
    N = 20,
    aro = (r, h) => Array.from({ length: N }, (_, i) => [mx + r * Math.cos((-i / N) * 2 * Math.PI), suelo(mx + r * Math.cos((-i / N) * 2 * Math.PI), mz + r * Math.sin((-i / N) * 2 * Math.PI)) + h, mz + r * Math.sin((-i / N) * 2 * Math.PI)]);
  if (!chica || tipo !== 5) {
    // Un aro cada 4 m: con dos, en la rotonda de 16 m el pasto asomaba en la mitad.
    const n = Math.max(2, Math.ceil(R / 5)),
      aros = Array.from({ length: n }, (_, i) => aro((R * (i + 1)) / n, sobre0 + 0.02));
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      k.cara([[mx, y0 + sobre0 + 0.02, mz], aros[0][i], aros[0][j]], piso, { mat: matPiso });
      for (let m = 1; m < n; m++) k.cara([aros[m - 1][i], aros[m][i], aros[m][j], aros[m - 1][j]], piso, { mat: matPiso });
    }
  }
  yield;
  k.en(mx, y0, mz, rumbo);
  l.en(mx, y0, mz, rumbo);
  if (tipo === 5) choca(mx, mz, fuente(k, Math.min(3.8, R * 0.62)));
  else choca(mx, mz, monumento(k, l, tipo, seed)[0]);
  yield;
  // Canteros con flores alrededor del monumento y ligustro bajo en los triángulos.
  const flor = [0xc23b4e, 0xe8c23a, 0xe9e4ee, 0x9a4fa8, 0xe07a2f];
  for (let i = 0; i < 4 && R > 5.5; i++) {
    k.girado(0, 0, i * 90, () => {
      k.caja(0, -0.3, -R * 0.72, R * 0.62, 0.5, 1.1, 0x5b4636).caja(0, 0.2, -R * 0.72, R * 0.58, 0.16, 0.9, 0x4d7036, { mat: VER });
      for (let u = -R * 0.26; u <= R * 0.26; u += 0.55) k.caja(u, 0.3, -R * 0.72 + (pick(seed, i * 9 + Math.round(u * 5), 3) - 1) * 0.2, 0.28, 0.16, 0.28, flor[(pick(seed, 63, 5) + i) % 5], { mat: VER });
    });
    yield;
  }
  // Palmeras u otros, en ronda.
  const pal = { nea: "pindo", noa: "fenix", cuyo: "fenix", litoral: "fenix", pampeano: "fenix", rosario: "fenix", capital: "fenix", conurbano: "fenix", cordoba: "fenix", costa: "washi" }[estilo];
  if (pal && !chica && (principal ? pick(seed, 64, 4) < 3 : pick(seed, 64, 3) === 0))
    for (let i = 0; i < 4; i++) {
      const [x, z] = k.mundo((R + 3.2) * Math.cos((i / 2 + 0.25) * Math.PI + 0.35), (R + 3.2) * Math.sin((i / 2 + 0.25) * Math.PI + 0.35));
      if (!adentro(p.ring, x, z)) continue;
      const o = [k.o, k.c, k.s];
      k.en(0, 0, 0, 0);
      palmera(k, x, suelo(x, z), z, seed + i * 13, pal);
      [k.o, k.c, k.s] = o;
      choca(x, z, 0.35);
      yield;
    }
  k.en(0, 0, 0, 0);
  // Bancos y faroles a los lados de los senderos, sin pisar otro ni salir de la plaza.
  const puestos = [],
    sobre = (x, z, m) => sendas.some(({ w, p: q }) => q.some((b, i) => i && dist(x, z, q[i - 1], b) < w / 2 + m)),
    entra = (x, z, r) => adentro(p.ring, x, z) && Math.hypot(x - mx, z - mz) > R + 0.5 && puestos.every((q) => Math.hypot(q[0] - x, q[1] - z) > r) && !sobre(x, z, 0.15) && (p.libre?.(x, z, 0.5) ?? true);
  const mad = de(seed, 65, [0x7a5a3c, 0x5f7a4a, 0x8a3f2f, 0xd9d4c6]);
  let bancos = 0,
    faroles = 0;
  for (const { w, p: q } of sendas) {
    let resto = 3;
    for (let i = 1; i < q.length; i++) {
      const [a, b] = q[i - 1],
        [r, s] = q[i],
        L = Math.hypot(r - a, s - b),
        ux = (r - a) / L,
        uz = (s - b) / L;
      for (; resto < L; resto += 4.5) {
        const n = Math.round(resto / 4.5),
          lado = n % 2 ? 1 : -1,
          v = lado * (w / 2 + 0.55),
          x = a + ux * resto - uz * v,
          z = b + uz * resto + ux * v;
        if (n % 4 === 1 && faroles < topes.faroles && entra(x, z, 3)) {
          farol(k, x, z, suelo(x, z), seed, estilo);
          puestos.push([x, z]);
          choca(x, z, 0.12);
          faroles++;
        } else if (n % 4 !== 1 && bancos < topes.bancos && entra(x, z, 3)) {
          // De espaldas al pasto.
          banco(k, x, suelo(x, z), z, (Math.atan2(uz * lado, ux * lado) * 180) / Math.PI, mad);
          puestos.push([x, z]);
          bancos++;
        }
      }
      resto -= L;
      yield;
    }
  }
  // Lo que OSM marca adentro, en su lugar; si no marca, los juegos y a veces una glorieta en un cuarto de la plaza.
  const hay = new Set(p.detalles.map((d) => d[0])),
    extra = p.detalles.filter((d) => d !== mon || !enMedio).map((d) => [...d]);
  const libreEn = (r, sal) => {
    for (let i = 0; i < 12; i++) {
      const a = rumbo + (i * Math.PI) / 2 + (pick(seed, sal + i, 100) / 100 - 0.5) * 0.9 + Math.PI / 8,
        d = Math.sqrt(c.area) * (0.27 + 0.03 * (i >> 2)),
        x = mx + Math.sin(a) * d,
        z = mz - Math.cos(a) * d;
      if ([[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([u, v]) => adentro(p.ring, x + u, z + v)) && !sobre(x, z, r * 0.8) && puestos.every((q) => Math.hypot(q[0] - x, q[1] - z) > r + 0.6) && (p.arboles || []).every((q) => Math.hypot(q[0] - x, q[1] - z) > r)) return [x, z];
    }
  };
  // Los juegos, en la plaza de un pueblo; en la principal de una ciudad, sólo si el mapa los tiene.
  if (!hay.has(6) && !chica && !ciudad && pick(seed, 66, 5)) {
    const q = libreEn(6.3, 200);
    if (q) extra.push([6, ...q]);
  }
  if (principal && !hay.has(7) && c.area > 6000 && pick(seed, 67, 4) === 0) {
    const q = libreEn(4.4, 300);
    if (q && extra.every((d) => Math.hypot(d[1] - q[0], d[2] - q[1]) > 12)) extra.push([7, ...q]);
  }
  const hechos = [[mx, mz]];
  for (const [q, x, z] of extra) {
    if (hechos.some((h) => Math.hypot(h[0] - x, h[1] - z) < (q > 4 && q < 8 ? 9 : 5)) || hechos.length > 6 || !(p.libre?.(x, z, 1) ?? true)) continue;
    hechos.push([x, z]);
    const y = suelo(x, z);
    k.en(x, y, z, rumbo);
    l.en(x, y, z, rumbo);
    if (q === 5) choca(x, z, fuente(k, 2.4));
    else if (q === 6) juegos(k, seed);
    else if (q === 7) choca(x, z, glorieta(k, seed));
    else choca(x, z, monumento(k, l, q === 8 || q === 1 ? 2 : q, seed + hechos.length)[0]);
    yield;
  }
  // Las letras con el nombre del pueblo, en la esquina que mira a la calle.
  if (principal && p.pueblo && e.length && p.pueblo.length < 24) {
    const q = e[pick(seed, 68, e.length)],
      L = Math.hypot(q[0] - c.x, q[1] - c.z),
      f = 1 - 7.5 / L,
      x = c.x + (q[0] - c.x) * f,
      z = c.z + (q[1] - c.z) * f,
      w = Math.min(9, Math.max(3.2, p.pueblo.length * 0.72));
    if (!sobre(x, z, 0.4) || sendas.length) {
      const h = Math.atan2(q[0] - c.x, -(q[1] - c.z)),
        // Corrida al costado de la diagonal para no taparla.
        [X, Z] = [x + Math.cos(h) * (w / 2 + 2.2), z + Math.sin(h) * (w / 2 + 2.2)];
      if (adentro(p.ring, X, Z) && !sobre(X, Z, 0.5)) {
        k.en(X, suelo(X, Z), Z, h);
        k.caja(0, -0.4, 0, w + 0.4, 0.75, 0.6, 0xb9b2a4, { mat: PIE });
        p.cartel?.(p.pueblo.toUpperCase(), 0, 0.9, -0.05, w, 1.05, { color: "vivos", doble: true });
        for (let i = 0; i < 5; i++) choca(...k.mundo((i / 4 - 0.5) * w, 0), 0.3);
      }
    }
  }
}
const dist = (x, z, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
};
