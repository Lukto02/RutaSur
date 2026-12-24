// Aeroparque Jorge Newbery: Sectores A y B, Sector C con la torre, y las cocheras. Medidas y plantas en aeroparque.js.
import * as T from "three";
import { CENTRO } from "./aeroparque.js";

const VERDE = [0xa9cfca, 0xb7d9d4, 0x9bc3be, 0xc4e2de],
  ESPEJO = [0x96a4b0, 0xa6b3bf, 0x86939f, 0xb4c0cb, 0x9ca9b4],
  BLANCO = 0xffffff,
  METAL = 0xbcc3c7,
  GRAFITO = 0x4b5157,
  HORMIGON = 0xc9c6bd,
  TECHO = 0x3a4047;
const azar = (a, b = 0) => Math.abs(Math.sin(a * 12.99 + b * 78.23) * 43758.55) % 1;

/** Una pared que va de (ax, az) a (bx, bz), con el río a la izquierda (-z): p(u, h, sale) da el punto. */
function pared(lote, [ax, az], [bx, bz]) {
  const L = Math.hypot(bx - ax, bz - az),
    c = (bx - ax) / L,
    s = (bz - az) / L,
    giro = (Math.atan2(s, c) * 180) / Math.PI,
    p = (u, h, e) => [ax + c * u + s * e, h, az + s * u - c * e];
  return {
    L,
    p,
    giro,
    /** Caja centrada en u, apoyada en h, con el centro a `e` metros hacia afuera. */
    caja(u, h, e, w, a, d, color, o) {
      const [x, , z] = p(u, 0, e);
      lote.caja(x, h, z, w, a, d, color, { giro, ...o });
    },
    columna(u, h, e, r, a, color, lados = 8) {
      const [x, , z] = p(u, 0, e);
      lote.cilindro(x, h, z, r, r, a, color, { lados });
    },
    /** Paño entre (u0, h0, e0) y (u1, h1, e1), inclinado si e0 ≠ e1. */
    pano(u0, u1, h0, h1, e0, e1, color, o) {
      cara(lote, [p(u0, h0, e0), p(u1, h0, e0), p(u1, h1, e1), p(u0, h1, e1)], [s, 0, -c], color, o);
    },
    cartel(texto, u, h, e, w, a, o) {
      const [x, , z] = p(u, 0, e);
      lote.cartel(texto, x, h, z, w, a, { giro, ...o });
    },
  };
}
/** Un cuadrilátero que mira hacia `n`. */
function cara(lote, [a, b, c, d], n, color, o) {
  const V = (p, q) => q.map((v, k) => v - p[k]),
    u = V(a, b),
    v = V(a, c),
    m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  if (m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0) [b, d] = [d, b];
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  lote.malla(g, color, o);
}
/** Lote que recibe los ejes comunes del aeropuerto y los pasa a los de su parte. */
const enComun = (lote, id) => {
  const [cx, cz] = CENTRO[id];
  return {
    caja: (x, y, z, ...r) => lote.caja(x - cx, y, z - cz, ...r),
    cilindro: (x, y, z, ...r) => lote.cilindro(x - cx, y, z - cz, ...r),
    cartel: (t, x, y, z, ...r) => lote.cartel(t, x - cx, y, z - cz, ...r),
    prisma: (p, ...r) => lote.prisma(p.map(([x, z]) => [x - cx, z - cz]), ...r),
    malla: (g, c, o = {}) => lote.malla(g, c, { ...o, x: (o.x || 0) - cx, z: (o.z || 0) - cz }),
  };
};
// Las cabeceras de las mangas: la torrecita de la escalera y el puente hasta la terminal.
function cabeceras(o, lista) {
  for (const [x, z, muro] of lista) {
    o.caja(x + 2, 0, z, 13, 7, 4.6, METAL, { giro: 3 });
    o.caja(x + 2, 3.8, z + 0.04, 11, 1.6, 4.62, 0x2a4048, { giro: 3, mat: "vidrio", foco: 0.35 });
    o.caja(x, 3, (z + muro) / 2, 5, 3.4, Math.abs(muro - z), 0xd5d9da);
  }
}
/** Refugio de colectivos: techo volado sobre columnas y un banco. */
function refugio(o, a, b) {
  const w = pared(o, a, b),
    n = Math.max(2, Math.round(w.L / 6));
  w.caja(w.L / 2, 2.75, 0, w.L, 0.18, 2.2, 0xe4e7e8);
  w.caja(w.L / 2, 2.7, 0, w.L - 0.4, 0.05, 0.16, 0xfff1d0, { mat: "luz", foco: 1 });
  for (let k = 0; k <= n; k++) w.caja(0.3 + ((w.L - 0.6) * k) / n, 0, -0.75, 0.14, 2.75, 0.14, GRAFITO);
  for (let k = 0; k < n; k += 2) w.caja(0.3 + ((w.L - 0.6) * (k + 0.5)) / n, 0.42, -0.6, 2.6, 0.08, 0.45, 0x9a7a55);
}
/** Lonas tensadas de la vereda: pirámides blancas bajas, en hilera. */
function lonas(o, a, b, lado = 9) {
  const w = pared(o, a, b),
    n = Math.max(1, Math.round(w.L / lado)),
    m = w.L / n;
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) * m,
      e = 1.9,
      cima = w.p(u, 4.5, 0),
      P = [w.p(u - m / 2, 3.1, -e), w.p(u + m / 2, 3.1, -e), w.p(u + m / 2, 3.1, e), w.p(u - m / 2, 3.1, e)];
    for (let q = 0; q < 4; q++) {
      const A = P[q],
        B = P[(q + 1) % 4];
      cara(o, [cima, A, B, B], [0, 1, 0], 0xf4f4f0, { foco: 0.45 });
      cara(o, [cima, A, B, B], [0, -1, 0], 0xd8d8d2, { foco: 0.7 });
    }
    w.columna(u, 0, 0, 0.09, 4.6, 0xe8eaea, 6);
  }
}

