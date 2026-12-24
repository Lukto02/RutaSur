// Mar del Plata: Casino, Hotel Provincial y los lobos de piedra; Torreón del Monje.
import { almenas, anillos, dosAguas, encoger, lados, mansarda, pared, tronco } from "./centro-litoral-piezas.js";
const PIE = 0xcdbfa6,
  LAD = 0xa8705e,
  PIZ = 0x474b52,
  VID = 0x2a3138,
  BLA = 0xe6dfcf;
// Contornos de OSM (vías 26150349 y 26150351), sin los quiebres chicos. -z: el mar; x < 0: el Casino.
// Cada edificio: la cabecera junto a la plaza (un piso más alta) y el cuerpo curvo.
const CASINO_CAB = [[-45, -12.4], [-28.6, -11.9], [-26.4, 26], [-30.4, 66], [-47.4, 64.6], [-46, 26]],
  CASINO = [[-216, 0], [-210.2, -11], [-196.4, -41.5], [-187.9, -51.5], [-173.8, -45.4], [-176.7, -37.9], [-150.5, -28.2], [-138.9, -24.3], [-136.8, -31.4], [-101.9, -21.4], [-82.5, -17.4], [-84.1, -8.7], [-58.6, -4.7], [-45.6, -3.8], [-46.6, 54.6], [-60.8, 53.4], [-95.6, 47.6], [-97.4, 55.9], [-115.5, 51.4], [-138.1, 43.4], [-160.4, 33.6], [-157.5, 27.2], [-180.6, 14.3], [-197.5, 3.5], [-200.9, 8.9]],
  PROV_CAB = [[42, -11.5], [55.1, -15.4], [58, 26], [61.7, 63.8], [46.3, 65.6], [41.5, 26]],
  PROV = [[57, -7], [80.7, -15.8], [90.3, -20.3], [86.6, -27.7], [110.1, -39.6], [135.3, -54.5], [140.3, -47], [161.3, -61.1], [168.8, -67.6], [163.2, -73.8], [174, -84.3], [184.4, -73.8], [213.2, -51.5], [222.1, -38.5], [211.8, -27.6], [183.2, -11.5], [169.4, -0.2], [173.8, 5], [157.2, 18.4], [138.4, 30.4], [114.7, 44.1], [110.7, 35.9], [85.9, 47.7], [60, 54.4]];
