// Palermo, Recoleta y Belgrano al aire libre: Planetario, Floralis, Monumento de los Españoles, Puente Blanco y arco del Barrio Chino.
import { Vista, figura, azar } from "./caba-norte-piezas.js";

const { cos, sin, PI, min, max, round } = Math,
  BLANCO = 0xe6e5e0;

// ---------- Planetario: cúpula de 23,4 m sobre un anillo de 34, apoyado en tres patas que llegan a 27 m del centro ----------
const CUPULA = 11.7,
  CENTRO = 12.3; // altura del centro de la esfera: remata en 24
const casquete = (a, b, n, r = CUPULA) => Array.from({ length: n + 1 }, (_, i) => ((a + ((b - a) * i) / n) * PI) / 180).map((q) => [max(0.001, r * cos(q)), CENTRO + r * sin(q)]);
const pata = (v, n) => {
  const R = (j) => 9 + (18 * j) / n,
    alto = (r) => (r < 12 ? 5.2 : 5.2 * (1 - ((r - 12) / 15.2) ** 1.7)),
    ancho = (r) => (r < 15 ? 4.65 : 4.65 - ((r - 15) / 12) * 3.5),
    P = (l, t) => (i, j) => [(i ? 1 : -1) * ancho(R(j)) * l, max(-0.1, alto(R(j)) - t), -R(j)];
  v.tela(P(1, 0), 1, n, 0x94918a).tela(P(1, 0.7), 1, n, 0x77746d, { cruz: true });
  for (const s of [-1, 1]) v.tela((i, j) => [s * ancho(R(j)), max(-0.1, alto(R(j)) - (i ? 0.7 : 0)), -R(j)], 1, n, 0x85827b, { cruz: s < 0 });
};
function* planetario({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.35 });
  v.torno(0, 0, 0, casquete(-17, 90, 14), 0x6c6d75, { lados: 48 });
  v.torno(0, 0, 0, casquete(64, 90, 4, CUPULA + 0.06), 0x8e8e94, { lados: 32 });
  yield;
  // Los puntos claros de las placas; de noche son las luces.
  const punto = [];
  for (let f = 0; f < 17; f++) {
    const e = (-11 + f * 4.4) * (PI / 180),
      n = round(58 * cos(e));
    for (let i = 0; i < n; i++) {
      const a = ((i + (f % 2) / 2) / n) * 2 * PI,
        p = (da, de) => [(CUPULA + 0.05) * cos(e + de) * sin(a + da), CENTRO + (CUPULA + 0.05) * sin(e + de), -(CUPULA + 0.05) * cos(e + de) * cos(a + da)],
        d = 0.012;
      punto.push([p(d / cos(e), 0), p(0, d), p(-d / cos(e), 0), p(0, -d)].reverse());
    }
  }
  v.caras(punto, 0xb9bdc6, { mat: "luz" });
  yield;
  // El anillo vidriado.
  v.torno(0, 0, 0, [[5.5, 0], [5.5, 2.6], [10.5, 4.6], [16.7, 5.2], [17, 5.5], [17, 6.1], [16.5, 6.1]], 0xd8d6cf, { lados: 48 });
  v.torno(0, 0, 0, [[16.4, 6.1], [16.4, 9]], 0x4b5b60, { lados: 48, mat: "vidrio" });
  v.torno(0, 0, 0, [[16.5, 9], [17.1, 9], [17.1, 9.8], [16.6, 9.85]], BLANCO, { lados: 48, foco: 0.9 });
  v.torno(0, 0, 0, [[16.6, 9.8], [11, 10.3]], 0x867f64, { lados: 48 });
  for (let i = 0; i < 48; i++) {
    const w = v.otra({ giro: i * 7.5 });
    w.caja(0, 6.1, -16.45, 0.12, 2.9, 0.14, BLANCO);
    if (i % 2) w.caja(0, 7.2, -16.45, 1.95, 0.07, 0.1, BLANCO);
  }
  yield;
  for (let i = 0; i < 6; i++) {
    const w = v.otra({ giro: 30 + i * 60 });
    w.panel(0, 0.2, -5.35, 5, 2.3, 0x3f4e53, { mat: "vidrio" });
    w.palo([0, 0, -5.6], [4.6, 5, -11], 0.16, 0.16, BLANCO, { lados: 4 }).palo([0, 0, -5.6], [-4.6, 5, -11], 0.16, 0.16, BLANCO, { lados: 4 });
  }
  for (const a of [63, -63, 180]) pata(v.otra({ giro: a }), 12);
  yield;
  // La pasarela de entrada y la explanada de seis lados.
  v.caras([[[-2.2, 0.15, -23], [2.2, 0.15, -23], [2.2, 1.3, -6], [-2.2, 1.3, -6]].reverse()], 0xc9c5ba);
  for (const s of [-1, 1]) {
    v.caras([[[s * 2.2, 0, -23], [s * 2.2, 0.15, -23], [s * 2.2, 1.3, -6], [s * 2.2, 0, -6]]], 0xa9a59b).caras([[[s * 2.2, 0, -23], [s * 2.2, 0.15, -23], [s * 2.2, 1.3, -6], [s * 2.2, 0, -6]].reverse()], 0xa9a59b);
    v.palo([s * 2.1, 1.2, -23], [s * 2.1, 2.35, -7], 0.05, 0.05, BLANCO, { lados: 4 });
    for (let i = 0; i < 7; i++) v.caja(s * 2.1, 0.15 + i * 0.18, -22.6 + i * 2.5, 0.07, 1.05, 0.07, BLANCO);
  }
  v.cil(0, 0, -31.2, 9.3, 9.3, 0.1, 0xbdb7a8, { lados: 6 });
  v.cil(-6, 0, -21, 1.6, 1.6, 0.3, 0xb1aca0, { lados: 14 }).bola(-6, 1.1, -21, 0.85, 0x8f8a80, { lados: 10 }).cil(6, 0, -21, 1.6, 1.6, 0.3, 0xb1aca0, { lados: 14 }).caja(6, 0.3, -21, 0.9, 1.4, 0.9, 0x8f8a80, { giro: 20 });
  yield;
  const l = new Vista(lejos, { foco: 0.35 });
  l.torno(0, 0, 0, casquete(-17, 90, 7), 0x73747c, { lados: 20 }).torno(0, 0, 0, [[5.5, 0], [6, 3], [16.7, 5.2], [17, 6.1]], 0xc9c6be, { lados: 20 }).torno(0, 0, 0, [[16.5, 6.1], [16.5, 9]], 0x4b5b60, { lados: 20, foco: 1 }).torno(0, 0, 0, [[17.1, 9], [17.1, 9.8], [11, 10.3]], BLANCO, { lados: 20, foco: 0.9 });
  for (const a of [63, -63, 180]) pata(l.otra({ giro: a }), 4);
}

