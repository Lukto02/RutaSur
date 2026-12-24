// Congreso, Teatro Colón y Torre Monumental. Plantas y rumbos de OpenStreetMap; alturas, en la ficha de cada uno.
import { esfera, vano } from "./caba-centro-piezas.js";

const circulo = (u, y, r, n = 14) => Array.from({ length: n }, (_, i) => [u + r * Math.cos((i * 2 * Math.PI) / n), y + r * Math.sin((i * 2 * Math.PI) / n)]);

export function* congreso(o) {
  const G = 0xcfcabf,
    G2 = 0xdcd8ce,
    OSC = 0xb4aea2,
    COBRE = 0x74ac90,
    COBRE2 = 0x9cc6ac,
    BRONCE = 0x3f4a45,
    TECHO = 0x9a978f,
    N = { foco: 0.8 },
    m = -1.6;
  // Basamento, piso noble y remate siguen la planta; atrás, el medio círculo del recinto de Diputados.
  const recinto = Array.from({ length: 9 }, (_, i) => [-0.5 - 20.4 * Math.cos((i * Math.PI) / 8), 30 + 20.4 * Math.sin((i * Math.PI) / 8)]),
    planta = [[-53.8, -44.8], [-37, -44.8], [-37, -34], [34, -34], [34, -46.8], [51.9, -46.8], [51.9, -19.8], [56.8, -19.8], [56.4, 12], [48.6, 12], [52.9, 22], [52.9, 41], [27.5, 41], [27.8, 28], [20, 28], ...recinto.slice(1, -1).reverse(), [-20.7, 29.6], [-26.7, 29.6], [-26.9, 40.3], [-52.2, 40.3]];
  o.l.prisma(planta, 0, 19.4, G, N);
  o.caja(-1, 19.4, -1.5, 99, 0.4, 57, TECHO);
  const lados = [];
  o.caras(planta, (c, L) => lados.push([c, L]));
  for (const [c, L] of lados) {
    if (L < (o.fino ? 6 : 12) || (Math.abs(c.giro) < 1 && L > 60)) continue;
    c.caja(L / 2, 0, L, 5.4, 0, 0.5, OSC, N);
    c.cornisa(0, L, 5.2, G2, { alto: 0.6, sale: 0.8, o: N });
    c.cornisa(0, L, 16.6, G2, { alto: 0.6, sale: 0.5, o: N });
    c.cornisa(0, L, 18.2, G2, { alto: 1.3, sale: 1.1, o: N });
    const pab = c.z < -30 && Math.abs(c.giro) < 1,
      n = Math.max(1, pab ? 3 : Math.round(L / (o.fino ? 5 : 8)));
    c.fila(pab ? 2 : 0, pab ? L - 2 : L, n, (u) => {
      o.det(() => c.ventana(u, 1.7, 2, 2.2, { d: 0.5 }));
      c.ventana(u, 6.5, 1.9, 4, { marco: G2, vidrio: 0x5e3a30, dintel: 0.4 });
      o.det(() => c.perfil([[u - 1.6, 11.1], [u + 1.6, 11.1], [u, 12]], 0, 0.4, G2, N));
      o.det(() => c.ventana(u, 12.9, 1.7, 2.3, { marco: G2 }));
    });
    if (o.fino)
      for (let i = 0; i <= n; i++) {
        const u = pab ? 2 + (i * (L - 4)) / n : (i * L) / n;
        // Los pabellones llevan media columna; el resto, pilastras.
        if (pab) o.columna(...((p) => [p[0], 5.8, p[1]])(c.p(u, 0.35)), 0.68, 10.8, G2, { foco: 0.8 });
        else c.caja(u, 5.8, 0.95, 10.8, 0, 0.4, G2, N);
      }
    yield;
  }
  // Pabellones de las puntas: un piso más, crestería y las figuras aladas.
  for (const [x, z, w, d] of [[-45.4, -33.8, 16.2, 21], [43, -34.5, 17.2, 23.6], [-39.5, 31, 24, 17.6], [40.2, 31, 24, 18]]) {
    o.caja(x, 19.4, z, w, 5.6, d, G, N);
    for (const g of [0, 90, 180, 270]) {
      const a = g % 180 ? d : w,
        b = g % 180 ? w : d,
        c0 = o.cara(x, z, g),
        c = o.cara(...c0.p(-a / 2, b / 2), g);
      if (o.fino || z < 0) c.cornisa(0, a, 24.4, G2, { alto: 1.1, sale: 0.9, o: N });
      if (o.fino || z < 0) c.fila(1.6, a - 1.6, 3, (u) => c.ventana(u, 20.6, 2.6, 2.4, { marco: G2 }));
      o.det(() => {
        for (let i = 0; i <= 3; i++) c.caja(1.6 + (i * (a - 3.2)) / 3, 19.9, 0.9, 4.4, 0, 0.35, G2, N);
        c.fila(0, a, Math.round(a / 1.1), (u) => c.perfil([[u - 0.42, 26.3], [u + 0.42, 26.3], [u, 27.1]], -0.6, 0.25, G2));
      });
    }
    if (o.fino || z < 0) o.caja(x, 25.3, z, w - 1.4, 1.1, d - 1.4, G, N);
    if (z < 0)
      for (const q of [-1, 0, 1]) {
        const X = x + q * (w / 2 - 1.2),
          Z = z - d / 2 + 1.2;
        o.figura(X, 26.4, Z, q ? 2.2 : 3.6, BRONCE);
        o.det(() => {
          for (const s of [-1, 1]) o.barra([X + s * 0.2, 28 + (q ? 0 : 1), Z], [X + s * 1.6, 28.7 + (q ? 0 : 1.3), Z + 0.4], 0.35, BRONCE);
        });
      }
    yield;
  }
  // Frente: columnata suelta delante de la galería, y al medio el pórtico con frontón.
  const f = o.cara(0, -34, 0);
  f.placa(m, 5.4, 70, 11.4, 0.04, 0x8f897d);
  for (const [a, b, n] of [[-37, -14.4, 5], [11.2, 34, 5]]) {
    const u = (a + b) / 2,
      w = b - a;
    f.caja(u, 0, w, 5.6, 0, 3, OSC, N);
    f.cornisa(a, b, 5.2, G2, { alto: 0.6, sale: 3.3, o: N });
    f.caja(u, 16.6, w, 1.7, 0, 3, G, N);
    f.cornisa(a, b, 18.2, G2, { alto: 1.3, sale: 4, o: N });
    o.det(() => f.balaustrada(a, b, 5.8, G2, { d: 2.9, alto: 1, tupida: 0.6 }));
    f.fila(a, b, n, (q, i) => {
      f.ventana(q, 6.3, 2, 4.6, { d: 0.06, marco: G2, vidrio: 0x5e3a30, dintel: 0.4 });
      o.det(() => f.ventana(q, 12.6, 1.8, 2.4, { d: 0.06, marco: G2 }));
      o.det(() => f.ventana(q, 1.8, 2, 2.2, { d: 3 }));
      if (i) o.columna(a + (i * w) / n, 5.8, -36.4, 0.68, 10.8, G2, { foco: 0.8 });
    });
    for (const q of [a + 0.7, b - 0.7]) o.columna(q, 5.8, -36.4, 0.68, 10.8, G2, { foco: 0.8 });
    // Ático retirado, con ventanas chicas.
    f.caja(u, 19.4, w, 4, -4, 3, G, N);
    f.cornisa(a, b, 23, G2, { alto: 0.5, sale: -0.6 + 0.9, o: N });
    f.fila(a, b, n, (q) => f.ventana(q, 20.4, 2.4, 1.7, { d: -1 }));
    yield;
  }
  const w = 25;
  o.caja(m, 0, -38, w, 5.8, 8.6, OSC, N);
  // Escalinata y rampas de los coches.
  for (let i = 0; i < 6; i += o.fino ? 1 : 2) o.caja(m, 0, -42.6 - i * 0.75, w - 6, 5.6 - i * 0.93, 1.5, G2);
  o.det(() => {
    for (const s of [-1, 1]) {
      const c = o.cara(m, -42.3, 0);
      c.perfil([[s * 9.5, 0], [s * 30, 0], [s * 30, 0.2], [s * 9.5, 4.8]], 0.6, 0.7, G2);
      c.perfil([[s * 9.5, 0], [s * 30, 0], [s * 30, 0.2], [s * 9.5, 4.8]], 3.4, 0.7, G2);
      o.torno(m + s * 10.6, 0, -46.6, [[1.4, 0], [1.4, 3], [1, 3.3], [1, 4.4], [0, 4.5]], G2, 8);
      o.figura(m + s * 10.6, 4.4, -46.6, 3, G2);
    }
  });
  o.caja(m, 5.8, -35.5, w, 10.8, 3, 0x8f897d, N);
  for (const u of [-7.6, 0, 7.6]) f.ventana(m + u, 5.8, 2.8, 7, { d: 3.1, marco: G2, vidrio: 0x4a2f26, dintel: 0.5 });
  for (let i = 0; i < 6; i++) o.columna(m - 11.2 + i * 4.48, 5.8, -41.2, 0.78, 10.8, G2, { lados: 12, foco: 0.9 });
  for (const s of [-1, 1]) o.columna(m + s * 11.2, 5.8, -38, 0.78, 10.8, G2, { lados: 12, foco: 0.9 });
  o.caja(m, 16.6, -37.6, w, 2.4, 9, G, N);
  const p = o.cara(m, -42.1, 0);
  p.fronton(0, 19, 27.4, 5.2, -9, 9.8, G2, { timpano: 0xb9b3a6, borde: 0.9, o: N });
  o.det(() => {
    for (let i = -4; i <= 4; i++) p.caja(i * 1.9, 19.3, 0.9, 3.2 * (1 - Math.abs(i) / 6.5), 0.1, 0.4, G2, N);
    for (const u of [-12.4, 0, 12.4]) o.figura(m + u, u ? 19.8 : 24.2, -41.8, 2, G2);
  });
  yield;
  // Cuerpo de la cuadriga y base de la cúpula.
  o.caja(m, 19, -28.5, 27, 7.6, 12, G, N);
  o.cara(m, -34.5, 0).cornisa(-13.5, 13.5, 25.6, G2, { alto: 1.2, sale: 0.9, o: N });
  o.caja(m, 26.6, -29.5, 13, 3.4, 8, G2, N);
  if (o.fino)
    for (let i = 0; i < 4; i++) {
      const X = m - 2.7 + i * 1.8,
        Z = -32.6 - (i % 3 ? 0.7 : 0);
      o.caja(X, 31.3, Z, 0.8, 1.1, 2.4, BRONCE);
      o.barra([X, 32, Z - 1], [X, 33.6, Z - 1.6], 0.6, BRONCE);
      o.barra([X, 33.6, Z - 1.4], [X, 33.2, Z - 2.3], 0.4, BRONCE);
      for (const a of [-0.9, 0.9]) o.barra([X, 31.4, Z + a], [X, 30, Z + a * (a < 0 ? 1.7 : 1)], 0.28, BRONCE);
    }
  else o.caja(m, 30, -33, 6.6, 3.2, 3.4, BRONCE);
  o.caja(m, 30, -29.4, 2, 1.6, 2, BRONCE);
  o.figura(m, 31.2, -29.4, 4, BRONCE);
  o.bandera(m + 8.4, 26.6, -31, 11, 3.6);
  const z = -7;
  o.caja(m, 19.4, z, 27, 8.6, 27, G, N);
  for (const g of [0, 90, 180, 270]) {
    const c = o.cara(m, z, g),
      e = o.cara(...c.p(-13.5, 13.5), g);
    e.cornisa(0, 27, 27, G2, { alto: 1, sale: 0.8, o: N });
  }
  o.torno(m, 28, z, o.fino ? [[12.6, 0], [12.4, 3], [11.8, 3.3], [11.8, 5.5], [10.6, 5.7]] : [[12.4, 0], [11.8, 5.6], [9, 5.7]], G, 16, N);
  yield;
  // Tambor con columnas, cornisa y anillo de ventanas.
  o.torno(m, 33.6, z, [[9, 0], [9, 12.6]], 0x8f897d, o.fino ? 24 : 16, N);
  o.torno(m, 44.2, z, o.fino ? [[9.2, 0], [10.7, 0.1], [10.7, 0.9], [11.4, 1.5], [11.4, 2], [9.6, 2.2], [9.6, 6.6], [10.3, 7.2], [10.3, 7.7], [9.7, 7.9]] : [[11.2, 0], [11.2, 2], [9.8, 2.2], [9.8, 7.9]], G2, 24, N);
  const K = 24;
  for (let i = 0; i < K; i++) {
    const c = o.cara(m, z, (i * 360) / K);
    if (o.fino || i % 3 === 0) o.columna(...((q) => [q[0], 33.6, q[1]])(c.p(0, 10.1)), 0.5, 10.7, G2, { lados: 6, foco: 0.9, capitel: false });
    const d = o.cara(m, z, ((i + 0.5) * 360) / K);
    o.det(() => {
      d.ventana(0, 35, 1.2, 6.6, { d: 8.95 });
      d.ventana(0, 47.6, 1, 1.9, { d: 9.55, arco: true });
    });
    if (i % 6 === 3) d.perfil([[-3.4, 46], [3.4, 46], [0, 48]], 9.4, 1.6, G2, N);
  }
  yield;
  // Cúpula de cobre verde con sus nervios, linterna y aguja.
  const perfil = [[9.4, 0], [9.35, 3], [8.9, 6.5], [8, 10], [6.6, 13.4], [4.7, 16.6], [2.9, 18.8], [2.2, 19.4]].filter((_, i) => o.fino || i !== 1);
  o.torno(m, 52, z, perfil, COBRE, 24, N);
  o.det(() => {
    for (let i = 0; i < 16; i++) {
      const c = o.cara(m, z, i * 22.5);
      for (let j = 0; j < perfil.length - 2; j++) {
        const [a, b] = [perfil[j], perfil[j + 1]],
          [x0, z0] = c.p(0, a[0] + 0.05),
          [x1, z1] = c.p(0, b[0] + 0.05);
        o.barra([x0, 52 + a[1], z0], [x1, 52 + b[1], z1], 0.42, COBRE2, N);
      }
    }
    for (let i = 0; i < 16; i++) o.cara(m, z, (i + 0.5) * 22.5).chapa(circulo(0, 53.6, 0.55, 8), 9.5, 0x3f5a4e);
  });
  o.torno(m, 71.2, z, [[2.7, 0], [2.7, 0.7], [1.7, 0.9], [1.5, 4], [2.1, 4.4], [1.9, 5], [0.8, 6.4], [0.35, 8.4], [0.4, 9], [0.1, 10.4], [0, 18.8]].filter((_, i) => o.fino || i % 2 === 0), COBRE, 10, N);
  yield;
  // Reja del frente, con sus pilares y faroles.
  o.det(() => {
    const r = o.cara(0, -51.5, 0);
    r.caja(m, 0, 104, 0.5, 0, 0.4, OSC);
    r.caja(m, 2.7, 104, 0.08, 0.15, 0.08, 0x15171a);
    r.fila(-53.6, 50.4, 208, (u) => r.placa(u, 0.5, 0.06, 2.5, 0.2, 0x15171a));
    for (let i = 0; i <= 13; i++) {
      r.caja(-53.6 + i * 8, 0, 0.5, 3.3, -0.05, 0.5, 0x15171a);
      if (i % 2) r.geo(esfera(0.28).translate(-53.6 + i * 8, 3.6, -0.2), 0xfff3d8, { mat: "luz", foco: 1 });
    }
  });
}

