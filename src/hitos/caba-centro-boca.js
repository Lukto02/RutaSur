// La Boca y Puerto Madero: Bombonera, Caminito, Puente Transbordador y Puente de la Mujer. Plantas y rumbos de OpenStreetMap.
import { esfera, invertido, puntos, vano } from "./caba-centro-piezas.js";

const AZUL = 0x1c4c96,
  AZUL2 = 0x123470,
  ORO = 0xf2b617;
/** n + 1 puntos repartidos parejo a lo largo de una línea. */
function repartir(l, n) {
  const d = [0];
  for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
  return Array.from({ length: n + 1 }, (_, k) => {
    const s = (k / n) * d.at(-1);
    let i = 1;
    while (i < d.length - 1 && d[i] < s) i++;
    const t = (s - d[i - 1]) / (d[i] - d[i - 1]);
    return [l[i - 1][0] + t * (l[i][0] - l[i - 1][0]), l[i - 1][1] + t * (l[i][1] - l[i - 1][1])];
  });
}

export function* bombonera(o) {
  // Las tribunas son una U alrededor de la cancha; del lado de -z (Del Valle Iberlucea) van los palcos.
  const fuera = [[-88, -46.8], [-90, -33.8], [-91, -18.5], [-91.1, -0.6], [-89.7, 15.4], [-86.8, 34.4], [-81.3, 49.8], [-73.4, 57.2], [-59.7, 61.8], [-32.7, 66.3], [-13.5, 67.4], [13.7, 67.9], [38.8, 66.7], [58.3, 63.4], [71.1, 59.7], [82.4, 53.6], [89.1, 44.6], [93, 32.6], [95.3, 19.7], [96.2, 2.7], [97.2, -17.6], [96.6, -33.4], [94.8, -46.4]],
    dentro = [[-51.3, -46.4], [-53.3, -37.8], [-54.1, -28.9], [-54.8, -19.4], [-55.1, -9.7], [-54.6, 3.1], [-52.7, 14.1], [-50.2, 24.3], [-39.3, 27.9], [-24.2, 29.6], [-5.9, 31], [15.2, 30.8], [35.6, 29.6], [50.3, 27.2], [60.7, 24.8], [62.8, 13.9], [64.7, 2.7], [65, -9.6], [65.1, -21.4], [64.6, -30.4], [63.5, -39.7], [61.7, -45.8]],
    n = o.fino ? 60 : 16,
    P = repartir(fuera, n),
    Q = repartir(dentro, n),
    pto = (i, t, y) => [Q[i][0] + (P[i][0] - Q[i][0]) * t, y, Q[i][1] + (P[i][1] - Q[i][1]) * t];
  // Faja entre dos curvas (t: 0 la cancha, 1 la calle). mira: hacia dónde da la cara, "arriba", "calle" o "cancha".
  const faja = (ta, ya, tb, yb, color, mira, foco = 0, cada = () => true) => {
    const v = [];
    for (let i = 0; i < n; i++) {
      if (!cada(i)) continue;
      const a = pto(i, ta, ya),
        b = pto(i + 1, ta, ya),
        c = pto(i + 1, tb, yb),
        d = pto(i, tb, yb),
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
        N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
        s = mira === "arriba" ? N[1] : (N[0] * (P[i][0] - Q[i][0]) + N[2] * (P[i][1] - Q[i][1])) * (mira === "calle" ? 1 : -1);
      const q = [...a, ...b, ...c, ...a, ...c, ...d];
      v.push(...(s > 0 ? q : invertido(q)));
    }
    o.l.malla(puntos(v), color, { foco });
  };
  // Las tres bandejas, cada una en franjas de dos tonos para que se lean las gradas.
  const bandeja = (t0, y0, t1, y1, a, b, k) => {
    k = o.fino ? k : 1;
    for (let i = 0; i < k; i++) {
      const f = (x) => [t0 + ((t1 - t0) * x) / k, y0 + ((y1 - y0) * x) / k];
      faja(...f(i), ...f(i + 1), i % 2 ? a : b, "arriba", 0.35);
    }
  };
  faja(0, 0, 0, 2.2, AZUL2, "cancha", 0.3);
  bandeja(0, 2.2, 0.4, 8.6, AZUL, 0x245aa8, 6);
  faja(0.4, 8.6, 0.4, 11.6, AZUL2, "cancha", 0.3);
  bandeja(0.4, 11.6, 0.68, 19, ORO, 0xe2a50f, 6);
  yield;
  faja(0.66, 19, 0.66, 21.6, AZUL2, "cancha", 0.3);
  bandeja(0.66, 21.6, 1.02, 32, AZUL, 0x245aa8, 6);
  // Por afuera: zócalo azul con portones, la panza amarilla inclinada entre costillas y la bandeja de arriba en voladizo.
  faja(1, 0, 1, 8.4, AZUL, "calle", 0.35);
  faja(1, 8.4, 0.9, 8.4, AZUL2, "arriba");
  faja(0.9, 8.4, 0.9, 11.4, 0x22262e, "calle");
  faja(0.9, 11.4, 1, 19.6, ORO, "calle", 0.55);
  faja(1, 19.6, 1.025, 21, AZUL2, "calle", 0.4);
  faja(1.025, 21, 1.025, 32.6, AZUL, "calle", 0.4);
  faja(1.025, 32.6, 0.98, 32.6, 0x245aa8, "arriba");
  faja(0.98, 32.6, 0.98, 31, AZUL2, "cancha");
  yield;
  if (o.fino) {
    faja(1.027, 26.2, 1.027, 27.4, ORO, "calle", 0.5);
    faja(1.003, 0, 1.003, 3.6, 0x1c2027, "calle", 0, (i) => i % 3 === 1);
    faja(1.003, 5.2, 1.003, 7, 0x2b3038, "calle", 0, (i) => i % 3 !== 0);
    for (let i = 0; i <= n; i++) {
      o.barra(pto(i, 0.985, 8), pto(i, 1.03, 21), i % 3 ? 0.5 : 0.9, AZUL, { foco: 0.4 });
      if (i % 3 === 0) o.barra(pto(i, 1.03, 21), pto(i, 1.03, 32.4), 0.6, AZUL2);
      if (i < n && i % 3 === 0) o.barra(pto(i, 0.98, 14.6), pto(i + 1, 0.98, 14.6), 0.35, AZUL2);
    }
  }
  yield;
  // Las dos puntas de la U, contra los palcos.
  for (const i of [0, n]) {
    const [ax, az] = Q[i],
      [bx] = P[i],
      s = Math.sign(bx - ax),
      L = Math.abs(bx - ax),
      c = o.cara(ax, Math.min(az, P[i][1]) + 0.2, 0);
    c.perfil([[0, 0], [s * L, 0], [s * L, 8.4], [s * L * 0.9, 11.4], [s * L * 1.02, 21], [s * L * 1.02, 32], [s * L * 0.66, 21.6], [s * L * 0.66, 19], [s * L * 0.4, 11.6], [s * L * 0.4, 8.6], [0, 2.2]], 0, 0.5, AZUL, { foco: 0.35 });
  }
  // Palcos: una lámina de cuatro pisos vidriados hacia la cancha; sobre la calle, paños azules y la banda.
  const m = 5.2,
    W = 112;
  o.caja(m, 0, -51.3, W, 26, 9.6, AZUL, { foco: 0.35 });
  o.caja(m, 26, -50, W + 1, 0.7, 13.5, AZUL2);
  const adentro = o.cara(m, -46.5, 180),
    calle = o.cara(m, -56.1, 0);
  for (let i = 0; i < 4; i++) {
    adentro.placa(0, 7 + i * 4.6, W - 3, 2.9, 0.12, 0x3b4d5e, { mat: "vidrio", foco: 0.5 });
    adentro.caja(0, 6 + i * 4.6, W, 0.6, 0, 1.4, i % 2 ? ORO : AZUL2, { foco: 0.4 });
  }
  calle.caja(0, 13.4, W, 4.6, 0, 0.35, ORO, { foco: 0.5 });
  o.det(() => {
    calle.fila(-W / 2, W / 2, 14, (u, i) => {
      calle.caja(u - W / 28, 0, 0.8, 26, 0, 0.5, AZUL2);
      calle.placa(u, 0.1, 4.4, 4, 0.06, i % 3 ? 0x232a33 : 0x31415a);
      calle.ventana(u, 6.4, 5, 1.7, { vidrio: 0x4a5a68 });
      calle.ventana(u, 9.8, 5, 1.7, { vidrio: 0x4a5a68 });
      calle.ventana(u, 19.4, 5, 1.7, { vidrio: 0x4a5a68 });
      calle.ventana(u, 22.6, 5, 1.7, { vidrio: 0x4a5a68 });
    });
    const q = calle.p(0, 0.62);
    o.l.cartel("LA BOMBONERA", q[0], 15.7, q[1], 34, 3.7, { color: "#12346b", fuente: "900 104px sans-serif", luz: 0.5 });
    // Sobre Brandsen, el nombre del club.
    o.l.cartel("BOCA JUNIORS", 99.7, 24, -17.6, 30, 4.4, { giro: 90, color: "#f7c21c", fuente: "900 104px sans-serif", luz: 0.6 });
  });
  yield;
  // Césped y líneas.
  for (let i = 0; i < (o.fino ? 14 : 2); i++) {
    const w = 105 / (o.fino ? 14 : 2);
    o.l.prisma([[-47.3 + i * w, -42], [-47.3 + (i + 1) * w, -42], [-47.3 + (i + 1) * w, 26], [-47.3 + i * w, 26]], 0, 0.15, i % 2 ? 0x4c8a35 : 0x579a3d, { foco: 0.7 });
  }
  o.det(() => {
    const L = (x, z, w, d) => o.caja(x, 0.15, z, w, 0.03, d, 0xf2f2ee, { foco: 0.7 });
    L(5.2, -41.5, 104, 0.2), L(5.2, 25.5, 104, 0.2), L(5.2, -8, 0.2, 67), L(-46.8, -8, 0.2, 67), L(57.2, -8, 0.2, 67);
    for (const s of [-1, 1]) L(5.2 + s * 35.5, -8, 0.2, 40.3), L(5.2 + s * 43.8, -28.1, 16.5, 0.2), L(5.2 + s * 43.8, 12.1, 16.5, 0.2);
  });
  // Columnas de luz.
  for (const x of [-46, 56]) {
    o.barra([x, 26, -54], [x, 45, -54], 0.9, 0xb9bec4);
    o.caja(x, 42, -53.4, 7, 4.6, 0.7, 0xd8dde2, { mat: "luz", foco: 1 });
  }
}

