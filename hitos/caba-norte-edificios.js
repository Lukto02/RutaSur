// Edificios grandes del norte: Facultad de Derecho, Estadio Monumental y Biblioteca Nacional.
import { Vista } from "./caba-norte-piezas.js";

const { cos, sin, PI, min, max, abs, sign, round } = Math;

// ---------- Facultad de Derecho: 129 × 88 m, pórtico de 14 columnas de 2 m de diámetro y 15 de alto sobre la escalinata ----------
const PIEDRA = 0xa59d8e,
  CLARA = 0xb5ad9e,
  SOMBRA = 0x8d8577,
  PISO = 5.5; // altura del pórtico
function* derecho({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.25 }),
    cuerpo = (v) => {
      v.caja(0, 0, 21, 129, 23.4, 82, PIEDRA).caja(0, 0, 65, 109, 23.4, 6.4, PIEDRA).caja(0, 23.4, 21, 130, 0.7, 83, CLARA).caja(0, 24.1, 21, 126.5, 0.5, 79.5, SOMBRA);
      v.caja(0, 5, -13.6, 98, 20.6, 16, PIEDRA).caja(0, 25.6, -13.6, 99, 0.9, 17, CLARA);
      for (const s of [-1, 1]) v.caja(s * 42.6, 0, -16.9, 12.8, 25.2, 11.6, CLARA);
      v.caja(0, 20.4, -23.7, 72.5, 3.4, 5.4, CLARA).caja(0, 23.8, -23.9, 74, 0.8, 6.2, PIEDRA);
    },
    grada = (v, n) => {
      // Dos tramos con descanso. Debajo del pórtico queda el paso de la calle interna: 8 m libres.
      for (let i = 0; i < n; i++) {
        v.caja(0, (i * 2.5) / n, -57 + (i * 10) / n + (22 - (i * 10) / n) / 2, 77, 2.5 / n, 22 - (i * 10) / n, i % 2 ? 0x9a9284 : 0xa39b8c);
        v.caja(0, 2.5 + (i * 3) / n, -44 + (i * 9) / n + (9 - (i * 9) / n) / 2, 68, 3 / n, 9 - (i * 9) / n, i % 2 ? 0x9a9284 : 0xa39b8c);
      }
      v.caja(0, 4.7, -29.5, 77, 0.8, 13, CLARA);
    };
  cuerpo(v);
  grada(v, 12);
  yield;
  // Columnas dóricas, arquitrabe con triglifos y el muro del fondo con los ventanales.
  for (let i = 0; i < 14; i++) {
    const x = (i - 6.5) * 5;
    v.cil(x, PISO, -25, 1.02, 0.84, 13.9, CLARA, { lados: 14, abierto: true }).torno(x, PISO + 13.9, -25, [[0.84, 0], [1.2, 0.35], [1.2, 0.4]], CLARA, { lados: 14 }).caja(x, PISO + 14.3, -25, 2.5, 0.6, 2.5, CLARA);
    v.caja(x, 21.3, -26.45, 1.1, 1.8, 0.12, PIEDRA);
    if (i < 13) v.panel(x + 2.5, PISO, -21.75, 2.9, 11.5, 0x2c3032, { mat: "vidrio" }).caja(x + 2.5, PISO + 4.2, -21.8, 2.9, 0.5, 0.15, SOMBRA).caja(x + 2.5, 21.3, -26.45, 1.1, 1.8, 0.12, PIEDRA);
  }
  yield;
  v.caja(0, 0, -30.9, 76, 4.7, 0.01, 0x55514a);
  for (const s of [-1, 1]) {
    // Pedestales con farola a los lados de la escalinata.
    v.caja(s * 36, 0, -39.5, 4.4, 6.6, 9, CLARA).caja(s * 36, 6.6, -39.5, 4.8, 0.4, 9.4, PIEDRA);
    v.cil(s * 36, 7, -41, 0.45, 0.16, 1.2, 0x3f4a45, { lados: 8 }).cil(s * 36, 8, -41, 0.13, 0.1, 6, 0x3f4a45, { lados: 6 });
    for (let i = 0; i < 4; i++) v.bola(s * 36 + 0.6 * cos((i * PI) / 2), 13.8, -41 + 0.6 * sin((i * PI) / 2), 0.24, 0xfff3d6, { mat: "luz", lados: 6 });
    v.bola(s * 36, 14.4, -41, 0.28, 0xfff3d6, { mat: "luz", lados: 6 });
    // Ventanas: frentes laterales, costados y fondo, cuatro pisos.
    for (let p = 0; p < 4; p++) {
      const y = [1.6, 6.6, 11.8, 17.2][p],
        h = [2.4, 3.4, 3.6, 3.4][p];
      for (let i = 0; i < 3; i++) v.panel(s * (52.5 + i * 4.4), y, -20.06, 1.7, h, 0x353b3d, { mat: "vidrio" }).caja(s * (52.5 + i * 4.4), y - 0.3, -20.1, 2.1, 0.3, 0.25, CLARA);
      for (let i = 0; i < 17; i++) v.panel(s * 64.56, y, -16 + i * 4.6, 1.7, h, 0x353b3d, { mat: "vidrio", giro: s * 90 });
      for (let i = 0; i < 11; i++) v.panel(s * (3 + i * 4.8), y, 68.26, 1.7, h, 0x353b3d, { mat: "vidrio", giro: 180 });
    }
    v.caja(s * 57, 22, -20.2, 14.4, 0.4, 0.5, CLARA).caja(s * 64.6, 5.4, 21, 0.4, 0.4, 82.4, CLARA).caja(s * 57, 5.4, -20.2, 14.8, 0.4, 0.5, CLARA);
    yield;
  }
  // Lo que asoma en la azotea.
  for (const [x, z, w, d, h] of [[-30, 5, 9, 6, 3], [12, 10, 14, 7, 3.4], [38, 30, 8, 12, 2.6], [-20, 40, 16, 8, 2.8]]) v.caja(x, 24.5, z, w, h, d, SOMBRA);
  yield;
  const l = new Vista(lejos, { foco: 0.25 });
  cuerpo(l);
  grada(l, 3);
  l.panel(0, PISO, -21.7, 72, 15, 0x4a4945);
  for (let i = 0; i < 14; i++) l.cil((i - 6.5) * 5, PISO, -25, 1, 0.9, 15, CLARA, { lados: 5, abierto: true });
  for (const s of [-1, 1]) for (let p = 0; p < 4; p++) l.panel(s * 57, [1.6, 6.6, 11.8, 17.2][p], -20.1, 10.5, 3, 0x6d6a63).panel(s * 64.6, [1.6, 6.6, 11.8, 17.2][p], 21, 76, 3, 0x77736b, { giro: s * 90 });
}