// ---------- Sector B ----------
// Planta baja retirada con columnas redondas, el paño de vidrio verde inclinado hacia afuera y el alero metálico volado.
const FRENTE_B = [[[-184.9, -350.3], [-46.2, -362.4]], [[-46.2, -362.4], [51.6, -360]], [[51.6, -360], [103.4, -359.7]]];
const PLANTA_B = [[-184, -341], [-45.4, -353], [51.8, -350.5], [103.7, -350.5], [105.9, -308], [22.6, -302.1], [-28, -298.5], [-94.6, -296], [-181, -293]];
function* frenteB(o, w) {
  const n = Math.round(w.L / 4.6),
    m = w.L / n,
    nl = 4;
  // Planta baja: vidriera, puertas y columnas.
  w.pano(0, w.L, 0, 4.4, -5.5, -5.5, 0x3c4f55, { mat: "vidrio", foco: 0.75 });
  for (let k = 0; k <= n; k++) w.caja(k * m, 0, -5.45, 0.16, 4.4, 0.14, METAL);
  w.caja(w.L / 2, 2.6, -5.42, w.L, 0.7, 0.1, GRAFITO);
  for (let k = 1; k < n; k += 2) w.columna(k * m, 0, -1.2, 0.42, 4.5, 0xd6d8d6, 10);
  for (let k = 3; k < n - 2; k += 7) {
    w.caja(k * m + m / 2, 0, -4.7, 5, 2.9, 1.7, 0xd9dddd);
    w.caja(k * m + m / 2, 0.1, -3.83, 4.2, 2.5, 0.06, 0x5d8790, { mat: "vidrio", foco: 0.9 });
    w.caja(k * m + m / 2, 0.1, -3.79, 0.12, 2.5, 0.06, METAL);
  }
  yield;
  // El cielorraso de la vereda y el borde del entrepiso, con la banda verde agua.
  w.caja(w.L / 2, 4.35, -2.8, w.L, 0.5, 5.8, 0xdfe2e2);
  w.caja(w.L / 2, 4.3, -2.4, w.L - 2, 0.06, 0.35, 0xfff0cc, { mat: "luz", foco: 1 });
  w.pano(0, w.L, 4.85, 5.75, 0.1, 0.28, 0x3f9c92, { mat: "vidrio", foco: 0.25 });
  // Vidrio: cuatro hileras, inclinado 1,3 m hacia afuera.
  const e = (h) => 0.28 + (h - 5.75) * 0.25;
  for (let q = 0; q < nl; q++) {
    const h0 = 5.75 + q * 1.3,
      h1 = h0 + 1.3;
    for (let k = 0; k < n; k++) w.pano(k * m, (k + 1) * m, h0, h1, e(h0), e(h1), VERDE[Math.floor(azar(k + w.L, q) * 4)], { mat: "vidrio", foco: 0.11 + 0.13 * azar(q, k) });
    w.pano(0, w.L, h1 - 0.06, h1 + 0.06, e(h1) + 0.08, e(h1) + 0.1, BLANCO);
    if (q % 2) yield;
  }
  for (let k = 0; k <= n; k++) w.pano(k * m - 0.09, k * m + 0.09, 5.75, 10.95, e(5.75) + 0.07, e(10.95) + 0.07, 0xe6eaea);
  // Alero: una hoja que sube hacia afuera.
  const A = [w.p(-1, 11, -9), w.p(w.L + 1, 11, -9), w.p(w.L + 1, 12.4, 6), w.p(-1, 12.4, 6)],
    B = [w.p(-1, 12.4, -9), w.p(w.L + 1, 12.4, -9), w.p(w.L + 1, 12.75, 6), w.p(-1, 12.75, 6)];
  cara(o, A, [0, -1, 0], 0xa3abaf, { foco: 0.35 });
  cara(o, B, [0, 1, 0], 0xaab1b5);
  w.pano(-1, w.L + 1, 12.4, 12.75, 6, 6, 0xdfe3e4);
  cara(o, [A[0], A[3], B[3], B[0]], w.p(-1, 0, 0).map((v, k) => v - w.p(0, 0, 0)[k]), 0xc6cccf);
  cara(o, [A[1], A[2], B[2], B[1]], w.p(1, 0, 0).map((v, k) => v - w.p(0, 0, 0)[k]), 0xc6cccf);
  yield;
}
/** Fondo de la terminal, del lado de los aviones: hormigón claro y una faja de vidrio. */
function fondo(o, puntos, alto, foco) {
  for (let k = 1; k < puntos.length; k++) {
    const w = pared(o, puntos[k - 1], puntos[k]);
    // Se recorre al revés (el río queda del otro lado): afuera es la plataforma.
    w.pano(0.5, w.L - 0.5, 3.6, alto - 1.2, 0.08, 0.08, 0x54757c, { mat: "vidrio", foco });
    for (let u = 0; u <= w.L; u += 7) w.caja(u, 0, 0.1, 0.35, alto, 0.4, 0xdadcd9);
  }
}
function* sectoresAB(k) {
  const o = enComun(k.cerca, "aeroparque-ab");
  o.prisma(PLANTA_B, 0, 11.2, 0xd2d5d3);
  o.prisma(PLANTA_B.map(([x, z]) => [x, z > -320 ? z - 1 : z + 1]), 11.2, 0.5, 0x8d9498);
  yield;
  for (const [a, b] of FRENTE_B) yield* frenteB(o, pared(o, a, b));
  fondo(o, [[105.9, -308], [22.6, -302.1], [-28, -298.5], [-94.6, -296], [-181, -293]], 11.2, 0.3);
  yield;
  // Equipos en el techo, los lucernarios y la antena.
  for (let x = -165; x < 95; x += 26) {
    const z = -322 - (x > -50 ? 4 : 0);
    o.caja(x, 11.6, z, 9, 1.6, 4, 0xaeb4b7, { giro: -3 });
    o.caja(x + 9, 11.6, z + 9, 4, 1.1, 4, 0x868d91);
  }
  yield;
  // La marquesina de Partidas: sale hasta el cordón, en voladizo sobre columnas finas.
  const w = pared(o, [-122, -355.8], [-46.2, -362.4]);
  w.caja(w.L / 2, 4.9, 5.2, w.L, 0.3, 6.6, 0xeceeee);
  w.caja(w.L / 2, 4.82, 5.2, w.L - 2, 0.08, 0.4, 0xfff0cc, { mat: "luz", foco: 1 });
  w.caja(w.L / 2, 4.75, 8.5, w.L, 0.75, 0.16, 0xc2621c, { foco: 0.7 });
  for (let u = 3; u < w.L; u += 8.7) w.columna(u, 0, 7.2, 0.14, 4.9, 0xe6e9e9, 8);
  w.cartel("SECTOR B · PARTIDAS · DEPARTURES", w.L / 2, 5.13, 8.62, 21, 0.72, { color: "#ffffff", luz: 0.9, fuente: "700 84px sans-serif" });
  // El nombre, sobre el alero.
  const c = pared(o, [-46.2, -362.4], [51.6, -360]);
  for (let u = 18; u < 82; u += 7) c.caja(u, 12.6, 4.6, 0.12, 1, 0.12, GRAFITO);
  c.cartel("AEROPARQUE JORGE NEWBERY", 49, 14.5, 4.8, 62, 3.9, { color: "#1f4f9c", luz: 0.95, fuente: "800 104px sans-serif" });
  yield;
  // ---------- Sector A: una planta, blanco, con el alero hacia los taxis ----------
  const A = [[-253.9, -293.1], [-263.6, -311.5], [-252.3, -319], [-255.1, -323.1], [-224.5, -344.5], [-215.5, -331.9], [-203.7, -337.2], [-184.2, -339.7], [-181, -294.6], [-194.4, -292.8], [-217.4, -270], [-245.3, -298.9]];
  o.prisma(A, 0, 6, 0xdfe1df);
  o.prisma(A.map(([x, z]) => [-220 + (x + 220) * 1.03, -308 + (z + 308) * 1.03]), 6, 0.7, 0x9aa2a6);
  for (const [a, b] of [[[-255.1, -323.1], [-224.5, -344.5]], [[-215.5, -331.9], [-184.2, -339.7]]]) {
    const v = pared(o, a, b),
      n = Math.round(v.L / 3.4);
    for (let q = 0; q < n; q++) v.pano((v.L * q) / n + 0.1, (v.L * (q + 1)) / n - 0.1, 0.2, 4.9, 0.1, 0.1, VERDE[q % 4], { mat: "vidrio", foco: 0.2 });
    v.caja(v.L / 2, 4.3, 2.6, v.L + 1, 0.3, 5, 0xe9ebeb);
    v.caja(v.L / 2, 4.15, 5.1, v.L + 1, 0.65, 0.15, 0x6d2a86, { foco: 0.7 });
    v.caja(v.L / 2, 4.24, 2.8, v.L, 0.06, 0.3, 0xfff0cc, { mat: "luz", foco: 1 });
    for (let u = 1; u < v.L; u += 7) v.columna(u, 0, 4.4, 0.13, 4.3, 0xe6e9e9);
  }
  yield;
  // Vereda: refugios de las paradas, lonas hasta el cruce y bolardos.
  refugio(o, [-70, -397.2], [-25, -397.4]);
  lonas(o, [19, -380], [64, -379.6]);
  lonas(o, [-190, -357.8], [-147, -362]);
  cabeceras(o, [[-161, -274, -293], [-114, -278, -296], [-69.5, -281.6, -296], [-24.8, -284.4, -298.6], [20.4, -288, -302], [65, -291.5, -305]]);
  yield;
  // Cartel de acceso, viniendo de Pampa.
  portico(o, -318, -372.5, -16, "AEROPARQUE");
  yield;
  // De lejos: los volúmenes.
  const f = enComun(k.lejos, "aeroparque-ab");
  f.prisma(PLANTA_B, 0, 11.2, 0xb9bfbe);
  f.prisma(A, 0, 6.6, 0xd2d5d3);
  for (const [a, b] of FRENTE_B) {
    const v = pared(f, a, b);
    v.caja(v.L / 2, 4.6, -3, v.L, 6.4, 8, 0x76aaa4, { foco: 0.35 });
    v.caja(v.L / 2, 11.4, -1.5, v.L + 1, 1.2, 15, 0xa8afb3);
    v.caja(v.L / 2, 0, -5, v.L, 4.6, 1, 0x46565b, { foco: 0.8 });
  }
}
/** Cartel de chapa al costado de la calle, en dos postes. */
function portico(o, x, z, giro, texto, color = "#1d6b3c") {
  const a = (giro * Math.PI) / 180;
  for (const d of [-1.7, 1.7]) o.caja(x + Math.cos(a) * d, 0, z + Math.sin(a) * d, 0.16, 4.1, 0.16, METAL, { giro });
  o.caja(x, 2.5, z, 5.2, 1.6, 0.1, 0x8f979b, { giro });
  // Se lee al venir: mira hacia los autos que llegan.
  o.cartel(texto, x + Math.sin(a) * 0.08, 3.3, z - Math.cos(a) * 0.08, 5.1, 1.5, { giro, fondo: color, color: "#fff", luz: 0.35, fuente: "700 76px sans-serif" });
}