const TINTAS = [0x2f7fb8, 0xe8b830, 0xc8402f, 0x2f8f5b, 0xe07a2c, 0x5fb4cf, 0xd96a8a, 0x7a55a0, 0xf0d9a0, 0x3aa6a0];
/** Los lotes de Caminito, [este, sur] en metros desde el centro de la calle según OSM: alto, colores y si es la esquina. */
const CASAS = [
  { p: [[44.9, -13], [51, -1.2], [29.9, 9.6], [23.8, -2.2], [31.1, -5.9]], h: 7.6, t: [3, 1, 5, 2] },
  { p: [[23.6, -2.1], [5.7, 7.1], [1.6, -0.8], [26.8, -13.8], [30.9, -5.9]], h: 6.4, t: [4, 0, 1] },
  { p: [[0.6, -8.2], [-2.3, -6.8], [0.2, -2], [-4.9, 0.6], [-8.7, -6.9], [-5.9, -20.8]], h: 7.4, t: [5, 6, 3] },
  { p: [[-17.1, -14.4], [-12.4, -5.1], [-22.8, 0.3], [-27.5, -9]], h: 6.8, t: [1, 3] },
  { p: [[-39.8, -20.5], [-35.9, -11.7], [-31.1, -1.2], [-59.6, -12.4]], h: 7, t: [0, 1, 2, 5, 4] },
  { p: [[3.1, 16.9], [29.9, 20.2], [29.6, 24.9], [10.8, 33]], h: 7.8, t: [], esquina: true },
  { p: [[-0.4, 22.2], [-1.5, 19.4], [2.9, 16.8], [10.6, 33.2], [3.2, 36], [-2, 25.2]], h: 6.4, t: [2, 5] },
  { p: [[-11, 27.4], [-14.6, 20], [-10.7, 18.1], [-1.6, 19.5], [-0.5, 22.4]], h: 5.6, t: [5, 3, 1] },
  { p: [[-27.2, 22.6], [-16, 17.3], [-12.8, 24.2], [-24, 29.5]], h: 7.2, t: [4, 0] },
  { p: [[-26, 44], [-38, 19.1], [-30.7, 15.6], [-27.4, 22.7], [-24.1, 29.7], [-18.7, 40.6]], h: 6.2, t: [3, 6] },
  { p: [[-38.2, 19.2], [-49.6, 24.6], [-52.8, 18.2], [-41.3, 12.7]], h: 6.6, t: [1, 2, 0] },
  { p: [[-58.1, 1.8], [-51.9, 9.3], [-55.3, 12.1], [-61.5, 4.7]], h: 3.4, t: [2] },
];
export function* caminito(o) {
  // El lugar mira al este (Vuelta de Rocha) y está corrido 8 m al este y 8 al sur del punto de OSM.
  const pt = ([e, s]) => [s - 8, 8 - e],
    casas = CASAS.map((c) => ({ ...c, p: c.p.map(pt) })),
    adentro = (x, z, p) => {
      let r = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if (p[i][1] > z !== p[j][1] > z && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) r = !r;
      return r;
    };
  let k = 7;
  const azar = () => ((k = (k * 16807) % 2147483647) % 1000) / 1000;
  for (const casa of casas) {
    const { p, h, t, esquina } = casa;
    if (!esquina) {
      o.l.prisma(p, 0, h, 0xa79f94, { foco: 0.35 });
      const cx = p.reduce((s, q) => s + q[0], 0) / p.length,
        cz = p.reduce((s, q) => s + q[1], 0) / p.length;
      o.l.prisma(p.map(([x, z]) => [cx + (x - cx) * 0.93, cz + (z - cz) * 0.93]), h, 0.12, 0x8d6f5e);
      let q = 0;
      const lados = [];
      o.caras(p, (c, L) => lados.push([c, L]));
      for (const [c, L] of lados) {
        const [mx, mz] = c.p(L / 2, 1.6);
        if (L < 2 || casas.some((v) => adentro(mx, mz, v.p))) continue;
        const n = Math.max(1, Math.round(L / 6.2));
        // Cada paño de chapa, con su color abajo y otro arriba, y a veces un piso de más.
        c.fila(0, L, n, (u) => {
          const w = L / n,
            a = TINTAS[t[q % t.length]],
            b = TINTAS[t[(q + 1) % t.length] === t[q % t.length] ? (t[q % t.length] + 3) % 10 : t[(q + 1) % t.length]],
            marco = TINTAS[(t[q % t.length] + 4) % 10],
            corte = 2.9 + azar() * 0.9,
            alto = h + (azar() > 0.55 ? 1.5 : 0.25);
          q++;
          c.caja(u, 0, w, corte, 0, 0.14, a, { foco: 0.45 });
          c.caja(u, corte, w, alto - corte, 0, 0.1, b, { foco: 0.45 });
          o.det(() => {
            const sombra = (y, d, col) => c.placa(u, y, w, 0.07, d, col);
            for (let y = 0.5; y < alto - 0.1; y += 0.42) sombra(y, y < corte ? 0.155 : 0.115, oscuro(y < corte ? a : b));
          });
          const d = 0.14,
            pers = TINTAS[(q * 3 + 1) % 10];
          if (h > 5)
            for (const s of w > 4.6 ? [-1, 1] : [0]) {
              c.ventana(u + s * w * 0.24, corte + 1, 0.95, 1.55, { d: d - 0.02, marco });
              o.det(() => {
                for (const e of [-1, 1]) c.caja(u + s * w * 0.24 + e * 0.78, corte + 0.95, 0.52, 1.65, d - 0.02, 0.07, pers);
              });
            }
          const tipo = Math.floor(azar() * 4);
          if (!o.fino) return;
          if (tipo === 0) c.ventana(u, 0.05, 1.3, 2.5, { d, arco: true, marco, vidrio: 0x33241c });
          else if (tipo === 1) {
            // Mural de relieve.
            c.caja(u, 0.8, 2.5, 1.6, d, 0.1, TINTAS[2]);
            o.det(() => {
              c.placa(u, 0.95, 2.2, 1.3, d + 0.12, 0xc9b08a);
              for (let i = -2; i <= 2; i++) c.caja(u + i * 0.42, 1, 0.26, 0.75 + (i & 1) * 0.25, d + 0.1, 0.1, 0x8a6a4a);
            });
          } else {
            c.ventana(u - w * 0.2, 0.05, 1, 2.2, { d, marco, vidrio: 0x2f3f35 });
            c.ventana(u + w * 0.22, 0.95, 1, 1.2, { d, marco });
          }
          o.det(() => {
            if (tipo === 2 && h > 5) {
              // Balconcito de madera con su techito.
              c.caja(u, corte + 0.55, w * 0.8, 0.12, 0, 1.1, marco);
              c.caja(u, corte + 1.4, w * 0.8, 0.09, 1, 0.09, marco);
              for (let i = 0; i <= 8; i++) c.placa(u - w * 0.4 + (i * w * 0.8) / 8, corte + 0.65, 0.07, 0.8, 1.05, marco);
              c.perfil([[u - w * 0.44, corte + 3], [u + w * 0.44, corte + 3], [u + w * 0.44, corte + 3.1], [u - w * 0.44, corte + 3.1]], 0, 1.3, 0x9a8f80);
            }
          });
          c.caja(u, alto, w, 0.18, -0.2, 0.42, marco);
        });
        yield;
      }
      continue;
    }
    // La esquina: larga y angosta, con la punta de 4,7 m hacia la plazoleta.
    o.l.prisma(p, 0, h, 0xc8402f, { foco: 0.4 });
    o.l.prisma(p.map(([x, z]) => [x * 0.995, z + 0.2]), h, 0.1, 0x8d6f5e);
    const lados = [];
    o.caras(p, (c, L) => lados.push([c, L]));
    for (const [c, L] of lados) {
      if (L < 6) {
        const R = 0xc23b2c,
          V = 0x23694a,
          CE = 0x5fb1d3,
          m = L / 2;
        c.caja(m, 0, L, 8.6, 0, 0.12, V, { foco: 0.5 });
        c.placa(m, 0.05, 1.7, 2.5, 0.14, 0x1d1613);
        // Cartel fileteado.
        c.caja(m, 2.75, L - 0.4, 1.25, 0.1, 0.18, 0x7c2a20);
        o.det(() => {
          c.caja(m, 2.65, L - 0.2, 0.12, 0.1, 0.24, ORO);
          c.caja(m, 3.98, L - 0.2, 0.12, 0.1, 0.24, ORO);
          const q = c.p(m, 0.32);
          o.l.cartel("CAMINITO", q[0], 3.38, q[1], L - 0.9, 0.95, { giro: c.giro, color: "#ffd23c", fuente: "900 96px serif", luz: 0.4 });
        });
        // Balcón celeste con las figuras.
        c.caja(m, 4.25, L + 0.2, 0.25, 0, 1.6, CE, { foco: 0.5 });
        c.caja(m, 4.5, L, 0.85, 1.35, 0.16, CE, { foco: 0.5 });
        for (const s of [-1, 1]) c.caja(m + s * (L / 2 - 0.1), 4.5, 0.16, 0.85, 0.1, 1.4, CE, { foco: 0.5 });
        c.perfil(vano(m, 4.6, 2.6, 3.1, 8), 0.1, 0.05, 0x1c1a1c);
        o.det(() => {
          c.perfil([...vano(m, 6.4, 3.1, 1.6, 8).slice(2), ...vano(m, 6.4, 2.6, 1.3, 8).slice(2).reverse()], 0.12, 0.12, CE);
          for (const [u, a, b] of [[-0.95, 0xf2efe6, 0x28344f], [0, 0x1d1d22, 0xf2efe6], [0.95, 0xd5362f, 0x1d1d22]]) {
            const [x, z] = c.p(m + u, 0.8);
            o.figura(x, 4.6, z, 1.75, a);
            o.l.malla(esfera(0.16), 0xd9a583, { x, y: 6.2, z });
            o.caja(x, 6.32, z, 0.34, 0.1, 0.34, b);
            o.barra([x, 5.9, z], [x + (u ? Math.sign(u) : 1) * -0.1, 6.3, z - 0.7], 0.12, a);
          }
        });
        // Columnas rojas y verdes, y el remate celeste con su frontis.
        for (const s of [-1, 1]) {
          c.caja(m + s * (L / 2 - 0.25), 4.3, 0.5, 3.6, 0.05, 0.3, R);
          o.det(() => {
            for (const y of [4.9, 6.1, 7.1]) c.caja(m + s * (L / 2 - 0.25), y, 0.54, 0.35, 0.05, 0.34, 0x2f8f5b);
            c.caja(m + s * (L / 2 - 0.25), 7.5, 0.7, 0.4, 0.05, 0.45, ORO);
          });
        }
        c.caja(m, 7.9, L + 0.5, 0.5, 0, 0.8, CE, { foco: 0.5 });
        c.caja(m, 8.4, L + 0.9, 0.35, 0, 1.1, R, { foco: 0.5 });
        c.perfil([[m - 1.7, 8.75], [m + 1.7, 8.75], [m + 0.9, 9.4], [m, 9.9], [m - 0.9, 9.4]], 0.2, 0.3, 0x8a7f73);
      } else {
        // El paredón: zócalo verde y arriba blanco, amarillo y rojo, con la faja roja del pretil.
        const n = 4,
          w = L / n,
          alto = [0xefe9dc, 0xeeb41f, 0xeeb41f, 0xcf3a33],
          bajo = [0x3f8a4a, 0x3f8a4a, 0xeeb41f, 0xcf3a33],
          cerca = c.p(0, 0)[1] < c.p(L, 0)[1];
        c.fila(0, L, n, (u, j) => {
          const i = cerca ? j : n - 1 - j;
          c.caja(u, 0, w, 3.7, 0, 0.12, bajo[i], { foco: 0.45 });
          c.caja(u, 3.7, w, h - 3.7, 0, 0.1, alto[i], { foco: 0.45 });
          for (const s of [-1, 1]) c.ventana(u + s * w * 0.25, 4.6, 0.95, 1.7, { d: 0.1, marco: 0x7a2f22, hoja: 0x7a2f22 });
          if (o.fino) c.ventana(u + w * 0.2, 0.05, 1.3, 2.7, { d: 0.12, arco: true, marco: 0xcf3a33, vidrio: 0x241c18 });
          o.det(() => {
            c.caja(u - w * 0.22, 1.1, 1.7, 1.5, 0.1, 0.1, 0xcf3a33);
            c.placa(u - w * 0.22, 1.22, 1.45, 1.26, 0.22, 0xd9c7a0);
            for (let q = -1; q <= 1; q++) c.caja(u - w * 0.22 + q * 0.4, 1.25, 0.25, 0.9 + (q & 1) * 0.15, 0.2, 0.06, 0x5b6f8a);
          });
        });
        c.caja(L / 2, h, L, 0.9, -0.15, 0.3, 0xd8574a, { foco: 0.45 });
      }
      yield;
    }
  }
  // Faroles azules de tres brazos a lo largo de la calle.
  for (const [e, s] of FAROLES) {
    const [x, z] = pt([e, s]);
    o.barra([x, 0, z], [x, 4.4, z], 0.14, 0x25508f);
    o.det(() => {
      o.caja(x, 0, z, 0.42, 0.7, 0.42, 0x25508f);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094,
          c = Math.cos(a) * 0.65,
          d = Math.sin(a) * 0.65;
        o.barra([x, 3.7, z], [x + c * 0.7, 4.3, z + d * 0.7], 0.07, 0x25508f);
        o.barra([x + c * 0.7, 4.3, z + d * 0.7], [x + c, 4.1, z + d], 0.07, 0x25508f);
        o.l.cilindro(x + c, 3.55, z + d, 0.1, 0.19, 0.45, 0xffe9b8, { lados: 5, mat: "luz", foco: 1 });
        o.l.cilindro(x + c, 4, z + d, 0.24, 0.03, 0.2, 0x25508f, { lados: 5 });
      }
    });
  }
}
const FAROLES = [[24, 17], [4, 9], [-13, 15.5], [-24, 3.5], [-38, 9], [-46, -5]];
/** Un color un 22 % más oscuro (las canaletas de la chapa). */
const oscuro = (c) => (((c >> 16) * 0.78) << 16) | ((((c >> 8) & 255) * 0.78) << 8) | ((c & 255) * 0.78);

