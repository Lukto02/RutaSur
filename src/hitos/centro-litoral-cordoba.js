// Córdoba: Arco, Catedral y Cabildo, Faro del Bicentenario; reloj cucú de Villa Carlos Paz.
import * as T from "three";
import { almenas, anillos, cable, dosAguas, elipse, figura, pared, tronco } from "./centro-litoral-piezas.js";

const PIED = [0xa39c8c, 0x9f9786, 0xa8a191, 0x9a9282],
  HUE = 0x24211d;
/** Cilindro en hiladas de tonos apenas distintos: a la distancia de la calle se lee como piedra. */
function hiladas(l, x, z, y0, y1, r0, r1, n, lados, o) {
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n,
      r = (t) => r0 + (r1 - r0) * t;
    anillos(l, [elipse(r(a), r(a), y0 + (y1 - y0) * a, lados, 0, x, z), elipse(r(b), r(b), y0 + (y1 - y0) * b, lados, 0, x, z)], PIED[(i * 7) % 4], { suave: true, tapa: i === n - 1, ...o });
  }
}
// Las dos torres a ±7,1 m; -z: hacia los que llegan por la Ruta 9.
function* arco({ cerca: l, lejos: L }) {
  l.caja(0, 0, 0, 23, 0.14, 9.5, 0x9a9384);
  const forma = (n) => {
    const s = new T.Shape([new T.Vector2(-5.6, 5.4), new T.Vector2(-4.8, 5.4)]);
    for (let i = 1; i <= n; i++) s.lineTo(-4.8 * Math.cos((i / n) * Math.PI), 7.2 + 4.8 * Math.sin((i / n) * Math.PI));
    s.lineTo(4.8, 5.4).lineTo(5.6, 5.4).lineTo(5.6, 14.2).lineTo(-5.6, 14.2);
    return s;
  };
  l.malla(new T.ExtrudeGeometry(forma(18), { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45), PIED[0], { foco: 0.8 });
  L.malla(new T.ExtrudeGeometry(forma(8), { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45), PIED[0], { foco: 0.8 });
  // Dovelas del arco y pretil.
  for (const g of [0, 180]) {
    const P = pared(l, 0, 0, g);
    for (let i = 0; i < 17; i++) {
      const a = ((i + 0.5) / 17) * Math.PI,
        c = Math.cos(a),
        s = Math.sin(a),
        q = (r, d) => [r * c - d * s, 7.2 + r * s + d * c];
      P.chapa([q(4.8, -0.38), q(5.7, -0.44), q(5.7, 0.44), q(4.8, 0.38)], 0, 0, 1.49, i % 2 ? PIED[2] : PIED[3], { foco: 0.8 });
    }
    P.caja(0, 13.9, 1.45, 9.4, 0.35, 0.3, PIED[2], { foco: 0.8 });
  }
  l.caja(0, 14.2, 0, 2.2, 0.8, 1.6, PIED[1]);
  l.cilindro(0, 15, 0, 0.07, 0.04, 5.5, 0xd5d5d2, { lados: 4 });
  yield;
  for (const s of [-1, 1]) {
    const x = s * 7.1;
    hiladas(l, x, 0, 0, 6.4, 3.25, 3.05, 7, 16, { foco: 0.7 });
    l.cilindro(x, 6.2, 0, 3.05, 3.65, 0.5, PIED[3], { lados: 16, foco: 0.7 }).cilindro(x, 6.7, 0, 3.65, 3.65, 0.9, PIED[2], { lados: 16, foco: 0.7 });
    hiladas(l, x, 0, 7.6, 14.6, 2.85, 2.8, 7, 16, { foco: 0.8 });
    l.cilindro(x, 14.4, 0, 2.8, 3.1, 0.4, PIED[3], { lados: 16, foco: 0.8 });
    almenas(l, x, 14.8, 0, 2.85, 14, 0.8, 0.75, 0.4, PIED[2], { foco: 0.8 });
    l.cilindro(x, 14.8, 0, 1.9, 1.8, 1.5, PIED[0], { lados: 12, foco: 0.8 }).torno(x, 16.3, 0, [[1.95, 0], [1.75, 0.8], [1.25, 1.6], [0.6, 2.1], [0, 2.3]], PIED[2], { lados: 12, foco: 0.8 });
    l.cilindro(x, 18.5, 0, 0.05, 0.03, 2.6, 0xd5d5d2, { lados: 4 });
    for (let i = 0; i < 8; i++) {
      const P = pared(l, x, 0, i * 45);
      if (i % 2 === 0) {
        P.abertura(0, i % 4 ? 1.6 : 0.2, 1.1, i % 4 ? 2 : 2.9, HUE, { forma: "medio", marco: PIED[2], ancho: 0.3, sale: 3.17 });
        P.abertura(0, 8.2, 1.2, 2.5, HUE, { forma: "medio", marco: PIED[2], ancho: 0.3, sale: 2.86 });
      }
      P.abertura(0, 12.6, 0.4, 0.8, HUE, { sale: 2.8, marco: PIED[2], ancho: 0.15 });
      // Ménsulas del balcón.
      const [mx, mz] = pared(l, x, 0, i * 45 + 22.5).en(0, 3.3);
      l.caja(mx, 5.6, mz, 0.35, 0.7, 0.6, PIED[3], { giro: i * 45 + 22.5 });
    }
    L.cilindro(x, 0, 0, 3.25, 3.05, 6.4, PIED[0], { lados: 10, foco: 0.7 }).cilindro(x, 6.4, 0, 3.65, 3.65, 1.2, PIED[2], { lados: 10, foco: 0.7 }).cilindro(x, 7.6, 0, 2.85, 2.8, 7, PIED[1], { lados: 10, foco: 0.8 }).cilindro(x, 14.6, 0, 3.05, 3.05, 0.9, PIED[2], { lados: 10, foco: 0.8 }).cilindro(x, 15.5, 0, 1.9, 0.6, 2.9, PIED[2], { lados: 8, foco: 0.8 });
    yield;
  }
}

const CRE = 0xe3cb9c,
  CLA = 0xf1e4c6,
  BLA = 0xefece4,
  VERJA = 0x26302a,
  TEJ = 0x9c6a4c;
function* campanario(l, x, z, fino) {
  const f = { foco: 0.9 };
  l.caja(x, 0, z, 8.2, 13, 8.4, CRE, { foco: 0.7 }).caja(x, 13, z, 9.2, 0.6, 9.4, CLA, f).caja(x, 13.6, z, 7.8, 5.2, 8, CRE, f).caja(x, 18.8, z, 9, 0.6, 9.2, CLA, f);
  l.caja(x, 19.4, z, 6.4, 5.6, 6.4, CRE, f).caja(x, 25, z, 7.8, 0.6, 7.8, CLA, f);
  if (!fino) {
    l.torno(x, 25.6, z, [[3.5, 0], [3.2, 1.2], [1.5, 2.6], [1.3, 5], [0.5, 6.2], [0, 7.4]], CRE, { lados: 8, foco: 0.9 });
    return;
  }
  for (const g of [0, 90, 180, 270]) {
    const P = pared(l, x, z, g);
    for (const u of [-3.6, 3.6]) P.caja(u, 0, 4.1, 0.9, 19, 0.45, CLA, { foco: 0.8 });
    if (g !== 180) P.abertura(0, 15, 1.7, 2.4, 0x3a3026, { forma: "redondo", marco: CLA, ancho: 0.4, sale: 4.06 });
    // Cuerpo de campanas: tres pilares por cara y sus arcos.
    for (const u of [-2.9, 0, 2.9]) P.caja(u, 19.4, 3.15, u ? 1.1 : 0.7, 5.6, 0.6, CRE, f);
    P.caja(0, 23.8, 3.15, 6.4, 1.2, 0.5, CRE, f).caja(0, 19.4, 3.5, 6.6, 0.9, 0.12, CLA, f);
    for (const u of [-1.4, 1.4]) P.abertura(u, 19.9, 1.7, 4, 0x2b231a, { forma: "medio", mat: "mate", sale: 3.24 }).abertura(u, 21.6, 0.9, 1.1, 0x6b7a5e, { forma: "medio", mat: "mate", sale: 3.3 });
    // Frontón curvo (con el reloj, en la torre del sur).
    P.chapa([[-2, 0], [2, 0], [1.8, 1.1], [1, 1.9], [0, 2.2], [-1, 1.9], [-1.8, 1.1]], 0, 25.6, 3.5, CLA, f);
    P.abertura(0, 25.8, 1.5, 1.5, 0xf6f4ea, { forma: "redondo", marco: 0x5b4c38, ancho: 0.1, sale: 3.56, mat: "luz" });
    yield;
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) l.cilindro(x + a * 3.3, 25.6, z + b * 3.3, 0.35, 0.05, 1.8, CLA, { lados: 5, ...f });
  l.torno(x, 25.6, z, [[3.4, 0], [3.3, 1.2], [2.6, 2.2], [1.5, 2.9], [1.3, 3], [1.3, 5], [1.6, 5.1], [1.5, 5.5], [0.9, 6.4], [0.25, 7], [0.15, 8.4], [0, 8.6]], CRE, { lados: 8, foco: 1 });
}
function* catedralCabildo({ cerca: l, lejos: L }) {
  const NX = 14.1,
    TX = [2.4, 25.8],
    TZ = -22.8;
  // Atrio.
  for (let i = 0; i < 4; i++) l.caja(14.1, 0, -29.5 + i * 0.25, 34 - i, 0.16 * (i + 1), 6.5 - i * 0.6, 0xa9a196);
  // Naves: la central con techo de teja, las laterales de piedra vista sobre 27 de Abril y las capillas del otro lado.
  for (const M of [l, L]) {
    M.caja(13.9, 0, 13.2, 30.8, 10.4, 64, 0x8c7a62, { foco: 0.4 }).caja(NX, 0, 13.2, 15.2, 14, 64, CRE, { foco: 0.5 });
    dosAguas(M, NX, 14, 13.2, 16, 64, 3, TEJ);
    M.caja(13.9, 0, 15.8, 30, 15, 16.5, CRE, { foco: 0.5 });
    dosAguas(M, 13.9, 15, 15.8, 17.4, 30.4, 3, TEJ, { giro: 90 });
    M.caja(-7.8, 0, 17, 12.6, 6, 56, CRE, { foco: 0.4 }).caja(-7.8, 6, 17, 13, 0.4, 56.4, CLA).caja(-4, 0, -18.6, 5, 5.6, 15.6, CRE, { foco: 0.6 }).caja(-4, 5.6, -18.6, 5.5, 0.5, 16, CLA);
  }
  pared(l, -4, -26.4, 0).abertura(0, 0.3, 2, 3.6, 0x3a2a1c, { forma: "medio", marco: CLA, ancho: 0.4, mat: "mate" });
  const S = pared(l, 29.3, 13.2, 90);
  for (let i = 0; i < 8; i++) S.caja(-27 + i * 7.6, 0, 0.5, 1.6, 9.6, 1, 0x7d6c56, { foco: 0.4 });
  for (let i = 0; i < 7; i++) S.abertura(-23.2 + i * 7.6, 6.2, 1.4, 2, 0x2a2926, { forma: "medio" });
  yield;
  // Pórtico: arco grande, pilastras y frontón.
  l.caja(NX, 0, -23.4, 15.4, 11.4, 8.8, CRE, { foco: 0.8 }).caja(NX, 11.4, -23.4, 16.2, 0.7, 9.6, CLA, { foco: 0.9 });
  dosAguas(l, NX, 12.1, -23.4, 16.2, 9.6, 3.5, CLA, { foco: 0.9 });
  L.caja(NX, 0, -23.4, 15.4, 12, 8.8, CRE, { foco: 0.8 });
  dosAguas(L, NX, 12, -23.4, 16.2, 9.6, 3.5, CLA, { foco: 0.9 });
  const F = pared(l, NX, -27.8, 0);
  F.abertura(0, 0.6, 5.4, 9.4, 0x4b3520, { forma: "medio", marco: CLA, ancho: 0.5, mat: "mate", foco: 0.9 });
  F.abertura(0, 0.6, 3, 5.4, 0x2a1b10, { forma: "medio", mat: "mate", sale: 0.2 });
  F.chapa([[-6, 0], [6, 0], [0, 2.3]], 0, 12.7, 0.42, CRE, { foco: 0.8 });
  F.abertura(0, 12.9, 0.9, 0.9, 0x3a3026, { forma: "redondo", sale: 0.5 });
  for (const s of [-1, 1]) for (const u of [3.9, 6.9]) F.caja(s * u, 0.5, 0.25, 0.9, 10.9, 0.5, CLA, { foco: 0.9 });
  for (const s of [-1, 1]) F.abertura(s * 5.4, 5, 1.1, 3, 0xb99f72, { forma: "medio", mat: "mate" });
  // Remate calado de la nave detrás del frontón, con el Cristo.
  l.caja(NX, 12, -18.6, 15, 4, 0.9, CRE, { foco: 0.8 });
  for (let i = 0; i < 9; i++) l.caja(NX - 5.6 + i * 1.4, 16, -18.6, 0.45, 1.6 + 1.6 * Math.sin((i / 8) * Math.PI), 0.5, CLA, { foco: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI,
      b = ((i + 1) / 6) * Math.PI,
      p = (t) => [NX - 5.9 * Math.cos(t), 17.6 + 1.7 * Math.sin(t), -18.6];
    cable(l, p(a), p(b), 0.32, CLA, { lados: 4, foco: 0.8 });
  }
  figura(l, NX, 15.4, -26.5, 3, 0x6a6458, { brazo: true });
  L.caja(NX, 12, -18.6, 13, 6, 0.9, CLA, { foco: 0.8 });
  yield;
  for (const x of TX) {
    yield* campanario(l, x, TZ, true);
    yield* campanario(L, x, TZ, false);
    pared(l, x, TZ, 0).abertura(0, 0.4, 3.6, 8.2, 0x3a2a1c, { forma: "medio", marco: CLA, ancho: 0.5, sale: 4.26, mat: "mate", foco: 0.8 });
    yield;
  }
  pared(l, TX[1], TZ, 90).abertura(0, 0.4, 3.4, 8, 0x3a2a1c, { forma: "medio", marco: CLA, ancho: 0.5, sale: 4.16, mat: "mate", foco: 0.8 });
  // Cúpula: tambor, media naranja con nervaduras, cuatro torrecitas y linterna.
  const cz = 15.8,
    domo = [[8.1, 0], [8.1, 5], [8.6, 5.2], [8.5, 5.8], [7.9, 6], [7.6, 8], [6.8, 10.2], [5.3, 12.3], [3.4, 13.7], [2.9, 14], [2.9, 14.4]];
  l.torno(NX, 15, cz, domo, CLA, { lados: 24, foco: 0.9 });
  L.torno(NX, 15, cz, [[8.1, 0], [8.2, 6], [6.8, 10.2], [3.4, 13.7], [2.4, 14], [2.4, 18.5], [0.8, 21], [0, 24]], CLA, { lados: 12, foco: 0.9 });
  for (let i = 0; i < 8; i++) {
    const P = pared(l, NX, cz, i * 45),
      en = (r, y) => ((q) => [q[0], 15 + y, q[1]])(pared(l, NX, cz, i * 45 + 22.5).en(0, r));
    P.abertura(0, 1.6, 1.7, 2.4, 0x3a3026, { forma: "redondo", marco: CRE, ancho: 0.5, sale: 8.1 });
    for (const [a, b] of [[[7.9, 6], [6.9, 10.2]], [[6.9, 10.2], [3.4, 13.8]]]) cable(l, en(...a), en(...b), 0.35, CRE, { lados: 4, foco: 0.9 });
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const x = NX + a * 6.6,
        z = cz + b * 6.6;
      l.cilindro(x, 14, z, 1.6, 1.6, 9, CRE, { lados: 8, foco: 0.9 }).torno(x, 23, z, [[1.9, 0], [1.8, 0.4], [1.3, 1.2], [0.5, 1.9], [0.15, 2.3], [0, 3.2]], CLA, { lados: 8, foco: 0.9 });
      L.cilindro(x, 14, z, 1.6, 1.6, 9, CRE, { lados: 6, foco: 0.9 }).cilindro(x, 23, z, 1.8, 0, 3, CLA, { lados: 6, foco: 0.9 });
      pared(l, x, z, a > 0 ? 90 : 270).abertura(0, 19.5, 0.8, 1.8, 0x3a3026, { forma: "medio", sale: 1.52 });
      pared(l, x, z, b > 0 ? 180 : 0).abertura(0, 19.5, 0.8, 1.8, 0x3a3026, { forma: "medio", sale: 1.52 });
    }
  yield;
  l.torno(NX, 29.4, cz, [[2.3, 0], [2.3, 3.4], [2.8, 3.6], [2.7, 4], [1.8, 5], [1, 5.6], [0.9, 6.6], [0.5, 7.4], [0.12, 7.8], [0, 9.6]], CRE, { lados: 12, foco: 1 });
  for (let i = 0; i < 8; i++) pared(l, NX, cz, i * 45).abertura(0, 29.9, 0.8, 2.6, 0x3a3026, { forma: "medio", sale: 2.28 });
  yield;
  // Cabildo: recova de 15 arcos, balcones y pretil con copones.
  const CX = -56.3,
    W = 64,
    CZ = -9.5,
    D = 47;
  for (const M of [l, L]) M.caja(CX, 0, CZ, W, 10.6, D, BLA, { foco: 0.6 }).caja(CX, 5.2, CZ, W + 0.7, 0.4, D + 0.7, 0xd8d3c6).caja(CX, 9.7, CZ, W + 0.9, 0.5, D + 0.9, 0xdedacf);
  l.caja(CX, 10.6, CZ, W - 0.9, 0.05, D - 0.9, TEJ);
  const V = pared(l, CX, CZ - D / 2, 0),
    paso = W / 15;
  for (let i = 0; i < 15; i++) {
    const u = -W / 2 + paso * (i + 0.5);
    V.abertura(u, 0, 3, 4.4, 0x4a4238, { forma: "medio", marco: 0xd2cabb, ancho: 0.35, mat: "mate", foco: 0.9 });
    V.abertura(u, 5.7, 1.5, 3.2, VERJA, { marco: 0xe0dccf, ancho: 0.25 });
    V.caja(u, 5.6, 0.35, 2.2, 0.95, 0.5, VERJA);
    l.cilindro(...((q) => [q[0], 10.6, q[1]])(V.en(u + paso / 2, -0.4)), 0.22, 0.38, 1, BLA, { lados: 6 });
    if (i % 5 === 4) yield;
  }
  for (const [x, g] of [[CX - W / 2, 270], [CX + W / 2, 90]]) {
    const P = pared(l, x, CZ, g);
    for (let i = 0; i < 10; i++) {
      const u = -D / 2 + (D / 10) * (i + 0.5);
      P.abertura(u, 5.7, 1.4, 3, VERJA, { marco: 0xe0dccf, ancho: 0.25 }).abertura(u, 1.2, 1.3, 2.6, VERJA, { marco: 0xe0dccf, ancho: 0.25 });
    }
  }
  const LV = pared(L, CX, CZ - D / 2, 0);
  for (let i = 0; i < 15; i++) LV.abertura(-W / 2 + paso * (i + 0.5), 0, 3, 4.4, 0x4a4238, { mat: "mate" }).abertura(-W / 2 + paso * (i + 0.5), 5.7, 1.5, 3.2, VERJA, { mat: "mate" });
  const LF = pared(L, NX, -27.8, 0);
  LF.abertura(0, 0, 5.4, 9.4, 0x4b3520, { forma: "medio", mat: "mate" });
  yield;
  // San Martín a caballo, en el centro de la plaza (OSM: a 97 m de la fachada).
  const mx = -26.9,
    mz = -96.7,
    B = 0x3d4a40;
  l.caja(mx, 0, mz, 9, 0.5, 9, 0xa9a196).caja(mx, 0.5, mz, 6, 1, 7, 0x9b7466).caja(mx, 1.5, mz, 3.4, 4, 4.8, 0x8c6659, { foco: 0.4 }).caja(mx, 5.5, mz, 3.9, 0.4, 5.3, 0x9b7466);
  // Caballo apoyado en las patas traseras: cuerpo inclinado, cuello, cabeza, patas y cola.
  const h = (p, q, r, n = 6) => cable(l, [mx + p[0], 5.9 + p[1], mz + p[2]], [mx + q[0], 5.9 + q[1], mz + q[2]], r, B, { lados: n, tapas: true, foco: 0.6 });
  h([0, 1.7, 1.2], [0, 2.4, -0.9], 0.55);
  h([0, 2.3, -0.8], [0, 3.6, -1.5], 0.32);
  h([0, 3.6, -1.35], [0, 3.15, -2.2], 0.2);
  for (const s of [-0.3, 0.3]) {
    h([s, 1.7, 1.2], [s, 0.9, 1.5], 0.2, 4);
    h([s, 0.9, 1.5], [s, 0, 1.1], 0.12, 4);
    h([s, 2.2, -0.9], [s, 1.7, -1.7], 0.15, 4);
    h([s, 1.7, -1.7], [s, 1, -1.5], 0.1, 4);
  }
  h([0, 1.8, 1.7], [0, 0.6, 2.1], 0.14, 4);
  figura(l, mx, 5.9 + 2.3, mz + 0.2, 1.9, B, { foco: 0.6 });
  h([0.2, 3.6, 0.1], [0.5, 4.3, -0.9], 0.09, 4); // el brazo que señala
  L.caja(mx, 0, mz, 3.8, 5.9, 5.2, 0x8c6659).caja(mx, 5.9, mz, 0.9, 3.4, 3, B);
}

// Faro del Bicentenario: fuste de sección elíptica que gira al subir (de un lado se ve afinado y del otro, panzón).
const seccion = (t) => {
  const f = (v) => {
    const k = Math.min(3, Math.floor(t * 4)),
      u = t * 4 - k;
    return v[k] + (v[k + 1] - v[k]) * u * u * (3 - 2 * u);
  };
  return [f([4.2, 3.6, 3.3, 2.9, 2.3]), f([2.3, 2.6, 3.5, 3.6, 2.6]), 55 * t];
};
function* faro({ cerca: l, lejos: L }) {
  l.cilindro(0, 0, 0, 8, 8, 0.35, 0xa8a59c, { lados: 24 }).cilindro(0, 0.35, 0, 6.4, 6.2, 0.35, 0xbab7ae, { lados: 24 });
  const fuste = (M, n, m) => {
    for (let k = 0; k < n; k++) {
      const [a, b, g] = seccion(k / n),
        [c, d, h] = seccion((k + 1) / n);
      // Las juntas de los encofrados: tonos que alternan.
      anillos(M, [elipse(a, b, (80 * k) / n, m, g), elipse(c, d, (80 * (k + 1)) / n, m, h)], [0xaeaba2, 0xaaa79e, 0xb2afa6][(k * 5) % 3], { suave: true, tapa: k === n - 1, foco: 0.9 });
    }
  };
  fuste(l, 40, 28);
  yield;
  fuste(L, 14, 12);
  pared(l, 0, 0, 0).abertura(0, 0.7, 1.6, 2.8, 0x2a2b2d, { sale: 2.42, marco: 0x8c8a83, ancho: 0.2 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI,
      b = ((i + 1) / 12) * 2 * Math.PI,
      p = (t, y, r) => [r * Math.cos(t), y, r * Math.sin(t)];
    cable(l, p(a, 80, 2.5), p(a, 84.4, 2.9), 0.09, 0x5c5f63);
    cable(l, p(a, 80, 2.5), p(b, 84.4, 2.9), 0.05, 0x5c5f63);
    for (const y of [82, 84.4]) cable(l, p(a, y, 2.5 + (y - 80) * 0.09), p(b, y, 2.5 + (y - 80) * 0.09), 0.08, 0x5c5f63);
  }
  l.cilindro(0, 80, 0, 1.1, 0.9, 1.6, 0xeceae0, { lados: 8, mat: "luz", foco: 1 });
  l.cilindro(0, 81.6, 0, 0.28, 0.08, 20, 0xc9ccce, { lados: 5 }).cilindro(0, 101.4, 0, 0.3, 0.3, 0.6, 0xd8352a, { lados: 6, mat: "luz", foco: 1 });
  L.cilindro(0, 80, 0, 2.5, 2.9, 4.4, 0x777a7d, { lados: 8, foco: 0.9 }).cilindro(0, 84.4, 0, 0.28, 0.08, 17.6, 0xc9ccce, { lados: 3 });
}

// Reloj cucú. -z: el frente, hacia las escalinatas de la avenida.
function* cucu({ cerca: l, lejos: L }) {
  const MAD = 0x86604a,
    MAD2 = 0x644636,
    HOJA = 0x467a5c;
  l.cilindro(0, 0, 0.2, 3.3, 3.2, 0.3, 0xb7a98d, { lados: 14 });
  l.caja(0, 0, 2.9, 7, 2.6, 0.7, 0x2f5128); // el cerco de atrás
  for (const M of [l, L]) {
    tronco(M, 0, 0.2, 0, 2.7, 2.5, 2.1, 2, 2.9, 0xc4b596, { foco: 0.8 });
    M.caja(0, 3.1, 0, 2.9, 0.22, 2.7, MAD2).caja(0, 3.3, 0, 2.5, 2.5, 2.2, MAD, { foco: 0.9 });
    M.malla(new T.ExtrudeGeometry(new T.Shape([[-1.25, 0], [1.25, 0], [0, 1.05]].map((p) => new T.Vector2(...p))), { depth: 2.2, bevelEnabled: false }).translate(0, 0, -1.1), MAD, { y: 5.8, foco: 0.9 });
    for (const s of [-1, 1]) {
      // Faldones volados.
      const a = [s * 1.95, 5.15],
        b = [0, 7];
      M.malla(new T.ExtrudeGeometry(new T.Shape((s > 0 ? [a, [a[0], a[1] + 0.16], [0, 7.16], b] : [b, [0, 7.16], [a[0], a[1] + 0.16], a]).map((p) => new T.Vector2(...p))), { depth: 3.3, bevelEnabled: false }).translate(0, 0, -1.9), MAD2, { foco: 0.7 });
    }
  }
  // Piedras de la base: manchas de tonos.
  for (const g of [0, 90, 270]) {
    const P = pared(l, 0, 0, g);
    for (let i = 0; i < 9; i++) {
      const y = 0.45 + Math.floor(i / 3) * 0.85,
        u = (i % 3) * 0.72 - 0.72 + (Math.floor(i / 3) % 2) * 0.12;
      P.chapa([[-0.3, 0.05], [0.05, -0.05], [0.3, 0.15], [0.26, 0.6], [-0.1, 0.68], [-0.32, 0.45]], u, y, (g ? 1.36 : 1.26) - y * 0.095 + 0.03, [0xb3a282, 0xd2c5a8, 0xa89878][i % 3], { foco: 0.8 });
    }
  }
  yield;
  const F = pared(l, 0, -1.1, 0);
  for (let i = 0; i < 9; i++) F.abertura(-1.1 + i * 0.275, 3.3, 0.04, 2.5, MAD2, { mat: "mate", sale: 0.02 });
  // Esfera, números, agujas, puertita del pájaro y postigos.
  F.abertura(0, 3.55, 1.6, 1.6, 0x15171a, { forma: "redondo", marco: 0x3a2115, ancho: 0.12, mat: "mate", foco: 0.8, sale: 0.05 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 2 * Math.PI,
      c = Math.cos(a),
      s = Math.sin(a),
      q = (r, d) => [r * s + d * c, r * c - d * s],
      w = i % 3 ? 0.04 : 0.07;
    F.chapa([q(0.56, -w), q(0.56, w), q(0.75, w), q(0.75, -w)].reverse(), 0, 4.35, 0.14, 0xf3f1e8, { mat: "luz", foco: 0.7 });
  }
  F.chapa([[-0.05, -0.1], [0.05, -0.1], [0.03, 0.62], [-0.03, 0.62]], 0, 4.35, 0.17, 0xf3f1e8, { mat: "luz", foco: 0.7 });
  F.chapa([[-0.1, 0.05], [-0.36, 0.2], [-0.4, 0.13], [0.08, -0.05]], 0, 4.35, 0.18, 0xf3f1e8, { mat: "luz", foco: 0.7 });
  F.abertura(0, 5.75, 0.46, 0.62, 0x1a1410, { forma: "medio", marco: 0xe9e2d2, ancho: 0.06, mat: "mate", sale: 0.04 });
  l.caja(0, 5.8, -1.2, 0.14, 0.3, 0.26, 0xb8452e);
  for (const s of [-1, 1]) F.abertura(s * 0.62, 5.25, 0.38, 0.5, 0xeee9dd, { forma: "medio", mat: "mate", sale: 0.04, foco: 0.8 });
  F.caja(0, 3.2, 0.25, 2.8, 0.14, 0.4, MAD2);
  // Hojas de parra.
  const hoja = [[0, -0.5], [0.12, -0.3], [0.42, -0.36], [0.34, -0.08], [0.56, 0.12], [0.24, 0.16], [0.2, 0.36], [0, 0.56], [-0.2, 0.36], [-0.24, 0.16], [-0.56, 0.12], [-0.34, -0.08], [-0.42, -0.36], [-0.12, -0.3]],
    pon = (M, x, y, e, a, z) => {
      const c = Math.cos(a) * e,
        s = Math.sin(a) * e;
      pared(M, 0, -1.1, 0).chapa(hoja.map(([p, q]) => [p * c - q * s, p * s + q * c]), x, y, z, HOJA, { foco: 0.8 });
    };
  for (const M of [l, L]) {
    pon(M, 0, 3.05, 1, Math.PI, 0.5);
    for (const s of [-1, 1]) {
      pon(M, s * 1.12, 4.3, 1.05, -s * 1.2, 0.24);
      pon(M, s * 0.98, 6.35, 1.1, -s * 0.8, 0.86);
    }
  }
  L.malla(new T.CircleGeometry(0.8, 12), 0x15171a, { y: 4.35, z: -1.16, giro: 180 });
  // Cabeza de ciervo con cornamenta.
  l.caja(0, 6.95, -1.75, 0.24, 0.5, 0.3, 0x5a4636).caja(0, 7.05, -2, 0.16, 0.2, 0.34, 0x5a4636);
  for (const s of [-1, 1]) {
    const p = [[0.08, 7.4], [0.3, 7.7], [0.34, 8.05], [0.22, 8.4]];
    for (let i = 0; i < 3; i++) cable(l, [s * p[i][0], p[i][1], -1.75], [s * p[i + 1][0], p[i + 1][1], -1.75], 0.035, 0xb7a68a);
    for (const [a, b] of [[[0.3, 7.7], [0.5, 7.9]], [[0.34, 8.05], [0.56, 8.3]]]) cable(l, [s * a[0], a[1], -1.75], [s * b[0], b[1], -1.85], 0.03, 0xb7a68a);
    // Faroles de globo y macetones a los lados.
    l.cilindro(s * 2.8, 0.2, -1.6, 0.05, 0.05, 3.1, 0xc9cccc, { lados: 5 }).malla(new T.IcosahedronGeometry(0.26, 1), 0xf4f0e2, { x: s * 2.8, y: 3.5, z: -1.6, mat: "luz", foco: 1 });
    l.cilindro(s * 1.9, 0.3, -1.6, 0.35, 0.5, 0.55, 0xa87a62, { lados: 8 }).malla(new T.IcosahedronGeometry(0.55, 0), 0x3f6a34, { x: s * 1.9, y: 1.1, z: -1.6 });
  }
}
export default { "arco-de-cordoba": arco, "catedral-cabildo-cordoba": catedralCabildo, "faro-bicentenario": faro, "cucu-carlos-paz": cucu };