function* bustillo(l, P, pisos) {
  const Y = 5.4,
    alto = Y + pisos.reduce((a, b) => a + b, 0);
  l.prisma(P, 0, Y, PIE, { foco: 0.5 });
  l.prisma(P, Y, alto - Y, LAD, { foco: 0.35 });
  l.prisma(encoger(P, -0.3), Y - 0.3, 0.6, BLA, { foco: 0.4 });
  l.prisma(encoger(P, -0.5), alto - 0.5, 0.7, BLA, { foco: 0.4 });
  mansarda(l, P, alto + 0.2, 2.6, 5, PIZ, 0x5a5a5a);
  yield;
  const Q = [];
  lados(l, P, (p, L) => Q.push([p, L]));
  let k = 0;
  for (const [p, L] of Q) {
    if (L < 5) continue;
    const n = Math.max(1, Math.round((L - 1.6) / 4.7)),
      d = (L - 1.6) / n;
    // Cadenas de piedra en las esquinas.
    for (const s of [-1, 1]) p.abertura(s * (L / 2 - 0.5), Y, 1, alto - Y, BLA, { mat: "mate", sale: 0.08, foco: 0.4 });
    for (let i = 0; i < n; i++) {
      const u = -L / 2 + 0.8 + (i + 0.5) * d;
      p.abertura(u, 0, 2.7, 4.5, 0x332d28, { forma: "medio", mat: "mate", sale: 0.05 });
      let y = Y;
      pisos.forEach((h, j) => {
        const alta = j === 0;
        p.abertura(u, y + (alta ? 0.6 : 1), alta ? 1.8 : 1.5, h - (alta ? 1.3 : 1.9), VID, { forma: alta && pisos.length > 2 ? "medio" : "recto", marco: BLA, ancho: 0.35, foco: 0.35 });
        y += h;
      });
      if (i % 2 === 0 || n < 3) {
        // Mansarda con buhardillas.
        const [x, z] = p.en(u, -1.1),
          [a, b] = p.en(u, -0.1);
        l.caja(x, alto + 0.4, z, 1.7, 2.6, 2, PIZ, { giro: (Math.atan2(b - z, a - x) * 180) / Math.PI + 90 });
        p.abertura(u, alto + 0.8, 1.1, 1.7, VID, { marco: BLA, ancho: 0.25, sale: -0.04 });
      }
      if (++k % 24 === 0) yield;
    }
  }
  yield;
}
/** Lobo marino sentado: hocico hacia la ciudad (+z), cola hacia el mar. ~6 m de alto con la base, 13 de largo. */
function lobo(l, x, z, n) {
  const C = 0xa99c84,
    R = [[-5.9, 1.5, 0.4, 0.2], [-4.4, 1.9, 1.1, 0.6], [-2.6, 2.2, 1.7, 0.95], [-0.8, 2.6, 2, 1.4], [0.5, 3.3, 2.1, 1.9], [1.2, 4.3, 2, 1.9], [1.5, 5.2, 1.6, 1.6], [1.7, 6, 1.05, 1.1], [2.1, 6.7, 0.75, 0.8], [2.7, 7.2, 0.5, 0.5], [3.1, 7.5, 0.22, 0.25]],
    anillo = R.map(([pz, y, a, b], i) => {
      const p = R[Math.max(0, i - 1)],
        q = R[Math.min(R.length - 1, i + 1)],
        L = Math.hypot(q[0] - p[0], q[1] - p[1]),
        tz = (q[0] - p[0]) / L,
        ty = (q[1] - p[1]) / L;
      return Array.from({ length: n }, (_, k) => {
        const t = (k / n) * 2 * Math.PI,
          m = b * Math.sin(t);
        return [x + a * Math.cos(t), y - tz * m, z + pz + ty * m];
      });
    });
  l.caja(x, 0, z, 5.4, 1.3, 13, 0x9d917b, { foco: 0.3 });
  anillos(l, anillo, C, { suave: true, foco: 0.7 });
  for (const s of [-1, 1]) {
    tronco(l, x + s * 2, 1.3, z + 2.6, 0.9, 2.6, 0.7, 1.5, 2.6, C, { dx: -s * 0.5, dz: -1.2, foco: 0.7 });
    tronco(l, x + s * 1, 1.3, z - 4.6, 1.6, 2.8, 0.6, 1.4, 0.8, C, { foco: 0.6 });
  }
}
function* casino({ cerca: l, lejos: L }) {
  for (const [P, pisos] of [[CASINO_CAB, [5.4, 4.6, 3.6]], [CASINO, [5.4, 4.6]], [PROV_CAB, [5.4, 4.6, 3.6]], [PROV, [5.4, 4.6]]]) {
    yield* bustillo(l, P, pisos);
    const h = 5.4 + pisos.reduce((a, b) => a + b, 0);
    L.prisma(P, 0, 5.4, PIE, { foco: 0.5 });
    L.prisma(P, 5.4, h - 5.4, 0xb58c7e, { foco: 0.4 });
    mansarda(L, P, h, 2.6, 5, PIZ, 0x5a5a5a);
  }
  // Plaza seca y escalinata a la playa, entre los dos edificios.
  l.prisma([[-26.4, 66], [-26.4, -11.5], [-36, -14], [-40, -33], [40, -33], [44, -15], [41.5, -11.5], [41.5, 66]].reverse(), 0, 0.07, 0xb9ad98);
  for (let i = 0; i < 8; i++) l.caja(7.5, 0.07, 58 - i * 10, 66, 0.012, 0.5, 0x978c7a);
  for (let i = 0; i < 16; i++) l.caja(0, -5, -33.5 - i, 66, 5 - i * 0.2, 1.02, i % 2 ? 0xb5aa95 : 0xa89d88);
  for (const s of [-1, 1]) {
    lobo(l, s * 36.6, -31.7, 12);
    lobo(L, s * 36.6, -31.7, 5);
  }
}

