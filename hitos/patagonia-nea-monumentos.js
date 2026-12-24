// Patagonia y nordeste: monumentos, carteles y ruinas (sin edificios de Bariloche ni puentes).
import * as T from "three";
import { azar, cana, letras, marco, piedra, quad, roca, tri, tubo } from "./patagonia-nea-piezas.js";

const PARADO = [0, 0, 1]; // `fuera` de los tubos verticales: rx a lo ancho, ry hacia adelante y atrás
/** Figura de bronce del tehuelche, con la mano de visera y el arco. s: escala sobre una persona de 1,75 m. */
function tehuelche(l, y, s, lados) {
  const B = 0x76837a,
    t = (p, o) => tubo(l, p.map(([x, a, z, ...r]) => [x * s, y + a * s, z * s, ...r.map((v) => v * s)]), B, { lados, foco: 0.7, ...o });
  for (const k of [-1, 1]) {
    t([[0.1 * k, 0.95, 0, 0.1, 0.11], [0.115 * k, 0.7, -0.01, 0.088, 0.09], [0.12 * k, 0.5, -0.03, 0.058, 0.06], [0.125 * k, 0.34, 0.01, 0.064, 0.068], [0.13 * k, 0.09, 0.03, 0.04, 0.045]], { fuera: PARADO });
    t([[0.13 * k, 0.045, 0.08, 0.04, 0.04], [0.14 * k, 0.04, -0.06, 0.055, 0.035], [0.145 * k, 0.03, -0.17, 0.04, 0.02]]);
  }
  t([[0, 0.8, 0, 0.13, 0.1], [0, 0.88, 0, 0.18, 0.13], [0, 0.97, 0, 0.17, 0.12], [0, 1.08, 0, 0.145, 0.1], [0, 1.24, -0.01, 0.185, 0.12], [0, 1.37, 0, 0.2, 0.115], [0, 1.45, 0, 0.13, 0.08], [0, 1.49, 0, 0.058, 0.06], [0, 1.56, -0.01, 0.055, 0.06]], { fuera: PARADO });
  // Taparrabos y vincha.
  t([[0, 0.72, -0.03, 0.1, 0.1], [0, 0.9, -0.01, 0.195, 0.145], [0, 0.95, -0.01, 0.19, 0.14]], { fuera: PARADO });
  t([[0, 1.53, 0.02, 0.07, 0.075], [0, 1.6, 0, 0.085, 0.1], [0, 1.68, 0, 0.095, 0.115], [0, 1.75, 0.01, 0.075, 0.09], [0, 1.78, 0.01, 0.03, 0.035]], { fuera: PARADO });
  t([[0, 1.68, 0, 0.108, 0.128], [0, 1.72, 0, 0.106, 0.126]], { fuera: PARADO });
  // Brazo de la visera y brazo del arco.
  t([[0.19, 1.4, 0, 0.065], [0.33, 1.41, -0.04, 0.055], [0.47, 1.47, -0.1, 0.045], [0.32, 1.6, -0.15, 0.04], [0.17, 1.71, -0.17, 0.03], [0.03, 1.725, -0.18, 0.045, 0.015]]);
  t([[-0.19, 1.4, 0, 0.065], [-0.27, 1.26, 0.02, 0.055], [-0.33, 1.12, 0.02, 0.045], [-0.31, 1.1, -0.1, 0.04], [-0.27, 1.12, -0.23, 0.045]]);
  t([[-0.24, 0.02, 0, 0.014], [-0.28, 0.5, -0.17, 0.02], [-0.28, 1.12, -0.25, 0.022], [-0.25, 1.7, -0.17, 0.02], [-0.18, 2.2, 0.02, 0.012]], { lados: 5 });
  cana(l, [-0.24 * s, y + 0.02 * s, 0], [-0.18 * s, y + 2.2 * s, 0.02 * s], 0.006 * s, B, { lados: 3 });
}
const TREKKING = 0x563425,
  NIEVE = 0xe9eef2,
  ORO = 0xc79a35;
/** Sierra del cartel de El Chaltén: contorno [x, y] del borde de arriba (el Fitz Roy al medio). */
const SIERRA = [[-1.6, 3.5], [-1.45, 3.78], [-1.25, 3.62], [-1.0, 3.95], [-0.78, 3.75], [-0.62, 4.3], [-0.45, 4.42], [-0.28, 3.98], [-0.12, 4.15], [0.1, 4.0], [0.26, 4.62], [0.42, 4.85], [0.62, 4.45], [0.78, 3.9], [1.0, 3.98], [1.15, 3.7], [1.35, 3.82], [1.6, 3.45]];

const PIEL = [0xa67f5a, 0xb38a63, 0x997250],
  PANZA = 0xb9ab97;
