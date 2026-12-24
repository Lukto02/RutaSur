// Modelos de Puerto Madero: { id: function* (k) }. El dock y la grúa son uno solo cada uno; las medidas salen de la ficha.
import { Obra, puntos } from "./caba-centro-piezas.js";
import fichas from "./puerto-madero.js";

const PIELES = [
  { muro: 0x9c6049, mat: "ladrillo", faja: 0xb7a994, marco: 0x23302c },
  { muro: 0xb9b6ad, mat: "mate", faja: 0xa3a098, marco: 0x26282a },
];
const TOLDOS = [0x7a1f1b, 0x1f3b2c, 0x20242a, 0xb9ab8c];

/** Depósito restaurado: planta baja con locales, tres pisos de paños entre pilares de ladrillo, balcones de hierro y altillo de zinc. */
function* dock(o, f) {
  const { w, d, piel } = f.dock,
    { muro, mat, faja, marco } = PIELES[piel],
    B = { mat, foco: 0.12 },
    H = 14.2,
    n = Math.round(w / 4.4),
    v = w / n,
    s = Math.round(f.lat * 1e6) & 7;
  o.caja(0, 0, 0, w, H, d, muro, B);
  // Altillo de zinc en dos caídas y la cumbrera plana.
  o.tronco(0, H, 0, w + 0.7, d + 0.7, w - 4.5, d - 7, 3.1, 0x54585a);
  o.tronco(0, H + 3.1, 0, w - 4.5, d - 7, w - 14, 4, 1.5, 0x6b6f70);
  yield;
  for (const [z, giro] of [[-d / 2, 0], [d / 2, 180]]) {
    const c = o.cara(0, z, giro);
    c.fila(-w / 2, w / 2, n, (u, i) => {
      const q = (i * 5 + s + (giro ? 3 : 0)) % 8;
      // Planta baja: la vidriera del local y, en algunos, el toldo.
      c.ventana(u, 0.1, 3, 3.3, { marco: o.fino ? marco : null, vidrio: 0x4a4a42, prende: 0.75, hoja: marco });
      if (o.fino && q < 4) c.perfil([[u - 1.7, 3.15], [u + 1.7, 3.15], [u + 1.7, 3.3], [u - 1.7, 3.3]], 0.1, 1.7, TOLDOS[(s + (i >> 2)) % 4], { foco: 0.3 });
      for (let p = 0; p < 3; p++) {
        const y = 4.75 + p * 3.15,
          h = p < 2 ? 2.35 : 1.75;
        c.ventana(u, y, 2.55, h, { marco: o.fino ? marco : null, vidrio: p === 1 ? 0x586872 : 0x4a5a64, prende: ((i * 7 + p * 3 + s) % 5) / 5, hoja: o.fino ? marco : null });
        if (o.fino && p < 2 && (q + p) % 2 === 0) {
          c.caja(u, y - 0.12, 3, 0.12, 0, 1, 0x2c2e2e);
          for (const b of [0.45, 0.95]) c.placa(u, y + b, 3, 0.06, 1, 0x1c1e1e);
          for (let k = 0; k <= 8; k++) c.placa(u - 1.48 + k * 0.37, y, 0.045, 1, 1, 0x1c1e1e);
        }
      }
      if (o.fino) c.ventana(u, H + 0.55, 1.5, 1.35, { d: -1.1, vidrio: 0x50606c, prende: (i % 3) / 3 });
    });
    // Pilares, zócalo de granito, faja sobre los locales y cornisa.
    if (o.fino) for (let i = 0; i <= n; i++) c.caja(-w / 2 + i * v, 0, 0.62, H - 0.4, 0, 0.24, muro, B);
    c.caja(0, 3.75, w + 0.3, 0.4, 0, 0.34, faja, { foco: 0.3 });
    c.caja(0, H - 0.5, w + 0.6, 0.5, 0, 0.42, faja, { foco: 0.3 });
    yield;
  }
  // Cabeceras: paños más angostos y, en los de ladrillo, la escalera de hierro colorada que se les agregó.
  for (const [x, giro] of [[w / 2, 90], [-w / 2, 270]]) {
    const c = o.cara(x, 0, giro),
      m = Math.round(d / 4.6);
    c.fila(-d / 2, d / 2, m, (u) => {
      for (let p = 0; p < 4; p++) c.ventana(u, p ? 4.75 + (p - 1) * 3.15 : 0.1, 2, p ? (p < 3 ? 2.2 : 1.7) : 3, { marco: o.fino ? marco : null, vidrio: 0x4a5a64, prende: 0.4 });
    });
    c.caja(0, 3.75, d + 0.3, 0.4, 0, 0.34, faja, { foco: 0.3 });
    c.caja(0, H - 0.5, d + 0.6, 0.5, 0, 0.42, faja, { foco: 0.3 });
    if (o.fino && !piel)
      for (let p = 1; p < 4; p++) {
        c.caja(0, 1.4 + p * 3.15, 7, 0.14, 0.2, 1.7, 0x5e1f1a);
        for (const u of [-3.4, 0, 3.4]) c.caja(u, 0, 0.16, 11, 1.7, 0.16, 0x7a2620);
        c.placa(0, 2.4 + p * 3.15, 7, 0.07, 1.9, 0x7a2620);
      }
  }
}