// Torreón del Monje. -z: hacia la avenida; el mar queda atrás. La torre almenada original está en la punta x < 0.
const GRIS = 0x8f8b82,
  GRIS2 = 0xa39e92,
  TEJA = 0xc47a55;
function* torreon({ cerca: l, lejos: L }) {
  const arco = (P, u, y, w, h, sale = 0.05, color = 0x2b2622) => P.abertura(u, y, w, h, color, { forma: "medio", marco: GRIS2, ancho: 0.3, sale });
  // Terraza y cuerpos bajos de piedra.
  l.caja(1.4, 0, 1.2, 35.8, 0.5, 21, 0xa79a84);
  l.caja(-9.4, 0, -1.4, 14.2, 5.4, 20.8, GRIS, { foco: 0.5 });
  l.caja(11.6, 0, 0.2, 15.6, 4.8, 18, GRIS, { foco: 0.5 });
  l.caja(1, 0, 0, 8, 7.6, 15.4, GRIS, { foco: 0.5 });
  // Almenas del cuerpo bajo del lado de la torre vieja.
  for (let i = 0; i < 7; i++) l.caja(-15.9 + i * 1.7, 5.4, -11.5, 0.9, 0.8, 0.6, GRIS2);
  for (let i = 0; i < 11; i++) l.caja(-16.2, 5.4, -11 + i * 1.95, 0.6, 0.8, 1, GRIS2);
  yield;
  // Torre almenada: tres cuerpos, el de arriba volado.
  const tx = -13.6,
    tz = -7.6;
  l.cilindro(tx, 0, tz, 2.9, 2.7, 7.2, GRIS, { lados: 16, foco: 0.7 }).cilindro(tx, 7.2, tz, 3, 3, 0.5, GRIS2, { lados: 16 }).cilindro(tx, 7.7, tz, 2.45, 2.35, 8, GRIS, { lados: 16, foco: 0.7 });
  l.cilindro(tx, 15.7, tz, 2.4, 2.95, 0.8, GRIS2, { lados: 16, foco: 0.7 }).cilindro(tx, 16.5, tz, 2.95, 2.95, 0.8, GRIS, { lados: 16, foco: 0.7 });
  almenas(l, tx, 17.3, tz, 2.7, 10, 0.9, 0.9, 0.45, GRIS2, { foco: 0.7 });
  for (let i = 0; i < 6; i++) {
    const P = pared(l, tx, tz, i * 60);
    arco(P, 0, 9, 0.9, 2.4, 2.42);
    arco(P, 0, 12.6, 0.8, 1.9, 2.4);
  }
  arco(pared(l, tx, tz, 0), 0, 1, 1.6, 3.4, 2.86);
  yield;
  // Cuerpo central con hastial de teja.
  dosAguas(l, 1, 7.6, 0, 8.6, 16, 4.6, TEJA);
  const C = pared(l, 1, -7.7, 0);
  C.caja(0, 0, 0.4, 8, 7.6, 0.9, GRIS2, { foco: 0.6 });
  C.chapa([[-4.4, 0], [4.4, 0], [0, 5.2]], 0, 7.4, 0.9, GRIS2, { foco: 0.6 });
  for (const s of [-1, 1]) l.caja(1 + s * 3.9, 7.4, -8.2, 0.7, 2.2, 0.7, GRIS2);
  l.caja(1, 11.6, -8.3, 0.6, 2, 0.6, GRIS2);
  arco(C, 0, 0.5, 3, 4.8, 0.9);
  for (const u of [-1.3, 0, 1.3]) arco(C, u, 6.4, 0.9, 2.2, 0.95, 0x27313c);
  // Torre octogonal con cúpula de tejas.
  const ox = 9.4,
    oz = -6.4;
  l.cilindro(ox, 0, oz, 3.3, 3.3, 10.4, GRIS2, { lados: 8, giro: 22.5, foco: 0.7 }).cilindro(ox, 10.4, oz, 3.6, 3.6, 0.5, GRIS, { lados: 8, giro: 22.5 });
  l.torno(ox, 10.9, oz, [[3.5, 0], [3.4, 1.3], [3, 2.9], [2.1, 4.5], [0.8, 5.6], [0.35, 5.9], [0.3, 6.5], [0, 7.3]], TEJA, { lados: 8, foco: 0.6 });
  for (let i = 0; i < 8; i++) {
    const P = pared(l, ox, oz, i * 45);
    P.abertura(0, 6.2, 1.1, 2.8, 0x27313c, { forma: "medio", marco: GRIS, ancho: 0.25, sale: 3.1 });
  }
  yield;
  // Techos bajos de teja, galería de arcos al frente y salón vidriado hacia el mar.
  tronco(l, 14.6, 4.8, -1, 10.4, 15, 0.4, 8, 4.4, TEJA);
  tronco(l, 5.6, 4.8, -10, 5, 4.6, 2, 0.4, 2.6, TEJA, { dz: 1.6 });
  l.caja(10, 0, -10.8, 11, 4.2, 2.6, GRIS, { foco: 0.6 }).caja(10, 4.2, -10.8, 11.4, 0.7, 3, GRIS2, { foco: 0.6 });
  const G = pared(l, 10, -12.1, 0);
  for (let i = 0; i < 4; i++) arco(G, -3.9 + i * 2.6, 0.4, 1.8, 3.2);
  const D = pared(l, 19.4, 0.2, 90),
    A = pared(l, 1.5, 9.2, 180),
    F = pared(l, -9.4, -11.8, 0),
    I = pared(l, -16.5, -1.4, 270);
  for (let i = 0; i < 5; i++) D.abertura(-7 + i * 3.4, 1, 2.6, 3, 0x33414a, { marco: 0xeae4d6, ancho: 0.2 });
  for (let i = 0; i < 9; i++) A.abertura(-14 + i * 3.4, 1, 2.6, 3, 0x33414a, { marco: 0xeae4d6, ancho: 0.2, sale: 0.1 });
  for (const u of [1.2, 4.8]) arco(F, u, 0.5, 2, 3.6);
  for (let i = 0; i < 4; i++) arco(I, -2 + i * 3.2, 0.5, 1.8, 3.6);
  // De lejos.
  L.caja(-9.4, 0, -1.4, 14.2, 5.8, 20.8, GRIS).caja(11.6, 0, 0.2, 15.6, 4.8, 18, GRIS).caja(1, 0, 0, 8, 7.6, 16.4, GRIS2).caja(10, 0, -10.8, 11.4, 4.9, 2.8, GRIS2);
  dosAguas(L, 1, 7.6, 0, 8.6, 17, 4.6, TEJA);
  tronco(L, 14.6, 4.8, -1, 10.4, 15, 0.4, 8, 4.4, TEJA);
  L.cilindro(tx, 0, tz, 2.9, 2.4, 15.7, GRIS, { lados: 10, foco: 0.7 }).cilindro(tx, 15.7, tz, 2.5, 3, 2.2, GRIS2, { lados: 10, foco: 0.7 });
  L.cilindro(ox, 0, oz, 3.3, 3.3, 10.9, GRIS2, { lados: 8, giro: 22.5, foco: 0.7 }).torno(ox, 10.9, oz, [[3.5, 0], [3, 2.9], [2.1, 4.5], [0.3, 5.9], [0, 7.3]], TEJA, { lados: 8, foco: 0.6 });
}
export default { "casino-mar-del-plata": casino, "torreon-del-monje": torreon };