// ---------- Floralis Genérica: seis pétalos de acero de 13 × 7 m, 23 m de alto y 32 de ancho abierta ----------
// El acero refleja el cielo por arriba y el parque por abajo: se pinta según para dónde mira cada chapa.
const ACERO = [0x7b8783, 0x8b989b, 0x9aa9b0, 0xa9bac3, 0xb9cad4, 0xc9d9e2, 0xdbe7ed, 0xc2d2dc];
function petalo(v, n, m, borde) {
  const f = (d) => (i, j) => {
      const u = (i / n) * 2 - 1,
        t = j / m,
        w = 4.1 * sin(PI * min(0.5, 0.09 + t * 0.7)) * (t > 0.66 ? Math.sqrt(max(0, 1 - ((t - 0.66) / 0.34) ** 2)) * 0.9 + 0.1 : 1), // el ancho
        r = 2.2 + 12.4 * t ** 0.85 - 1.7 * u * u * sin(PI * min(1, t * 1.1)) * 0.9 + d * 0.6,
        y = 5.2 + 17.6 * t ** 1.35 + 0.9 * u * u * sin(PI * t) - d * 0.5;
      return [u * w, y, -r];
    },
    tono = (k) => (i, j) => ACERO[min(7, max(0, round((j / m) * 5 + k + 1.3 * sin(i * 1.7 + j * 0.8 + k))))];
  v.tela(f(0), n, m, tono(2), { cielo: 0.45 }).tela(f(0.12), n, m, tono(0), { cruz: true, cielo: 0.35 });
  if (borde) for (const i of [0, n]) for (let j = 0; j < m; j++) v.palo(f(0.06)(i, j), f(0.06)(i, j + 1), 0.11, 0.11, 0xdfe7ea, { lados: 4 });
}
function* floralis({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.7 });
  v.torno(0, 0, 0, [[22.6, 0], [22.6, 0.45], [21.8, 0.45], [21.8, 0.2]], 0xb8b3a7, { lados: 48, foco: 0.1 });
  v.cil(0, 0, 0, 21.9, 21.9, 0.28, 0x3d5a63, { lados: 48, foco: 0.05 });
  v.torno(0, 0, 0, [[9, 0.2], [9, 0.5], [0.01, 0.62]], 0xa39e92, { lados: 32, foco: 0.3 });
  yield;
  v.torno(0, 0, 0, [[2.4, 0.5], [1.5, 1.6], [1.1, 3.2], [1.4, 4.6], [2.3, 5.5], [0.4, 6.2]], 0x9aa9b0, { lados: 12 });
  for (let i = 0; i < 6; i++) {
    const w = v.otra({ giro: 30 + i * 60 });
    petalo(w, 8, 13, true);
    // La costilla que lo sostiene y se abre en dos.
    w.palo([0, 3.4, -1], [0, 6.6, -4.9], 0.42, 0.3, 0x8b999f).palo([0, 6.4, -4.7], [1.6, 11.5, -8.9], 0.24, 0.12, 0x8b999f).palo([0, 6.4, -4.7], [-1.6, 11.5, -8.9], 0.24, 0.12, 0x8b999f);
    yield;
  }
  for (const [a, h] of [[10, 15], [100, 14], [190, 14.6], [280, 13.6]]) {
    const w = v.otra({ giro: a });
    w.palo([0, 5.5, -0.5], [0, h - 1.6, -2.2], 0.17, 0.13, 0xc9d3d7).palo([0, h - 1.8, -2.2], [0, h, -2.5], 0.36, 0.28, 0xe7dfc8, { lados: 7 });
  }
  for (let i = 0; i < 12; i++) v.otra({ giro: i * 30 }).caja(0, 0.45, -22.2, 0.5, 0.25, 0.4, 0x9fe0c0, { mat: "luz" });
  yield;
  const l = new Vista(lejos, { foco: 0.7 });
  l.cil(0, 0, 0, 22.6, 22.6, 0.4, 0x57696c, { lados: 24, foco: 0.05 }).cil(0, 0.4, 0, 1.6, 1.8, 5, 0x9aa9b0, { lados: 6 });
  for (let i = 0; i < 6; i++) petalo(l.otra({ giro: 30 + i * 60 }), 4, 6);
}

