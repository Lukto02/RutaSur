// Alrededor de la Plaza de Mayo: Casa Rosada, Cabildo, Pirámide y Catedral. Plantas y rumbos de OpenStreetMap; las alturas
// que OSM no trae salen de proporciones medidas sobre fotos de Commons.
import { anillo, vano } from "./caba-centro-piezas.js";

export function* casaRosada(o) {
  const P = 0xcf807a,
    P2 = 0xdc9a8e,
    OSC = 0xa9655c,
    TECHO = 0x8b9788,
    F = 0.75,
    k = { foco: F };
  const planta = [[-51, -40.6], [41.7, -40.6], [41.7, -33], [48.3, -33], [48.3, 32.7], [40.4, 32.7], [40.4, 39.8], [-54, 39.8], [-53.3, -25.3], [-51, -25.3]];
  o.l.prisma(planta, 0, 17.4, P, k);
  // Costados y contrafrente (Paseo Colón): tres pisos de ventanas entre pilastras, cornisas y techo de chapa.
  o.l.prisma([[-49, -30], [44, -30], [44, 34], [-49, 34]], 17.4, 0.25, 0x99938a);
  const lados = [];
  o.caras(planta, (c, L) => lados.push([c, L]));
  for (const [c, L] of lados) {
    if (Math.abs(c.giro) < 1 && L > 50) continue; // el frente, aparte
    c.cornisa(0, L, 17.2, P2, { alto: 1.1, sale: 0.8, o: k });
    c.caja(L / 2, 5.4, L, 0.5, 0, 0.3, P2, k);
    c.caja(L / 2, 0, L, 1, 0, 0.25, OSC, k);
    o.det(() => c.balaustrada(0, L, 18.3, P2, { tupida: 0 }));
    const n = Math.max(1, Math.round(L / (o.fino ? 4.3 : 6.5)));
    c.fila(0, L, n, (u) => {
      c.ventana(u, 1.4, 1.5, 3, { marco: P2 });
      c.ventana(u, 6.8, 1.7, 4.2, { arco: true, marco: P2, alfeizar: 0.3 });
      c.ventana(u, 12.9, 1.5, 2.9, { marco: P2, dintel: 0.3 });
    });
    if (o.fino && L > 20) for (let i = 0; i <= n; i += 2) c.caja((i * L) / n, 0, 0.7, 17.2, 0, 0.28, P2, k);
    yield;
  }
  o.tronco(-46, 18.3, 6, 12, 60, 6, 54, 3, TECHO);
  o.tronco(40, 18.3, 0, 12, 60, 6, 54, 3, TECHO);
  o.tronco(-4, 18.3, 34, 74, 10, 68, 5, 3, TECHO);
  // La entrada de Rivadavia y el pabellón del medio del lado del río.
  o.caja(51.3, 0, 0, 6, 9, 19, P2, k);
  o.caja(-4, 0, 30, 26, 23, 21.2, P, k);
  const r = o.cara(9, 40.6, 180);
  r.cornisa(0, 26, 22.4, P2, { o: k });
  r.fila(0, 26, 5, (u) => {
    r.ventana(u, 1.2, 2.2, 5, { arco: true, marco: P2 });
    r.ventana(u, 8, 2.2, 5.4, { arco: true, marco: P2 });
    r.ventana(u, 16, 2.2, 4.4, { arco: true, marco: P2 });
  });
  yield;
  // Frente a la plaza. El arco grande queda en u = -4.7.
  const f = o.cara(0, -40.6, 0),
    m = -4.7;
  for (const s of [-1, 1]) {
    const p = m + s * 39.6, // pabellón de la punta
      a = m + s * 16.5,
      b = m + s * 32.9,
      u0 = Math.min(a, b),
      u1 = Math.max(a, b),
      w = u1 - u0,
      um = (u0 + u1) / 2;
    // Ala: planta baja con ventanas de a pares, galería de arcos arriba y techo de chapa con buhardas.
    f.arcada(u0, u1, 8.1, 7, 5, 2.3, 5, P, { d: 0, e: 0.8, pie: 0.7, fondo: 0x6e3f3a, marco: P2, o: k });
    f.caja(um, 0, w, 8.1, 0, 0.8, P, k);
    f.caja(um, 0, w, 1.1, 0.8, 0.2, OSC, k);
    f.fila(u0, u1, 3, (u) => [-0.95, 0.95].forEach((q) => f.ventana(u + q, 1.9, 1.35, 3.6, { d: 0.8, marco: P2 })));
    f.cornisa(u0, u1, 7.5, P2, { sale: 1.3, alto: 0.7, o: k });
    o.det(() => f.balaustrada(u0, u1, 8.2, P2, { d: 1, alto: 0.95, tupida: 0.5 }));
    f.caja(um, 15.1, w, 2.3, 0, 0.8, P, k);
    f.cornisa(u0, u1, 16.6, P2, { sale: 1.5, alto: 1, o: k });
    o.tronco(um, 17.6, -34, w, 12, w, 5, 4, TECHO);
    o.det(() => f.fila(u0, u1, 3, (u) => (f.caja(u, 18.4, 1.3, 1.7, -2.6, 1.6, P2), f.placa(u, 18.6, 0.8, 1.1, -0.95, 0x2b333a))));
    yield;
    // Pabellón: tres arcos por piso, frontón con ojo de buey y techo abovedado.
    const W = 13.3,
      p0 = p - W / 2,
      p1 = p + W / 2;
    f.caja(p, 0, W, 19, -2, 3.2, P, k);
    f.caja(p, 0, W + 0.3, 1.2, -2, 3.4, OSC, k);
    f.fila(p0 + 1.2, p1 - 1.2, 3, (u) => {
      f.ventana(u, 1, 2.2, 5.3, { arco: true, d: 1.2, marco: P2 });
      f.ventana(u, 9, 2.1, 4.6, { arco: true, d: 1.2, marco: P2, hoja: 0xd8cfc4 });
    });
    f.cornisa(p0, p1, 7.4, P2, { sale: 2, alto: 0.8, o: k });
    f.cornisa(p0, p1, 14.9, P2, { sale: 1.8, alto: 0.6, o: k });
    f.cornisa(p0, p1, 18.2, P2, { sale: 2.1, alto: 1.1, o: k });
    o.det(() => {
      f.balaustrada(p0, p1, 8.2, P2, { d: 1.7, alto: 0.95, tupida: 0.5 });
      for (const q of [p0 + 0.6, p0 + 4.4, p1 - 4.4, p1 - 0.6]) f.caja(q, 8.2, 0.8, 10, 1.2, 0.3, P2, k);
    });
    f.fronton(p, 19.6, 8, 2.8, 0, 1.4, P2, { o: k, borde: 0.4 });
    f.chapa(vano(p, 20, 1.3, 1.3), 1.5, 0x4a3330);
    o.torno(p, 19.2, -34.2, [[9.3, 0], [9, 1.6], [7.8, 4], [5.4, 6], [2.4, 7], [2.2, 7.3], [2.2, 8], [0, 8.1]], TECHO, 4, { giro: 45, lados: 4 });
    yield;
  }
  // Cuerpo del medio.
  o.caja(m, 0, -28, 33, 24, 25, P, k);
  const R = 3.4;
  f.perfil([[m - 16.5, 0], [m + 16.5, 0], [m + 16.5, 16.3], [m - 16.5, 16.3]], 0, 2.2, P, k, [vano(m, 0.01, R * 2, 12.6, o.fino ? 14 : 4)]);
  f.placa(m, 0, R * 2 + 0.4, 13, 0.06, 0x35211f);
  o.det(() => {
    f.perfil([...vano(m, 9.2, R * 2 + 1.8, R + 0.9, 14).slice(2), ...vano(m, 9.2, R * 2, R, 14).slice(2).reverse()], 2.2, 0.4, P2, k);
    for (const q of [-1, 1]) for (const e of [4.4, 5.7]) for (const [y, h] of [[1.2, 6.4], [8.6, 6.6]]) o.columna(m + q * e, y, -43.2, 0.42, h, P2, { foco: F, lados: 8 });
    for (let i = -3; i <= 3; i++) f.placa(m + i * 0.95, 0, 0.1, 12, 0.3, 0x15110f);
    f.placa(m, 8.2, R * 2, 0.25, 0.3, 0x15110f);
  });
  f.caja(m, 0, 33.2, 1.2, 0, 2.4, OSC, k);
  o.det(() => f.placa(m, 0, R * 2, 1.21, 2.42, 0x35211f));
  for (const s of [-1, 1])
    f.fila(Math.min(m + s * 6.6, m + s * 16.2), Math.max(m + s * 6.6, m + s * 16.2), 3, (u, i) => {
      const grande = i === 1;
      f.ventana(u, 1.8, grande ? 2 : 1.4, 4.6, { arco: grande, d: 2.2, marco: P2 });
      f.ventana(u, 9.3, grande ? 2.2 : 1.4, 4.6, { arco: grande, d: 2.2, marco: P2, hoja: 0xd8cfc4, dintel: grande ? 0 : 0.35 });
      o.det(() => f.balaustrada(u - 1.4, u + 1.4, 8.3, P2, { d: 2.7, paso: 2.8, tupida: 0.45, alto: 0.9 }));
    });
  f.cornisa(m - 16.5, m - 4.2, 7.5, P2, { sale: 2.9, alto: 0.7, o: k });
  f.cornisa(m + 4.2, m + 16.5, 7.5, P2, { sale: 2.9, alto: 0.7, o: k });
  f.cornisa(m - 16.5, m + 16.5, 15.7, P2, { sale: 3.2, alto: 1.1, o: k });
  yield;
  // Galería de arriba: 4 + 5 + 4 arcos con las estatuas en el medio.
  for (const [a, b, n] of [[-15.6, -8.2, 4], [-5.6, 5.6, 5], [8.2, 15.6, 4]]) f.arcada(m + a, m + b, 16.9, 5.4, n, ((b - a) / n) * 0.72, 4.3, P, { d: 1.2, e: 0.8, pie: 0.3, fondo: 0x5a322e, o: k });
  f.caja(m, 16.8, 33, 5.6, 0, 1.2, P, k);
  for (const q of [-15.9, -6.9, 6.9, 15.9]) f.caja(m + q, 16.8, Math.abs(q) > 10 ? 1.4 : 2.7, 5.5, 1.2, 0.9, P, k);
  for (const q of [-6.9, 6.9]) o.figura(m + q, 17, -43.2, 3.6, P2, k);
  f.cornisa(m - 16.5, m + 16.5, 22.2, P2, { sale: 3.2, alto: 1.2, o: k });
  o.det(() => {
    f.balaustrada(m - 16.5, m - 5.5, 23.4, P2, { d: 1.8, tupida: 0.6 });
    f.balaustrada(m + 5.5, m + 16.5, 23.4, P2, { d: 1.8, tupida: 0.6 });
  });
  f.caja(m, 23.4, 33, 1.1, 0, 1.5, P, k);
  // Remate con el reloj.
  f.perfil([[m - 5.6, 23.4], [m + 5.6, 23.4], [m + 4.6, 24.7], [m + 2.6, 25.2], [m + 2.4, 27.2], [m + 1.5, 28.1], [m - 1.5, 28.1], [m - 2.4, 27.2], [m - 2.6, 25.2], [m - 4.6, 24.7]], 1, 1.3, P2, k);
  const disco = (R, y) => Array.from({ length: 14 }, (_, i) => [m + R * Math.cos(i * 0.4488), y + R * Math.sin(i * 0.4488)]);
  f.chapa(disco(1.25, 26), 2.36, OSC);
  f.chapa(disco(1, 26), 2.42, 0xf2ead8, { foco: 1 });
  o.det(() => (f.placa(m, 26, 0.12, 0.75, 2.46, 0x222222), f.placa(m + 0.25, 25.94, 0.5, 0.12, 2.46, 0x222222)));
  o.bandera(m, 27.9, -40.8, 12.5, 4.2);
}

