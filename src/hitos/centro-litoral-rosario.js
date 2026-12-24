// Monumento a la Bandera (Rosario) y los dos puentes: pilones del Rosario-Victoria y torres del Colgante de Santa Fe.
import { cable, figura, pared, tronco } from "./centro-litoral-piezas.js";
import { tablero } from "../calles/puentes-grandes.js";
import { viga } from "./puente-zarate.js";

const TRAV = 0xcfc3a9,
  TRAV2 = 0xc0b294,
  BRONCE = 0x3f5a4c,
  HUECO = 0x2a2926;

// Ejes: -z hacia el río (la proa), +z hacia la ciudad (patio cívico, escalinata y propileo).
function* bandera({ cerca: l, lejos: L }) {
  // Basamento escalonado y proa.
  l.caja(0, 0, -4.5, 30, 3.2, 18, TRAV2, { foco: 0.5 });
  l.caja(0, 3.2, -3.5, 21, 4.6, 14, TRAV, { foco: 0.6 });
  l.caja(0, 7.8, -2, 16.5, 3.4, 12, TRAV2, { foco: 0.6 });
  // Del lado del patio: estrado de seis escalones entre dos alas con los grupos de bronce.
  for (let i = 0; i < 6; i++) l.caja(0, 0, 4.5 + (15.5 - i) / 2, 20, 0.25 * (i + 1), 15.5 - i, i % 2 ? TRAV : TRAV2);
  l.prisma([[-3.4, -5], [-2, -15], [0, -19], [2, -15], [3.4, -5]], 0, 13, TRAV, { foco: 0.6 });
  l.prisma([[-7, -5], [-4, -15], [4, -15], [7, -5]], 0, 6, TRAV2, { foco: 0.5 });
  figura(l, 0, 13, -12.5, 5.6, TRAV, { foco: 0.8, brazo: true }); // La Patria Abanderada
  for (const s of [-1, 1]) {
    l.caja(s * 12.4, 0, 14, 5.2, 3.2, 19, TRAV2, { foco: 0.5 }).caja(s * 12.4, 3.2, 9, 4.6, 3.6, 7, TRAV, { foco: 0.5 });
    figura(l, s * 12.4, 6.8, 9, 5, BRONCE, { manto: false, brazo: s > 0 });
    pared(l, s * 12.4, 12.5, 180).abertura(0, 3.4, 1.6, 2.6, HUECO, { marco: TRAV2, mat: "mate" });
    l.caja(s * 12.6, 3.2, 4, 4, 2.4, 14, TRAV2, { foco: 0.5 });
    figura(l, s * 11.5, 5.6, -4, 4, TRAV, { foco: 0.6 });
  }
  yield;
  // Cuerpo bajo de la torre, con contrafuertes, relieves en las esquinas y nicho del lado del patio.
  l.caja(0, 0, 0, 13.6, 24.6, 12, TRAV, { foco: 0.8 });
  for (const s of [-1, 1]) {
    l.caja(s * 6.1, 0, 0, 2.6, 17.5, 13.2, TRAV2, { foco: 0.8 });
    l.caja(s * 6.6, 0, 0, 1.9, 23.4, 9.5, TRAV2, { foco: 0.8 });
    for (const z of [-6.3, 6.3]) figura(l, s * 6, 17.5, z, 5, TRAV, { foco: 0.9 });
  }
  yield;
  // Hiladas de travertino.
  for (let i = 0; i < 9; i++) l.caja(0, 3 + i * 2.35, 0, 13.68, 0.1, 12.08, 0x9d9074, { foco: 0.8 });
  const W = pared(l, 0, 6, 180),
    E = pared(l, 0, -6, 0);
  W.abertura(0, 2.6, 4.6, 12, 0x55503f, { forma: "medio", marco: TRAV2, ancho: 0.6, mat: "mate", foco: 0.5 });
  l.caja(0, 1.5, 7, 2.6, 1.6, 2, TRAV2, { foco: 0.6 });
  figura(l, 0, 3.1, 6.9, 6.2, BRONCE, { manto: false });
  for (const P of [W, E]) {
    P.abertura(0, 17.6, 2.2, 2.8, TRAV2, { forma: "redondo", mat: "mate", sale: 0.05 });
    // Las tres líneas de la inscripción, como franjas en sombra.
    for (const [y, w] of [[22.6, 6.6], [21.9, 7.4], [21.2, 6]]) P.abertura(0, y, w, 0.35, 0x9a8d70, { mat: "mate" });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) P.abertura(s * 6.1, 3.4 + i * 2.7, 1.3, 1.3, 0xa99b7d, { mat: "mate", sale: 0.68 });
  }
  yield;
  // Fuste: núcleo con las esquinas entrantes y nervaduras verticales.
  l.caja(0, 24.6, 0, 7.4, 42, 7.8, TRAV2, { foco: 0.9 });
  l.caja(0, 24.6, 0, 9.2, 40.4, 5.4, TRAV, { foco: 0.9 });
  l.caja(0, 24.6, 0, 4.8, 40.4, 8.8, TRAV, { foco: 0.9 });
  for (let i = 0; i < 15; i++) l.caja(0, 27 + i * 2.5, 0, 9.26, 0.09, 5.46, 0x9d9074, { foco: 0.9 }).caja(0, 27 + i * 2.5, 0, 4.86, 0.09, 8.86, 0x9d9074, { foco: 0.9 });
  l.caja(0, 65, 0, 7, 2.6, 7, TRAV, { foco: 1 });
  l.caja(0, 67.6, 0, 5.4, 2.4, 5.4, TRAV2, { foco: 1 });
  for (const g of [0, 90, 180, 270]) {
    const P = pared(l, 0, 0, g);
    P.abertura(0, 67.9, 3.4, 1.5, HUECO, { sale: 2.76 });
    for (const u of [-1.2, 1.2]) P.abertura(u, 27, 0.22, 36, 0xa99b7d, { mat: "mate", sale: g % 180 ? 4.66 : 4.46 });
    P.abertura(0, 50, 2, 2.4, TRAV2, { forma: "redondo", mat: "mate", sale: g % 180 ? 4.68 : 4.48 });
  }
  yield;
  // Patio cívico y escalinata: 28 escalones de 40 m de ancho.
  l.caja(0, 0, 31.2, 42, 0.12, 15.4, 0xb8ab92);
  for (let i = 0; i < 28; i++) l.caja(0, 0, 40 + i * 2 + (56 - i * 2) / 2, 42, 0.17 * (i + 1), 57 - i * 2, i % 2 ? 0xc7bba2 : 0xbbae94);
  yield;
  // Propileo: dos filas de 12 pilares, muros en las puntas y el altar con la llama votiva.
  l.caja(0, 0, 107.5, 45, 5.2, 21, TRAV2, { foco: 0.3 });
  for (const s of [-1, 1]) l.caja(s * 20.6, 5.2, 107.5, 3.4, 11, 19, TRAV, { foco: 0.7 });
  for (let i = 0; i < 12; i++) for (const z of [100.4, 114.6]) l.caja(-17.6 + i * 3.2, 5.2, z, 0.95, 11, 1.7, TRAV, { foco: 0.9 });
  l.caja(0, 16.2, 107.5, 45, 2.3, 19.6, TRAV, { foco: 0.7 });
  l.caja(0, 18.5, 107.5, 43.6, 0.5, 18.2, TRAV2);
  for (const z of [97.6, 117.4]) pared(l, 0, z, z < 107 ? 0 : 180).abertura(0, 16.9, 40, 0.5, 0xa99b7d, { mat: "mate" });
  l.torno(0, 5.2, 107.5, [[1.7, 0], [1.5, 0.8], [0.8, 1.2], [1.4, 1.9], [1.8, 2.2], [1.7, 2.5]], BRONCE, { lados: 10 });
  l.cilindro(0, 7.6, 107.5, 0.7, 0.05, 1.7, 0xff8a1f, { lados: 6, mat: "luz", foco: 1 });
  yield;
  // Mástiles con las banderas de América (acá, todas argentinas) y el mástil mayor frente al río.
  const mastil = (x, z, h, w, y0 = 0) => {
    l.cilindro(x, y0, z, h * 0.009 + 0.03, 0.05, h, 0xd9dadb, { lados: 5 });
    for (const [k, col] of [[0, 0x7db4de], [1, 0xf4f5f3], [2, 0x7db4de]]) l.caja(x + w / 2 + 0.08, y0 + h - 0.2 - w * 0.21 * (k + 1), z, w, w * 0.21, 0.05, col);
  };
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) mastil(s * 22, 25 + i * 6.2, 9, 1.7);
  mastil(1.8, -59.6, 40, 9);
  // De lejos.
  L.caja(0, 0, 5, 30, 3.2, 37, TRAV2).caja(0, 3.2, 3, 21, 4.6, 27, TRAV).caja(0, 0, 0, 14.6, 24.6, 12.6, TRAV, { foco: 0.8 });
  L.caja(0, 0, -11, 5, 13, 12, TRAV).caja(0, 24.6, 0, 8.8, 40.6, 8, TRAV, { foco: 0.9 }).caja(0, 65, 0, 6.4, 5, 6.4, TRAV2, { foco: 1 });
  tronco(L, 0, 0, 68, 42, 57, 42, 0.5, 4.8, TRAV2, { dz: 28 });
  L.caja(0, 0, 107.5, 45, 5.2, 21, TRAV2).caja(0, 16.2, 107.5, 45, 2.6, 19.6, TRAV);
  for (let i = 0; i < 12; i++) L.caja(-17.6 + i * 3.2, 5.2, 107.5, 0.95, 11, 14, TRAV, { foco: 0.8 });
  for (const s of [-1, 1]) L.caja(s * 20.6, 5.2, 107.5, 3.4, 11, 19, TRAV, { foco: 0.7 });
  L.cilindro(1.8, 0, -59.6, 0.35, 0.05, 40, 0xd9dadb, { lados: 4 }).caja(6.4, 34, -59.6, 9, 5.7, 0.1, 0xb9d5e6);
}