// ---------- Estadio Monumental: óvalo de 208 × 252 m y 33 de alto ----------
const ROJO = 0xc8202a,
  HORM = 0xb4b1aa,
  NOCHE = 0x2b2c30,
  LUGAR = 0xe6e4de;
const giroBarrido = (n) => (i) => (i / n) * 2 * PI,
  super_ = (a, b, e) => (t) => [a * sign(cos(t)) * abs(cos(t)) ** (2 / e), b * sign(sin(t)) * abs(sin(t)) ** (2 / e)],
  AFUERA = super_(104, 126, 2.05),
  ADENTRO = super_(45, 63, 4.5);
/** Anillo del estadio: r de 0 (césped) a 1 (borde de afuera). */
const anillo = (v, n, perfil, pinta, o) => {
  const T = giroBarrido(n);
  return v.tela((i, j) => {
    const [r, y] = perfil[j],
      a = AFUERA(T(i)),
      b = ADENTRO(T(i));
    return [b[0] + (a[0] - b[0]) * r, y, b[1] + (a[1] - b[1]) * r];
  }, n, perfil.length - 1, pinta, o);
};
/** Las bandas rojas de la bandeja alta: una V cada octavo de vuelta. */
const alta = (n) => (i, j) => {
  const c = n / 8;
  return abs(abs((i % c) - c / 2 + 0.5) - (5 - j) * (c / 11)) < c / 9 ? ROJO : LUGAR;
};
const torre = (v, x, z, fino) => {
  for (let i = 0; i < 9; i++) v.cil(x, i * 3.1, z, 5.6, 5.6, 1.35, i % 2 ? HORM : LUGAR, { lados: fino ? 14 : 7 });
  v.cil(x, 0, z, 4.7, 4.7, 27.5, NOCHE, { lados: fino ? 12 : 6 });
};
const pantalla = (v, s) => {
  const w = v.otra({ z: s * 119, giro: s > 0 ? 180 : 0 });
  for (const e of [-1, 1]) w.cil(e * 11.5, 0, -5, 1.5, 1.5, 38, ROJO, { lados: 8 }).cil(e * 11.5, 38, -5, 1.6, 1.6, 0.5, LUGAR, { lados: 8 });
  w.caja(0, 27.5, -5, 20, 10, 1.6, 0x1c1d21).panel(0, 28.3, -5.85, 18.5, 1.2, ROJO).panel(0, 28.2, -4.15, 18.8, 8.6, 0x3a4350, { giro: 180, foco: 1 });
};
function* monumental({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.2 }),
    N = 96;
  // Césped, con los cortes, y las líneas.
  v.tela((i, j) => [-34 + j * 68, 0.12, -52.5 + (i * 105) / 14], 14, 1, (i) => (i % 2 ? 0x4c8f3f : 0x5aa04a));
  anillo(v, 48, [[0, 0.1], [-0.4, 0.1]], 0x4a7f44, { cruz: true });
  const L = (x, z, w, d) => v.caja(x, 0.13, z, w, 0.03, d, 0xf2f2ee);
  for (const s of [-1, 1]) L(s * 34, 0, 0.18, 105), L(0, s * 52.5, 68, 0.18), L(0, s * 36, 40.3, 0.18), L(s * 20.15, 44.2, 0.18, 16.5), L(s * 20.15, -44.2, 0.18, 16.5), v.caja(0, 0.1, s * 52.5, 7.3, 2.44, 0.12, 0xf2f2ee);
  L(0, 0, 68, 0.18);
  yield;
  // Bandejas: baja y media oscuras, alta blanca con las bandas.
  anillo(v, N, [[0.02, 0.1], [0.02, 1.6], [0.12, 4], [0.24, 7.2], [0.36, 10.6]], (i, j) => (!j ? ROJO : i % 12 < 1 ? LUGAR : j === 3 ? 0x7d1a22 : 0x3b3d44));
  yield;
  anillo(v, N, [[0.36, 10.6], [0.4, 10.6], [0.4, 13.2]], (i, j) => (j ? (i % 2 ? 0x59606a : 0x40454e) : HORM));
  anillo(v, N, [[0.37, 13], [0.37, 14.6], [0.5, 17.4], [0.62, 20.4], [0.74, 23.4], [0.86, 26.4], [0.97, 29.2]], (i, j) => (j ? alta(N)(i, j - 1) : LUGAR));
  yield;
  // Por afuera: pretil, losas de cada piso, muro hundido y los pórticos de hormigón.
  anillo(v, N, [[0.97, 29.2], [1.01, 29.4], [1.01, 25.8], [0.96, 25.6]].reverse(), (i, j) => (j === 1 ? LUGAR : HORM), { cruz: true });
  anillo(v, N, [[1.012, 26.6], [1.012, 27.4]], ROJO, { cruz: true });
  yield;
  for (const [y, c] of [[5.6, HORM], [11.2, LUGAR], [16.8, HORM], [21.6, LUGAR]]) anillo(v, N, [[0.86, y], [0.985, y], [0.985, y + 1.3], [0.86, y + 1.3]], c, { cruz: true });
  yield;
  anillo(v, N, [[0.88, 0], [0.88, 25.8]], (i) => (i % 8 < 1 ? 0x7d1a22 : i % 3 ? 0x3a3b3f : 0x4b4c50), { cruz: true });
  yield;
  const T = giroBarrido(N);
  for (let i = 0; i < N; i += 1.5) {
    const [x, z] = AFUERA(T(i)),
      [u, w] = AFUERA(T(i) + 0.01),
      g = (Math.atan2(w - z, u - x) * 180) / PI;
    v.otra({ x: x * 0.985, z: z * 0.985, giro: g }).caja(0, 0, 0, 0.8, 26, 3.4, i % 12 ? HORM : LUGAR);
  }
  yield;
  for (const [x, z] of [[107, -45], [107, 43], [-52, -112], [54, -110], [-54, 112], [58, 110]]) torre(v, x, z, true);
  yield;
  pantalla(v, 1);
  pantalla(v, -1);
  // El cuerpo bajo del este y el acceso sobre Udaondo.
  v.caja(122, 0, 0, 30, 8, 52, LUGAR).caja(122, 8, 0, 31, 0.8, 53, ROJO);
  for (let i = 0; i < 10; i++) v.panel(137.06, 1.5, -22.5 + i * 5, 3.6, 4.6, 0x39444c, { mat: "vidrio", giro: 90 });
  yield;
  // El nombre en el frente de Udaondo (oeste): letras rojas sobre el pretil claro.
  cerca.cartel("RIVER PLATE", -106.4, 23.8, 0, 42, 4.6, { giro: -90, fondo: "#eeece6", color: "#c8202a", fuente: "900 104px sans-serif", luz: 0.25 });
  for (let i = 0; i < 20; i++) {
    const [x, z] = AFUERA((i / 20) * 2 * PI + 0.1);
    v.palo([x * 0.96, 29, z * 0.96], [x * 0.93, 34.5, z * 0.93], 0.18, 0.12, 0x8c8f93, { lados: 4 }).caja(x * 0.925, 34, z * 0.925, 3.4, 1.4, 0.5, 0xf4f1e4, { mat: "luz", giro: (Math.atan2(x, -z) * 180) / PI });
  }
  yield;
  const l = new Vista(lejos, { foco: 0.2 }),
    n = 40;
  anillo(l, n, [[0.98, 0], [1, 25.8]], (i) => (i % 2 ? 0x77756f : 0x8d8a83), { cruz: true });
  anillo(l, n, [[1.01, 25.8], [1.01, 29.4]], LUGAR, { cruz: true });
  anillo(l, n, [[1.0, 11.2], [1.0, 12.5]], LUGAR, { cruz: true });
  anillo(l, n, [[0.37, 14], [0.97, 29.3]], (i) => (i % 5 < 1 ? ROJO : LUGAR));
  anillo(l, n, [[0, 0.2], [0.37, 11]], 0x3b3d44);
  l.tela((i, j) => [-45 + j * 90, 0.12, -62 + i * 124], 1, 1, 0x529645).caja(122, 0, 0, 30, 8.8, 52, LUGAR);
  for (const [x, z] of [[107, -45], [107, 43], [-52, -112], [54, -110], [-54, 112], [58, 110]]) l.cil(x, 0, z, 5.6, 5.6, 26, 0x86847e, { lados: 8 });
  pantalla(l, 1);
  pantalla(l, -1);
}