export function* colon(o) {
  const A = 0xc0a37c,
    A2 = 0xceb591,
    OSC = 0xa58a66,
    TECHO = 0x8d857c,
    N = { foco: 0.75 },
    PERS = 0xe6dfd0;
  // Planta: el cuerpo ancho hacia Cerrito y el frente, más angosto, hacia Libertad (-z).
  const ancho = [[-30, -21], [28.8, -21], [28.2, 54.6], [25, 57], [-28, 57], [-31, 54.6]],
    frente = [[-23.8, -51.6], [23.5, -51.6], [23.8, -21], [-23.8, -21]];
  o.l.prisma(ancho, 0, 21.4, A, N);
  o.l.prisma(frente, 0, 21.4, A, N);
  const piso = (c, L, n, { balcon = 3 } = {}) => {
    c.caja(L / 2, 0, L, 1.2, 0, 0.35, OSC, N);
    c.cornisa(0, L, 7.7, A2, { alto: 0.8, sale: 0.7, o: N });
    c.cornisa(0, L, 16.9, A2, { alto: 1.2, sale: 1.1, o: N });
    c.cornisa(0, L, 21.2, A2, { alto: 0.9, sale: 0.8, o: N });
    o.det(() => {
      for (const y of [2.6, 4, 5.4, 6.7]) c.caja(L / 2, y, L, 0.1, 0, 0.06, OSC, N);
      c.fila(0, L, Math.round(L / 1.3), (u) => c.caja(u, 17.2, 0.4, 0.5, 0, 0.75, A2, N));
    });
    c.fila(0, L, n, (u, i) => {
      c.ventana(u, 1.2, 1.7, 3.8, { marco: A2, vidrio: 0x6b7175, hoja: PERS });
      c.ventana(u, 5.9, 1.4, 1.1, { marco: A2 });
      c.ventana(u, 9.2, 1.7, 4.2, { arco: i % balcon === 1, marco: A2, hoja: PERS, dintel: i % balcon === 1 ? 0 : 0.4 });
      o.det(() => {
        if (i % balcon === 1) {
          c.caja(u, 8.4, 3.4, 0.3, 0, 1.3, A2, N);
          c.balaustrada(u - 1.6, u + 1.6, 8.7, A2, { d: 1.15, alto: 0.9, paso: 3.2, tupida: 0.5 });
          c.chapa(circulo(u, 15.3, 0.6, 10), 0.08, OSC);
        }
        for (const s of [-1, 1]) c.ventana(u + s * 0.6, 18.7, 0.7, 1.5, { marco: A2 });
      });
      if (!o.fino) c.placa(u, 18.7, 2, 1.5, 0.12, 0x4a4a4c);
    });
    if (o.fino) for (let i = 0; i <= n; i++) c.caja((i * L) / n, 8.5, 0.75, 8.4, 0, 0.35, A2, N);
  };
  const lados = [];
  for (const q of [ancho, frente]) o.caras(q, (c, L) => lados.push([c, L]));
  for (const [c, L] of lados) {
    if (L < 6 || (Math.abs(c.giro) < 1 && c.z < -40) || (Math.abs(c.giro) > 175 && c.z < 0)) continue; // el frente y la junta
    if (Math.abs(c.giro) < 1) {
      for (const u of [3, L - 3]) c.ventana(u, 9.2, 1.7, 4.2, { marco: A2 });
      continue;
    }
    piso(c, L, Math.round(L / (o.fino ? 5.2 : 6.6)));
    yield;
  }
  // Marquesinas sobre Tucumán y Cerrito.
  const marquesina = (c, u, w) => {
    c.caja(u, 5.2, w, 0.35, 0, 4.4, 0x2d4a44);
    c.perfil([[u - w / 2, 5.5], [u + w / 2, 5.5], [u + w / 2 - 1.5, 7], [u - w / 2 + 1.5, 7]], 0.2, 3.2, 0x4f8f86, { mat: "vidrio", foco: 0.35 });
    o.det(() => {
      for (let i = 0; i <= 8; i++) c.caja(u - w / 2 + (i * w) / 8, 5.45, 0.09, 0.4, 0, 4.45, 0x1f3430);
      for (const s of [-1, 1]) for (const e of [0, 1]) o.columna(...((q) => [q[0], 0, q[1]])(c.p(u + s * (w / 2 - 0.4 - e * 2.4), 4.1)), 0.14, 5.2, 0x1f3430, { lados: 6, capitel: false });
    });
  };
  marquesina(o.cara(28.5, 18, 90), 0, 12);
  marquesina(o.cara(-1.5, 57, 180), 0, 14);
  yield;
  // Frente de Libertad: pórtico de carruajes, tres vanos con columnas y pabellones con frontón.
  const f = o.cara(0, -51.6, 0);
  f.caja(0, 0, 47.4, 1.2, 0, 0.35, OSC, N);
  f.caja(0, 0, 15.6, 7.8, 0, 2, A, N);
  f.cornisa(-23.8, 23.5, 7.7, A2, { alto: 0.8, sale: 0.8, o: N });
  f.cornisa(-7.8, 7.8, 7.7, A2, { alto: 0.8, sale: 2.6, o: N });
  marquesina(o.cara(0, -53.6, 0), 0, 15.6);
  f.fila(-6.9, 6.9, 5, (u) => f.ventana(u, 0.4, 1.8, 4.6, { d: 2, marco: A2, vidrio: 0x3a2c22 }));
  f.cornisa(-23.8, 23.5, 16.9, A2, { alto: 1.3, sale: 1.5, o: N });
  f.cornisa(-23.8, 23.5, 21.2, A2, { alto: 0.9, sale: 1.1, o: N });
  o.det(() => {
    for (const y of [2.6, 4, 5.4, 6.7]) f.caja(0, y, 47.3, 0.1, 0, 0.06, OSC, N);
    f.fila(-23.6, 23.4, 36, (u) => f.caja(u, 17.3, 0.4, 0.5, 0, 1, A2, N));
    f.balaustrada(-7.8, 7.8, 8.5, A2, { d: 2.3, alto: 1, tupida: 0.5 });
    f.fila(-15.5, 15.5, 5, (u) => f.placa(u, 18.6, 3.4, 1.9, 0.08, OSC));
    f.fila(-23.4, 23.1, 12, (u) => o.torno(u, 22.1, -51.4, [[0.3, 0], [0.18, 0.4], [0.42, 0.9], [0.2, 1.3], [0, 1.5]], A2, 6));
  });
  f.fila(-7.6, 7.6, 3, (u) => f.ventana(u, 9.1, 2.3, 5.8, { arco: true, marco: A2, hoja: PERS }));
  for (const u of [-7.6, -2.95, -2.1, 2.1, 2.95, 7.6]) o.columna(u, 8.5, -52.4, 0.42, 8.3, A2, { lados: 8, foco: 0.8 });
  f.caja(0, 16, 16.6, 1, 0, 1.4, A2, N);
  for (const s of [-1, 1]) {
    const u = s * 18.6;
    f.caja(u, 0, 9.6, 21.3, 0, 0.7, A, N);
    f.ventana(u, 1, 2.2, 5, { d: 0.7, marco: A2, vidrio: 0x6b7175, hoja: PERS });
    f.ventana(u, 9.1, 2.5, 6, { d: 0.7, arco: true, marco: A2, hoja: PERS });
    f.cornisa(u - 4.8, u + 4.8, 7.7, A2, { alto: 0.8, sale: 1.7, o: N });
    f.cornisa(u - 4.8, u + 4.8, 16.9, A2, { alto: 1.2, sale: 2.2, o: N });
    f.cornisa(u - 4.8, u + 4.8, 21.2, A2, { alto: 0.9, sale: 1.7, o: N });
    f.fronton(u, 18.3, 9, 2.1, 0.5, 1.4, A2, { borde: 0.35, o: N });
    for (const q of [-3.4, -2.2, 2.2, 3.4]) o.columna(u + q, 8.5, -52.9, 0.4, 8.3, A2, { lados: 8, foco: 0.8 });
    o.det(() => f.balaustrada(u - 2, u + 2, 8.5, A2, { d: 1.9, alto: 0.95, tupida: 0.5 }));
    f.ventana(s * 11.2, 1.2, 1.7, 4, { marco: A2, vidrio: 0x6b7175, hoja: PERS });
    f.ventana(s * 11.2, 9.1, 2.1, 5.4, { arco: true, marco: A2, hoja: PERS });
  }
  yield;
  // Techos: el del frente, y atrás la gran caja de sala y escena, con sus dos frontones.
  o.caja(0, 21.4, -36.5, 27.6, 2.6, 26, A, N);
  o.cara(0, -49.5, 0).fronton(0, 24, 29, 6, -26, 26.9, A2, { timpano: A, borde: 0.8, o: N });
  o.cara(0, -49.5, 0).ventana(0, 24.8, 3.4, 3.2, { d: 0.45, arco: true, marco: A2 });
  for (const [x, y] of [[0, 29.8], [-13.6, 24.2], [13.6, 24.2]]) o.caja(x, y, -49.4, 1.5, 1.7, 1.5, A2, N);
  o.caja(-1, 21.4, 18, 47, 3.2, 72, A, N);
  o.caja(-1, 24.6, 17, 36, 4.2, 67, A, N);
  o.dosAguas(-1, 28.8, 17, 36.8, 8, 65.6, TECHO);
  for (const [g, z] of [[0, -16.5], [180, 50.5]]) {
    const c = o.cara(-1, z, g);
    c.fronton(0, 28.8, 38, 8.4, -0.6, 1.5, A2, { timpano: A, borde: 1, o: N });
    c.ventana(0, 29.8, 5, 4.4, { d: 0.45, arco: true, marco: A2 });
    c.cornisa(-18, 18, 27.8, A2, { alto: 0.9, sale: 0.8, o: N });
    for (const u of [-17.8, 0, 17.8]) c.caja(u, u ? 29.2 : 36.8, 2, 2.2, -1, 2, A2, N);
    c.fila(-15, 15, 7, (u) => c.ventana(u, 25.3, 2.2, 1.7, { marco: A2 }));
  }
  for (const g of [90, 270]) {
    const c0 = o.cara(-1, 17, g),
      c = o.cara(...c0.p(-33.5, 18), g);
    c.cornisa(0, 67, 27.8, A2, { alto: 0.9, sale: 0.8, o: N });
    c.fila(1, 66, 15, (u) => c.ventana(u, 25.3, 1.8, 1.7, { marco: A2 }));
    const e = o.cara(...c0.p(-35, 23.5), g);
    e.cornisa(0, 71, 24, A2, { alto: 0.7, sale: 0.6, o: N });
    o.det(() => e.fila(0, 71, 24, (u) => o.torno(...((q) => [q[0], 24.7, q[1]])(e.p(u, -0.3)), [[0.3, 0], [0.18, 0.4], [0.42, 0.9], [0, 1.4]], A2, 5)));
  }
  o.bandera(0, 31, -49.4, 7, 3);
}