// Rosario-Victoria. La altura del tablero es la de la calzada (puentes-grandes.js); y = 0, el agua. -z: hacia Victoria. Pilones a
// ±175 m, a 126 m del agua; el centro de las dos manos, en x = 0.
const HORM = 0xb4b0a6,
  CAB = 0xd8dade,
  T = (z) => tablero("rosario-victoria", -z),
  PISO = T(175);
function pilon(l, z, detalle) {
  const y0 = -4,
    y1 = PISO + 71.5,
    H = y1 - y0,
    x0 = 16.5,
    x1 = 11.2,
    en = (y) => x0 + ((x1 - x0) * (y - y0)) / H;
  for (const s of [-1, 1]) {
    tronco(l, s * x0, y0, z, 3.4, 6, 2.2, 4, H, HORM, { dx: s * (x1 - x0), foco: 0.7 });
    if (detalle) l.caja(s * x1, y1, z, 1.6, 1.4, 2.6, 0x8f8c84).cilindro(s * x1, y1 + 1.4, z, 0.12, 0.05, 4, 0xc23b2c, { lados: 4, mat: "luz", foco: 1 });
  }
  for (const [y, h] of [[PISO - 6.5, 3.6], [PISO + 44, 4.2]]) l.caja(0, y, z, 2 * en(y + 2) - 1, h, 3.6, HORM, { foco: 0.6 });
  if (detalle) l.caja(0, -5, z, 44, 6.4, 13, 0x9d998f);
}
function* rosarioVictoria({ cerca: l, lejos: L }) {
  for (const z of [-175, 175]) {
    pilon(l, z, true);
    pilon(L, z, false);
    yield;
    for (const s of [-1, 1])
      for (const f of [-1, 1]) {
        const hacia = Math.sign(-z) === f ? 168 : 122, // hacia el medio, media luz; hacia afuera, el tramo de compensación
          tiro = (l, i, n, r) => {
            const t = i / (n - 1),
              y = PISO + 68 - 27 * (1 - t);
            cable(l, [s * (11.4 + (1 - t) * 1.3), y, z + f * 1.6], [s * 10.4, T(z + f * (16 + (hacia - 16) * t)) + 0.2, z + f * (16 + (hacia - 16) * t)], r, CAB, { foco: 0.35 });
          };
        for (let i = 0; i < 15; i++) tiro(l, i, 15, 0.11);
        for (let i = 0; i < 7; i++) tiro(L, i, 7, 0.15);
      }
    yield;
  }
  // Borde del tablero ancho donde se anclan los tirantes, por afuera de la defensa.
  for (const s of [-1, 1])
    for (let i = 0; i < 12; i++) {
      const z = -300 + 50 * i + 25;
      for (const a of [z - 25, z]) viga(l, [s * 10.2, T(a) + 0.1, a], [s * 10.2, T(a + 25) + 0.1, a + 25], 1.5, 1.7, 0xa3a098);
      viga(L, [s * 10.2, T(z - 25) + 0.1, z - 25], [s * 10.2, T(z + 25) + 0.1, z + 25], 1.5, 1.7, 0xa3a098);
    }
}