/** Patagotitan: el largo del cuello manda (mide 20 m hasta la cabeza y el lomo queda a 6,3). */
function dino(l, lejos) {
  const lados = lejos ? 7 : 16,
    r = azar(4),
    // Rayas oscuras por el lomo y frente pálido.
    piel = (i, s, j) => (s < -0.55 ? [PANZA, 0.95 + r() * 0.1] : [PIEL[Math.floor(r() * 3)], (s > -0.1 && i % 2 === 0 && r() < 0.8 ? 0.68 : 0.97) + r() * 0.08]);
  // Eje de punta de cola a hocico: [y, z, rx, ry].
  const eje = [[1.7, 13.2, 0.06, 0.06], [1.9, 11.2, 0.2, 0.2], [2.35, 9, 0.38, 0.4], [3, 6.8, 0.62, 0.66], [3.7, 5, 0.95, 1], [4.25, 3.4, 1.45, 1.5], [4.45, 1.6, 1.75, 1.8], [4.5, -0.4, 1.9, 1.9], [4.7, -2, 1.75, 1.85], [5.4, -3.2, 1.4, 1.55], [6.8, -4.2, 1.02, 1.12], [8.6, -5, 0.84, 0.9], [10.6, -5.8, 0.74, 0.78], [12.8, -6.6, 0.66, 0.7], [15, -7.4, 0.58, 0.62], [17.2, -8.2, 0.5, 0.54], [18.6, -8.75, 0.46, 0.5]];
  const c = new T.CatmullRomCurve3(eje.map(([y, z]) => new T.Vector3(0, y, z))),
    n = lejos ? 16 : 84,
    pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      q = t * (eje.length - 1),
      a = Math.min(eje.length - 2, Math.floor(q)),
      f = q - a,
      p = c.getPoint(t),
      m = (k) => eje[a][k] + (eje[a + 1][k] - eje[a][k]) * f;
    pts.push([0, p.y + 0.45, p.z, m(2), m(3)]);
  }
  tubo(l, pts, PIEL[0], { lados, foco: 0.45, tono: piel });
  // Cabeza: cráneo alto y hocico corto, con la boca y los ojos.
  tubo(l, [[0, 19.15, -8.3, 0.42, 0.4], [0, 19.6, -8.75, 0.56, 0.52], [0, 19.62, -9.3, 0.55, 0.45], [0, 19.4, -9.9, 0.48, 0.36], [0, 19.25, -10.25, 0.34, 0.24], [0, 19.22, -10.4, 0.16, 0.1]], 0xb59a7c, { lados, foco: 0.45 });
  if (!lejos) {
    tubo(l, [[0, 19.12, -9, 0.4, 0.2], [0, 18.95, -9.7, 0.4, 0.17], [0, 18.92, -10.1, 0.26, 0.12], [0, 18.94, -10.22, 0.1, 0.05]], 0x7d6148, { lados: 10, foco: 0.45 });
    for (const k of [-1, 1]) roca(l, 0.5 * k, 19.75, -9.05, 0.2, 0.24, 0.26, 0x14100c, { r: () => 0.4 });
  }
  // Patas: columnas con rodilla y dedos.
  for (const [z, alto, q] of [[-1.9, 4.4, 1], [2.3, 4.3, 1.08]])
    for (const k of [-1, 1]) {
      const x = 1.32 * k,
        d = z < 0 ? 0.12 : -0.15;
      tubo(l, [[x * 0.86, 0.4 + alto, z, 0.62 * q, 0.95 * q], [x, 3.4, z + d, 0.62 * q, 0.8 * q], [x * 1.04, 2.2, z + d * 2, 0.5 * q, 0.56 * q], [x * 1.04, 1.4, z + d, 0.44 * q, 0.48 * q], [x * 1.04, 0.75, z, 0.5 * q, 0.55 * q], [x * 1.04, 0.4, z - 0.05, 0.58 * q, 0.66 * q]], PIEL[1], { lados: lejos ? 6 : 12, foco: 0.45, fuera: PARADO, tono: lejos ? undefined : (i, s) => [PIEL[Math.floor(r() * 3)], 0.86 + r() * 0.14] });
      if (!lejos) for (const e of [-1, 0, 1]) roca(l, x * 1.04 + e * 0.32, 0.52, z - 0.62 + Math.abs(e) * 0.1, 0.3, 0.26, 0.3, 0xcbb898, { r: () => 0.4 });
    }
}
const ASPERON = [0x9a5138, 0x8a4631, 0xa65f45, 0x7a4030, 0x93573f, 0x6d4236],
  MUSGO = [0x5f4a3c, 0x6b5546, 0x54483b, 0x7a5a48];