const AMARILLO = 0xd9b51c,
  NEGRO = 0x25272a;
/** Grúa de pórtico del puerto: patas sobre rieles, casilla giratoria y la pluma doble plegada para arriba. */
function* grua(o, f) {
  for (const x of [-2.3, 2.3])
    for (const z of [-2, 2]) {
      o.barra([x, 0, z], [x * 0.62, 6, z * 0.62], 0.55, AMARILLO, { foco: 0.35 });
      o.det(() => o.caja(x, 0, z, 0.9, 0.55, 1.3, NEGRO));
    }
  o.caja(0, 6, 0, 3.8, 0.5, 3.4, AMARILLO);
  o.l.cilindro(0, 6.5, 0, 1.3, 1.3, 0.6, NEGRO, { lados: o.lados(12) });
  yield;
  const a = (f.giro * Math.PI) / 180,
    g = (x, y, z) => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)],
    F = { foco: 0.45 };
  o.caja(...g(0, 7.1, 0.9), 2.8, 2.9, 4.6, AMARILLO, { giro: f.giro, ...F });
  o.det(() => {
    for (const s of [-1, 1]) o.caja(...g(s * 1.42, 8.3, -0.4), 0.06, 1.1, 1.6, 0x2f3a40, { giro: f.giro, mat: "vidrio" });
    o.caja(...g(0, 8.3, -1.42), 2, 1.2, 0.06, 0x2f3a40, { giro: f.giro, mat: "vidrio" });
    o.caja(...g(0, 10, 2.4), 2.2, 1.2, 1.5, NEGRO, { giro: f.giro });
  });
  // Torre, pluma principal parada y la punta que cae.
  const T = g(0, 16.5, 0.6),
    P = g(0, 24.5, -3.4),
    Q = g(0, 17, -7.2);
  o.barra(g(-0.8, 10, 0.4), T, 0.6, AMARILLO, F);
  o.barra(g(0.8, 10, 0.4), T, 0.6, AMARILLO, F);
  o.barra(g(0, 9.6, -1), P, 0.85, AMARILLO, F);
  o.barra(P, Q, 0.5, AMARILLO, F);
  o.barra(P, g(0, 26, -1.6), 0.45, AMARILLO, F);
  o.barra(g(0, 26, -1.6), T, 0.16, NEGRO);
  o.det(() => {
    o.barra(T, P, 0.1, NEGRO);
    o.barra(T, g(0, 12, 2.6), 0.18, NEGRO);
    o.barra(Q, g(0, 12.5, -7.2), 0.06, NEGRO);
    o.caja(...g(0, 11.8, -7.2), 0.5, 0.8, 0.5, NEGRO);
  });
}

/** Casco: [z, media manga, puntal] de popa a proa; y es la línea de flotación. */
function casco(o, x, y, z, est, color, cubierta, giro = 0, foco = 0) {
  const a = (giro * Math.PI) / 180,
    P = (px, py, pz) => [x + px * Math.cos(a) - pz * Math.sin(a), y + py, z + px * Math.sin(a) + pz * Math.cos(a)],
    v = [],
    c = [],
    q = (l, A, B, C, D) => l.push(...A, ...B, ...C, ...A, ...C, ...D);
  for (let i = 1; i < est.length; i++) {
    const [z0, w0, h0] = est[i - 1],
      [z1, w1, h1] = est[i];
    q(v, P(-w0 * 0.7, -0.4, z0), P(-w1 * 0.7, -0.4, z1), P(-w1, h1, z1), P(-w0, h0, z0));
    q(v, P(w1 * 0.7, -0.4, z1), P(w0 * 0.7, -0.4, z0), P(w0, h0, z0), P(w1, h1, z1));
    q(c, P(-w0, h0 - 0.05, z0), P(-w1, h1 - 0.05, z1), P(w1, h1 - 0.05, z1), P(w0, h0 - 0.05, z0));
  }
  const [zp, wp, hp] = est[0];
  q(v, P(wp * 0.7, -0.4, zp), P(-wp * 0.7, -0.4, zp), P(-wp, hp, zp), P(wp, hp, zp));
  o.l.malla(puntos(v), color, { foco });
  if (o.fino || cubierta === 0x9a7b56) o.l.malla(puntos(c), cubierta);
}