export function* transbordador(o, k) {
  const F = 0x6b7480,
    F2 = 0x5c6571,
    H = 0xaaa498;
  // Los pilones apoyan en las dos orillas; el centro del lugar cae en el agua.
  const y0 = Math.max(k.altura(45, 0), k.altura(-45, 0)) || 0,
    Y = (y) => y0 + y,
    alto = 43,
    B = (a, b, g, c = F) => o.barra([a[0], Y(a[1]), a[2]], [b[0], Y(b[1]), b[2]], g, c, { foco: 0.3 });
  // Cuatro pilones que se afinan, dos por orilla, con riostras entre los dos de cada lado.
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const cx = s * 42.8,
        cz = t * 6,
        p = (y, i) => {
          const f = 1 - y / alto,
            a = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4];
          return [s * (42.4 - 2.6 * (1 - f)) + a[0] * (1.2 + 3.1 * f), 1 + y, t * (6.2 - 1.9 * (1 - f)) + a[1] * (0.9 + 2.1 * f)];
        },
        N = o.fino ? 7 : 2;
      o.caja(cx, Y(-7), cz, 9.8, 8, 7.2, H);
      for (let i = 0; i < 4; i++) {
        B(p(0, i), p(alto, i), 0.62, F2);
        for (let j = 0; j < N; j++) {
          const h0 = (alto * (1 - Math.pow(1 - j / N, 1.15))),
            h1 = (alto * (1 - Math.pow(1 - (j + 1) / N, 1.15)));
          B(p(h0, i), p(h1, i + 1), 0.24);
          o.det(() => {
            B(p(h0, i + 1), p(h1, i), 0.24);
            B(p(h1, i), p(h1, i + 1), 0.28);
          });
        }
      }
      yield;
    }
    // Pórtico entre los dos pilones.
    for (const x of [-1, 1]) {
      const c = (y, t) => [s * (42.4 - 2.6 * (y / alto)) + x * (1.2 + 3.1 * (1 - y / alto)), 1 + y, t * (4 - 0.6 * (y / alto))];
      for (const y of o.fino ? [17, 25, 33, 41] : [25]) B(c(y, -1), c(y, 1), 0.32, F2);
      o.det(() => {
        for (const y of [17, 25, 33]) {
          B(c(y, -1), c(y + 8, 1), 0.2);
          B(c(y, 1), c(y + 8, -1), 0.2);
        }
      });
    }
    // La casilla de máquinas y la escalera, del lado de La Boca.
    if (s > 0)
      o.det(() => {
        o.caja(37, Y(14), -8.2, 5.5, 3, 3.4, 0x8a4a3c);
        o.caja(37, Y(17), -8.2, 6, 0.3, 4, F2);
        o.cara(37, -9.9, 0).placa(0, Y(15.1), 4.6, 1.2, 0.06, 0x44505a, { mat: "vidrio", foco: 0.5 });
      });
  }
  yield;
  // La viga: dos reticulados de 95 m, con el cordón de arriba que baja en las puntas, y el piso y el techo arriostrados.
  const n = 16,
    x = (i) => -47.3 + (i * 94.6) / n,
    base = 44,
    arriba = (i) => {
      const d = Math.min(i, n - i);
      return d === 0 ? 1.6 : d === 1 ? 5.6 : 7 + Math.min(1, (d - 1) / 6);
    };
  for (const z of [-4.3, 4.3]) {
    B([x(0), base, z], [x(n), base, z], 0.75, F2);
    B([x(0), base - 1.7, z], [x(n), base - 1.7, z], 0.4, F2);
    for (let i = 0; i <= n; i++) {
      const a = [x(i), base, z],
        b = [x(i), base + arriba(i), z];
      if (o.fino || i % 2) B(a, b, 0.42);
      if (i === n) continue;
      B(b, [x(i + 1), base + arriba(i + 1), z], 0.65, F2);
      const sube = i < n / 2;
      if (o.fino || i % 2) B(sube ? b : a, sube ? [x(i + 1), base, z] : [x(i + 1), base + arriba(i + 1), z], 0.32);
      o.det(() => {
        B([x(i), base, z], [x(i) + 2.95, base - 1.7, z], 0.16);
        B([x(i) + 2.95, base - 1.7, z], [x(i + 1), base, z], 0.16);
      });
    }
    // Pasarela con baranda por afuera.
    o.caja(0, Y(base - 0.5), z * 1.32, 94, 0.18, 1.5, 0x767d86);
    o.det(() => {
      B([x(0), base + 0.8, z * 1.48], [x(n), base + 0.8, z * 1.48], 0.09);
      for (let i = 0; i <= 32; i++) B([-47 + i * 2.94, base - 0.4, z * 1.48], [-47 + i * 2.94, base + 0.8, z * 1.48], 0.07);
    });
    yield;
  }
  for (let i = 0; i <= n; i++) {
    if (!o.fino && i % 4) continue;
    B([x(i), base, -4.3], [x(i), base, 4.3], 0.35);
    B([x(i), base + arriba(i), -4.3], [x(i), base + arriba(i), 4.3], 0.3);
    if (o.fino && i < n) {
      B([x(i), base, -4.3], [x(i + 1), base, 4.3], 0.2);
      B([x(i), base + arriba(i), 4.3], [x(i + 1), base + arriba(i + 1), -4.3], 0.2);
    }
  }
  yield;
  // La barquilla colgada: carro, reticulado y plataforma con techo, casi en la orilla de La Boca.
  const X = 22;
  o.caja(X, Y(base - 2.5), 0, 9, 0.7, 8, F2);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      B([X + a * 4, base - 2.5, b * 3.6], [X + a * 3, 8.6, b * 3.4], 0.3);
      o.det(() => {
        for (let j = 0; j < 5; j++) {
          const f = (q) => base - 2.5 - (q * (base - 11.1)) / 5,
            g = (q) => 4 - q / 5;
          B([X + a * g(j), f(j), b * 3.6], [X - a * g(j + 1), f(j + 1), b * 3.5], 0.17);
          B([X + a * g(j + 1), f(j + 1), b * 3.5], [X - a * g(j + 1), f(j + 1), b * 3.5], 0.17);
          B([X + a * g(j), f(j), b * 3.6], [X + a * g(j + 1), f(j + 1), -b * 3.5], 0.17);
        }
      });
      B([X + a * 3.6, 8.4, b * 3.8], [X + a * 3.6, 2.2, b * 3.8], 0.28, F2);
    }
  o.caja(X, Y(1.8), 0, 8.4, 0.5, 11.6, F2);
  o.caja(X, Y(8.3), 0, 9, 0.35, 9.6, F2);
  o.det(() => {
    for (const s of [-1, 1]) {
      B([X - 4, 3.4, s * 5.6], [X + 4, 3.4, s * 5.6], 0.12);
      B([X + s * 4, 3.4, -5.6], [X + s * 4, 3.4, 5.6], 0.12);
      for (let i = 0; i <= 8; i++) B([X - 4 + i, 2.3, s * 5.6], [X - 4 + i, 3.4, s * 5.6], 0.06);
    }
    o.caja(X - 2.6, Y(5.2), 0, 2.2, 2.4, 2.6, 0x8a4a3c);
  });
}