// ---------- Monumento de los Españoles: 24,5 m de mármol de Carrara sobre base de 10,1 × 11,9 y cuatro grupos de bronce ----------
const MARMOL = 0xe2ddd3,
  BRONCE = 0x3d443b;
const fuste = [[5.35, 1.3], [5.3, 1.8], [5, 2], [5, 3.3], [5.2, 3.45], [5.2, 3.65], [4.6, 3.7], [4.6, 6], [5.1, 6.2], [5.1, 6.6], [4.3, 6.8], [3.5, 8], [3, 10], [2.7, 10.4], [2.45, 16.6], [2.75, 17.6], [2.85, 18.6], [2.4, 18.9], [1.7, 19.6], [1.1, 20], [0.01, 20.05]];
function* espanoles({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.8 }),
    q = azar(77);
  // Estanque, gradas y cuerpo (un poco más hondo que ancho).
  v.torno(0, 0, 0, [[17.2, 0], [17.2, 0.6], [16.4, 0.65], [16.4, 0.3]], 0xbdb7aa, { lados: 40, foco: 0.1 }).cil(0, 0, 0, 16.5, 16.5, 0.42, 0x3f5d5c, { lados: 40, foco: 0.05 });
  for (let i = 0; i < 4; i++) v.caja(0, 0, 0, 18 - i * 1.7, 0.45 + i * 0.3, 19.6 - i * 1.7, i % 2 ? 0xcfc9bd : 0xc3bdb0, { foco: 0.3 });
  v.cuad(0, 0, 0, fuste, MARMOL);
  for (const z of [-1, 1]) v.caja(0, 1.3, z * 5.3, 10, 2.3, 1.3, MARMOL).caja(0, 3.6, z * 5.2, 9.2, 2.6, 1.2, MARMOL).caja(0, 6.05, z * 5.2, 10.2, 0.55, 1.5, MARMOL);
  yield;
  // El friso: un desfile de figuras por cara, casi sueltas del muro.
  for (let c = 0; c < 4; c++) {
    const w = v.otra({ giro: c * 90 }),
      z = c % 2 ? -4.8 : -6;
    for (let i = 0; i < 11; i++) figura(w, -4.1 + i * 0.82 + q() * 0.2, 3.65, z, 2.15 + q() * 0.4, i % 3 ? MARMOL : 0xd3cdc1, { giro: q() * 80 - 40, manos: [[0.3, 0.4 + q() * 0.6, -0.1], [-0.3, 0.4 + q() * 0.5, -0.1]], lados: 5 });
    yield;
    // Los que trepan al pie del fuste, la guirnalda de arriba y la figura de cada esquina.
    for (let i = 0; i < 6; i++) figura(w, -3 + i * 1.2, 6.5 + (2.5 - Math.abs(i - 2.5)) * 0.95, -4.1 + (2.5 - Math.abs(i - 2.5)) * 0.3, 2.1 + q() * 0.6, MARMOL, { giro: q() * 90 - 45, manos: [[0.35, 0.5 + q() * 0.6, 0], [-0.3, 0.8, -0.1]], lados: 5, ancho: 1.25 });
    figura(w, -4.3, 6.6, z < -5 ? -4.6 : -4.2, 2.4, MARMOL, { giro: -45, lados: 5, manos: [[0.4, 1.05, -0.1], [-0.3, 0.5, -0.2]] });
    for (let i = 0; i < 5; i++) figura(w, -2.2 + i * 1.1, 16.6 + (i % 2) * 0.5, -2.65, 2.3, i % 2 ? 0xd6d0c4 : MARMOL, { giro: q() * 60 - 30, lados: 5, ancho: 1.2, manos: [[0.4, 0.8 + q() * 0.4, -0.1], [-0.4, 0.6, -0.1]] });
    w.palo([-2.6, 18.4, -2.6], [-3, 20.4, -3], 0.16, 0.08, MARMOL);
    for (let i = 0; i < 3; i++) w.bola(-1.4 + i * 1.4, 16.1 - (i % 2) * 0.35, -2.5, 0.5, MARMOL, { ey: 0.6, lados: 5 });
    yield;
  }
  // La Constitución arriba, con el manto al viento.
  const r = figura(v, 0, 19.8, 0, 4.75, MARMOL, { lados: 9, manos: [[0.32, 0.55, -0.1], [-0.12, 1, 0.12]] });
  r.palo([-0.4, 3.9, 0.2], [-1.3, 4.6, 0.9], 0.55, 0.2, MARMOL, { lados: 6 }).palo([0, 2.4, 0.3], [-0.9, 0.6, 1.1], 0.7, 0.35, MARMOL, { lados: 6 });
  // Los Andes, el Plata, la Pampa y el Chaco: bronces en las diagonales.
  for (let c = 0; c < 4; c++) {
    const w = v.otra({ giro: 45 + c * 90, foco: 0.15 });
    w.caja(0, 0, -12.6, 5.2, 1.5, 3.6, 0xcac3b5).bola(0, 1.6, -12.4, 1.9, BRONCE, { ex: 1.25, ey: 0.75, lados: 7 }).bola(1.7, 1.6, -12.9, 1, BRONCE, { ey: 0.8 }).bola(-1.6, 1.7, -12.2, 1.1, BRONCE, { ey: 1.1 });
    figura(w, 0.2, 2.2, -12.6, 2.9, BRONCE, { ancho: 1.3, lados: 7, manos: c % 2 ? [[0.3, 1.1, -0.1], [-0.35, 0.3, -0.2]] : [[0.38, 0.35, -0.2], [-0.3, 0.55, -0.25]] });
    figura(w, -1.5, 1.8, -13.2, 1.9, BRONCE, { ancho: 1.4, giro: -50, lados: 5 });
    if (c % 2) w.palo([1.1, 1.6, -12.9], [1.1, 6.2, -12.9], 0.07, 0.05, BRONCE, { lados: 4 });
  }
  yield;
  const l = new Vista(lejos, { foco: 0.7 });
  l.cil(0, 0, 0, 17.2, 17.2, 0.6, 0x6f7f7b, { lados: 20, foco: 0.05 }).caja(0, 0, 0, 16, 1.3, 17.5, 0xc7c1b4).cuad(0, 0, 0, [[5.4, 1.3], [5.2, 6.6], [4, 8.3], [2.9, 10.5], [2.5, 16.5], [3, 17.3], [2.9, 18.9], [1.2, 20]], MARMOL);
  figura(l, 0, 19.8, 0, 4.75, MARMOL, { ancho: 1.25 });
  for (let c = 0; c < 4; c++) l.otra({ giro: 45 + c * 90, foco: 0.1 }).bola(0, 1.4, -12.6, 2.2, BRONCE, { ey: 0.9 }).caja(0, 2.6, -12.6, 1, 2.3, 0.9, BRONCE);
}

