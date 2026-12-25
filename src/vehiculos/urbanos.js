// Los colectivos urbanos armados por código, con las piezas de los camiones (camion-piezas.js), como los micros: hasta ahora el único era el O 405.
//   bajo:  el de piso bajo de hoy, 11,2 m, con el cartel de leds negro arriba, los faros redondos en racimo y la puerta del medio ancha;
//   corto: el de motor adelante de las líneas de barrio y del interior, 9,4 m, piso alto, puerta trasera detrás del eje y el número en un cartel blanco.
// Sin marca ni empresa: el color es el de la línea (city.js) y la librea, un dibujo inventado. z = 0 es la trompa y crece para atrás en negativo; la puerta va
// del lado -x. Devuelve también `vanos`: dónde están las puertas, para abrirlas (puertas-colectivo.js) y para el que sube (colectivos.js).
import { AMBER, ALU, BLACK, BLANCA, CHASSIS, CHROME, DARKGREY, GALIBO, GALIBO_R, GLASS, GOMA, GRILLE, HEAD, PAINT, PAINT_DARK, PLASTICO, REFLECT_RED, RUBBER, TAIL, TAZA, WHITE, axle, box, boxAt, cyl, decalX, decalZ, disco, lente, mat, mudflap, plate, rbox, sweep } from "./camion-piezas.js";

// Los pasajeros: siluetas apagadas pintadas en el vidrio. Aspereza 0,05, como el vidrio: el sombreador les deja el reflejo del cielo encima.
const vidriado = (hex) => mat(hex, 0, 0.05, 0.2),
  PIEL = [0x8f6f5a, 0x7a5a46, 0xa3826b].map(vidriado),
  PELO = [0x15110f, 0x2b201a, 0x4c4743].map(vidriado),
  ROPA = [0x31435a, 0x6b2f2c, 0x8d8f8c, 0x2c3a30, 0x4a4a52, 0x7d6a3e].map(vidriado),
  ASIENTO = vidriado(0x1c2c40);

/**
 * La gente sentada en una ventanilla corrida de z0 a z1 (z1 más atrás), con el borde de abajo en y0, del lado s; x: el plano del vidrio. Mira para adelante (+z).
 * lleno: qué parte de los asientos va ocupada. Es siempre la misma para el mismo costado: sale de la posición.
 */
export function pasajerosPintados(b, x, s, z0, z1, y0, lleno = 0.6, sal = 0) {
  const paso = 0.86;
  for (let z = z0 - 0.5, i = 0; z > z1 + 0.35; z -= paso, i++) {
    const r = Math.abs(Math.sin((i + 1) * 12.9898 + (s + 2) * 4.1 + sal * 7.7) * 43758.5453) % 1;
    // El respaldo, y el que va sentado: hombros, cuello y cabeza de perfil.
    decalX(b, ASIENTO, x, z - 0.26, z - 0.17, y0, y0 + 0.24, s);
    if (r > lleno) continue;
    const k = Math.floor(r * 97),
      ropa = ROPA[k % ROPA.length],
      alto = 0.04 * ((k % 5) - 2);
    b.poly([[x, y0, z - 0.17], [x, y0, z + 0.13], [x, y0 + 0.16 + alto, z + 0.08], [x, y0 + 0.22 + alto, z - 0.1]], [s, 0, 0], ropa);
    const cy = y0 + 0.35 + alto,
      n = b.lod ? 6 : 12,
      q = [],
      p = [];
    for (let j = 0; j < n; j++) {
      const a = (2 * Math.PI * j) / n;
      q.push([x + s * 0.001, cy + 0.125 * Math.sin(a), z - 0.01 + 0.095 * Math.cos(a)]);
      p.push([x + s * 0.002, cy + 0.045 + 0.09 * Math.sin(a), z - 0.045 + 0.085 * Math.cos(a)]);
    }
    b.poly(q, [s, 0, 0], PIEL[k % 3]);
    b.poly(p, [s, 0, 0], PELO[(k >> 2) % 3]);
  }
}

const TIPOS = {
  bajo: { L: 11.2, H: 3.12, ejes: [-2.62, -8.5], piso: 0.32, linea: 1.2, techoVidrio: 2.42, r: 0.24, cartel: [2.5, 2.9], vidrio: [1.02, 2.5], vanos: [{ a: -0.44, b: -1.62, y0: 0.34, y1: 2.42 }, { a: -4.55, b: -5.95, y0: 0.34, y1: 2.42 }] },
  corto: { L: 9.4, H: 3.06, ejes: [-2.3, -6.85], piso: 0.42, linea: 1.52, techoVidrio: 2.46, r: 0.17, cartel: [2.5, 2.88], vidrio: [1.3, 2.46], vanos: [{ a: -0.42, b: -1.36, y0: 0.44, y1: 2.42 }, { a: -7.95, b: -8.9, y0: 0.5, y1: 2.42 }] },
};
const W = 2.5,
  HW = W / 2,
  R = 0.5,
  YR = 1.16; // hasta dónde llega el pasarruedas