export function* torre(o) {
  const L = 0x9c5e4c,
    P = 0xd9d2c2,
    P2 = 0xe6e0d2,
    COBRE = 0x7fae97,
    N = { foco: 0.85 };
  // Terraza con escalinatas, baranda y canteros.
  o.l.prisma([[-13, -9], [-9, -13], [9, -13], [13, -9], [13, 9], [9, 13], [-9, 13], [-13, 9]], 0, 0.9, 0xb7ae9d);
  for (let i = 0; i < 4; i++)
    for (const g of [0, 180]) {
      const c = o.cara(0, 0, g);
      c.caja(0, 0, 6, 0.9 - i * 0.22, 13, 0.5 + i * 0.5, P);
    }
  o.det(() => {
    for (const g of [0, 90, 180, 270]) {
      const c = o.cara(0, 0, g);
      for (const s of [-1, 1]) {
        if (g % 180 === 0) c.balaustrada(Math.min(s * 3.4, s * 8.9), Math.max(s * 3.4, s * 8.9), 0.9, P, { d: 12.6, alto: 0.9, tupida: 0.55 });
        for (const e of [0, 1]) o.l.malla(esfera(1), 0x3f5c2c, { ...((q) => ({ x: q[0], z: q[1] }))(c.p(s * (6.2 + e * 2), 9.6 - e * 1.4)), y: 1.4, escala: 1.25 - e * 0.25 });
      }
      if (g % 180) c.balaustrada(-8.9, 8.9, 0.9, P, { d: 12.6, alto: 0.9, tupida: 0.55 });
    }
  });
  yield;
  // Basamento de piedra con los escudos y las columnas de cada cara.
  o.caja(0, 0.9, 0, 11.4, 1.6, 11.4, P, N);
  o.caja(0, 2.5, 0, 10, 11, 10, P, N);
  o.caja(0, 13.5, 0, 9, 22.6, 9, L, N);
  for (let g = 0; g < 360; g += 90) {
    const c = o.cara(...o.cara(0, 0, g).p(0, 5), g),
      b = o.cara(...o.cara(0, 0, g).p(0, 4.5), g);
    c.cornisa(-5, 5, 8.3, P2, { alto: 0.6, sale: 0.5, o: N });
    c.cornisa(-5, 5, 12.8, P2, { alto: 0.9, sale: 0.7, o: N });
    c.ventana(0, 1.4, 2.5, 5.2, { d: 0.05, marco: P2, vidrio: 0x3b3a34, arco: g % 180 !== 0 });
    for (const s of [-1, 1]) {
      c.caja(s * 4.1, 2.5, 1.7, 10.4, 0, 0.45, P2, N);
      o.det(() => {
        for (const e of [1.8, 2.75]) o.columna(...((q) => [q[0], 2.5, q[1]])(c.p(s * e, 0.45)), 0.3, 5.7, P2, { lados: 8, foco: 0.9 });
        for (let y = 3.4; y < 12; y += 1.1) c.caja(s * 4.1, y, 1.72, 0.07, 0.42, 0.06, 0xb5ad9c);
      });
    }
    o.det(() => {
      // Escudo entre el león y el unicornio.
      c.perfil([[-0.9, 11.8], [0.9, 11.8], [0.8, 10.2], [0, 9.3], [-0.8, 10.2]], 0, 0.4, P2, N);
      for (const s of [-1, 1]) c.perfil([[s * 1.1, 9.2], [s * 2.5, 9.2], [s * 1.8, 10.6], [s * 1.5, 11.9], [s * 1.05, 11.3]], 0, 0.35, P2, N);
      c.perfil(vano(0, 11.9, 1.6, 1.5).slice(0), 0, 0.35, P2, N);
    });
    // Fuste de ladrillo: ventana con frontis y tres aberturas de piedra; esquinas de piedra arriba.
    b.ventana(0, 15, 1.4, 2.6, { d: 0.3, arco: true, marco: P2 });
    b.caja(0, 13.7, 2.5, 4.6, 0, 0.28, P2, N);
    b.fronton(0, 18.2, 2.9, 1.1, 0, 0.5, P2, { borde: 0.25, o: N });
    for (const y of [21.4, 26, 30.6]) {
      b.ventana(0, y, 1, 1.9, { d: 0.05, marco: P2, hoja: P2 });
      o.det(() => b.caja(0, y - 0.45, 1.9, 0.3, 0, 0.3, P2, N));
    }
    o.det(() => {
      for (const s of [-1, 1]) b.caja(s * 4.1, 13.5, 0.75, 20, 0, 0.12, 0x8a4f3f, N);
    });
    // Mirador con ménsulas y baranda.
    b.cornisa(-4.5, 4.5, 33.6, P2, { alto: 0.6, sale: 0.35, o: N });
    b.cornisa(-4.5, 4.5, 35.4, P2, { alto: 0.9, sale: 1.5, o: N });
    o.det(() => {
      b.fila(-4.4, 4.4, 8, (u) => b.caja(u, 34.4, 0.45, 1.1, 0, 1, P2, N));
      b.balaustrada(-5.6, 5.6, 36.3, P2, { d: 1.35, alto: 1.1, paso: 2.8, tupida: 0.5 });
    });
    yield;
  }
  o.caja(0, 36.1, 0, 12, 0.25, 12, P);
  // Cuerpo del reloj.
  o.caja(0, 36.3, 0, 7.9, 10.2, 7.9, P, N);
  for (let g = 0; g < 360; g += 90) {
    const c = o.cara(...o.cara(0, 0, g).p(0, 3.95), g);
    c.ventana(0, 36.4, 1.3, 2.6, { marco: P2, arco: true });
    for (const s of [-1, 1]) c.caja(s * 3.3, 36.3, 1.2, 10, 0, 0.35, P2, N);
    c.chapa(circulo(0, 42.5, 2.55, 20), 0.12, P2, N);
    c.chapa(circulo(0, 42.5, 2.2, 20), 0.18, 0x2c3a44);
    c.chapa(circulo(0, 42.5, 1.75, 20), 0.22, 0xf4f0e2, { mat: "luz", foco: 0.8 });
    o.det(() => {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        c.placa(1.95 * Math.sin(a), 42.38 + 1.95 * Math.cos(a), 0.16, 0.26, 0.24, 0xe9dfc0);
      }
      c.placa(0, 42.4, 0.16, 1.5, 0.27, 0x1b2228);
      c.placa(0.5, 42.42, 1.05, 0.17, 0.27, 0x1b2228);
    });
    c.cornisa(-3.95, 3.95, 45.9, P2, { alto: 0.9, sale: 0.8, o: N });
    c.perfil([...vano(0, 46.8, 3, 1.5, 8).slice(2)], -0.5, 0.6, P2, N);
    for (const s of [-1, 1]) o.torno(...((q) => [q[0], 46.8, q[1]])(c.p(s * 3.5, -0.45)), [[0.5, 0], [0.5, 0.7], [0.25, 1], [0.42, 1.6], [0, 2.4]], P2, 6, N);
    yield;
  }
  // Templete octogonal, cúpula de cobre, linterna y la veleta con la fragata.
  o.caja(0, 46.8, 0, 6.6, 0.7, 6.6, P, N);
  o.torno(0, 47.4, 0, [[2.3, 0], [2.3, 5.4]], 0x5a5850, 8);
  for (let i = 0; i < 8; i++) {
    const c = o.cara(0, 0, i * 45);
    c.perfil([[-1.2, 47.4], [1.2, 47.4], [1.2, 52.4], [-1.2, 52.4]], 2.5, 0.4, P2, N, o.fino ? [vano(0, 47.9, 1.3, 3.7, 6)] : []);
    if (!o.fino) c.placa(0, 47.9, 1.3, 3.4, 3.02, 0x4a4a4c);
  }
  o.torno(0, 52.2, 0, [[2.9, 0], [3.5, 0.3], [3.5, 0.8], [3.1, 0.9]], P2, 8, N);
  o.torno(0, 53, 0, [[3.1, 0], [2.95, 1.2], [2.4, 2.5], [1.5, 3.5], [0.9, 3.9], [0.9, 5.3], [1.15, 5.5], [0.7, 6.3], [0.15, 6.9], [0.1, 8], [0, 8.1]], COBRE, 12, N);
  o.barra([0, 60.8, 0], [0, 63.6, 0], 0.12, 0x3b3b38);
  o.det(() => {
    const c = o.cara(0, 0, 25);
    c.perfil([[-0.8, 62.2], [0.7, 62.2], [1, 62.6], [-1, 62.6]], -0.05, 0.1, 0x3b3b38);
    for (const u of [-0.5, 0.1, 0.6]) c.perfil([[u - 0.25, 62.7], [u + 0.2, 62.7], [u + 0.1, 63.6], [u - 0.15, 63.6]], -0.03, 0.06, 0x3b3b38);
  });
}