export function* cabildo(o) {
  const B = 0xf2f0ea,
    TEJA = 0xa4553a,
    N = { foco: 0.8 },
    HIERRO = 0x23262a;
  // Cuerpo detrás de las galerías; la galería es una pared calada a 3,2 m.
  o.caja(0, 0, 2.1, 35.2, 12.4, 14.8, B, N);
  o.caja(0, 6.9, -7.1, 35.2, 0.7, 4, B, N);
  o.caja(0, 0, -7.1, 35.4, 0.16, 4, 0x8d8378);
  o.dosAguas(0, 12.4, 0.2, 19.6, 3.2, 36, TEJA, 90);
  const f = o.cara(0, -5.3, 0),
    xs = [-14.2, -8.4, 8.4, 14.2];
  for (const [y, alto, h, w, pie] of [[0, 7.4, 5.9, 3.5, 0], [7.4, 5, 3.9, 3.2, 0]]) {
    for (const s of [-1, 1]) f.arcada(Math.min(s * 5.5, s * 17.6), Math.max(s * 5.5, s * 17.6), y, alto, 2, w, h, B, { d: 3.2, e: 0.7, fondo: null, pie, o: N });
    for (const x of xs) {
      f.placa(x, y + 0.1, 2, h * 0.72, 0.06, 0x3c4a3c);
      f.placa(x, y, 5.5, alto, 0.03, 0xb9b4aa);
    }
  }
  yield;
  // Puntas de la galería.
  for (const g of [90, 270]) {
    const c = o.cara(g === 90 ? 17.1 : -17.1, g === 90 ? -9.2 : -5.3, g);
    for (const [y, alto, h] of [[0, 7.4, 5.9], [7.4, 5, 3.9]]) c.arcada(0, 3.9, y, alto, 1, 2.3, h, B, { d: 0, e: 0.5, fondo: null, o: N });
  }
  const A = o.cara(0, -9.2, 0);
  // Balcón corrido de hierro sobre ménsulas.
  A.caja(0, 7.35, 37.4, 0.22, 0, 1.3, 0x4a3a2e);
  A.caja(0, 8.45, 37.4, 0.07, 1.2, 0.07, HIERRO);
  o.det(() => {
    for (let i = 0; i <= 93; i++) A.placa(-18.6 + i * 0.4, 7.55, 0.05, 0.9, 1.25, HIERRO);
    A.fila(-18.5, 18.5, 18, (u) => A.caja(u, 6.95, 0.2, 0.4, 0, 1.1, 0x4a3a2e));
    A.fila(-17, 17, 4, (u) => (u > 5 || u < -5) && A.caja(u, 4.4, 0.35, 0.6, 0.05, 0.35, HIERRO));
  });
  A.cornisa(-17.6, 17.6, 12.2, B, { alto: 0.6, sale: 0.5, o: N });
  yield;
  // Cuerpo del medio, con el hastial curvo; detrás sube la torre.
  A.perfil([[-5.6, 0], [5.6, 0], [5.6, 14], [-5.6, 14]], -3.9, 4.6, B, N, [vano(0, 0.01, 3.2, 6.2, o.fino ? 10 : 3), vano(0, 7.7, 2.7, 4.2, o.fino ? 10 : 3)]);
  A.placa(0, 0, 3.6, 6.4, -3.6, 0x4b5a48);
  A.placa(0, 7.6, 3.2, 4.5, -3.6, 0x4a4540);
  A.cornisa(-5.6, 5.6, 13.6, B, { alto: 1, sale: 1.3, o: N });
  A.cornisa(-5.6, -1.9, 7.1, B, { alto: 0.4, sale: 0.95, o: N });
  A.cornisa(1.9, 5.6, 7.1, B, { alto: 0.4, sale: 0.95, o: N });
  o.det(() => {
    for (const s of [-1, 1]) for (const u of [2.7, 5]) A.caja(s * u, 0, 0.8, 13.6, 0.7, 0.3, B, N);
  });
  const curva = [[-5.4, 14.6], [5.4, 14.6], [5.2, 15.6], [3.9, 15.8]];
  for (let i = 0; i <= 8; i++) curva.push([3.1 * Math.cos((i * Math.PI) / 8), 15.7 + 2.6 * Math.sin((i * Math.PI) / 8)]);
  curva.push([-3.9, 15.8], [-5.2, 15.6]);
  A.perfil(curva, -2, 2.7, B, N);
  const florero = [[0.45, 0], [0.45, 1], [0.25, 1.1], [0.5, 1.7], [0.42, 2.2], [0.15, 2.5], [0.2, 2.7], [0, 3]];
  for (const s of [-1, 1]) o.torno(s * 4.8, 15.5, -9.3, florero, B, 7, N);
  yield;
  const t = 5.7,
    z = -5.6;
  o.caja(0, 12, z, t, 9, t, B, N);
  o.caja(0, 24.3, z, t, 1.4, t, B, N);
  for (let g = 0; g < 360; g += 90) {
    const c0 = o.cara(0, z, g);
    // Campanario calado: cuatro paredes con su arco.
    c0.perfil([[-t / 2, 21], [t / 2, 21], [t / 2, 24.4], [-t / 2, 24.4]], t / 2 - 0.7, 0.7, B, N, [vano(0, 21.3, 1.9, 3, o.fino ? 8 : 3)]);
    const c = o.cara(...c0.p(0, t / 2), g);
    c.cornisa(-t / 2, t / 2, 20.7, B, { alto: 0.4, sale: 0.35, o: N });
    c.cornisa(-t / 2, t / 2, 25.1, B, { alto: 0.7, sale: 0.55, o: N });
    if (g < 180) {
      const d = (r) => Array.from({ length: 12 }, (_, i) => [r * Math.cos((i * Math.PI) / 6), 19.55 + r * Math.sin((i * Math.PI) / 6)]);
      c.chapa(d(0.98), 0.06, 0x3a3f45);
      c.chapa(d(0.82), 0.1, 0xf5f2e8, { foco: 1 });
      o.det(() => (c.placa(0, 19.55, 0.1, 0.65, 0.14, 0x20242a), c.placa(0.2, 19.5, 0.45, 0.1, 0.14, 0x20242a)));
    }
    c.perfil([[-1.6, 25.8], [1.6, 25.8], [1.1, 26.6], [0, 27.1], [-1.1, 26.6]], -0.4, 0.4, B, N);
  }
  o.caja(0, 21, z, t - 1.5, 0.2, t - 1.5, 0x8d8378);
  o.det(() => o.torno(0, 22.2, z, [[0.75, 0], [0.55, 0.35], [0.4, 0.9], [0.12, 1.1]], 0x5d4a2a, 10));
  o.torno(0, 25.7, z, [[2.5, 0], [2.45, 0.8], [2, 1.9], [1.2, 2.7], [0.35, 3.1], [0.35, 3.7], [0.12, 4], [0.25, 4.3], [0, 4.7]], 0xdfe2e4, 12, N);
  for (const a of [-1, 1]) for (const b of [-1, 1]) o.torno(a * 2.45, 25.7, z + b * 2.45, florero.map(([r, y]) => [r * 0.75, y * 0.65]), B, 6, N);
  o.barra([0, 30.2, z], [0, 32.8, z], 0.1, HIERRO);
  o.barra([0, 31.9, z - 0.6], [0, 31.9, z + 0.6], 0.1, HIERRO);
  yield;
  // Contrafrente (patio): otro hastial y ventanas en arco.
  const c = o.cara(0, 9.5, 180);
  c.caja(0, 0, 11, 14.4, 0, 0.6, B, N);
  c.perfil(curva, -1, 1.6, B, N);
  c.ventana(0, 0, 2.4, 4, { d: 0.6, vidrio: 0x35553a, prende: 0 });
  for (const u of [-13.5, -8.5, 8.5, 13.5]) c.ventana(u, 7.4, 2.3, 3.6, { arco: true });
  for (const g of [90, 270]) {
    const s = o.cara(g === 90 ? 17.6 : -17.6, 2, g);
    for (const u of [-3, 3]) for (const y of [1.6, 8]) s.ventana(u, y, 1.4, 2.6, { marco: B });
  }
}