// ---------- Sector C ----------
const C0 = [103.7, -357.2],
  C1 = [243, -346.6];
function* sectorC(k) {
  const o = enComun(k.cerca, "aeroparque-c"),
    w = pared(o, C0, C1),
    L = w.L,
    ALTO = 24;
  // El cuerpo, con las dos plantas de arriba retiradas (el techo escalonado de las fotos aéreas).
  o.prisma([[103.9, -351], [243, -340.5], [243, -301], [105.6, -309.5]], 0, ALTO, 0x9aa1a6);
  o.prisma([[106, -347], [241, -337], [241, -304], [108, -312]], ALTO, 0.5, TECHO);
  yield;
  // La caja espejada: hileras de paños con reflejo de nubes, dentro de un marco gris que sobresale.
  const n = 30,
    m = (L - 2) / n,
    B0 = 10.2,
    H = 2.55,
    nf = 5;
  for (let q = 0; q < nf; q++) {
    for (let j = 0; j < n; j++) {
      // Manchas grandes de cielo y nube: el tono sale de dos ondas y no de cada paño suelto.
      const t = 0.5 + 0.28 * Math.sin(j * 0.42 + q * 0.7) + 0.22 * Math.sin(j * 0.17 - q * 0.9 + 2),
        color = new T.Color(ESPEJO[2]).lerp(new T.Color(0xdfe7ee), Math.max(0, Math.min(1, t * 0.8 + azar(j, q) * 0.12)));
      const prende = azar(j + 3, q) > 0.62;
      w.pano(1 + j * m + 0.05, 1 + (j + 1) * m - 0.05, B0 + q * H + 0.05, B0 + (q + 1) * H - 0.05, 0.4, 0.4, color, { mat: "vidrio", foco: prende ? 0.09 + 0.1 * azar(q, j) : 0.02 });
    }
    yield;
  }
  w.pano(1, L - 1, B0, B0 + nf * H, 0.34, 0.34, 0x2c3238);
  w.caja(L / 2, B0 + nf * H, 0.7, L + 1.4, 1.1, 4.4, 0x868e95);
  w.caja(L / 2, B0 + nf * H - 0.06, 0.7, L, 0.06, 4.2, 0x33393f);
  for (const u of [0, L]) w.caja(u, 0, 0.7, 1.5, B0 + nf * H + 1.1, 4.4, u ? 0x3b4147 : 0x7d858c);
  yield;
  // La caja blanca inclinada: marco de 0,9 m y vidrio verde, saliendo 4 m de la planta baja.
  const x0 = 3,
    x1 = L - 2.5,
    a = (h) => 2.6 + (h - 4.3) * 0.28; // hacia afuera, arriba
  const h0 = 4.3,
    h1 = 10.1,
    N = 26,
    p = (x1 - x0 - 1.8) / N;
  w.pano(x0, x1, h0, h0 + 0.9, a(h0), a(h0 + 0.9), BLANCO, { foco: 0.25 });
  w.pano(x0, x1, h1 - 0.8, h1, a(h1 - 0.8), a(h1), BLANCO, { foco: 0.25 });
  for (const u of [x0, x1 - 0.9]) w.pano(u, u + 0.9, h0, h1, a(h0), a(h1), BLANCO, { foco: 0.25 });
  cara(o, [w.p(x0, h0, -4), w.p(x1, h0, -4), w.p(x1, h0, a(h0)), w.p(x0, h0, a(h0))], [0, -1, 0], 0xd9dcdc, { foco: 0.5 });
  cara(o, [w.p(x0, h1, 0), w.p(x1, h1, 0), w.p(x1, h1, a(h1)), w.p(x0, h1, a(h1))], [0, 1, 0], 0xe6e8e8);
  for (const [u, s] of [[x0, -1], [x1, 1]]) cara(o, [w.p(u, h0, -1), w.p(u, h0, a(h0)), w.p(u, h1, a(h1)), w.p(u, h1, -1)], [s, 0, 0], BLANCO, { foco: 0.2 });
  const f0 = h0 + 0.9,
    f1 = h1 - 0.8;
  for (let q = 0; q < 3; q++) {
    const b0 = f0 + ((f1 - f0) * q) / 3,
      b1 = f0 + ((f1 - f0) * (q + 1)) / 3;
    for (let j = 0; j < N; j++) w.pano(x0 + 0.9 + j * p, x0 + 0.9 + (j + 1) * p, b0, b1, a(b0) - 0.25, a(b1) - 0.25, VERDE[Math.floor(azar(j, q) * 4)], { mat: "vidrio", foco: 0.13 + 0.13 * azar(q + 1, j) });
    if (q) w.pano(x0 + 0.9, x1 - 0.9, b0 - 0.05, b0 + 0.05, a(b0) - 0.18, a(b0) - 0.17, 0xeef1f1);
  }
  for (let j = 1; j < N; j++) w.pano(x0 + 0.9 + j * p - 0.05, x0 + 0.9 + j * p + 0.05, f0, f1, a(f0) - 0.18, a(f1) - 0.18, 0xeef1f1);
  yield;
  // Planta baja: vidriera al fondo, columnas y las puertas de Arribos.
  w.pano(0, L, 0, 4.3, -3.8, -3.8, 0x34454b, { mat: "vidrio", foco: 0.8 });
  for (let u = 0; u <= L; u += 4.6) w.caja(u, 0, -3.75, 0.15, 4.3, 0.12, METAL);
  for (let u = 6; u < L; u += 9.2) w.caja(u, 0, 1.6, 0.7, 4.3, 0.7, 0xb9bab4);
  for (const u of [24, 62, 100, 126]) {
    w.caja(u, 0, -2.9, 5.4, 3, 1.8, 0xd9dddd);
    w.caja(u, 0.1, -1.98, 4.6, 2.6, 0.06, 0x5d8790, { mat: "vidrio", foco: 0.95 });
  }
  w.caja(L / 2, 4.22, -0.6, L - 4, 0.07, 0.4, 0xfff0cc, { mat: "luz", foco: 1 });
  w.caja(L / 2, 3.5, 2.75, 34, 0.75, 0.14, 0x4f8f2f, { foco: 0.7 });
  w.cartel("SECTOR C · ARRIBOS · ARRIVALS", L / 2, 3.88, 2.86, 22, 0.72, { color: "#ffffff", luz: 0.9, fuente: "700 84px sans-serif" });
  // El núcleo de hormigón visto, con sus ventanitas arriba, contra las cocheras.
  o.prisma([[243.6, -347.5], [257.6, -345.4], [252, -302], [244, -301]], 0, 25.6, HORMIGON);
  const v = pared(o, [243.6, -347.5], [257.6, -345.4]);
  for (let u = 2; u < 13; u += 2.1) v.caja(u, 22.4, 0.02, 1.5, 0.7, 0.1, 0x20262a);
  for (const h of [6.5, 13, 19.5]) v.caja(v.L / 2, h, 0.01, v.L, 0.07, 0.05, 0xaaa79d);
  yield;
  // Lateral del Sector B y contrafrente.
  const l = pared(o, [105.6, -309.5], [103.9, -351]);
  for (let q = 4; q < 8; q++) l.pano(1, l.L - 1, q * 3 + 0.7, q * 3 + 2.4, 0.06, 0.06, 0x59656d, { mat: "vidrio", foco: 0.2 });
  const t = pared(o, [243, -301], [105.6, -309.5]);
  for (let q = 1; q < 8; q++) {
    const c = Math.round(t.L / 7);
    for (let j = 0; j < c; j++) t.pano((t.L * j) / c + 0.3, (t.L * (j + 1)) / c - 0.3, q * 3 + 0.6, q * 3 + 2.6, 0.08, 0.08, ESPEJO[(j + q) % 5], { mat: "vidrio", foco: azar(j, q) > 0.6 ? 0.12 : 0.02 });
  }
  yield;
  // Techo: equipos, tanques y barandas.
  for (let j = 0; j < 9; j++) o.caja(116 + j * 13, ALTO + 0.5, -331 + j * 0.9, 7, 1.7 + (j % 3) * 0.6, 5, [0xaeb4b7, 0x7b8388, 0xc3c7c8][j % 3], { giro: 4.3 });
  o.caja(150, ALTO + 0.5, -318, 60, 2.6, 6, 0x6a7278, { giro: 4.3 });
  yield;
  torreAEP(o);
  yield;
  refugio(o, [271, -377], [315, -371.2]);
  lonas(o, [112, -378.6], [205, -370.2], 9.3);
  cabeceras(o, [[109.5, -292.8, -308], [149, -290, -307], [189.5, -286.8, -304.6], [229.8, -284.8, -302]]);
  yield;
  // La torre de iluminación de la vereda: el mástil blanco con la corona de antenas.
  o.cilindro(66, 0, -371.6, 0.55, 0.38, 27, 0xe2e4e4, { lados: 10 });
  o.cilindro(66, 26, -371.6, 0.6, 2, 1, 0xd3d6d6, { lados: 10 });
  for (let q = 0; q < 8; q++) o.caja(66 + Math.cos((q * Math.PI) / 4) * 1.8, 27.1, -371.6 + Math.sin((q * Math.PI) / 4) * 1.8, 0.28, 1.5, 0.28, 0xf0f1f1);
  yield;
  const f = enComun(k.lejos, "aeroparque-c"),
    z = pared(f, C0, C1);
  f.prisma([[103.7, -356], [243, -345], [243, -301], [105.6, -309.5]], 0, 24.4, 0x78828b);
  z.caja(L / 2, 23, 0.7, L + 1.4, 1.1, 4.4, 0x868e95);
  z.caja(L / 2, 4.3, 0, L - 5, 5.8, 8, 0xdfe5e5, { foco: 0.3 });
  z.caja(L / 2, 5.4, 0.1, L - 7, 3.6, 8.1, 0x7db4ad, { foco: 0.5 });
  z.caja(L / 2, 0, -1, L, 4.3, 2, 0x3b484d, { foco: 0.8 });
  f.prisma([[243.6, -347.5], [257.6, -345.4], [252, -302], [244, -301]], 0, 25.6, HORMIGON);
  torreAEP(f, true);
}
/** La torre de control: un tambor oscuro de 14 m de diámetro que asoma del techo, la cabina vidriada y el disco de arriba. */
function torreAEP(o, simple) {
  const x = 241.5,
    z = -313.8,
    lados = simple ? 12 : 28,
    c = (y, r0, r1, h, color, m) => o.cilindro(x, y, z, r0, r1, h, color, { lados, ...m });
  c(0, 7, 7, 28.4, 0x474d53);
  if (!simple) {
    for (const h of [25, 26.7]) c(h, 7.12, 7.12, 0.55, 0x8d979e);
    c(24.3, 7.16, 7.16, 0.3, 0x2a4dff, { mat: "luz", foco: 1 });
    c(28.4, 7.4, 7.4, 0.35, 0x2a4dff, { mat: "luz", foco: 1 });
  }
  c(28.7, 6.6, 7.2, 1.1, 0xb8bec2);
  c(29.8, 6.5, 7.7, 3.3, 0x3d5a66, simple ? { foco: 0.3 } : { mat: "vidrio", foco: 0.3 });
  if (!simple)
    for (let k = 0; k < 14; k++) {
      const a = (k * Math.PI) / 7,
        g = new T.BoxGeometry(0.16, 3.5, 0.16).rotateX(-0.35).translate(0, 31.4, 7.15);
      o.malla(g, 0xdadfe1, { x, z, giro: (a * 180) / Math.PI });
    }
  c(33.1, 8.3, 8.1, 0.7, 0xdfe3e4);
  c(33.8, 4, 3.4, 0.9, 0x9aa1a5);
  o.cilindro(x + 1.5, 34.7, z, 0.12, 0.05, 6, 0xc23a2a, { lados: 5 });
  if (simple) return;
  o.cilindro(x - 2, 34.7, z + 1, 0.08, 0.05, 3.6, 0xe8e8e8, { lados: 5 });
  c(40.4, 0.2, 0.2, 0.35, 0xff3020, { mat: "luz", foco: 1, lados: 6 });
}