// ---------- Puente Blanco (o Griego) del Rosedal: 32 m con las escaleras, 18,4 de tablero, pérgola blanca ----------
function* puente({ cerca, lejos, altura }) {
  // El centro cae en el lago: la cota sale de las dos orillas.
  const orilla = max(altura(0, -17), altura(0, 17), altura(0, 0)),
    hondo = min(0, orilla - 3) - orilla - 0.5,
    B = 0xf0efe9,
    S = 0xdad8cf,
    arma = (v, fino) => {
      const D = 1.75, // tablero sobre la orilla
        A = 9.2;
      v.caja(0, D - 0.4, 0, 5.6, 0.4, 2 * A, S).caja(0, D, 0, 4.4, 0.06, 2 * A, 0xb08d74);
      for (const z of [-A + 0.6, -3.1, 3.1, A - 0.6]) for (const x of [-2.2, 2.2]) v.caja(x, hondo, z, 0.9, D - hondo - 0.4, 0.9, S);
      for (const x of [-2.75, 2.75]) {
        const w = v.otra({ x, giro: x < 0 ? -90 : 90 });
        // Tres arcos rebajados entre los pilares.
        const n = fino ? 24 : 6,
          X = (i) => -A + (i / n) * 2 * A,
          pie = (i) => D - 0.55 - (fino ? 1.5 : 0.9) * Math.abs(((((X(i) + 3.1) % 6.2) + 6.2) % 6.2) / 3.1 - 1) ** 2.4;
        for (const q of [0.15, -0.15]) w.tela((i, j) => [X(i), j ? D + 0.05 : pie(i), q], n, 1, B, { cruz: q < 0 });
        w.tela((i, j) => [X(i), pie(i), j ? 0.15 : -0.15], n, 1, S);
      }
      // Escaleras a cada orilla.
      for (const s of [-1, 1]) {
        for (let i = 0; i < (fino ? 10 : 3); i++) {
          const n = fino ? 10 : 3,
            h = D * (1 - i / n);
          v.caja(0, hondo * 0.3, s * (A + ((i + 0.5) * 6.4) / n), 4.6, h - hondo * 0.3, 6.4 / n, i % 2 ? S : 0xcfccc2);
        }
        for (const x of [-2.5, 2.5]) v.caja(x, hondo * 0.3, s * (A + 6.2), 0.8, 1.2 - hondo * 0.3, 0.8, B);
      }
    };
  const v = new Vista(cerca, { y: orilla, foco: 0.5 }),
    D = 1.75;
  arma(v, true);
  yield;
  for (const x of [-2.55, 2.55]) {
    v.caja(x, D + 0.95, 0, 0.16, 0.12, 18.4, B).caja(x, D + 0.12, 0, 0.12, 0.1, 18.4, B);
    for (let i = 0; i < 8; i++) {
      const z = -8.05 + i * 2.3;
      v.caja(x, D, z - 1.15, 0.6, 0.55, 0.6, B).caja(x, D, z - 1.15, 0.17, 3.5, 0.17, B);
      // Baranda en cruz.
      v.palo([x, D + 0.2, z - 0.85], [x, D + 0.95, z + 0.85], 0.045, 0.045, B, { lados: 4 }).palo([x, D + 0.95, z - 0.85], [x, D + 0.2, z + 0.85], 0.045, 0.045, B, { lados: 4 });
      v.palo([x, D + 2.7, z - 1.15], [x * 0.7, D + 3.5, z - 1.15], 0.05, 0.05, B, { lados: 4 }).palo([x, D + 2.8, z - 1.15], [x, D + 3.5, z - 0.4], 0.05, 0.05, B, { lados: 4 });
    }
    v.caja(x, D, 9.2, 0.6, 0.55, 0.6, B).caja(x, D, 9.2, 0.17, 3.5, 0.17, B);
    v.caja(x, D + 3.5, 0, 0.14, 0.24, 19.6, B);
    for (const s of [-1, 1]) v.palo([x, D + 1, s * 9.2], [x, 1, s * 15.4], 0.08, 0.08, B, { lados: 4 });
  }
  yield;
  for (let i = 0; i < 30; i++) v.caja(0, D + 3.74, -9.5 + (i * 19) / 29, 6.2, 0.14, 0.09, B);
  for (const x of [-1.5, 0, 1.5]) v.caja(x, D + 3.62, 0, 0.09, 0.12, 19.4, B);
  for (const z of [-6, 0, 6]) v.bola(0, D + 3.1, z, 0.22, 0xfff6e0, { mat: "luz", lados: 8 });
  yield;
  const l = new Vista(lejos, { y: orilla, foco: 0.5 });
  arma(l, false);
  for (const x of [-2.55, 2.55]) {
    l.caja(x, D + 0.5, 0, 0.12, 0.5, 18.4, B).caja(x, D + 3.5, 0, 0.14, 0.3, 19.6, B);
    for (let i = 0; i < 9; i++) l.caja(x, D, -9.2 + i * 2.3, 0.2, 3.5, 0.2, B);
  }
  for (let i = 0; i < 12; i++) l.caja(0, D + 3.74, -9.5 + (i * 19) / 11, 6.2, 0.14, 0.2, B);
}