// ---------- Biblioteca Nacional: 71 × 41 m en el aire, colgada de cuatro pilares ----------
const GRIS = 0xa1978a,
  GRIS2 = 0x857c70,
  AZUL = 0x3f6079,
  AMAR = 0xc9973c;
/** Tronco de base rectangular: medios lados [x, z] abajo y arriba. */
const tronco = (v, y0, a, y1, b, color, o) => {
  const P = ([x, z], y) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]],
    p = P(a, y0),
    q = P(b, y1);
  return v.caras([0, 1, 2, 3].map((i) => [p[(i + 1) % 4], p[i], q[i], q[(i + 1) % 4]]).concat([[p[0], p[1], p[2], p[3]], [q[3], q[2], q[1], q[0]]]), color, o);
};
function* biblioteca({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.35 });
  v.caja(0, 0, 0, 40.5, 0.25, 70.5, 0xaaa496, { foco: 0.1 });
  const masa = (v) => {
    for (const x of [-11, 11]) for (const z of [-17.5, 17.5]) v.caja(x, 0, z, 4.4, 16.5, 7.5, GRIS);
    tronco(v, 15, [13.5, 27], 18.6, [20.4, 35.4], GRIS2);
    v.caja(0, 18.6, 0, 40.8, 1.5, 70.8, GRIS).caja(0, 20.1, 0, 36.5, 9.6, 66.5, GRIS2);
    v.caja(0, 21.8, 0, 38.6, 2.2, 68.6, GRIS).caja(0, 30, 0, 39, 0.9, 69, GRIS);
    tronco(v, 30.9, [11, 27], 32.4, [8, 24], AMAR);
    v.caja(-4, 30.9, -9, 7, 5.4, 8, GRIS2).caja(5, 30.9, 8, 7, 5, 9, GRIS2).caja(-5, 30.9, 18, 5, 3.8, 6, AMAR);
  };
  masa(v);
  yield;
  // Bandas de ventanas: la baja, corrida, y la de la sala de lectura, más alta y volcada.
  for (let c = 0; c < 4; c++) {
    const largo = c % 2,
      w = v.otra({ giro: c * 90 }),
      a = largo ? 66.5 : 36.5,
      z = largo ? -18.3 : -33.3,
      n = largo ? 26 : 14;
    w.panel(0, 20.15, z - 0.05, a, 1.6, AZUL, { mat: "vidrio" });
    w.caras([[[a / 2 + 0.7, 30, z - 1.1], [a / 2, 24.2, z - 0.15], [-a / 2, 24.2, z - 0.15], [-a / 2 - 0.7, 30, z - 1.1]]], AZUL, { mat: "vidrio" });
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * a;
      w.palo([x, 24.2, z - 0.2], [x * 1.02, 30, z - 1.2], 0.09, 0.09, 0xd4d2ca, { lados: 4 });
      if (i % 2) w.caja(x, 20.1, z - 0.1, 0.4, 1.7, 0.2, GRIS);
    }
    for (const y of [26, 28]) w.caja(0, y, z - 0.15 - (y - 24) * 0.165, a, 0.1, 0.1, 0xd4d2ca);
    // Parasoles ondulados y los caños amarillos.
    for (let i = 0; i < (largo ? 6 : 3); i++) {
      const m = largo ? 6 : 3,
        x = ((i + 0.5) / m - 0.5) * (a + 1);
      w.palo([x - a / m / 2.3, 23.2 - (i % 2) * 0.35, z - 1.15], [x + a / m / 2.3, 23.2 - (i % 2) * 0.35, z - 1.15], 0.42, 0.42, i % 3 === 1 ? AMAR : GRIS, { lados: 6 });
    }
    // Vigas en voladizo bajo la bandeja.
    const m = largo ? 10 : 6;
    for (let i = 0; i < m; i++) {
      const x = ((i + 0.5) / m - 0.5) * (largo ? 58 : 34),
        q = largo ? 20.2 : 35.2;
      w.palo([x * 0.85, 15.2, -(q - 7)], [x, 18.4, -(q - 0.6)], 0.75, 0.45, GRIS, { lados: 4 });
    }
  }
  yield;
  // Los cuerpos que cuelgan en las puntas, con dos bandas de ventanas.
  for (const s of [-1, 1]) {
    const w = v.otra({ giro: s > 0 ? 180 : 0 });
    w.caja(0, 7.6, -26, 22, 1.3, 8.5, GRIS).caja(0, 8.9, -25.6, 20.6, 5.6, 7.4, GRIS2).caja(0, 11.2, -26, 22, 1, 8.5, GRIS).caja(0, 14.4, -25.6, 21, 0.6, 7.8, GRIS);
    for (const y of [8.95, 12.25]) {
      w.panel(0, y, -30.05, 21, 2.2, AZUL, { mat: "vidrio" });
      for (let i = 0; i < 10; i++) w.caja(-9.45 + i * 2.1, y, -30.1, 0.12, 2.2, 0.12, 0xd4d2ca);
    }
    for (const x of [-7, 0, 7]) w.caja(x, 14.8, -26, 0.5, 4, 0.5, GRIS);
    for (const x of [-13.6, 13.6]) w.caja(x, 0, -17.5, 0.9, 15.4, 2.4, AMAR);
  }
  yield;
  // La planta baja: el acceso vidriado y el ascensor.
  v.caja(0, 0.25, 0, 15, 4.3, 24, 0x36454d, { mat: "vidrio" }).caja(0, 4.4, 0, 16.5, 0.6, 26, GRIS).caja(0, 4.2, -13.4, 11, 0.8, 3, GRIS).cil(0, 5, 0, 5.5, 7.5, 10.2, GRIS2, { lados: 12 });
  for (const x of [-7.2, 7.2]) v.caja(x, 0.25, -14, 1.3, 4, 1.6, GRIS);
  cerca.cartel("BIBLIOTECA NACIONAL", 0, 4.6, -14.95, 9.6, 0.62, { fondo: "#a1978a", color: "#f4f2ec", fuente: "700 88px sans-serif" });
  v.caja(8.6, 0.25, 10, 3, 15, 3, 0x2d6fae, { mat: "vidrio" });
  yield;
  const l = new Vista(lejos, { foco: 0.35 });
  masa(l);
  l.caja(0, 24.2, 0, 38, 5.8, 68, AZUL, { foco: 1 }).caja(0, 20.15, 0, 36.8, 1.6, 66.8, AZUL).caja(0, 7.6, -26, 22, 7, 8.5, GRIS2).caja(0, 7.6, 26, 22, 7, 8.5, GRIS2).cil(0, 0, 0, 8, 7.5, 15.2, GRIS2, { lados: 8 });
}

export default { "facultad-derecho": derecho, "monumental-river": monumental, "biblioteca-nacional": biblioteca };