/** Muro de piedra de dos caras y coronamiento roto: alto(u) da la altura a lo largo. */
function ruina(l, P, u0, u1, e, alto, colores, r, { t = 0.75, paso = 0.9, h = 0.42 } = {}) {
  const n = Math.max(1, Math.round((u1 - u0) / paso));
  let antes = 0;
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n,
      b = u0 + ((u1 - u0) * (i + 1)) / n,
      H = Math.max(h, Math.round((alto((a + b) / 2) + (r() - 0.5) * 0.5) / h) * h),
      Q = (u, v, w) => P(a + b - u, v, -w); // la cara de atrás
    piedra(l, P, 0, H, -e / 2, () => [a, b], colores, { t, r, relieve: 0.1 });
    piedra(l, Q, 0, H, -e / 2, () => [a, b], colores, { t: t * 1.6, r, relieve: 0.06 });
    quad(l, P(a, H, -e / 2), P(a, H, e / 2), P(b, H, e / 2), P(b, H, -e / 2), colores[i % colores.length], { f: 0.8 });
    // Tapas donde cambia la altura.
    const s = colores[(i + 2) % colores.length];
    if (H > antes) quad(l, P(a, antes, e / 2), P(a, H, e / 2), P(a, H, -e / 2), P(a, antes, -e / 2), s, { f: 0.8 });
    else if (H < antes) quad(l, P(a, H, -e / 2), P(a, antes, -e / 2), P(a, antes, e / 2), P(a, H, e / 2), s, { f: 0.8 });
    antes = H;
  }
  quad(l, P(u1, 0, -e / 2), P(u1, antes, -e / 2), P(u1, antes, e / 2), P(u1, 0, e / 2), colores[0], { f: 0.8 });
}