export function* piramide(o) {
  const B = 0xf0eee8,
    N = { foco: 0.95 };
  // Solado con el piso claro de alrededor, cantero y rejita.
  o.l.cilindro(0, 0, 0, 20.6, 20.6, 0.1, 0xb8b0a4, { lados: o.lados(36) });
  o.l.cilindro(0, 0.1, 0, 7.4, 7.4, 0.35, 0xcac5ba, { lados: o.lados(28) });
  o.l.cilindro(0, 0.45, 0, 7, 7, 0.06, 0x5f7a3c, { lados: o.lados(28) });
  o.det(() => {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2,
        b = ((i + 1) / 28) * Math.PI * 2,
        p = (t, y) => [7.2 * Math.cos(t), y, 7.2 * Math.sin(t)];
      o.barra(p(a, 1.35), p(b, 1.35), 0.06, 0x26302a);
      for (let j = 0; j < 4; j++) o.barra(p(a + (j / 4) * (b - a), 0.45), p(a + (j / 4) * (b - a), 1.4), 0.045, 0x26302a);
    }
    // Los pañuelos de las Madres pintados en la ronda.
    for (let i = 0; i < 14; i++) {
      const c = o.cara(0, 0, (i * 360) / 14),
        pts = [[-0.75, 9.6], [0.75, 9.6], [0.95, 10.4], [0.55, 11.3], [0, 11.6], [-0.55, 11.3], [-0.95, 10.4]].map(([u, d]) => c.p(u, d));
      o.l.prisma(pts, 0.1, 0.03, 0xf6f6f2);
      o.l.prisma([[-0.38, 9.5], [0.38, 9.5], [0.42, 10.4], [0, 10.9], [-0.42, 10.4]].map(([u, d]) => c.p(u, d)), 0.1, 0.05, 0xa89f92);
    }
  });
  yield;
  o.caja(0, 0.45, 0, 5.4, 0.45, 5.4, B, N);
  o.caja(0, 0.9, 0, 4.7, 0.45, 4.7, B, N);
  o.caja(0, 1.35, 0, 4, 0.5, 4, B, N);
  o.caja(0, 1.85, 0, 3.3, 3.2, 3.3, B, N);
  o.caja(0, 5.05, 0, 3.9, 0.25, 3.9, B, N);
  o.caja(0, 5.3, 0, 4.2, 0.25, 4.2, B, N);
  o.caja(0, 5.55, 0, 3, 0.6, 3, B, N);
  o.tronco(0, 6.15, 0, 2.4, 2.4, 1.35, 1.35, 8, B, N);
  o.caja(0, 14.15, 0, 1.75, 0.25, 1.75, B, N);
  o.caja(0, 14.4, 0, 1.2, 0.7, 1.2, B, N);
  o.det(() => {
    for (let g = 0; g < 360; g += 90) {
      const c = o.cara(0, 0, g);
      c.caja(0, 2.5, 2.3, 1.9, 1.65, 0.07, 0xe2dfd6, N);
      c.caja(0, 6.5, 1.1, 0.12, 1.12, 0.12, B, N);
      // Coronas de laurel.
      c.geo(anillo(0.42, 0.09).translate(0, 8.4, -1.02), 0xdcd8cc, N);
    }
    // El sol dorado, sólo del lado de la Casa Rosada.
    const e = o.cara(0, 0, 0);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      e.chapa([[0.5 * Math.cos(a) - 0.05, 10.6 + 0.5 * Math.sin(a) - 0.05], [0.28 * Math.cos(a + 0.25), 10.6 + 0.28 * Math.sin(a + 0.25)], [0.28 * Math.cos(a - 0.25), 10.6 + 0.28 * Math.sin(a - 0.25)]], 0.95, 0xc9a23c, N);
    }
  });
  yield;
  // La Libertad: gorro frigio, lanza y escudo.
  o.figura(0, 15.1, 0, 3.6, B, N);
  o.det(() => {
    o.barra([0.75, 15.1, -0.2], [0.75, 18.7, -0.2], 0.07, B, N);
    o.barra([0.3, 17.6, 0], [0.75, 17.2, -0.2], 0.16, B, N);
    o.barra([-0.3, 17.6, 0], [-0.65, 16.6, -0.15], 0.16, B, N);
    o.l.malla(anillo(0.3, 0.3).translate(0, 0, 0), B, { x: -0.7, y: 16.1, z: -0.2, ...N });
  });
}
export function* catedral(o) {
  const M = 0xcdb794,
    C = 0xd9cbb0,
    G = 0xc9c2b4,
    TEJA = 0xa9624a,
    N = { foco: 0.75 };
  // Naves: la central con el crucero a 24,7 m, las laterales más bajas y las capillas a 13 m.
  o.l.prisma([[-22.8, -36], [22.9, -36], [27, -34], [27.1, 45.7], [-31.5, 45.3], [-31.7, 19.8], [-21.2, 20.8], [-21.4, 3.9], [-22, -26]], 0, 13, M, N);
  o.caja(0.8, 13, 10, 16.4, 8, 72, M, N);
  o.dosAguas(0.8, 21, 10, 17.4, 3.7, 72, TEJA);
  o.caja(0.9, 13, 12.1, 44.4, 8, 16.8, M, N);
  o.dosAguas(0.9, 21, 12.1, 17.8, 3.7, 45, TEJA, 90);
  for (const s of [-1, 1]) o.caja(0.5 + s * 14.5, 13, -11, 12, 5, 30, M, N);
  o.l.torno(-20.8, 13, -6.3, [[5, 0], [5, 2], [4.2, 3.6], [2.4, 4.8], [0, 5.2]], 0x9fb0ba, { lados: o.lados(12) });
  // Sobre San Martín, el costado que se ve: pilastras y ventanas en medio punto.
  for (const [x, z0, z1, g] of [[27.05, -34, 45.6, 90], [-22.2, -26, 3, 270]]) {
    const L = z1 - z0,
      c = o.cara(x, g === 90 ? z0 : z1, g),
      n = Math.round(L / 6.5);
    c.cornisa(0, L, 12.4, C, { alto: 0.9, sale: 0.7, o: N });
    c.caja(L / 2, 0, L, 1.3, 0, 0.25, C, N);
    c.fila(0, L, n, (u) => c.ventana(u, 6.6, 2.4, 3.6, { arco: true, marco: C }));
    if (o.fino) for (let i = 0; i <= n; i++) c.caja((i * L) / n, 0, 0.8, 12.4, 0, 0.3, C, N);
  }
  yield;
  // Tambor y cúpula de azulejos.
  const z = 12.1;
  o.torno(0, 23.4, z, [[8, 0], [8, 1.2], [7.3, 1.3], [7.3, 6.6], [7.9, 7], [7.9, 7.6], [7.4, 7.7]], C, 20, N);
  o.torno(0, 31, z, Array.from({ length: 8 }, (_, i) => [7.35 * Math.cos((i / 7.6) * 1.5708), 8.4 * Math.sin((i / 7.6) * 1.5708)]), 0x9db0bd, 20, N);
  for (let i = 0; i < 8; i++) {
    const c = o.cara(0, z, i * 45 + 22.5);
    const q = o.cara(...c.p(0, 7.25), c.giro);
    q.ventana(0, 26, 1.7, 3.2, { arco: true, marco: 0xeae0cc });
    o.det(() => {
      for (const u of [-1.7, 1.7]) q.caja(u, 24.6, 0.5, 5.6, -0.5, 0.45, 0xeae0cc, N);
      for (let j = 0; j < 7; j++) {
        const a = (t) => [...c.p(0, 7.42 * Math.cos((t / 7.6) * 1.5708)), 31 + 8.47 * Math.sin((t / 7.6) * 1.5708)],
          [x, w, y] = a(j),
          [x2, w2, y2] = a(j + 1);
        o.barra([x, y, w], [x2, y2, w2], 0.3, 0xc3ccd0, N);
      }
    });
  }
  o.torno(0, 39.2, z, [[1.8, 0], [1.8, 0.4], [1.25, 0.5], [1.25, 2.6], [1.7, 2.8], [1.5, 3.4], [0.5, 4.3], [0.15, 4.6], [0.3, 5], [0, 5.3]], C, 10, N);
  o.barra([0, 44.4, z], [0, 46.6, z], 0.12, 0x444038);
  o.det(() => o.barra([-0.55, 45.8, z], [0.55, 45.8, z], 0.12, 0x444038));
  yield;
  // Pórtico: doce columnas, entablamento y el frontón con el relieve.
  for (let i = 0; i < 3; i++) o.caja(0, i * 0.4, -40.6 + i * 0.5, 47.4 - i * 0.9, 0.4, 12.4 - i, G, N);
  o.caja(0, 1.2, -36.2, 45.4, 16.2, 1.4, M, N);
  const f = o.cara(0, -36.9, 0);
  const xs = Array.from({ length: 12 }, (_, i) => -21.7 + (i * 43.4) / 11);
  for (const x of xs) o.columna(x, 1.2, -44.7, 0.82, 13.2, 0xddd2bd, { lados: 12, foco: 0.8 });
  for (const x of [-21.7, 21.7]) o.columna(x, 1.2, -40.6, 0.82, 13.2, 0xddd2bd, { lados: 12, foco: 0.8 });
  // Puertas en cinco vanos y los medallones entre medio.
  for (const i of [1, 3, 5, 7, 9]) {
    const u = (xs[i] + xs[i + 1]) / 2;
    f.ventana(u, 1.2, 2.3, i === 5 ? 6.2 : 5, { marco: C, vidrio: 0x3a281c, prende: 0.1, dintel: 0.5 });
    if (i < 9) o.det(() => {
      const c = (xs[i + 1] + xs[i + 2]) / 2,
        d = (r) => Array.from({ length: 16 }, (_, k) => [c + r * Math.cos((k * Math.PI) / 8), 5.4 + r * Math.sin((k * Math.PI) / 8)]);
      f.chapa(d(1.45), 0.06, 0x3a3d3c);
      f.chapa(d(1.2), 0.1, C);
      f.chapa(d(0.7), 0.13, 0x4a4d4a);
    });
  }
  o.det(() => {
    for (let y = 2.4; y < 14; y += 1.2) f.caja(0, y, 45.4, 0.06, 0, 0.03, 0xb39d7c, N);
  });
  o.caja(0, 14.4, -40.9, 46, 1.2, 9.6, C, N);
  o.caja(0, 15.6, -40.9, 45.6, 1.2, 9.4, G, N);
  const p = o.cara(0, -45.6, 0);
  p.cornisa(-22.9, 22.9, 16.8, C, { alto: 0.8, sale: 0.8, o: N });
  p.fronton(0, 17.6, 47.4, 8.3, -19, 19.7, C, { timpano: 0xbdb5a6, borde: 1.1, o: N });
  o.det(() => {
    p.fila(-22.6, 22.6, 46, (u) => p.caja(u, 16.35, 0.45, 0.4, 0, 0.35, C, N));
    // El relieve (José y sus hermanos): figuras más altas hacia el medio.
    for (let i = -13; i <= 13; i++) {
      const alto = 5.4 * (1 - Math.abs(i) / 15.5);
      if (alto < 0.7) continue;
      const u = i * 1.3,
        cae = Math.abs(i) % 3 === 2 ? 0.45 : 0,
        h = Math.min(3.9, alto) * (Math.abs(i) % 2 ? 0.92 : 0.8);
      p.perfil([[u - 0.45, 18.3], [u + 0.5, 18.3], [u + 0.5 + cae, 18.3 + h * 0.6], [u + 0.38 + cae, 18.3 + h * 0.8], [u - 0.3 + cae, 18.3 + h * 0.8], [u - 0.42 + cae, 18.3 + h * 0.6]], 0.15, 0.28, 0xd3cdc0, N);
      p.perfil(Array.from({ length: 6 }, (_, q) => [u + cae + 0.04 + 0.26 * Math.cos(q * 1.047), 18.3 + h * 0.8 + 0.27 + 0.3 * Math.sin(q * 1.047)]), 0.15, 0.3, 0xd3cdc0, N);
    }
    // Reja negra de la vereda.
    p.fila(-23, 23, 92, (u) => p.placa(u, 0, 0.07, 2, 2.6, 0x17191b));
    p.caja(0, 1.8, 46, 0.08, 2.55, 0.08, 0x17191b);
    p.caja(0, 0.2, 46, 0.08, 2.55, 0.08, 0x17191b);
  });
}