// ---------- Arco del Barrio Chino: 11 m, dos pilares de granito, dintel tallado y tres techos de tejas esmaltadas ----------
const TEJA = 0xd9701c,
  VERDE = 0x1f4a3e;
/** Techo de alero levantado: largo w, fondo d. */
function techo(v, x, y, w, d, h, fino) {
  const n = fino ? 12 : 4,
    m = fino ? 3 : 1,
    p = (s) => (i, j) => {
      const u = (i / n) * 2 - 1,
        t = j / m;
      return [x + u * (w / 2) * (1 - 0.1 * t), y + h * t ** 1.35 + 0.42 * u ** 6 * (1 - t * 0.5), s * (d / 2) * (1 - t)];
    };
  v.tela(p(-1), n, m, (i) => (i % 2 ? TEJA : 0xc7621a), { cruz: true }).tela(p(1), n, m, (i) => (i % 2 ? TEJA : 0xc7621a));
  v.tela((i, j) => [p(-1)(i, 0)[0], p(-1)(i, 0)[1] - 0.02, (j - 0.5) * d], n, 1, 0x7c2a1e);
  if (!fino) return;
  v.caja(x, y + h - 0.1, 0, w * 0.86, 0.34, 0.3, TEJA);
  for (let i = 0; i < 24; i++) for (const s of [-1, 1]) {
    const q = p(s)((i / 23) * n, 0);
    v.caja(q[0], q[1] - 0.12, q[2], 0.16, 0.2, 0.12, 0xe8a13a);
  }
  // Dragones de la cumbrera, dados como bultos con cola.
  for (const s of [-1, 1]) {
    const X = x + s * w * 0.4;
    v.bola(X, y + h + 0.32, 0, 0.26, 0xe39a2e, { ex: 1.5, lados: 6 }).palo([X, y + h + 0.3, 0], [X + s * 0.3, y + h + 0.95, 0], 0.14, 0.05, 0xe39a2e).palo([X - s * 0.2, y + h + 0.2, 0], [X - s * 1.1, y + h + 0.45, 0], 0.13, 0.05, 0xe39a2e);
    for (const z of [-1, 1]) for (let i = 0; i < 3; i++) v.caja(x + s * w * (0.46 - i * 0.03), y + 0.35 + i * 0.16, z * d * (0.4 - i * 0.07), 0.13, 0.32, 0.13, 0xe39a2e);
  }
}
function leon(v, x, z) {
  const w = v.otra({ x, z }),
    B = 0xdcdad2;
  w.caja(0, 0, 0, 1.1, 0.25, 1.5, 0x8c8983).caja(0, 0.25, 0, 0.95, 0.8, 1.3, B).caja(0, 1.05, 0, 1.1, 0.15, 1.45, B);
  w.palo([0, 1.3, 0.35], [0, 2.1, -0.15], 0.45, 0.32, B, { lados: 7 }).bola(0, 1.5, 0.35, 0.45, B, { ex: 0.9 }).bola(0, 2.35, -0.22, 0.44, 0xcfcdc5, { lados: 7 }).bola(0, 2.28, -0.5, 0.25, B).palo([0, 1.5, 0.6], [0, 2.3, 0.75], 0.12, 0.2, B);
  for (const s of [-1, 1]) w.palo([s * 0.24, 1.2, -0.48], [s * 0.2, 2, -0.2], 0.12, 0.15, B);
}
function* chino({ cerca, lejos }) {
  const V = new Vista(cerca, { foco: 0.55 }),
    v = V.otra({ y: -0.7 }), // los pilares entran en el piso
    G = 0xb39a8b,
    arma = (v, fino) => {
      for (const s of [-1, 1]) v.caja(s * 4.7, 0, 0, 1.25, 7.3, 1.25, G).caja(s * 4.7, 0, 0, 1.7, 1.8, 1.9, 0x9b8a7e);
      v.caja(0, 5.75, 0, 8.2, 1.05, 0.9, 0x9fa19a).caja(0, 7, 0, 11.4, 0.5, 1.3, 0xa7a59d);
      for (const s of [-1, 1]) v.caja(s * 3.9, 7.5, 0, 3.8, 0.7, 1, VERDE), techo(v, s * 4.35, 8.2, 5.1, 2.9, 0.75, fino);
      v.caja(0, 7.5, 0, 4.2, 2.2, 1.05, G).caja(0, 9.7, 0, 4.4, 0.55, 1.4, VERDE);
      techo(v, 0, 10.05, 6.3, 3.3, 0.95, fino);
    };
  arma(v, true);
  yield;
  // Ménsulas de colores bajo los aleros y el dintel tallado.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) v.caja(-1.9 + i * 0.475, 9.78, s * 0.85, 0.22, 0.36, 0.4, i % 2 ? 0x2d6f9a : 0xa8322a);
    for (const e of [-1, 1]) for (let i = 0; i < 7; i++) v.caja(e * (2.5 + i * 0.52), 7.72, s * 0.66, 0.22, 0.38, 0.4, i % 2 ? 0x2d6f9a : 0xa8322a);
    for (let i = 0; i < 7; i++) v.caja(-3.3 + i * 1.1, 5.98, s * 0.46, 0.85, 0.6, 0.08, i % 2 ? 0x8b918b : 0xbab7ab);
    for (const e of [-1, 1]) {
      v.caja(e * 3.75, 5.2, 0, 0.7, 0.55, 0.5, 0x9fa19a).caja(e * 4.7, 1.3, s * 0.63, 0.8, 5.4, 0.04, 0xa58c7e);
      v.caja(e * 1.75, 7.75, s * 0.55, 0.25, 1.75, 0.08, 0xc9b8a8);
    }
    v.caja(0, 7.75, s * 0.55, 3.2, 1.7, 0.06, 0xc9b8a8);
    cerca.cartel("城國中", 0, 7.9, s * 0.6, 2.7, 1.25, { giro: s > 0 ? 180 : 0, fondo: "#1d3a35", color: "#e9c65a", fuente: "700 92px serif", luz: 0.15 });
  }
  leon(V, -4.9, -3.4);
  leon(V, 4.9, -3.4);
  yield;
  // Los mástiles con el dragón y los faroles rojos.
  for (const s of [-1, 1]) {
    V.cil(s * 6.6, 0, 3, 0.11, 0.09, 6.5, 0x6d1d1c, { lados: 6 }).caja(s * 6.6 - s * 0.62, 3.9, 3, 1, 2.1, 0.05, 0x7e2422);
    V.cil(s * 2, 4.05, 0.1, 0.012, 0.012, 1, 0x222222, { lados: 3 }).bola(s * 2, 3.85, 0.1, 0.42, 0xc8221b, { mat: "luz", ey: 0.8, lados: 9 }).cil(s * 2, 3.25, 0.1, 0.02, 0.1, 0.3, 0xe8b33a, { lados: 5 });
  }
  arma(new Vista(lejos, { foco: 0.5, y: -0.7 }), false);
}

export default { planetario, floralis, espanoles, "puente-rosedal": puente, "arco-chino": chino };