export default {
  *"cartel-ushuaia"({ cerca, lejos }) {
    const BORDO = 0x5b2323,
      r = azar(31),
      P = marco();
    for (const l of [cerca, lejos]) {
      for (const k of [-1, 1]) l.caja(k * 0.98, 0, 0, 0.13, 2.85, 0.16, 0x6a4a33, { foco: 0.4 });
      l.caja(0, 0.98, 0, 1.84, 1.75, 0.07, BORDO, { foco: 0.7 }).caja(0, 2.72, 0, 2.3, 0.24, 0.12, BORDO, { foco: 0.7 }).caja(0, 2.96, 0, 1.4, 0.16, 0.12, BORDO, { foco: 0.7 }).caja(0, 0.72, 0, 1.75, 0.24, 0.07, 0x6a4a33, { foco: 0.5 });
      // Costanera: vereda y baranda gris contra el canal.
      l.caja(0, -1.2, 9, 34, 1.26, 2.6, 0xb4aea2);
      for (const y of l === cerca ? [0.3, 0.5, 0.7, 0.9, 1.1] : [0.6, 1.1]) l.caja(0, y, 10.1, 34, 0.045, 0.045, 0x8f979c);
    }
    for (let i = 0; i <= 14; i++) cerca.caja(-17 + (i * 34) / 14, 0.05, 10.1, 0.07, 1.1, 0.07, 0x8f979c);
    yield;
    // Cuadro del medio: montañas nevadas, el pueblo y el agua, con marco de tachas.
    const c = (u0, u1, v0, v1, w, k) => quad(cerca, P(u0, v0, w), P(u0, v1, w), P(u1, v1, w), P(u1, v0, w), k, { foco: 0.7 }),
      t = (a, b, d, k, w) => tri(cerca, P(...a, w), P(...b, w), P(...d, w), k, { foco: 0.7 });
    c(-0.52, 0.52, 1.76, 2.52, -0.05, 0x3d1717);
    for (let i = 0; i < 9; i++) for (const y of [1.79, 2.49]) cerca.caja(-0.48 + i * 0.12, y - 0.012, -0.06, 0.025, 0.025, 0.02, 0xcaa35a);
    c(-0.45, 0.45, 1.84, 2.45, -0.06, 0xb8d3dd);
    for (const [x, h, a] of [[-0.3, 0.3, 0.2], [0.02, 0.4, 0.24], [0.3, 0.33, 0.17]]) {
      t([x - a, 2.06], [x, 2.03 + h], [x + a, 2.06], 0x7b8b86, -0.065);
      t([x - a * 0.35, 2.05 + h * 0.6], [x, 2.03 + h], [x + a * 0.35, 2.05 + h * 0.6], 0xf4f6f6, -0.07);
    }
    c(-0.45, 0.45, 1.94, 2.1, -0.075, 0x6c9a4c);
    c(-0.45, 0.45, 1.84, 1.94, -0.075, 0x4f93b5);
    for (let i = 0; i < 9; i++) c(-0.4 + i * 0.09, -0.35 + i * 0.09, 1.96 + (i % 3) * 0.03, 2 + (i % 3) * 0.03, -0.08, [0xf0ece2, 0xc85a42, 0xe0c25a][i % 3]);
    cerca.cartel("USHUAIA", 0, 1.53, -0.05, 1.5, 0.36, { color: "#fff", fuente: "700 112px Georgia, serif", luz: 0.15 });
    cerca.cartel("fin del mundo", 0, 1.24, -0.05, 1.35, 0.27, { color: "#fff", fuente: "700 96px Georgia, serif", luz: 0.15 });
    yield;
    // Guirnalda: cinta amarilla, hojas y flores de lenga, con el pájaro del escudo al medio.
    const arco = (R) => Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * Math.PI) * R, 3.02 + Math.sin((i / 10) * Math.PI) * 0.52, -0.02, 0.035, 0.05]);
    tubo(cerca, arco(0.92), 0xe3c553, { lados: 5, foco: 0.7 });
    tubo(lejos, arco(0.92).filter((_, i) => i % 2 === 0), 0xc9c08a, { lados: 3 });
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      roca(cerca, Math.cos(a) * 0.93, 3.03 + Math.sin(a) * 0.55, -0.05, 0.24, 0.12, 0.08, [0x4d7d3c, 0xf2f0e6, 0x5f8f45, 0xe3c553][i % 4], { r, foco: 0.7 });
    }
    roca(cerca, 0, 3.6, -0.05, 0.3, 0.2, 0.1, 0x4d7d3c, { r, foco: 0.7 });
    cerca.malla(new T.CircleGeometry(0.17, 18).rotateY(Math.PI), 0x4d9fc4, { y: 2.98, z: -0.08, foco: 0.7 });
    roca(cerca, 0, 2.97, -0.09, 0.2, 0.11, 0.04, 0x5a4636, { r });
    for (const k of [-1, 1]) {
      tubo(cerca, [[k * 1.2, 2.72, -0.08, 0.05, 0.03], [k * 0.95, 2.6, -0.09, 0.05, 0.03], [k * 0.7, 2.7, -0.09, 0.05, 0.03], [k * 0.5, 2.85, -0.09, 0.04, 0.03]], 0xe3c553, { lados: 5, foco: 0.7 });
      tubo(cerca, [[k * 0.9, 0.7, -0.05, 0.04, 0.03], [k * 0.7, 0.52, -0.05, 0.05, 0.03], [k * 0.45, 0.62, -0.05, 0.04, 0.03]], 0xe3c553, { lados: 5, foco: 0.7 });
      roca(cerca, k * 0.68, 0.58, -0.07, 0.24, 0.16, 0.08, 0xf2f0e6, { r, foco: 0.7 });
    }
  },
  *"indio-tehuelche"({ cerca, lejos }) {
    const r = azar(11),
      tonos = [0xa98a72, 0x8f6b57, 0xb79d86, 0x7d6256, 0x9c7a5c, 0xc0ab97, 0x86716a];
    // Pirca cónica: hiladas de piedra bruta sobre un corazón oscuro, un poco más panzona abajo.
    const radio = (y) => 1.05 + 2.35 * Math.max(0, 1 - y / 5) ** 1.25;
    cerca.torno(0, 0, 0, [0, 1.25, 2.5, 3.75, 4.95].map((y) => [radio(y) - 0.12, y]), 0x4f4139, { lados: 14 });
    for (let y = 0.12; y < 5; y += 0.33) {
      const R = radio(y),
        n = Math.round((2 * Math.PI * R) / 0.62);
      for (let i = 0; i < n; i++) {
        const a = ((i + r() * 0.5 + (y * 3) % 1) / n) * 2 * Math.PI;
        roca(cerca, Math.cos(a) * (R - 0.1), y + (r() - 0.5) * 0.1, Math.sin(a) * (R - 0.1), 0.62 + r() * 0.2, 0.36, 0.42, tonos[Math.floor(r() * tonos.length)], { r, giro: (a * 180) / Math.PI + 90 + r() * 30, foco: 0.35 });
      }
      yield;
    }
    for (let i = 0; i < 7; i++) roca(cerca, (r() - 0.5) * 1.3, 4.95, (r() - 0.5) * 1.3, 0.8, 0.3, 0.7, tonos[i], { r, foco: 0.35 });
    // Placas de bronce al frente.
    for (const [x, y] of [[-0.5, 1.6], [0.45, 2.1], [1.2, 1.55]]) cerca.caja(x, y, -Math.sqrt(radio(y + 0.05) ** 2 - x * x) - 0.12, 0.55, 0.42, 0.12, 0x3e4a45, { giro: x * 24 });
    cerca.caja(0, 5.02, 0, 0.9, 0.1, 0.7, 0x46504b);
    tehuelche(cerca, 5.1, 1.57, 8);
    lejos.torno(0, 0, 0, [0, 1.6, 3.2, 5.05].map((y) => [radio(y), y]), 0x957a66, { lados: 9, foco: 0.35 }).cilindro(0, 5.05, 0, 0.9, 0.2, 0.15, 0x957a66, { lados: 8 });
    tehuelche(lejos, 5.1, 1.57, 4);
  },
  *"cartel-chalten"({ cerca, lejos }) {
    const r = azar(21),
      P = marco(),
      troncos = [[-2.15, 3.75, 0.27], [2.15, 3.6, 0.3], [-2.85, 2.45, 0.24], [2.8, 2.75, 0.25], [-3.4, 1.9, 0.22], [3.35, 2.1, 0.22], [3.85, 1.25, 0.2], [-3.85, 1.2, 0.2]];
    for (const l of [cerca, lejos]) {
      const det = l === cerca;
      // Tablero: tablas paradas hasta el filo de la sierra, y la nieve pintada arriba.
      for (let i = 0; i < SIERRA.length - 1; i++) {
        const [a, ya] = SIERRA[i],
          [b, yb] = SIERRA[i + 1],
          f = 0.85 + (i % 3) * 0.12,
          n = det ? 0.34 + ((i * 7) % 5) * 0.09 : 0.45;
        quad(l, P(a, 0.75, -0.06), P(a, ya, -0.06), P(b, yb, -0.06), P(b, 0.75, -0.06), TREKKING, { f, foco: 0.7 });
        quad(l, P(b, 0.75, 0.06), P(b, yb, 0.06), P(a, ya, 0.06), P(a, 0.75, 0.06), TREKKING, { f });
        quad(l, P(a, ya, -0.06), P(a, ya, 0.06), P(b, yb, 0.06), P(b, yb, -0.06), NIEVE);
        tri(l, P(a, ya, -0.09), P(b, yb, -0.09), P((a + b) / 2, Math.min(ya, yb) - n, -0.09), NIEVE, { foco: 0.7 });
      }
      for (const [x, h, R] of troncos)
        tubo(l, [[x, 0, 0, R * 1.1], [x + 0.03, h * 0.5, 0.02, R], [x, h - 0.12, 0, R * 0.95], [x - 0.04, h, 0, R * 0.6]], 0x8a6a4c, { lados: det ? 9 : 5, fuera: PARADO, foco: 0.4, tono: det ? (i, s, j) => [0x8a6a4c, 0.7 + ((j * 37) % 7) * 0.07] : undefined });
      cana(l, [-3.1, 3.25, 0.12], [3.1, 3.2, 0.12], 0.1, 0x5a4636, { lados: det ? 7 : 4 });
    }
    yield;
    cana(cerca, [-1.9, 1.05, 0.12], [1.9, 1.05, 0.12], 0.08, 0x5a4636, { lados: 7 });
    // El camino amarillo que baja de la montaña y se hace la C.
    const s = [[0.45, 3.72], [0.1, 3.62], [0.3, 3.45], [0.62, 3.3], [0.45, 3.14], [-0.1, 3.06], [-0.42, 2.93]];
    for (let i = 0; i < s.length - 1; i++) {
      const [a, b] = [s[i], s[i + 1]],
        g = 0.035 + i * 0.011;
      quad(cerca, P(a[0], a[1] - g, -0.1), P(a[0], a[1] + g, -0.1), P(b[0], b[1] + g + 0.01, -0.1), P(b[0], b[1] - g - 0.01, -0.1), ORO, { foco: 0.8 });
      quad(cerca, P(b[0], b[1] - g - 0.01, -0.1), P(b[0], b[1] + g + 0.01, -0.1), P(a[0], a[1] + g, -0.1), P(a[0], a[1] - g, -0.1), ORO, { foco: 0.8 });
    }
    cerca.cartel("EL CHALTÉN", 0, 2.68, -0.11, 3.05, 0.62, { color: "#d0a23c", fuente: "700 104px 'Trebuchet MS', sans-serif", luz: 0.12 });
    cerca.caja(0, 2.02, -0.12, 2.5, 0.24, 0.06, 0x7a4a35);
    cerca.cartel("CAPITAL NACIONAL DEL TREKKING", 0, 2.14, -0.17, 2.45, 0.24, { color: "#2a1610", fuente: "700 78px sans-serif" });
    cerca.cartel("BIENVENIDOS", 0, 1.55, -0.11, 2.4, 0.44, { color: "#f2efe6", fuente: "700 100px 'Trebuchet MS', sans-serif", luz: 0.12 });
    // Cinta celeste y blanca con el sol.
    for (const [y, c] of [[1.2, 0x5fa8d8], [1.09, 0xf0f2f2], [0.98, 0x5fa8d8]])
      for (let i = 0; i < 6; i++) {
        const u = (k) => -1.05 + k * 0.35,
          o = (k) => y + Math.sin(k * 1.05) * 0.05;
        quad(cerca, P(u(i), o(i), -0.1), P(u(i), o(i) + 0.11, -0.1), P(u(i + 1), o(i + 1) + 0.11, -0.1), P(u(i + 1), o(i + 1), -0.1), c, { foco: 0.6 });
      }
    const disco = (x, y, z, R, c) => cerca.malla(new T.CircleGeometry(R, 18).rotateY(Math.PI), c, { x, y, z, foco: 0.6 });
    disco(0, 1.15, -0.12, 0.07, 0xd9a12c);
    // Escudo del pueblo y sello de la Unesco, colgados de los troncos (x al revés: se mira desde -z).
    disco(2.8, 2.25, -0.3, 0.32, 0xd9a12c);
    cerca.caja(2.8, 1.25, -0.27, 0.86, 1, 0.06, 0xc9a24a).caja(3, 1.74, -0.31, 0.36, 0.42, 0.04, 0xb57fa0).caja(2.6, 1.74, -0.31, 0.36, 0.42, 0.04, 0x24385e).caja(2.8, 1.31, -0.31, 0.76, 0.4, 0.04, 0x3c86b4);
    disco(-2.85, 1.75, -0.3, 0.55, 0xe6e6e0);
    disco(-2.85, 1.75, -0.31, 0.47, 0x2f3336);
    disco(-2.85, 1.75, -0.32, 0.36, 0xe6e6e0);
    cerca.caja(-2.85, 1.6, -0.33, 0.3, 0.3, 0.02, 0x2f3336);
    yield;
    for (const [x, z, w, h, d] of [[-2.6, -0.9, 1.5, 0.9, 0.9], [-1.2, -1.1, 1, 0.75, 0.8], [0.1, -1, 1.5, 0.6, 0.8], [1.2, -1.2, 0.9, 0.8, 0.7], [2.5, -0.95, 1.8, 0.95, 0.9], [3.7, -0.7, 0.9, 0.6, 0.8], [-3.7, -0.8, 1, 0.6, 0.8], [-1.9, -1.5, 0.6, 0.4, 0.5], [1.9, -1.6, 0.6, 0.4, 0.5], [0.6, -1.7, 0.5, 0.3, 0.4]]) roca(cerca, x, h * 0.35, z, w, h, d, [0x7b7670, 0x8d8177, 0x6b6763][Math.floor(r() * 3)], { r, giro: r() * 60, foco: 0.3 });
    lejos.caja(0, 0, -0.95, 7, 0.55, 0.8, 0x7b7670);
  },
  *"dino-trelew"({ cerca, lejos }) {
    for (const l of [cerca, lejos]) {
      l.caja(0, -0.4, 0.2, 5.4, 0.85, 9, 0xb0aaa0);
      dino(l, l === lejos);
      // Letras de Trelew, detrás de la cola: se leen desde el lado izquierdo del animal.
      const P = marco(-1, 18, -90);
      if (l === cerca) letras(l, P, "TRELEW", { v: 0.35, h: 1.9, a: 1.35 });
      else l.caja(-1, 0.4, 18, 0.3, 1.7, 9.4, 0xdedcd4, { foco: 0.6 });
      l.caja(-1, -0.4, 18, 1, 0.75, 11, 0xb0aaa0);
      yield;
    }
  },
  *"tres-fronteras"({ cerca, lejos }) {
    const CEL = 0x9cc8dc,
      BL = 0xeceae2;
    // Obelisco de tres franjas; el semiancho baja de 1,05 a 0,42 y remata en punta.
    const franja = (l, y0, y1, a, b, c) => {
      const g = new T.CylinderGeometry(b * Math.SQRT2, a * Math.SQRT2, y1 - y0, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed();
      g.deleteAttribute("normal"); // caras planas
      l.malla(g, c, { y: (y0 + y1) / 2, foco: 1 });
    };
    for (const l of [cerca, lejos]) {
      const g = (y) => 1.05 - (0.6 * y) / 5.3;
      franja(l, 0.12, 2.3, g(0.12), g(2.3), CEL);
      franja(l, 2.3, 4.05, g(2.3), g(4.05), BL);
      franja(l, 4.05, 5.35, g(4.05), g(5.35), CEL);
      franja(l, 5.35, 6, g(5.35), 0.01, CEL);
      l.cilindro(0, 0, 0, 1.95, 1.95, 0.12, 0x9b968c, { lados: l === cerca ? 28 : 10 });
    }
    cerca.caja(0, 2.95, -0.76, 0.42, 0.22, 0.06, 0xb99a5a);
    // Explanada de baldosas con las juntas.
    cerca.caja(0, -0.6, 0, 22, 0.63, 15, 0x5f5a55);
    for (let i = -5; i <= 5; i++) cerca.caja(i * 2, 0.005, 0, 0.06, 0.03, 15, 0x46423e);
    for (let i = -3; i <= 3; i++) cerca.caja(0, 0.005, i * 2, 22, 0.03, 0.06, 0x46423e);
    yield;
    // Baranda del mirador, del lado del río, con zócalo amarillo.
    for (let i = 0; i <= 11; i++) cerca.caja(-11 + i * 2, 0, 7.3, 0.08, 1.15, 0.08, 0x5c6a52);
    for (const y of [0.45, 0.7, 0.95, 1.12]) cerca.caja(0, y, 7.3, 22, 0.05, 0.05, 0x5c6a52);
    cerca.caja(0, 0, 7.3, 22, 0.32, 0.25, 0xb9b26a);
    // Bancos redondos con los colores de cada país.
    for (const [x, c] of [[-6.5, [0xc23b34, 0xf0eee8, 0x2c4f9a]], [-3.2, [0x74b5dc, 0xf0eee8, 0x74b5dc]], [6.5, [0x2a7a43, 0xe5c52e, 0x2b2b33]]])
      c.forEach((k, i) => cerca.cilindro(x, 0.36 - i * 0.18, 5.6, 0.75, 0.75, 0.18, k, { lados: 16 }));
    // Muro blanco con los tres pedestales y las banderas.
    const M = marco(8.6, 1.5, -62),
      caja = (l, u, v, w, a, h, d, c, o) => {
        const [x, y, z] = M(u, v, w);
        l.caja(x, y, z, a, h, d, c, { giro: -62, ...o });
      };
    for (const l of [cerca, lejos]) {
      for (const [a, h] of l === cerca ? [[7.4, 1.0], [6.2, 1.35], [5, 1.75], [3.6, 2.2], [2.8, 2.5], [1.9, 2.75]] : [[7.4, 1.0], [5.4, 1.7], [3, 2.6]]) caja(l, 0, 0, 0.55, a, h, 0.3 - a * 0.01, BL, { foco: 0.6 });
      caja(l, 0, 0.45, -0.05, 1.35, 1.6, 1, BL, { foco: 0.6 });
      for (const k of [-1, 1]) caja(l, k * 1.75, 0.45, -0.05, 1, 1.15, 0.9, BL, { foco: 0.6 });
    }
    for (let i = 0; i < 3; i++) caja(cerca, 0, 0, -0.55, 6.6 - i * 0.9, 0.15 * (i + 1), 2.3 - i * 0.5, 0x5b4137);
    yield;
    const bandera = (u, v, a, h, d, c) => c.forEach((k, i) => caja(cerca, u, v + (h / c.length) * (c.length - 1 - i), d, a, h / c.length, 0.04, k, { foco: 0.7 }));
    bandera(0, 0.75, 1.15, 1.0, -0.56, [0x74b5dc, 0xf4f4ee, 0x74b5dc]);
    bandera(1.75, 0.7, 0.86, 0.62, -0.51, [0xc23b34, 0xf4f4ee, 0x2c4f9a]);
    bandera(-1.75, 0.7, 0.86, 0.62, -0.51, [0x2a7a43]);
    const rombo = (u, v, a, h, w, c) => quad(cerca, M(u - a, v, w), M(u, v + h, w), M(u + a, v, w), M(u, v - h, w), c, { foco: 0.7 });
    rombo(-1.75, 1.01, 0.36, 0.25, -0.55, 0xe5c52e);
    rombo(-1.75, 1.01, 0.13, 0.13, -0.57, 0x25407f);
    rombo(0, 1.25, 0.14, 0.14, -0.6, 0xd9a12c);
    for (const [u, h] of [[0, 7.5], [1.75, 6.6], [-1.75, 6.6]]) {
      const [x, y, z] = M(u, 1.4, 0.1);
      cerca.cilindro(x, y, z, 0.05, 0.035, h, 0xb9bcbe, { lados: 6 });
      lejos.cilindro(x, y, z, 0.06, 0.05, h, 0xb9bcbe, { lados: 3 });
    }
    for (const [u, a, t] of [[0, 1.15, "ARGENTINA"], [1.75, 0.86, "PARAGUAY"], [-1.75, 0.86, "BRASIL"]]) {
      const [x, y, z] = M(u, a > 1 ? 1.91 : 1.45, a > 1 ? -0.57 : -0.52);
      cerca.cartel(t, x, y, z, a, 0.2, { giro: -62, color: "#1b1b1b" });
    }
  },
  *"san-ignacio"(k) {
    const { cerca, lejos } = k,
      r = azar(8),
      F = marco();
    // Media fachada: escalonada hacia el vano del medio, donde faltan el portal y el coro.
    const perfil = (u) => {
      const a = Math.abs(u);
      return a < 3.2 ? 10.2 : a < 4.6 ? 11 : a < 5.4 ? 10.2 : a < 6.2 ? 8.6 : a < 7.2 ? 7.9 : 6.6;
    };
    for (const s of [-1, 1]) {
      ruina(cerca, F, s < 0 ? -8.7 : 2.3, s < 0 ? -2.3 : 8.7, 1.8, (u) => perfil(u) - (s < 0 ? 0.4 : 0), ASPERON, r, { t: 0.72, paso: 0.8 });
      yield;
      // Columnas: pares junto al vano y una en la punta, con basa, capitel y entablamento.
      for (const u of [2.75, 4.55, 8.25]) {
        const x = s * u;
        cerca.caja(x, 0, -1.15, 0.95, 0.35, 0.8, ASPERON[3]).cilindro(x, 0.35, -1.15, 0.42, 0.34, 0.25, ASPERON[2], { lados: 12 });
        cerca.cilindro(x, 0.6, -1.15, 0.3, 0.27, 3.7, 0xa85a3e, { lados: 12, foco: 0.5 }).cilindro(x, 4.3, -1.15, 0.27, 0.46, 0.5, ASPERON[2], { lados: 12 });
        if (u < 5) cerca.cilindro(x, 6.35, -1.05, 0.24, 0.22, 2, 0xa85a3e, { lados: 10, foco: 0.5 }).cilindro(x, 8.35, -1.05, 0.22, 0.4, 0.35, ASPERON[2], { lados: 10 }).caja(x, 8.7, -1.05, 0.95, 0.3, 0.7, ASPERON[3]);
      }
      cerca.caja(s * 5.5, 4.8, -1.05, 6.6, 0.3, 0.85, ASPERON[0], { foco: 0.4 }).caja(s * 5.5, 5.1, -1.15, 6.9, 0.22, 1.05, ASPERON[3], { foco: 0.4 });
      // Volutas talladas sobre las columnas del portal, y la lápida con el anagrama.
      tubo(cerca, [[s * 2.6, 5.4, -1.1, 0.16], [s * 3.1, 6.1, -1.1, 0.2], [s * 3.9, 6.2, -1.1, 0.2], [s * 4.5, 5.6, -1.1, 0.14]], ASPERON[2], { lados: 7, foco: 0.4 });
      if (s < 0) cerca.caja(-6.4, 1.7, -0.98, 2.2, 1.5, 0.16, 0xb8694c, { foco: 0.4 }).caja(-6.4, 2, -1.04, 1.5, 0.9, 0.12, 0xa85a3e, { foco: 0.4 });
      // Pilar suelto del otro lado de la puerta de la nave lateral.
      ruina(cerca, F, s < 0 ? -12.3 : 11.1, s < 0 ? -11.1 : 12.3, 1.8, () => (s < 0 ? 5.2 : 6), ASPERON, r, { paso: 0.6 });
      cerca.cilindro(s * 11.1, 0, -1.1, 0.3, 0.27, 4, 0xa85a3e, { lados: 10 });
      yield;
      // Muro lateral de la iglesia, hacia el fondo, y el del colegio o el cementerio, a los costados.
      ruina(cerca, marco(s * 11.6, 0, 90), 1.2, 62, 1.6, (u) => (s > 0 ? 5.4 : 4.6) + Math.sin(u * 0.4) * 0.9 - (u > 40 ? 1.2 : 0), MUSGO, r, { t: 1.5, paso: 2.4, h: 0.5 });
      yield;
      ruina(cerca, F, s < 0 ? -34 : 12.4, s < 0 ? -12.4 : 34, 1.2, (u) => (Math.abs(u) < 17 ? 4.6 : 2.9) + Math.sin(u) * 0.4, MUSGO, r, { t: 1.1, paso: 1.4 });
      yield;
      for (const [u, h] of [[2.3, 10.2], [3.4, 11], [4.6, 10.2], [5.4, 8.6], [6.4, 7.6], [7.4, 6.6]]) lejos.caja(s * (u + 0.55), 0, 0, 1.25, h, 1.8, ASPERON[0], { foco: 0.3 });
      lejos.caja(s * 11.6, 0, 0, 1.2, 5.6, 1.8, ASPERON[0]).caja(s * 11.6, 0, 31, 1.6, 5, 61, MUSGO[1]).caja(s * 23.2, 0, 0, 21.6, 3.1, 1.2, MUSGO[1]).caja(s * 5.5, 4.8, -1.1, 6.8, 0.5, 0.9, ASPERON[3]);
    }
    // Presbiterio, al fondo de la nave.
    ruina(cerca, marco(0, 62), -11.6, 11.6, 1.6, (u) => 5.5 - Math.abs(u) * 0.12, MUSGO, r, { t: 1.6, paso: 2.4, h: 0.5 });
    lejos.caja(0, 0, 62, 23.2, 5, 1.6, MUSGO[1]);
  },
};
