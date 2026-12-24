// Lo que cierra el frente donde no hay edificio (linea.js): tapia, playón de estacionamiento, obra en construcción y
// la reja de una escuela o un hospital. Geometría para los Chunk de suburb.js: `liso(puntos, color)` y
// `pared(puntos, color, repetir)` (revoque del atlas). Sin three. Ver README, "Cuadras argentinas".
import { pick } from "./regional.js";

const REVOQUE = [0xd8d2c5, 0xcfc8ba, 0xbdb6aa, 0xe4dfd3, 0xc9b79e, 0xb9b8b2],
  CHAPA = [
    [0x2f66a3, 0x2a5a8e],
    [0x3f7a52, 0x386d49],
    [0xb4b9bb, 0xa4a9ab],
    [0xb95a30, 0xa8502a],
  ];

/**
 * alto(x, z): el suelo. Devuelve { choques: [[ax, az, bx, bz]], baldio, cartel, autos }: lo que choca, el paño de tapia
 * para pintar (conurbano.js), el cartel de chapa [cuatro puntas] y los lugares de autos [{ x, z, fx, fz, seed }].
 */
export function armarLote({ tipo, p, n: [nx, nz], seed }, alto, { liso, pared, tapiaDeLadrillo }) {
  const [[ax, az], [bx, bz], , [dx, dz]] = p,
    W = Math.hypot(bx - ax, bz - az),
    D = Math.hypot(dx - ax, dz - az),
    ux = (bx - ax) / W,
    uz = (bz - az) / W;
  // Punto a t m del comienzo del frente, o m hacia adentro y h sobre el suelo.
  const Q = (t, o, h) => {
    const x = ax + ux * t - nx * o,
      z = az + uz * t - nz * o;
    return [x, alto(x, z) + h, z];
  };
  const caja = (t0, t1, o0, o1, h0, h1, c, tapa = c) => {
    liso([Q(t0, o0, h0), Q(t1, o0, h0), Q(t1, o0, h1), Q(t0, o0, h1)], c);
    liso([Q(t0, o1, h0), Q(t1, o1, h0), Q(t1, o1, h1), Q(t0, o1, h1)], c);
    for (const t of [t0, t1]) liso([Q(t, o0, h0), Q(t, o1, h0), Q(t, o1, h1), Q(t, o0, h1)], c);
    liso([Q(t0, o0, h1), Q(t1, o0, h1), Q(t1, o1, h1), Q(t0, o1, h1)], tapa);
  };
  const out = { choques: [], baldio: null, cartel: null, autos: [] };
  const choque = (t0, t1) => {
    const a = Q(t0, 0, 0),
      b = Q(t1, 0, 0);
    out.choques.push([a[0], a[2], b[0], b[2]]);
  };
  const tramos = (t0, t1, paso, f) => {
    const k = Math.max(1, Math.round((t1 - t0) / paso));
    for (let i = 0; i < k; i++) f(t0 + ((t1 - t0) * i) / k, t0 + ((t1 - t0) * (i + 1)) / k, i, k);
  };
  if (tipo === "tapia") {
    const H = 2.3 + pick(seed, 311, 5) * 0.14,
      ladrillo = pick(seed, 312, 10) < 3,
      color = REVOQUE[pick(seed, 313, REVOQUE.length)],
      puerta = W > 4 && pick(seed, 314, 10) < 5 ? 1 + pick(seed, 315, Math.max(1, Math.floor(W - 3))) : -9;
    tramos(0, W, 4, (a, b) => {
      const v = [Q(a, 0, -0.4), Q(b, 0, -0.4), Q(b, 0, H), Q(a, 0, H)];
      pared(v, ladrillo ? tapiaDeLadrillo : color, Math.max(0.2, (b - a) / 11));
      liso([Q(a, 0.16, H - 1.4), Q(b, 0.16, H - 1.4), Q(b, 0.16, H), Q(a, 0.16, H)], 0xa9a297);
      // Albardilla de hormigón, que vuela 4 cm.
      liso([Q(a, -0.04, H), Q(b, -0.04, H), Q(b, 0.2, H), Q(a, 0.2, H)], 0xaaa498);
      liso([Q(a, -0.04, H - 0.07), Q(b, -0.04, H - 0.07), Q(b, -0.04, H), Q(a, -0.04, H)], 0x97917f);
    });
    if (puerta > 0) {
      const w = W > 6 && pick(seed, 316, 2) ? 2.6 : 0.95,
        c = [0x4b5a50, 0x5a4636, 0x6d7275, 0x2f4a5e][pick(seed, 317, 4)];
      liso([Q(puerta - 0.07, -0.015, -0.2), Q(puerta + w + 0.07, -0.015, -0.2), Q(puerta + w + 0.07, -0.015, 2.12), Q(puerta - 0.07, -0.015, 2.12)], 0x8f897c);
      tramos(puerta, puerta + w, 0.45, (a, b, i) => liso([Q(a + 0.01, -0.03, -0.2), Q(b - 0.01, -0.03, -0.2), Q(b - 0.01, -0.03, 2.05), Q(a + 0.01, -0.03, 2.05)], i % 2 ? c : c - 0x080808));
    } else out.baldio = { p: [Q(0, 0, 0), Q(W, 0, 0), Q(W, 6, 0), Q(0, 6, 0)], tapia: true };
    choque(0, W);
  } else if (tipo === "playon") {
    // Playón: piso de hormigón o de brea con las calles pintadas, cerco bajo, la entrada con su barrera y la casilla.
    const piso = [0x8f8d87, 0x6a6a68, 0x9c998f][pick(seed, 321, 3)],
      entra = Math.min(4.2, W * 0.5),
      t0 = pick(seed, 322, 2) ? 0.4 : W - entra - 0.4;
    tramos(0, W, 5, (a, b) => tramos(-0.3, D, 5, (c, d) => liso([Q(a, c, 0.05), Q(b, c, 0.05), Q(b, d, 0.05), Q(a, d, 0.05)], piso)));
    for (const [a, b] of [[0, t0], [t0 + entra, W]]) {
      if (b - a < 0.3) continue;
      tramos(a, b, 4, (c, d) => caja(c, d, 0, 0.16, -0.4, 0.6, REVOQUE[pick(seed, 323, 6)], 0xaaa498));
      tramos(a, b, 1.8, (c, d, i, k) => {
        caja(c, c + 0.06, 0.05, 0.11, 0.6, 1.9, 0x34393b);
        if (i === k - 1) caja(d - 0.06, d, 0.05, 0.11, 0.6, 1.9, 0x34393b);
        for (const h of [0.75, 1.1, 1.45, 1.82]) liso([Q(c, 0.08, h), Q(d, 0.08, h), Q(d, 0.08, h + 0.035), Q(c, 0.08, h + 0.035)], 0x34393b);
      });
      choque(a, b);
    }
    // Pilares de la entrada y el cartel encima.
    for (const t of [t0 - 0.12, t0 + entra - 0.12]) caja(t, t + 0.24, -0.02, 0.24, -0.3, 3.1, 0xd9d4c8);
    caja(t0 - 0.12, t0 + entra + 0.12, 0, 0.2, 2.95, 3.85, 0x24527f);
    out.cartel = [Q(t0 - 0.05, -0.03, 3), Q(t0 + entra + 0.05, -0.03, 3), Q(t0 + entra + 0.05, -0.03, 3.8), Q(t0 - 0.05, -0.03, 3.8)];
    // Casilla del cuidador.
    if (D > 9) {
      const c = t0 > W / 2 ? t0 - 1.9 : t0 + entra + 0.3;
      if (c > 0.2 && c + 1.6 < W) {
        caja(c, c + 1.6, 1.4, 2.9, 0, 2.3, 0xe7e2d6, 0x7d8083);
        liso([Q(c + 0.2, 1.38, 1), Q(c + 1.4, 1.38, 1), Q(c + 1.4, 1.38, 1.9), Q(c + 0.2, 1.38, 1.9)], 0x33424c);
      }
    }
    // Autos en batería contra el fondo, y las líneas.
    const lugares = Math.floor((W - 0.6) / 2.6);
    for (let k = 0; k <= lugares; k++) liso([Q(0.3 + k * 2.6, D - 5, 0.065), Q(0.4 + k * 2.6, D - 5, 0.065), Q(0.4 + k * 2.6, D - 0.6, 0.065), Q(0.3 + k * 2.6, D - 0.6, 0.065)], 0xd8d6cc);
    for (let k = 0; k < lugares; k++) {
      if (pick(seed + k, 324, 10) >= 7) continue;
      const [x, y, z] = Q(1.65 + k * 2.6, D - 2.9, 0.05),
        s = pick(seed + k, 325, 3) ? 1 : -1;
      out.autos.push({ P: [x, y, z], fx: nx * s, fz: nz * s, seed: seed + k * 101 });
    }
    // El fondo: medianera o tapia.
    tramos(0, W, 6, (a, b) => pared([Q(a, D, -0.3), Q(b, D, -0.3), Q(b, D, 2.6), Q(a, D, 2.6)], 0xb7b0a4, (b - a) / 11));
  } else if (tipo === "obra") {
    // Obra: cerco de chapa y, atrás, la estructura de hormigón a medio subir.
    const [c0, c1] = CHAPA[pick(seed, 331, CHAPA.length)],
      pisos = 2 + pick(seed, 332, 4),
      H = 2.9,
      f = 1.6,
      ancho = W - 0.3,
      fondo = Math.min(D - 0.4, 13);
    tramos(0, W, 0.4, (a, b, i) => liso([Q(a, 0, -0.3), Q(b, 0, -0.3), Q(b, 0, 2.15), Q(a, 0, 2.15)], i % 2 ? c0 : c1));
    liso([Q(0, -0.03, 2.05), Q(W, -0.03, 2.05), Q(W, -0.03, 2.15), Q(0, -0.03, 2.15)], 0xcfcac0);
    choque(0, W);
    if (W > 5) liso([Q(1, -0.03, 0.9), Q(3.1, -0.03, 0.9), Q(3.1, -0.03, 1.95), Q(1, -0.03, 1.95)], 0xf0ede4), liso([Q(1.1, -0.04, 1.6), Q(3, -0.04, 1.6), Q(3, -0.04, 1.86), Q(1.1, -0.04, 1.86)], 0xc9332b);
    const nt = Math.max(1, Math.round(ancho / 4.5)),
      no = Math.max(1, Math.round((fondo - f) / 5));
    // Todo desde el nivel del medio: las losas van derechas aunque el terreno no.
    const y0 = Q(W / 2, f + 2, 0)[1],
      R = (t, o, h) => [ax + ux * t - nx * o, y0 + h, az + uz * t - nz * o],
      bloque = (a, b, c, d, h0, h1, col) => {
        liso([R(a, c, h0), R(b, c, h0), R(b, c, h1), R(a, c, h1)], col);
        liso([R(a, d, h0), R(b, d, h0), R(b, d, h1), R(a, d, h1)], col);
        liso([R(a, c, h0), R(a, d, h0), R(a, d, h1), R(a, c, h1)], col);
        liso([R(b, c, h0), R(b, d, h0), R(b, d, h1), R(b, c, h1)], col);
      };
    for (let k = 1; k <= pisos; k++) {
      const h = k * H;
      bloque(0.15, 0.15 + ancho, f, fondo, h - 0.2, h, 0x9b978e);
      liso([R(0.15, f, h), R(0.15 + ancho, f, h), R(0.15 + ancho, fondo, h), R(0.15, fondo, h)], 0xa7a39a);
      liso([R(0.15, f, h - 0.2), R(0.15 + ancho, f, h - 0.2), R(0.15 + ancho, fondo, h - 0.2), R(0.15, fondo, h - 0.2)], 0x7b776f);
      // Los pisos de abajo ya tienen parte del ladrillo hueco.
      if (k < pisos - 1) for (let i = 0; i < nt; i++) if (pick(seed + k * 9 + i, 333, 3)) {
        const a = 0.15 + (ancho * i) / nt + 0.15,
          b = 0.15 + (ancho * (i + 1)) / nt - 0.15;
        pared([R(a, f + 0.1, h), R(b, f + 0.1, h), R(b, f + 0.1, h + 1), R(a, f + 0.1, h + 1)], tapiaDeLadrillo, (b - a) / 11);
      }
    }
    for (let i = 0; i <= nt; i++)
      for (let j = 0; j <= no; j++) {
        const t = 0.15 + ((ancho - 0.3) * i) / nt,
          o = f + ((fondo - f - 0.3) * j) / no;
        bloque(t, t + 0.3, o, o + 0.3, -0.4, pisos * H + (i % 2 === j % 2 ? 0.9 : 0.5), 0x928e85);
      }
  } else if (tipo === "reja") {
    const c = [0x3d5a78, 0x35503f, 0x3a3e40][pick(seed, 341, 3)];
    tramos(0, W, 4, (a, b) => caja(a, b, 0, 0.18, -0.4, 0.62, 0xe6e1d5, 0xbdb7aa));
    tramos(0, W, 3, (a) => caja(a, a + 0.24, -0.02, 0.2, 0.62, 2.2, 0xe6e1d5));
    for (const h of [0.72, 2]) tramos(0, W, 4, (a, b) => liso([Q(a, 0.09, h), Q(b, 0.09, h), Q(b, 0.09, h + 0.05), Q(a, 0.09, h + 0.05)], c));
    out.barrotes = { a: Q(0, 0.09, 0.7), b: Q(W, 0.09, 0.7), W, H: 1.4, c };
    choque(0, W);
  }
  return out;
}

/** Los barrotes de una reja, sólo de cerca (un paño cada 14 cm). */
export function barrotes({ a, b, W, H, c }, liso) {
  const n = Math.round(W / 0.14),
    ux = (b[0] - a[0]) / W,
    uz = (b[2] - a[2]) / W;
  for (let k = 0; k < n; k++) {
    const f = k / n,
      x = a[0] + (b[0] - a[0]) * f,
      y = a[1] + (b[1] - a[1]) * f,
      z = a[2] + (b[2] - a[2]) * f;
    liso([[x, y, z], [x + ux * 0.022, y, z + uz * 0.022], [x + ux * 0.022, y + H, z + uz * 0.022], [x, y + H, z]], c);
  }
}