/** Dos hileras de veleros y lanchas de proa a los muelles flotantes. El frente mira al oeste: x a lo largo del dique, z hacia el agua. */
function* veleros(o) {
  let k = 11;
  const azar = () => ((k = (k * 16807) % 2147483647) % 1000) / 1000;
  for (const x0 of [-200, -70, 70]) {
    o.caja(x0 + 45, 0, 13, 104, 0.45, 2, 0x9a8d78);
    for (let i = 0; i < 18; i++) {
      const lado = i % 2 ? 1 : -1,
        x = x0 - 4 + (i >> 1) * 11.6 + azar() * 1.5,
        L = 9 + azar() * 5,
        z = 13 + lado * (L / 2 + 1.6),
        vela = azar() < 0.72,
        e = [[-L / 2, L * 0.12, 1], [-L * 0.1, L * 0.155, 0.95], [L * 0.25, L * 0.11, 1.1], [L / 2, 0.05, 1.35]].map(([a, b, c]) => [-a * lado, b, c]);
      if (azar() < 0.18) continue;
      casco(o, x, 0, z, lado < 0 ? e : e.map(([a, b, c]) => [-a, b, c]), azar() < 0.8 ? 0xeef0ef : 0x1f3352, 0xc9b896, lado < 0 ? 0 : 180);
      o.caja(x, 0.9, z, L * 0.17, vela ? 0.55 : 1.5, L * 0.36, 0xf4f4f1);
      if (vela) {
        o.barra([x, 1, z], [x, L * 1.25, z], 0.13, 0xd9dcdd);
        o.det(() => {
          o.barra([x, 2, z], [x, 2, z + lado * L * 0.36], 0.22, 0x2a4a7a);
          o.barra([x, L * 1.24, z], [x, 1.2, z + L * 0.48], 0.035, 0xb0b4b6);
          o.barra([x, L * 1.24, z], [x, 1.2, z - L * 0.48], 0.035, 0xb0b4b6);
          o.caja(x, L * 0.72, z, 1.5, 0.05, 0.07, 0xd9dcdd);
        });
      } else o.det(() => o.caja(x, 1.4, z, L * 0.175, 0.5, L * 0.3, 0x2a343b, { mat: "vidrio", foco: 0.2 }));
    }
    yield;
  }
}

/** Buque escuela de 1897: casco blanco, tres palos con sus vergas y la chimenea ocre. La proa mira a -z (norte). */
function* fragata(o) {
  const est = [[37, 3.4, 4.6], [31, 5.6, 4.3], [15, 6.6, 3.8], [-8, 6.6, 3.8], [-24, 5, 4.3], [-33, 2.4, 5], [-38, 0.15, 5.6]];
  casco(o, 0, 0, 0, est, 0xe9eae6, 0x9a7b56, 0, 0.45);
  o.barra([0, 5, -37], [0, 7.6, -47], 0.5, 0xb98a3e, { foco: 0.4 });
  for (const s of [-1, 1]) o.det(() => { for (let i = 0; i < 14; i++) o.caja(s * 6.55, 2.2, 20 - i * 2.6, 0.12, 0.5, 0.5, 0x22282c); });
  o.caja(0, 3.8, 23, 7, 2.4, 13, 0xe4dcc4, { foco: 0.4 });
  o.caja(0, 3.8, -2, 5, 2.3, 12, 0xe4dcc4, { foco: 0.4 });
  o.l.cilindro(0, 3.8, 5.5, 1.3, 1.2, 9, 0xc99a45, { lados: o.lados(12), foco: 0.4 });
  o.l.cilindro(0, 12.4, 5.5, 1.3, 1.3, 0.9, 0x1d1d1d, { lados: o.lados(12) });
  yield;
  for (const [z, h] of [[-21, 33], [-1, 35.5], [21, 29]]) {
    o.barra([0, 3.8, z], [0, h, z + 1], 0.55, 0xb98a3e, { foco: 0.5 });
    if (z < 20) for (const [y, w] of [[13, 19], [19.5, 16], [25, 12.5], [29.5, 9]]) o.barra([-w / 2, y, z - 0.6], [w / 2, y, z - 0.6], 0.32, 0xb98a3e, { foco: 0.4 });
    o.det(() => {
      for (const s of [-1, 1]) for (const q of [-2, 0, 2.4]) o.barra([s * 6.2, 4, z + 2 + q], [0, 22, z + 0.6], 0.05, 0x2a2623);
      for (const s of [-1, 1]) o.barra([s * 4, 13.5, z + 1.2], [0, h - 2, z + 1], 0.05, 0x2a2623);
    });
  }
  o.barra([0, 33, -20], [0, 7.5, -46], 0.07, 0x2a2623);
  o.barra([0, 25, -20.4], [0, 6.4, -41], 0.07, 0x2a2623);
  o.barra([0, 27, 22], [0, 6, 36], 0.07, 0x2a2623);
  o.bandera(0, 5, 36.4, 5, 3);
  // El muelle con la planchada.
  o.det(() => o.caja(8.4, 1.2, 4, 5, 0.2, 1.4, 0x7a7468));
}

const POR = (id) => (id.startsWith("dock") ? dock : id.startsWith("grua") ? grua : id.startsWith("veleros") ? veleros : fragata);
export default Object.fromEntries(
  fichas.map((f) => [
    f.id,
    function* (k) {
      yield* POR(f.id)(new Obra(k.cerca, true), f);
      yield;
      yield* POR(f.id)(new Obra(k.lejos, false), f);
    },
  ]),
);