// ---------- Cocheras ----------
const SUR = [[252.5, -344], [282.3, -340.1], [334.5, -332.7], [375.8, -325.2], [369.2, -285.1], [251.8, -304.5]],
  ITC = [[376.2, -320.7], [412.1, -314.3], [471, -304.2], [465.6, -271.8], [370.2, -288.2]];
/** El reticulado de hormigón claro: tres hileras de huecos con parasoles sobre un zócalo. */
function* reticulado(o, w, base, niveles, alto) {
  const n = Math.max(1, Math.round(w.L / 7.4)),
    m = w.L / n;
  w.pano(0, w.L, 0, base, 0.05, 0.05, 0xc4c1b8);
  w.pano(0, w.L, base, base + niveles * alto, -0.5, -0.5, 0x33383b);
  for (let q = 0; q <= niveles; q++) w.caja(w.L / 2, base + q * alto - 0.3, 0.05, w.L, q === niveles ? 1 : 0.6, 0.7, 0xd2cfc5);
  for (let j = 0; j <= n; j++) w.caja(j * m, base, 0.12, 0.5, niveles * alto, 0.75, 0xd8d5cb);
  yield;
  for (let q = 0; q < niveles; q++) {
    for (const h of [0.75, 1.35]) w.caja(w.L / 2, base + q * alto + h, -0.1, w.L, 0.16, 0.24, 0xaeb0ab);
    w.caja(w.L / 2, base + q * alto + alto - 0.75, -0.44, w.L - 1, 0.1, 0.1, 0xf2f0dd, { mat: "luz", foco: 0.55 });
    for (let j = 0; j < n; j++) w.caja((j + 0.5) * m, base + q * alto, -0.1, 0.16, alto, 0.24, 0xaeb0ab);
  }
  yield;
}
function* cocheras(k) {
  const o = enComun(k.cerca, "aeroparque-cocheras");
  for (const [P, base, niv] of [[SUR, 3.1, 3], [ITC, 2.2, 3]]) {
    const H = base + niv * 2.95;
    const medio = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]),
      adentro = P.map(([x, z]) => [medio[0] + (x - medio[0]) * 0.985, medio[1] + (z - medio[1]) * 0.955]);
    o.prisma(adentro, 0, H - 0.1, 0x45494b);
    o.prisma(adentro, H - 0.1, 0.35, 0x24292e);
    yield;
    for (let q = 0; q < P.length; q++) {
      const a = P[q],
        b = P[(q + 1) % P.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 6) yield* reticulado(o, pared(o, a, b), base, niv, 2.95);
    }
    // Paneles y salidas de escalera en el techo.
    for (let q = 0; q < 3; q++) o.caja(medio[0] - 34 + q * 34, H + 0.2, medio[1] - 5 + q * 5, 5, 2.3, 4, 0x9ea4a6, { giro: 9 });
    yield;
  }
  // La boca de entrada, con barreras, y su cartel.
  const w = pared(o, [334.5, -332.7], [375.8, -325.2]);
  w.caja(8, 0, 0.35, 9, 2.9, 0.4, 0x17191b);
  w.caja(8, 2.9, 0.8, 10.4, 0.9, 1.4, 0x1c4f9c, { foco: 0.7 });
  w.cartel("P  ESTACIONAMIENTO", 8, 3.36, 1.55, 9.6, 0.82, { color: "#fff", luz: 0.9 });
  w.caja(8, 0, 2.2, 0.5, 1.2, 0.9, 0xe8c21e);
  yield;
  portico(o, 470, -334, 192, "AEROPARQUE");
  portico(o, 352, -360.5, 12, "ARRIBOS · PARTIDAS");
  yield;
  const f = enComun(k.lejos, "aeroparque-cocheras");
  for (const [P, H] of [[SUR, 12], [ITC, 11]]) {
    f.prisma(P, 0, H, 0xbdbab1);
    f.prisma(P.map(([x, z]) => [x, z + (z < -310 ? 1 : -1)]), H, 0.3, 0x24292e);
    for (let q = 0; q < P.length; q++) {
      const v = pared(f, P[q], P[(q + 1) % P.length]);
      for (let h = H - 8.4; h < H - 1; h += 2.95) v.caja(v.L / 2, h, 0.02, v.L - 1, 1.9, 0.1, 0x4a4f51);
    }
  }
}
export default { "aeroparque-ab": sectoresAB, "aeroparque-c": sectorC, "aeroparque-cocheras": cocheras };