export function buildUrbano(b, { tipo = "bajo", librea = 0 } = {}) {
  const { L, H, ejes, piso: Y0, linea, techoVidrio: vt, r, cartel, vidrio, vanos } = TIPOS[tipo],
    bajo = tipo === "bajo",
    vz0 = -1.7, // donde empiezan las ventanillas, atrás del chofer
    vz1 = -(L - 0.45),
    enRueda = (z) => ejes.some((e) => Math.abs(z - e) < 0.64);
  // Las libreas: 0, blanco con la pollera y el techo del color de la línea; 1, todo del color con la faja blanca; 2, el tercio de atrás oscuro.
  const color = (z, y) => (librea === 0 ? (y < 0.92 || y > H - 0.34 ? PAINT : WHITE) : librea === 1 ? (y > 0.92 && y < linea ? WHITE : PAINT) : z < -L * 0.66 + (y - 1) * 0.8 ? PAINT_DARK : PAINT);
  // El casco, de punta a punta, con la sección redondeada y un corte en cada altura donde cambia el material.
  const lado = [Y0, 0.92, YR, linea, vt, H - r].filter((y, i, l) => !i || y > l[i - 1] + 0.01),
    seg = b.lod ? 2 : 5,
    arco = (a0, cx) => Array.from({ length: seg + 1 }, (_, i) => [cx + r * Math.cos(a0 + (i / seg) * (Math.PI / 2)), H - r + 0.7 * r * Math.sin(a0 + (i / seg) * (Math.PI / 2))]),
    perfil = [[-HW + 0.08, Y0], [HW - 0.08, Y0], ...lado.map((y) => [HW, y]), ...arco(0, HW - r).slice(1), ...arco(Math.PI / 2, -HW + r).slice(0, -1), ...lado.toReversed().map((y) => [-HW, y])],
    zs = [vz0, vz1, -L * 0.66, ...ejes.flatMap((e) => [e - 0.64, e + 0.64])];
  sweep(b, perfil, -L, 0, bajo ? 0.12 : 0.07, b.lod ? 1 : 3, ({ y, z, n }) => {
    if (Math.abs(n[0]) > 0.9) {
      if (y < YR && enRueda(z)) return null;
      return y > linea && y < vt && z < vz0 && z > vz1 ? GLASS : color(z, y);
    }
    return n[1] < -0.5 ? CHASSIS : y > H - 0.18 ? (librea === 0 ? PAINT : WHITE) : color(z, y);
  }, { axis: "z", xs: zs, capMat: librea === 0 ? WHITE : PAINT });

  for (const s of [-1, 1]) {
    const x = s * HW;
    // Los pasarruedas: la chapa hasta el arco, el tambor de adentro y el labio.
    for (const z of ejes) {
      const n = b.lod ? 8 : 18,
        a = 0.57,
        p = Array.from({ length: n + 1 }, (_, i) => {
          const g = Math.PI * (i / n),
            c = Math.cos(g),
            q = Math.sin(g),
            k = Math.min(0.64 / Math.max(1e-6, Math.abs(c)), (YR - R) / Math.max(1e-6, q));
          return [[x, R + a * q, z + a * c], [x, R + k * q, z + k * c]];
        }),
        N = [s, 0, 0];
      for (let i = 0; i < n; i++) {
        const m = color(z, (p[i][1][1] + p[i + 1][1][1]) / 2);
        b.quad(p[i][0], p[i][1], p[i + 1][1], p[i + 1][0], N, N, N, N, m);
        const d = (q) => [q[0] - s * 0.34, q[1], q[2]],
          k = (q) => [0, (R - q[1]) / a, (z - q[2]) / a];
        b.quad(p[i][0], d(p[i][0]), d(p[i + 1][0]), p[i + 1][0], k(p[i][0]), k(p[i][0]), k(p[i + 1][0]), k(p[i + 1][0]), CHASSIS);
        if (!b.lod) {
          const o = (q, e) => [q[0] + s * 0.012, R + (q[1] - R) * e, z + (q[2] - z) * e];
          b.quad(o(p[i][0], 1), o(p[i][0], 1.06), o(p[i + 1][0], 1.06), o(p[i + 1][0], 1), N, N, N, N, GOMA);
        }
      }
      for (const w of [-1, 1]) decalX(b, color(z, 0.5), x, z + w * 0.57, z + w * 0.64, Y0, R, s);
    }
    // Las ventanillas: el fondo es el vidrio del casco; encima, la gente, los parantes negros y la corrediza de arriba.
    pasajerosPintados(b, x + s * 0.004, s, vz0, vz1, linea + 0.02, 0.62, librea + (bajo ? 0 : 3));
    const n = bajo ? 7 : 5,
      paso = (vz0 - vz1) / n;
    decalX(b, BLACK, x + s * 0.007, vz0 + 0.06, vz1, linea - 0.03, linea + 0.03, s);
    decalX(b, BLACK, x + s * 0.007, vz0 + 0.06, vz1, vt - 0.03, vt + 0.03, s);
    for (let i = 0; i <= n; i++) decalX(b, BLACK, x + s * 0.008, vz0 - i * paso - 0.05, vz0 - i * paso + 0.05, linea, vt, s);
    if (!b.lod) for (let i = 0; i < n; i++) decalX(b, DARKGREY, x + s * 0.0075, vz0 - i * paso - 0.05, vz0 - (i + 1) * paso + 0.05, vt - 0.36, vt - 0.335, s);
    // La raya de la librea y el logo del costado, un trazo que sube hacia la cola.
    if (librea !== 1) {
      const z = -L * 0.55,
        alto = linea - 0.96,
        m = librea ? WHITE : PAINT;
      for (const [d, ancho] of [[0, 0.34], [0.5, 0.18]]) b.poly([[x + s * 0.004, 0.94, z - d], [x + s * 0.004, 0.94, z - d - ancho], [x + s * 0.004, 0.94 + alto, z - d - ancho - alto], [x + s * 0.004, 0.94 + alto, z - d - alto]], [s, 0, 0], d ? PAINT_DARK : m);
    }
    // Zócalo de goma y luces de posición.
    if (!b.lod) for (const [a, c] of [[-1.7, ejes[0] + 0.66], [ejes[0] - 0.66, ejes[1] + 0.66], [ejes[1] - 0.66, -L + 0.2]]) if (a > c) decalX(b, GOMA, x + s * 0.006, a, c, 0.9, 0.935, s);
    for (let z = -1.9; z > -L + 0.8; z -= 2.4) if (!enRueda(z)) decalX(b, GALIBO, x + s * 0.008, z - 0.05, z + 0.05, 0.78, 0.82, s);
    // Los espejos: una oreja negra que cuelga del techo, adelantada.
    rbox(b, PLASTICO, s * (HW - 0.1), s * (HW + 0.2), H - 0.36, H - 0.3, 0.02, 0.24, 0.02, 1);
    rbox(b, PLASTICO, s * (HW + 0.06), s * (HW + 0.27), H - 0.92, H - 0.32, 0.17, 0.27, 0.04, 2);
    decalZ(b, CHROME, Math.min(s * (HW + 0.085), s * (HW + 0.245)), Math.max(s * (HW + 0.085), s * (HW + 0.245)), H - 0.88, H - 0.38, 0.166, -1);
    mudflap(b, s * 0.98, ejes[1] - 0.62, 0.42, 0.34, 0.16);
  }
  // El chofer, a la izquierda: su ventanilla y él (camisa celeste).
  decalX(b, GLASS, HW + 0.006, -0.42, vz0 + 0.12, 1.32, vt - 0.02, 1);
  decalX(b, BLACK, HW + 0.007, -1.0, -1.04, 1.32, vt - 0.02, 1);
  const chofer = { a: vidriado(0x7f9db5), z: -1.0 };
  b.poly([[HW + 0.009, 1.33, chofer.z - 0.2], [HW + 0.009, 1.33, chofer.z + 0.16], [HW + 0.009, 1.56, chofer.z + 0.09], [HW + 0.009, 1.62, chofer.z - 0.12]], [1, 0, 0], chofer.a);
  {
    const q = [],
      n = b.lod ? 6 : 12;
    for (let j = 0; j < n; j++) q.push([HW + 0.01, 1.76 + 0.13 * Math.sin((2 * Math.PI * j) / n), chofer.z + 0.1 * Math.cos((2 * Math.PI * j) / n)]);
    b.poly(q, [1, 0, 0], PIEL[1]);
  }
  // Las puertas: dos hojas de vidrio con marco negro, el pasamanos amarillo no se ve cerrada.
  for (const { a, b: z1, y0, y1 } of vanos) {
    const x = -HW - 0.01,
      m = (a + z1) / 2;
    decalX(b, BLACK, x, a, z1, y0, y1, -1);
    for (const [p, q] of [[a - 0.05, m + 0.03], [m - 0.03, z1 + 0.05]]) {
      const h = (p + q) / 2;
      for (const [u, v] of [[p, h + 0.012], [h - 0.012, q]]) decalX(b, GLASS, x - 0.003, u, v, y0 + 0.12, y1 - 0.08, -1);
    }
    // El cartelito de arriba: por acá se sube o se baja.
    decalX(b, WHITE, x, m + 0.3, m - 0.3, y1 + 0.05, y1 + 0.17, -1);
    if (!b.lod) decalX(b, BLACK, x - 0.002, m + 0.24, m - 0.24, y1 + 0.095, y1 + 0.125, -1);
  }
  axle(b, ejes[0], R, 2.0, false, { dobla: true });
  axle(b, ejes[1], R, 1.78, true);

  // El frente: parabrisas grande con parante al medio, que dobla a los costados.
  const zf = 0.006,
    k = HW - 0.11,
    [y0, y1] = vidrio;
  b.poly([[-k, y0, zf], [k, y0, zf], [k - 0.03, y1, zf], [-k + 0.03, y1, zf]], [0, 0.06, 1], GLASS);
  for (const s of [-1, 1]) decalX(b, s < 0 || bajo ? GLASS : BLACK, s * (HW + 0.004), -0.12, -0.38, y0 + 0.1, y1, s);
  decalZ(b, BLACK, -0.025, 0.025, y0, y1, zf + 0.003, 1);
  decalZ(b, BLACK, -k, k, y0 - 0.035, y0 + 0.02, zf + 0.002, 1);
  // El cartel del recorrido.
  const [c0, c1] = cartel;
  if (bajo) {
    rbox(b, BLACK, -k + 0.02, k - 0.02, c0 + 0.02, c1, -0.03, 0.02, 0.03, 1);
    // Leds: el número en grande a la derecha de la calle y el destino en dos renglones. Son rayas: no dicen nada.
    const led = (x0, x1, ya, yb) => decalZ(b, GALIBO_LED, Math.min(x0, x1), Math.max(x0, x1), ya, yb, 0.022, 1);
    for (const x of b.lod ? [-0.86, -0.62] : [-0.9, -0.74, -0.58]) led(x, x + 0.1, c0 + 0.09, c1 - 0.08);
    for (let i = 0; i < (b.lod ? 4 : 9); i++) {
      const p = b.lod ? 0.3 : 0.135, x = -0.3 + i * p;
      led(x, x + p * 0.72, c0 + 0.22, c1 - 0.07);
      if (i % 4 !== 2) led(x, x + p * 0.72, c0 + 0.08, c0 + 0.17);
    }
  } else {
    rbox(b, librea === 0 ? PAINT : WHITE, -k + 0.02, k - 0.02, c0, c1, -0.03, 0.02, 0.03, 1);
    decalZ(b, BLACK, -0.48, 0.48, c0 + 0.03, c1 - 0.04, 0.023, 1);
    decalZ(b, WHITE, -0.45, 0.45, c0 + 0.055, c1 - 0.065, 0.025, 1);
    // El número de la línea: dos cifras en palo seco.
    for (const [x0, x1, ya, yb] of [[-0.27, -0.2, 0.09, 0.3], [-0.12, 0.1, 0.25, 0.3], [0.04, 0.1, 0.17, 0.3], [-0.12, 0.1, 0.17, 0.215], [-0.12, -0.06, 0.09, 0.2], [-0.12, 0.1, 0.09, 0.135]]) decalZ(b, BLACK, x0, x1, c0 + ya, c0 + yb, 0.027, 1);
  }
  for (const x of [-0.8, -0.4, 0.4, 0.8]) lente(b, GALIBO, x - 0.05, x + 0.05, H - 0.1, H - 0.065, -0.02, 1);
  // Parrilla, paragolpes y faros redondos: el de hoy, en racimo de tres que sube a los costados; el otro, dos derechos y la parrilla alta del motor adelante.
  if (bajo) {
    for (let i = 0; i < (b.lod ? 2 : 4); i++) decalZ(b, GRILLE, -0.62 + i * 0.04, 0.62 - i * 0.04, 0.78 - i * (b.lod ? 0.09 : 0.045), 0.81 - i * (b.lod ? 0.09 : 0.045), zf + 0.004, 1);
    rbox(b, PAINT, -HW + 0.03, HW - 0.03, Y0 - 0.02, 0.56, -0.12, 0.07, 0.06, 2);
    decalZ(b, GRILLE, -0.4, 0.4, 0.4, 0.5, 0.072, 1);
  } else {
    for (let i = 0; i < (b.lod ? 3 : 6); i++) decalZ(b, GRILLE, -0.56, 0.56, 0.8 + i * (b.lod ? 0.14 : 0.07), 0.835 + i * (b.lod ? 0.14 : 0.07), zf + 0.004, 1);
    rbox(b, WHITE, -HW + 0.02, HW - 0.02, Y0, 0.68, -0.08, 0.09, 0.04, 2);
    decalZ(b, BLACK, -HW + 0.1, HW - 0.1, 0.55, 0.585, 0.092, 1);
  }
  for (const s of [-1, 1]) {
    const faros = bajo ? [[0.72, 0.72, HEAD, 0.075], [0.9, 0.75, HEAD, 0.075], [1.06, 0.79, AMBER, 0.055]] : [[0.76, 0.86, HEAD, 0.09], [0.98, 0.86, HEAD, 0.09], [1.1, 1.02, AMBER, 0.05]];
    for (const [x, y, m, q] of faros) {
      disco(b, TAZA, s * x, y, zf + 0.004, q + 0.014, 1);
      disco(b, m, s * x, y, zf + 0.012, q, 1);
    }
    if (!b.lod) for (const x of [0.32]) box(b, BLACK, 0.02, 0.72, 0.02, s * x, y0 + 0.34, 0.03, 0, 0, s * 0.55);
  }
  plate(b, 0, bajo ? 0.45 : 0.5, bajo ? 0.078 : 0.098, 1);

  // La cola: luneta, la tapa del motor y las luces redondas.
  const zb = -L - 0.006;
  decalZ(b, GLASS, -HW + 0.3, HW - 0.3, linea + 0.25, vt, zb, -1);
  decalZ(b, bajo ? PAINT_DARK : WHITE, -0.85, 0.85, 0.7, linea + 0.02, zb, -1);
  for (let i = 0; i < (b.lod ? 2 : 6); i++) decalZ(b, GRILLE, -0.6, 0.6, 0.8 + i * (b.lod ? 0.15 : 0.06), 0.835 + i * (b.lod ? 0.15 : 0.06), zb - 0.003, -1);
  rbox(b, bajo ? PAINT : PLASTICO, -HW + 0.04, HW - 0.04, Y0, 0.62, -L - 0.07, -L + 0.08, 0.04, 2);
  for (const s of [-1, 1]) {
    for (const [y, m] of [[1.28, TAIL], [1.1, AMBER], [0.92, TAIL]]) {
      disco(b, BLACK, s * (HW - 0.16), y, zb - 0.002, 0.085, -1);
      disco(b, m, s * (HW - 0.16), y, zb - 0.01, 0.07, -1);
    }
    lente(b, BLANCA, s * (HW - 0.38) - 0.05, s * (HW - 0.38) + 0.05, 0.88, 0.96, -L - 0.006, -1);
    lente(b, GALIBO_R, s * 0.86 - 0.05, s * 0.86 + 0.05, H - 0.12, H - 0.085, -L, -1);
    lente(b, REFLECT_RED, s * 0.8 - 0.08, s * 0.8 + 0.08, 0.5, 0.54, -L - 0.07, -1, 0.006);
  }
  // El número también atrás.
  decalZ(b, BLACK, -0.32, 0.32, vt + 0.06, vt + 0.28, zb, -1);
  for (const x of [-0.18, 0.02]) decalZ(b, bajo ? GALIBO_LED : WHITE, x, x + 0.12, vt + 0.1, vt + 0.24, zb - 0.003, -1);
  plate(b, 0, 0.48, -L - 0.078, -1);
  // El techo: las escotillas y, en el de piso bajo, el aire.
  if (bajo) {
    rbox(b, WHITE, -0.8, 0.8, H - 0.1, H + 0.16, -5.4, -3.2, 0.08, b.lod ? 1 : 2);
    if (!b.lod) for (const s of [-1, 1]) for (const z of [-3.9, -4.7]) cyl(b, DARKGREY, 0.24, 0.02, 18, s * 0.38, H + 0.165, z, "y");
  }
  for (const z of bajo ? [-1.9, -7.6] : [-2.2, -6.4]) rbox(b, ALU, -0.34, 0.34, H - 0.1, H - 0.02, z - 0.34, z + 0.34, 0.02, 1);
  boxAt(b, RUBBER, -0.9, 0.9, 0.36, 0.4, -L + 0.3, -0.3);
  b.solid("casco", -HW, HW, Y0, H, -L, 0);
  return { L, H, W, urbano: true, vanos };
}
const GALIBO_LED = mat(0xe0481a, 0, 0.3, 0, 0, -0.5);