// Puente Colgante: torres de acero remachado a ±77 m del centro; -z hacia el este (Ruta 168).
const ROJO = 0xb8654c,
  ROJO2 = 0x9c5340,
  yTab = (z) => 13.7 + z * 0.0065;
function* colgante({ cerca: l, lejos: L }) {
  const ALTO = 26,
    X = 5.5;
  for (const zt of [-77.2, 77.2]) {
    const y0 = -2,
      yT = yTab(zt),
      H = yT + ALTO - y0;
    // Pilar de hormigón en el agua, a los lados y por debajo del tablero.
    l.caja(0, y0 - 2, zt, 17, 4.5, 8, 0x9b988f);
    L.caja(0, y0 - 2, zt, 17, 4.5, 8, 0x9b988f);
    for (const s of [-1, 1]) {
      // Cada pata: cuatro montantes con chapas; de lejos, una columna.
      for (const a of [-1, 1]) for (const b of [-1, 1]) cable(l, [s * X + a * 0.55 + s * 0.6, y0, zt + b * 1.6], [s * X + a * 0.4, y0 + H, zt + b * 1], 0.2, ROJO, { lados: 4, foco: 0.7 });
      tronco(L, s * (X + 0.6), y0, zt, 1.3, 3.4, 1, 2.2, H, ROJO, { dx: -s * 0.6, foco: 0.7 });
      const n = 13;
      for (let i = 0; i < n; i++) {
        const y = y0 + (H * i) / n,
          y2 = y0 + (H * (i + 1)) / n,
          e = (t) => [s * (X + 0.6 * (1 - t)), 1.6 - 0.6 * t],
          [xa, za] = e(i / n),
          [xb, zb] = e((i + 1) / n);
        for (const q of [-0.5, 0.5]) {
          cable(l, [xa + q, y, zt - za], [xb + q, y2, zt + zb], 0.09, ROJO2, { foco: 0.6 });
          cable(l, [xa + q, y, zt + za], [xb + q, y2, zt - zb], 0.09, ROJO2, { foco: 0.6 });
        }
        l.caja(xb, y2 - 0.15, zt, 1.2, 0.3, 2 * zb + 0.3, ROJO2, { foco: 0.6 });
      }
      l.caja(s * X, yT + ALTO, zt, 1.5, 0.9, 3, ROJO2, { foco: 0.8 });
      l.cilindro(s * X, yT + ALTO + 0.9, zt, 0.3, 0.05, 1.6, ROJO, { lados: 5 });
      yield;
    }
    // Travesaños con cruces entre las patas (el de abajo, a 6,5 m de la calzada).
    for (const h of [6.5, 13, 19, 24.6]) {
      l.caja(0, yT + h, zt, 2 * X - 0.6, 0.8, 1.6, ROJO, { foco: 0.7 });
      L.caja(0, yT + h, zt, 2 * X - 0.6, 0.8, 1.6, ROJO, { foco: 0.7 });
    }
    for (const [a, b] of [[7.3, 13], [13.8, 19], [19.8, 24.6]])
      for (const s of [-1, 1]) cable(l, [s * (X - 0.5), yT + a, zt], [-s * (X - 0.5), yT + b, zt], 0.13, ROJO2, { foco: 0.6 });
    // Abanico de tirantes (sistema Gisclard): de la cabeza de la torre al tablero.
    for (const s of [-1, 1])
      for (const f of [-1, 1])
        for (let i = 1; i <= 5; i++) cable(l, [s * X, yT + ALTO, zt], [s * 4.9, yTab(zt) + 1.3, zt + f * i * 11.5], 0.06, 0x84584a);
    yield;
  }
  // Cables principales: parábola entre las torres (llega a 3 m de la calzada) y tiros a los anclajes.
  const y = (z) => yTab(0) + 3 + (ALTO - 3) * (z / 77.2) ** 2;
  for (const s of [-1, 1]) {
    const N = 14;
    for (let i = 0; i < N; i++) {
      const a = -77.2 + (154.4 * i) / N,
        b = -77.2 + (154.4 * (i + 1)) / N;
      for (const d of [0, 0.7]) cable(l, [s * X, y(a) + d * (1 - Math.abs(a) / 77.2) * 2, a], [s * X, y(b) + d * (1 - Math.abs(b) / 77.2) * 2, b], 0.13, 0x84584a, { foco: 0.4 });
      cable(L, [s * X, y(a), a], [s * X, y(b), b], 0.17, 0x84584a, { foco: 0.4 });
      if (i) cable(l, [s * X, y(a), a], [s * 4.9, yTab(a) + 1, a], 0.05, 0x84584a);
    }
    for (const f of [-1, 1])
      for (const M of [l, L]) cable(M, [s * X, yTab(f * 77) + ALTO, f * 77.2], [s * 4.9, yTab(f * 140) + 0.5, f * 143], 0.15, 0x84584a, { foco: 0.4 });
    yield;
    // Viga de rigidez reticulada por afuera de la baranda.
    for (let i = 0; i < 24; i++) {
      const a = -144 + 12 * i,
        m = a + 6,
        h = yTab(m);
      for (const [d, r] of [[-1.35, 0.2], [1.1, 0.16]]) cable(l, [s * 4.75, yTab(a) + d, a], [s * 4.75, yTab(a + 12) + d, a + 12], r, ROJO, { lados: 4 });
      for (const b of [a, m]) {
        cable(l, [s * 4.75, h - 1.3, b], [s * 4.75, h + 1.1, b + 3], 0.09, ROJO2);
        cable(l, [s * 4.75, h + 1.1, b + 3], [s * 4.75, h - 1.3, b + 6], 0.09, ROJO2);
      }
      if (!(i % 6)) L.caja(s * 4.75, yTab(a + 36) - 1.5, a + 36, 0.3, 2.7, 72, ROJO2);
    }
    yield;
  }
}
export default { bandera, "puente-rosario-victoria": rosarioVictoria, "puente-colgante": colgante };
