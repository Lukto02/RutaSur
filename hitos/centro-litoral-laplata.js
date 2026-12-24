// Catedral de La Plata. -z: la fachada, hacia Plaza Moreno. Eje de la nave en x = 0.
import { anillos, cable, dosAguas, elipse, pared, tris, tronco } from "./centro-litoral-piezas.js";
const LAD = 0xa1766a,
  LAD2 = 0x94695d,
  PIE = 0xcbbfaa,
  PIZ = 0x474c54,
  AGU = 0x5b5650,
  VID = 0x27313c;
const pinaculo = (l, x, y, z, r, h, color = PIE) => l.cilindro(x, y, z, r, 0, h, color, { lados: 4, foco: 0.5 });
function gablete(l, P, u, y, w, h, sale, color) {
  P.chapa([[-w / 2, 0], [w / 2, 0], [0, h]], u, y, sale, color, { foco: 0.7 });
}
function torre(l, x, z) {
  l.caja(x, 0, z, 11, 51, 11, LAD, { foco: 0.6 });
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const X = x + a * 5.3,
        Z = z + b * 5.3;
      anillos(l, [elipse(1.55, 1.55, 0, 8, 22.5, X, Z), elipse(1.4, 1.4, 54, 8, 22.5, X, Z)], LAD2, { foco: 0.6 });
      for (const y of [20.4, 40.9, 50.3]) l.cilindro(X, y, Z, 1.75, 1.75, 0.8, PIE, { lados: 8, foco: 0.6 });
      l.cilindro(X, 54, Z, 1.3, 1.1, 4, PIE, { lados: 8, foco: 0.7 });
      pinaculo(l, X, 58, Z, 1.2, 8);
      // Pináculos altos junto al cuerpo de campanas.
      l.caja(x + a * 4.3, 51, z + b * 4.3, 1.3, 23, 1.3, PIE, { foco: 0.8 });
      pinaculo(l, x + a * 4.3, 74, z + b * 4.3, 1, 8);
    }
  for (const [y, h] of [[20.5, 0.7], [41, 0.6], [46.5, 0.6], [50.4, 1]]) l.caja(x, y, z, 11.6, h, 11.6, PIE, { foco: 0.6 });
  l.caja(x, 51, z, 8, 25, 8, 0xb08a76, { foco: 0.8 });
  for (const g of [0, 90, 180, 270]) {
    const P = pared(l, x, z, g);
    P.abertura(0, 5.5, 2.4, 11, VID, { forma: "ojiva", marco: PIE, ancho: 0.45, sale: 5.56, foco: 0.6 });
    for (const u of [-1.55, 1.55]) P.abertura(u, 22.5, 2, 16, VID, { forma: "ojiva", marco: PIE, ancho: 0.35, sale: 5.56, foco: 0.6 });
    for (let i = 0; i < 5; i++) P.abertura(-3.2 + i * 1.6, 47.2, 0.9, 3, VID, { forma: "ojiva", marco: PIE, ancho: 0.2, sale: 5.86, foco: 0.6 });
    for (const u of [-1.35, 1.35]) P.abertura(u, 53, 1.7, 16, 0x1d1f22, { forma: "ojiva", marco: PIE, ancho: 0.5, sale: 4.06, foco: 0.8 });
    gablete(l, P, 0, 69, 6.5, 9, 4.3, PIE);
  }
  l.cilindro(x, 76, z, 4.1, 3.6, 8, PIE, { lados: 8, foco: 0.9 });
  for (let i = 0; i < 8; i++) {
    const P = pared(l, x, z, 22.5 + i * 45);
    P.abertura(0, 77, 1.3, 6, 0x1d1f22, { forma: "ojiva", sale: 3.85 });
    gablete(l, P, 0, 83, 2.6, 4, 3.6, PIE);
  }
  l.cilindro(x, 84, z, 3.5, 0.12, 26, AGU, { lados: 8, foco: 0.8 });
  for (const y of [90, 96, 102]) l.cilindro(x, y, z, 3.5 * (1 - (y - 84) / 26) + 0.25, 3.5 * (1 - (y - 84) / 26) + 0.1, 0.6, PIE, { lados: 8, foco: 0.8 });
  l.caja(x, 109.5, z, 0.2, 2.6, 0.2, 0x2c2b29).caja(x, 111, z, 1.3, 0.2, 0.2, 0x2c2b29);
}
function* catedral({ cerca: l, lejos: L }) {
  const TX = 19.75,
    TZ = -44.5;
  // Atrio y escalinata.
  l.caja(0, 0, 8, 47, 2.4, 112, 0x8a7466);
  for (let i = 0; i < 12; i++) l.caja(0, 0, -48 - (13 - i) / 2, 24, 0.2 * (i + 1), 13 - i, i % 2 ? 0xa39a8e : 0x968d82);
  // Naves laterales y central.
  l.caja(0, 0, -5, 42.4, 20, 66, LAD, { foco: 0.35 });
  tronco(l, 0, 20, -5, 43, 66, 18, 66, 5, PIZ);
  l.caja(0, 0, 2, 18, 38, 88, LAD, { foco: 0.35 });
  dosAguas(l, 0, 38, 2, 19, 90, 11, PIZ);
  l.caja(0, 37, 2, 18.8, 1.2, 88.6, PIE);
  l.caja(0, 0, 6.8, 57, 38, 18, LAD, { foco: 0.35 });
  dosAguas(l, 0, 38, 6.8, 19, 58, 11, PIZ, { giro: 90 });
  l.caja(0, 37, 6.8, 57, 1.2, 18.8, PIE);
  yield;
  // Remates poligonales de los brazos y de la cabecera, con su techo de pizarra.
  const coro = (x, z, ini) => {
    l.cilindro(x, 0, z, 9, 9, 38, LAD, { lados: 8, giro: 22.5, foco: 0.35 }).cilindro(x, 37, z, 9.4, 9.4, 1.2, PIE, { lados: 8, giro: 22.5 }).cilindro(x, 38.2, z, 9.4, 0.3, 10.8, PIZ, { lados: 8, giro: 22.5 });
    for (let i = -2; i <= 2; i++) {
      const g = ini + i * 45,
        P = pared(l, x, z, g);
      P.abertura(0, 24, 2.6, 11.5, VID, { forma: "ojiva", marco: PIE, ancho: 0.4, sale: 8.4 });
      P.abertura(0, 6, 2.6, 11, VID, { forma: "ojiva", marco: PIE, ancho: 0.4, sale: 8.4 });
      const [px, pz] = pared(l, x, z, g + 22.5).en(0, 9.4);
      l.cilindro(px, 0, pz, 1, 0.8, 40, LAD2, { lados: 4 });
      pinaculo(l, px, 40, pz, 0.9, 5.5);
    }
  };
  coro(28, 6.8, 90);
  coro(-28, 6.8, 270);
  yield;
  l.cilindro(0, 0, 47, 20.5, 20.5, 20, LAD, { lados: 14, foco: 0.35 }).cilindro(0, 20, 47, 21, 9, 5.5, PIZ, { lados: 14 });
  coro(0, 47, 180);
  for (let i = -3; i <= 3; i++) {
    const P = pared(l, 0, 47, 180 + i * 25.7),
      [px, pz] = P.en(0, 20.8);
    l.cilindro(px, 0, pz, 1.3, 1, 23, LAD2, { lados: 4 });
    pinaculo(l, px, 23, pz, 1, 6);
    const Q = pared(l, 0, 47, 180 + (i + 0.5) * 25.7);
    Q.abertura(0, 6, 3, 10, VID, { forma: "ojiva", marco: PIE, ancho: 0.4, sale: 20.1 });
    const [ax, az] = P.en(0, 9);
    cable(l, [px, 22, pz], [ax, 33, az], 0.45, PIE, { lados: 4 });
  }
  yield;
  // Tramos: contrafuertes, arbotantes y ventanales.
  for (const s of [-1, 1]) {
    for (const z of [-32, -24.5, -17, -9.5, 21, 27.5]) {
      l.caja(s * 21.8, 0, z, 2.6, 23, 1.5, LAD2, { foco: 0.35 });
      pinaculo(l, s * 21.8, 23, z, 1.2, 6.5);
      cable(l, [s * 21, 21.5, z], [s * 9, 34, z], 0.45, PIE, { lados: 4 });
      l.caja(s * 9.2, 25, z, 0.9, 14, 0.9, PIE);
      pinaculo(l, s * 9.2, 39, z, 0.7, 4.5);
    }
    const A = pared(l, s * 21.2, 0, s * 90),
      N = pared(l, s * 9, 0, s * 90);
    for (const z of [-28.2, -20.7, -13.2, 24.2]) {
      A.abertura(s * z, 6, 3, 11, VID, { forma: "ojiva", marco: PIE, ancho: 0.4 });
      for (const d of [-1.3, 1.3]) N.abertura(s * z + d, 26.5, 1.9, 9.5, VID, { forma: "ojiva", marco: PIE, ancho: 0.3 });
    }
  }
  // Aguja del crucero.
  l.cilindro(0, 44, 6.8, 5.4, 4.6, 17, PIE, { lados: 8, foco: 0.7 }).cilindro(0, 61, 6.8, 4.6, 0.1, 30, AGU, { lados: 8, foco: 0.7 });
  for (let i = 0; i < 8; i++) {
    const P = pared(l, 0, 6.8, 22.5 + i * 45),
      [px, pz] = pared(l, 0, 6.8, i * 45).en(0, 5.6);
    P.abertura(0, 50, 1.8, 9, VID, { forma: "ojiva", sale: 5 });
    pinaculo(l, px, 52, pz, 0.8, 15);
  }
  yield;
  // Fachada entre las torres: rosetón, ventanales, tres portales con gabletes y el remate calado.
  l.caja(0, 0, -44, 28.6, 47, 9, LAD, { foco: 0.6 });
  const F = pared(l, 0, -48.5, 0);
  for (const [y, h] of [[20.5, 0.7], [41, 0.6], [46.4, 1]]) F.caja(0, y, 0.2, 28.4, h, 0.5, PIE, { foco: 0.6 });
  F.abertura(0, 23.5, 13, 17.5, PIE, { forma: "ojiva", mat: "mate", foco: 0.7, sale: 0.05 });
  F.abertura(0, 24.5, 11.2, 15.3, LAD2, { forma: "ojiva", mat: "mate", foco: 0.6, sale: 0.12 });
  F.abertura(0, 25, 9.2, 9.2, VID, { forma: "redondo", marco: PIE, ancho: 0.6, sale: 0.2, foco: 0.7 });
  for (let i = 0; i < 6; i++) {
    // Rayos del rosetón.
    const a = (i / 6) * Math.PI,
      [x0, z0] = F.en(4.5 * Math.cos(a), 0.4),
      [x1, z1] = F.en(-4.5 * Math.cos(a), 0.4);
    cable(l, [x0, 29.6 + 4.5 * Math.sin(a), z0], [x1, 29.6 - 4.5 * Math.sin(a), z1], 0.1, PIE, { foco: 0.7 });
  }
  F.abertura(0, 28.4, 2.4, 2.4, PIE, { forma: "redondo", mat: "mate", sale: 0.45, foco: 0.7 });
  for (const s of [-1, 1]) {
    for (const d of [-1.05, 1.05]) F.abertura(s * 10.2 + d, 22.5, 1.5, 16, VID, { forma: "ojiva", marco: PIE, ancho: 0.3, foco: 0.6 });
    F.caja(s * 7.2, 2.4, 0.7, 1.3, 44, 1.6, LAD2, { foco: 0.6 });
    pinaculo(l, s * 7.2, 46.4, -49.2, 1, 9);
    F.caja(s * 5, 2.4, 1.2, 0.9, 13, 1.6, PIE, { foco: 0.7 });
    pinaculo(l, s * 5, 15.4, -49.7, 0.8, 5);
    F.abertura(s * 9.8, 2.4, 3, 6.4, 0x5a3a22, { forma: "ojiva", marco: PIE, ancho: 0.7, mat: "mate", sale: 0.5, foco: 0.7 });
    gablete(l, F, s * 9.8, 8.4, 5, 7.5, 0.4, PIE);
    for (let i = 0; i < 4; i++) F.abertura(s * (3 + i * 3.2), 42, 1.2, 3.6, VID, { forma: "ojiva", marco: PIE, ancho: 0.3, foco: 0.6 });
  }
  F.abertura(0, 2.4, 8.4, 13.5, PIE, { forma: "ojiva", mat: "mate", sale: 1.2, foco: 0.8 });
  F.abertura(0, 2.4, 6.4, 11.4, 0x8a5a48, { forma: "ojiva", mat: "mate", sale: 1.28, foco: 0.7 });
  F.abertura(0, 2.4, 4.4, 9, 0x2b1d14, { forma: "ojiva", mat: "mate", sale: 1.36 });
  gablete(l, F, 0, 12.5, 10, 10, 1.1, PIE);
  tris(l, [[[-6.5, 47, -48.6], [0, 62, -48.6], [6.5, 47, -48.6]], [[6.5, 47, -48.4], [0, 62, -48.4], [-6.5, 47, -48.4]]], PIE, { foco: 0.8 });
  F.abertura(0, 48.5, 3.4, 8, 0x55606c, { forma: "ojiva", mat: "mate", sale: 0.2 });
  for (const s of [-1, 1]) for (const [u, h] of [[2.4, 10], [4.6, 6]]) pinaculo(l, s * u, 62 - (15 * u) / 6.5 - 2, -48.5, 0.7, h);
  for (let i = 0; i < 9; i++) pinaculo(l, -13 + i * 3.25, 47.4, -48.5, 0.45, 2.6);
  yield;
  torre(l, TX, TZ);
  yield;
  torre(l, -TX, TZ);
  yield;
  // De lejos.
  L.caja(0, 0, -5, 42.4, 22, 66, LAD).caja(0, 0, 0, 18, 38, 94, LAD).caja(0, 0, 6.8, 70, 38, 18, LAD).cilindro(0, 0, 47, 20.5, 20.5, 20, LAD, { lados: 10 }).cilindro(0, 20, 47, 21, 9, 5.5, PIZ, { lados: 10 });
  dosAguas(L, 0, 38, 2, 19, 100, 11, PIZ);
  dosAguas(L, 0, 38, 6.8, 19, 71, 11, PIZ, { giro: 90 });
  L.cilindro(0, 44, 6.8, 5.4, 4.6, 17, PIE, { lados: 6, foco: 0.7 }).cilindro(0, 61, 6.8, 4.6, 0.1, 30, AGU, { lados: 6, foco: 0.7 });
  L.caja(0, 0, -44, 28.6, 47, 9, LAD, { foco: 0.6 });
  tris(L, [[[-6.5, 47, -48.6], [0, 62, -48.6], [6.5, 47, -48.6]]], PIE, { foco: 0.8 });
  const G = pared(L, 0, -48.5, 0);
  G.abertura(0, 25, 9.2, 9.2, VID, { forma: "redondo", marco: PIE, ancho: 1, mat: "mate", foco: 0.7 }).abertura(0, 2.4, 7, 12, 0x2b1d14, { forma: "ojiva", marco: PIE, ancho: 1, mat: "mate" });
  for (const s of [-1, 1]) {
    L.caja(s * TX, 0, TZ, 11.8, 51, 11.8, LAD, { foco: 0.6 }).caja(s * TX, 45.5, TZ, 12.4, 5.5, 12.4, PIE, { foco: 0.6 }).caja(s * TX, 51, TZ, 8.6, 26, 8.6, 0xb8a08c, { foco: 0.8 });
    for (const a of [-1, 1]) for (const b of [-1, 1]) L.cilindro(s * TX + a * 5.3, 51, TZ + b * 5.3, 1.6, 0, 15, PIE, { lados: 4 }).cilindro(s * TX + a * 4.2, 74, TZ + b * 4.2, 1.1, 0, 8, PIE, { lados: 3 });
    L.cilindro(s * TX, 77, TZ, 4.1, 3.6, 7, PIE, { lados: 6, foco: 0.9 }).cilindro(s * TX, 84, TZ, 3.5, 0.1, 27, AGU, { lados: 6, foco: 0.8 });
    const P = pared(L, s * TX, TZ, 0);
    P.abertura(0, 22.5, 4.4, 16, VID, { forma: "ojiva", sale: 6, mat: "mate" }).abertura(0, 53, 4, 17, 0x1d1f22, { forma: "ojiva", sale: 4.4, mat: "mate" });
    for (const z of [-32, -24.5, -17, -9.5, 21, 27.5]) L.cilindro(s * 21.8, 14, z, 1.3, 0, 15, LAD2, { lados: 4 });
  }
}
export default { "catedral-la-plata": catedral };