// Perfil de la aguja medido sobre una foto de Commons desde el NO (Puente de la Mujer, 28/1/2006): [z, y] del lomo y del
// canto de abajo, en metros desde el pivote y el tablero (z al tramo largo). La cola baja 27 m por el tramo corto, adelante
// queda el hueco en C del talón y de ahí sube derecha a 39° de la vertical hasta 35,5 m.
const AGUJA = [
  [-27, 0.05, -26, -0.3], [-20, 0.75, -18.5, -0.3], [-14, 1.8, -11, -0.3], [-9.6, 3.3, -3.5, -0.3], [-7.6, 4.3, 3.4, -0.2], [-6.2, 5.1, -0.2, 0.9], [-4.6, 6.2, -1.9, 2.5],
  [-2.2, 7.9, -1.9, 4.4], [2, 11.1, 0.9, 7.1], [6, 14.2, 5.6, 10.6], [14, 20.4, 14.2, 17.5], [24, 28.2, 24.5, 26.4], [33.5, 35.6, 33.7, 35.2],
];
// Medio ancho en las mismas estaciones.
const AGUJA_ANCHO = [0.3, 0.75, 1.15, 1.45, 1.6, 1.62, 1.6, 1.55, 1.45, 1.35, 1, 0.6, 0.12];
export function* puenteMujer(o, k) {
  const B = 0xf4f5f3,
    N = { foco: 1 },
    y0 = Math.max(k.altura(0, 84), k.altura(0, -84), k.altura(0, 90), k.altura(0, -90)) || 0,
    PIVOTE = -27,
    // Lomo suave, con el punto más alto sobre el pivote.
    piso = (z) => y0 + 0.25 + 1.9 * Math.max(0, 1 - ((z - PIVOTE) / (z > PIVOTE ? 108 : 54)) ** 2),
    medio = (z) => 3 + 1.7 * Math.exp(-(((z - PIVOTE + 3) / 12) ** 2)),
    n = o.fino ? 44 : 12,
    Z = (i) => -81.5 + (i * 163) / n;
  // Tablero: ala blanca de canto fino y panza en quilla, más honda sobre el pivote; se arma por tramos.
  const seccion = (z) => {
    const w = medio(z),
      y = piso(z),
      h = 0.95 + 1.1 * Math.exp(-(((z - PIVOTE) / 24) ** 2));
    return [[-w, y], [-w - 0.45, y + 0.32], [-w - 0.5, y - 0.1], [-w * 0.42, y - h], [w * 0.42, y - h], [w + 0.5, y - 0.1], [w + 0.45, y + 0.32], [w, y]].map(([a, b]) => [a, b, z]);
  };
  const lomo = [],
    caja = [];
  for (let i = 0; i < n; i++) {
    const a = seccion(Z(i)),
      b = seccion(Z(i + 1));
    for (let j = 0; j < 8; j++) {
      const q = (j + 1) % 8;
      (j === 7 ? lomo : caja).push(...a[j], ...a[q], ...b[q], ...a[j], ...b[q], ...b[j]);
    }
  }
  // Las dos listas quedan mirando hacia afuera según el sentido de la sección.
  o.l.malla(puntos(caja), B, { foco: 0.7 });
  o.l.malla(puntos(lomo), 0xa09a90, { foco: 0.25 });
  yield;
  // La aguja: las estaciones pasadas por Catmull-Rom y una sección de seis lados (lomo angosto, flancos, canto de abajo).
  const base = piso(PIVOTE),
    pasos = o.fino ? 44 : 12,
    cr = (l, u) => {
      const i = Math.min(l.length - 2, Math.floor(u)),
        t = u - i,
        [p0, p1, p2, p3] = [l[Math.max(0, i - 1)], l[i], l[i + 1], l[Math.min(l.length - 1, i + 2)]];
      return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    },
    col = [0, 1, 2, 3].map((c) => AGUJA.map((f) => f[c])),
    en = (u) => col.map((l) => cr(l, u)),
    anillo = (u) => {
      const [za, ya, zb, yb] = en(u),
        w = cr(AGUJA_ANCHO, u),
        m = (s) => [base + ya + (yb - ya) * s, PIVOTE + za + (zb - za) * s];
      return [[0.3, 0], [1, 0.42], [0.62, 1], [-0.62, 1], [-1, 0.42], [-0.3, 0]].map(([x, s]) => [x * w, ...m(s)]);
    };
  const hoja = [],
    fin = AGUJA.length - 1;
  for (let i = 0; i < pasos; i++) {
    const a = anillo((i / pasos) * fin),
      b = anillo(((i + 1) / pasos) * fin);
    for (let j = 0; j < 6; j++) {
      const q = (j + 1) % 6;
      hoja.push(...a[j], ...b[q], ...b[j], ...a[j], ...a[q], ...b[q]);
    }
  }
  o.l.malla(puntos(hoja), B, N);
  yield;
  // Obenques paralelos, del canto de abajo de la aguja al eje del tramo largo.
  const T = o.fino ? 13 : 4;
  for (let i = 0; i < T; i++) {
    const t = i / (T - 1),
      [, , z, y] = en(9.2 + t * 2.7),
      d = 13 + t * 61;
    o.barra([0, base + y, PIVOTE + z], [0, piso(PIVOTE + d) + 0.05, PIVOTE + d], o.fino ? 0.1 : 0.14, 0xe4e7e9, { foco: 0.7 });
  }
  o.det(() => {
    // Parantes de acero volcados para afuera, pasamanos y, en el zócalo, una luz cada dos tramos.
    for (const s of [-1, 1])
      for (let i = 0; i < n; i++) {
        const p = (z, h) => [s * (medio(z) + 0.42 + h * 0.2), piso(z) + h, z],
          a = Z(i),
          b = Z(i + 1);
        for (const [h, g] of [[1.15, 0.09], [0.85, 0.035], [0.58, 0.035]]) o.barra(p(a, h), p(b, h), g, 0xc9cdd0, { foco: 0.4 });
        o.barra(p(a, 0.2), p(a, 1.15), 0.08, 0xc9cdd0);
        if (i % 2) o.caja(s * (medio(a) + 0.16), piso(a) + 0.06, a, 0.2, 0.2, 0.5, 0xffe6b4, { mat: "luz", foco: 1 });
      }
  });
  yield;
  // Pilas: la del pivote, un cáliz de hormigón blanco que se abre; las otras, fuste y cabezal. Abajo, la marca del agua.
  o.l.cilindro(0, y0 - 9, PIVOTE, 1.9, 1.9, 6.6, 0x4a4b48, { lados: o.lados(12) });
  o.l.cilindro(0, y0 - 2.4, PIVOTE, 1.9, 3.3, base - y0 + 0.6, 0xe6e6e1, { lados: o.lados(12), foco: 0.8 });
  for (const [z, r] of [[-56, 0.9], [46, 1.1]]) {
    o.l.cilindro(0, y0 - 9, z, r, r, 6.6, 0x4a4b48, { lados: o.lados(12) });
    o.l.cilindro(0, y0 - 2.4, z, r, r, piso(z) - y0 + 0.9, 0xe6e6e1, { lados: o.lados(12), foco: 0.6 });
    o.l.cilindro(0, piso(z) - 1.5, z, r, r * 2, 0.7, 0xe6e6e1, { lados: o.lados(12), foco: 0.6 });
  }
  for (const s of [-1, 1]) o.caja(0, y0 - 5, s * 81.8, 8.5, 5.15, 2.6, 0xc9c6bd);
}
