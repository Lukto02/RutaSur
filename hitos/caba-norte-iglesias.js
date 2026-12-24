// Las dos iglesias neogóticas del norte: Basílica de Luján (con la plaza y las recovas) y Catedral de San Isidro.
import { Vista, arco } from "./caba-norte-piezas.js";

const { PI, cos, sin } = Math;
/** Techo a dos aguas a lo largo de z: medio ancho a, de z0 a z1, alero y0 y cumbrera y1. */
const dosAguas = (v, x, a, z0, z1, y0, y1, color, muro) => {
  v.caras([[[x + a, y0, z0], [x, y1, z0], [x, y1, z1], [x + a, y0, z1]], [[x - a, y0, z0], [x, y1, z0], [x, y1, z1], [x - a, y0, z1]].reverse()], color);
  if (muro != null) v.caras([[[x + a, y0, z0], [x - a, y0, z0], [x, y1, z0]], [[x - a, y0, z1], [x + a, y0, z1], [x, y1, z1]]], muro);
};
/** Gablete (triángulo con espesor) mirando a -v. */
const gablete = (v, x, y, z, w, h, d, color, o) =>
  v.caras([[[x + w / 2, y, z], [x - w / 2, y, z], [x, y + h, z]], [[x - w / 2, y, z], [x - w / 2, y, z + d], [x, y + h, z + d], [x, y + h, z]], [[x + w / 2, y, z + d], [x + w / 2, y, z], [x, y + h, z], [x, y + h, z + d]]], color, o);
/** Rosetón: disco oscuro con aro y rayos. */
const roseton = (v, x, y, z, r, color, rayos = 8) => {
  const g = Array.from({ length: 16 }, (_, i) => [r * cos((i * PI) / 8), r * sin((i * PI) / 8)]);
  v.caras(g.map(([a, b], i) => [[x, y, z], [x + a, y + b, z], [x + g[(i + 1) % 16][0], y + g[(i + 1) % 16][1], z]].reverse()), 0x39424d, { mat: "vidrio" });
  g.forEach(([a, b], i) => v.palo([x + a, y + b, z - 0.1], [x + g[(i + 1) % 16][0], y + g[(i + 1) % 16][1], z - 0.1], r * 0.07, r * 0.07, color, { lados: 4 }));
  for (let i = 0; i < rayos; i++) v.palo([x, y, z - 0.08], [x + r * cos((i / rayos) * 2 * PI), y + r * sin((i / rayos) * 2 * PI), z - 0.08], r * 0.035, r * 0.035, color, { lados: 4 });
};
const reloj = (v, x, y, z, r, giro = 0) => {
  const w = v.otra({ x, y, z, giro });
  w.caras(Array.from({ length: 14 }, (_, i) => [[0, 0, 0], [r * cos((i * PI) / 7), r * sin((i * PI) / 7), 0], [r * cos(((i + 1) * PI) / 7), r * sin(((i + 1) * PI) / 7), 0]].reverse()), 0xc9dbe0, { foco: 1 });
  w.caja(0, 0, -0.05, r * 0.09, r * 0.75, 0.05, 0x23282c).caja(r * 0.25, -r * 0.05, -0.05, r * 0.5, r * 0.09, 0.05, 0x23282c);
};
/** Portada: arquivoltas en ojiva que se van metiendo y la puerta. */
const portada = (v, x, z, w, h, color, oscuro) => {
  for (let i = 0; i < 3; i++) {
    const a = w * (1.35 - i * 0.14),
      b = h * (1.16 - i * 0.07),
      p = arco(a, b, true, 4).slice(1),
      q = arco(a - w * 0.14, b - h * 0.07, true, 4).slice(1),
      Z = z - 0.75 + i * 0.25;
    p.push([-a / 2, 0]);
    q.push([-a / 2 + w * 0.07, 0]);
    v.caras(p.slice(1).map((t, k) => [[x + p[k][0], p[k][1], Z], [x + t[0], t[1], Z], [x + q[k + 1][0], q[k + 1][1], Z], [x + q[k][0], q[k][1], Z]].reverse()), i % 2 ? oscuro : color);
    v.caras(p.slice(1).map((t, k) => [[x + p[k][0], p[k][1], Z], [x + p[k][0], p[k][1], z], [x + t[0], t[1], z], [x + t[0], t[1], Z]].reverse()), color);
  }
  v.vano(x, 0, z - 0.06, w, h, 0x33251d, { mat: "mate" }).caja(x, 0, z - 0.15, w * 0.05, h * 0.62, 0.1, 0x5a4232).caja(x, h * 0.6, z - 0.15, w, h * 0.03, 0.1, color);
};

// ---------- Basílica de Luján: 104 m de largo, 42 de frente, 68,5 de crucero y torres de 106 ----------
const ROSA = 0xcaa78c,
  ROSA2 = 0xb48f76,
  ROSA3 = 0xd8bca4,
  PIZARRA = 0x59666a,
  OCRE = 0xd2ae5c,
  OCRE2 = 0xe3d3a6;
function torreLujan(v, fino) {
  // Fuste cuadrado de 14 m con contrafuertes, cuerpo del reloj, linterna y aguja.
  v.caja(0, 0, 0, 13, 60, 13, ROSA);
  for (const y of [18.5, 34.5, 49.5]) v.caja(0, y, 0, 13.9, 0.9, 13.9, ROSA3);
  v.caja(0, 59.2, 0, 14.6, 1.1, 14.6, ROSA3).caja(0, 60.3, 0, 14, 1.4, 14, ROSA2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) if (!fino) v.caja(x * 6.7, 0, z * 6.7, 2, 59, 2, ROSA2).cil(x * 6.2, 61.5, z * 6.2, 1.2, 0, 13, ROSA2, { lados: 4, abierto: true });
  else v.cuad(x * 6.6, 0, z * 6.6, [[1.35, 0], [1.35, 18], [1.15, 19], [1.15, 34], [0.95, 35], [0.95, 59]], ROSA2).pinaculo(x * 6.2, 61.5, z * 6.2, 0.95, 13, ROSA2);
  v.torno(0, 61.5, 0, [[5.6, 0], [5.4, 11], [5.9, 11.3], [5.9, 12.2], [5, 12.4], [0.35, 41]], ROSA, { lados: 8, vuelta: PI / 8 });
  v.cil(0, 102.3, 0, 0.12, 0.1, 3.7, 0x4b4a45, { lados: 4 }).caja(0, 104.4, 0, 2.6, 0.22, 0.2, 0x4b4a45);
  for (let i = 0; i < 4; i++) {
    const w = v.otra({ giro: i * 90 });
    // Lucarnas al pie de la aguja.
    gablete(w, 0, 72, -5.7, 3.6, 5.5, 3, ROSA3);
    if (!fino) continue;
    w.caja(0, 61.5, -5.1, 3.6, 10.5, 1, ROSA).vano(0, 63, -5.65, 1.9, 8, 0x3c3b38);
    gablete(w, 0, 80, -3.95, 2, 3.6, 2, ROSA3);
    for (const x of [-1, 1]) {
      w.vano(x * 2, 37, -6.56, 2.1, 11.6, 0x46584a, { mat: "mate" });
      for (let k = 0; k < 8; k++) w.caja(x * 2, 37.8 + k * 1.05, -6.6, 1.9, 0.22, 0.14, 0x6d7f6d);
      w.caja(x * 3.45, 36.5, -6.75, 0.5, 12, 0.5, ROSA3).vano(x * 2.6, 21, -6.56, 1.5, 9.5, 0x5b4c40, { mat: "mate" });
      gablete(w, x * 2.6, 30.4, -6.8, 3.4, 3.6, 0.3, ROSA3);
    }
    w.caja(0, 36.5, -6.75, 0.6, 12, 0.5, ROSA3).vano(0, 21, -6.56, 1.5, 9.5, 0x5b4c40, { mat: "mate" });
    reloj(w, 0, 54.3, -6.62, 1.9);
    for (let k = 0; k < 10; k++) w.caja(-6 + k * 1.33, 61.5, -7, 0.3, 1.5, 0.3, ROSA3);
    for (let k = 0; k < 7; k++) for (const s of [-1, 1]) w.bola(s * (2.05 - k * 0.27), 76 + k * 3.6, -(4.6 - k * 0.6), 0.34, ROSA3, { lados: 4 });
  }
}
/** Una recova: arcos de medio punto sobre pilares, de z0 a z1, mirando hacia el centro de la plaza (s: -1 a la izquierda, 1 a la derecha). */
function recova(v, s, x, z0, z1, pisos, fino) {
  const w = v.otra({ x: s * x, z: (z0 + z1) / 2, giro: s > 0 ? -90 : 90 }),
    L = z1 - z0,
    n = Math.round(L / 4.1),
    paso = L / n,
    H = pisos > 1 ? 9.4 : 5.3;
  w.caja(0, 0, 5.6, L, H, 2.4, OCRE).caja(0, H, 3.4, L + 0.4, 0.45, 7.2, OCRE2);
  if (pisos > 1) w.caja(0, 4.9, 2.6, L, 4.5, 4.4, OCRE);
  if (fino) {
    w.muro(0, 0, 0, L, 4.9, 0.6, OCRE, Array.from({ length: n }, (_, i) => ({ x: (i + 0.5 - n / 2) * paso, w: 3, h: 4.1, ojiva: false })));
    w.caja(0, 4.9, -0.1, L, 0.4, 0.8, OCRE2);
  } else for (let i = 0; i <= n; i += 2) w.caja((i - n / 2) * paso, 0, 0.3, 1.6, 4.9, 0.6, OCRE);
  if (!fino) w.caja(0, 3.9, 0.3, L, 1.4, 0.6, OCRE);
  if (pisos === 1) w.caja(0, 5.3, 0.3, L, 0.5, 0.6, OCRE);
  if (!fino) return;
  for (let i = 0; i < n; i++) {
    const X = (i + 0.5 - n / 2) * paso;
    w.caja(X - paso / 2, 0, -0.12, 0.8, 0.7, 0.9, 0x9a7a3c).caja(X - paso / 2, 0.7, -0.08, 0.45, 4.2, 0.2, OCRE2);
    if (pisos > 1) w.panel(X, 5.9, 0.38, 1.2, 2.5, 0x3a4038, { mat: "vidrio" }).caja(X, 5.75, 0.2, 1.7, 0.15, 0.3, OCRE2).caja(X, 8.45, 0.2, 1.7, 0.2, 0.3, OCRE2);
    else w.panel(X, 0, 4.38, 1.4, 2.8, 0x4a3b2b);
    // Almenas.
    for (const q of [-0.25, 0.25]) w.caja(X + q * paso, H + (pisos > 1 ? 0.45 : 0.5), 0.1, 0.95, 0.75, 0.5, OCRE);
  }
}
function* lujan({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.75 }),
    cuerpo = (v, fino) => {
      const n = fino ? 12 : 8;
      // Frente entre torres, nave, naves laterales y crucero con las puntas en semicírculo.
      v.caja(0, 0, -31, 16, 36, 12, ROSA).caja(0, 0, 0, 15.5, 31, 52, ROSA2);
      dosAguas(v, 0, 8.4, -26, 41, 31, 41, PIZARRA, ROSA);
      for (const s of [-1, 1]) {
        v.caja(s * 14, 0, 0, 13.5, 16.5, 52, ROSA).caras([s > 0 ? [[20.9, 16.5, 26], [20.9, 16.5, -26], [7.7, 22, -26], [7.7, 22, 26]] : [[-20.9, 16.5, -26], [-20.9, 16.5, 26], [-7.7, 22, 26], [-7.7, 22, -26]]], PIZARRA);
        v.cil(s * 24, 0, 28, 10.3, 10.3, 30, ROSA2, { lados: n }).torno(s * 24, 30, 28, [[10.9, 0], [10.9, 0.7], [0.1, 10.5]], PIZARRA, { lados: n });
        // Torres menores del crucero, con aguja de piedra.
        v.cuad(s * 11.6, 0, 16.2, [[3, 0], [3, 43], [3.5, 43.4], [3.5, 44.4], [2.4, 45], [0.1, 66]], ROSA);
      }
      v.caja(0, 0, 28, 48, 30, 16, ROSA2);
      const t = v.otra({ x: 0, z: 28, giro: 90 });
      dosAguas(t, 0, 8.6, -24, 24, 30, 41, PIZARRA);
      // Aguja negra del cruce.
      v.torno(0, 38, 28, [[1.9, 0], [1.9, 9], [2.3, 9.4], [1.6, 10], [0.08, 33]], 0x2f3536, { lados: 8 });
      // Cabecera: girola baja y ábside alto.
      v.cil(0, 0, 44, 21, 21, 15, ROSA, { lados: fino ? 14 : 9 }).torno(0, 15, 44, [[21.4, 0], [21.4, 0.8], [9, 5]], PIZARRA, { lados: fino ? 14 : 9 });
      v.cil(0, 0, 44, 9.3, 9.3, 31, ROSA2, { lados: n }).torno(0, 31, 44, [[9.9, 0], [9.9, 0.6], [0.1, 10.5]], PIZARRA, { lados: n });
    };
  // Plaza Belgrano, adoquinada, y el atrio.
  v.tela((i, j) => [-52 + i * 9.5, 0.07, -190 + j * 10.57], 10, 14, (i, j) => [0x9c8b7c, 0xa49485, 0x94847a, 0xb3a698][(i * 3 + j * 5) % 7 ? (i + j) % 3 : 3], { cruz: true, foco: 0.1 });
  for (let i = 0; i < 4; i++) v.caja(0, 0, -34 - (3 - i) * 0.5, 44, 0.18 * (i + 1), 13, 0xb9a18d);
  yield;
  cuerpo(v, true);
  yield;
  for (const s of [-1, 1]) {
    torreLujan(v.otra({ x: s * 14.5, z: -31.5 }), true);
    yield;
  }
  // El frente: tres portadas con gablete, el rosetón y la galería que une las torres.
  const f = v.otra({ y: 0.72, z: -37.2 });
  portada(f, 0, 0.1, 5, 9.6, ROSA3, ROSA2);
  gablete(f, 0, 10.4, -0.9, 9.4, 9.4, 0.9, ROSA3);
  for (const s of [-1, 1]) {
    portada(f, s * 14.5, -0.95, 4, 8.4, ROSA3, ROSA2);
    gablete(f, s * 14.5, 9.2, -1.75, 7.6, 8.4, 0.7, ROSA3);
    v.pinaculo(s * 5.6, 0, -38, 0.7, 24, ROSA2);
  }
  yield;
  roseton(v, 0, 25.5, -37.2, 4.1, ROSA3, 12);
  v.caja(0, 31.5, -37.1, 15, 0.7, 1, ROSA3).caja(0, 36, -37, 15.5, 0.5, 1.6, ROSA3).caja(0, 41.6, -37, 15.5, 0.7, 1.4, ROSA3);
  for (let i = 0; i < 8; i++) v.caja(-6.6 + i * 1.88, 36.4, -37, 0.4, 5.3, 0.6, ROSA3);
  yield;
  // Costados: contrafuertes, pináculos y ventanales; arbotantes en la cabecera.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = -22 + i * 6.6;
      if (z < 17) {
        v.caja(s * 21, 0, z, 1.6, 17.5, 1.4, ROSA3).pinaculo(s * 21, 17.5, z, 0.65, 6.5, ROSA3).pinaculo(s * 8.2, 31, z, 0.5, 4.5, ROSA3);
        v.palo([s * 21, 18.5, z], [s * 8, 28.5, z], 0.55, 0.5, ROSA3, { lados: 4 });
        if (z < 11) v.vano(s * 20.8, 5, z + 3.3, 2.4, 9, 0x40566b, { giro: s * 90 }).vano(s * 7.8, 21.8, z + 3.3, 2.6, 7.6, 0x40566b, { giro: s * 90 });
      }
    }
    const t = v.otra({ x: s * 24, z: 28 });
    for (let i = 0; i < 5; i++) {
      const w = t.otra({ giro: s * (90 + (i - 2) * 30) + 15 });
      w.vano(0, 17, -10.12, 2.1, 10, 0x40566b).vano(0, 4, -10.12, 1.8, 7, 0x40566b).caja(2.7, 0, -10, 1, 31.5, 1.2, ROSA3).pinaculo(2.7, 31.5, -10, 0.5, 5, ROSA3);
    }
    yield;
  }
  for (let i = 0; i < 9; i++) {
    const w = v.otra({ z: 44, giro: 90 + ((i + 0.5) * 180) / 9 });
    w.vano(0, 4, -20.75, 2, 8.5, 0x40566b).vano(0, 21.5, -9.2, 1.7, 7.5, 0x40566b);
    if (i < 8) {
      const u = v.otra({ z: 44, giro: 90 + ((i + 1) * 180) / 9 });
      u.caja(0, 0, -21, 1.2, 21, 1.8, ROSA3).pinaculo(0, 21, -21, 0.7, 9, ROSA3).palo([0, 22, -20.6], [0, 28.5, -9.4], 0.5, 0.45, ROSA3, { lados: 4 });
    }
  }
  yield;
  const recovas = [[-1, 69.8, -128, -52, 1], [1, 57, -124, -55, 2]];
  for (const r of recovas) {
    recova(v, ...r, true);
    yield;
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = -4.5 + s * 40,
      z = -60 - i * 34;
    v.cil(x, 0, z, 0.16, 0.1, 9, 0x8b9094, { lados: 6 }).palo([x, 9, z], [x - s * 2.6, 9.7, z], 0.08, 0.06, 0x8b9094, { lados: 4 }).caja(x - s * 2.8, 9.6, z, 1.1, 0.14, 0.4, 0xfff2d0, { mat: "luz" });
  }
  yield;
  const l = new Vista(lejos, { foco: 0.7 });
  cuerpo(l, false);
  for (const s of [-1, 1]) torreLujan(l.otra({ x: s * 14.5, z: -31.5 }), false);
  l.caja(0, 36, -37, 15, 6, 0.6, ROSA2).vano(0, 1, -37.5, 5.5, 9, 0x4a372c, { mat: "mate" });
  for (const r of recovas) recova(l, ...r, false);
}

// ---------- Catedral de San Isidro: 60 m de largo, 18,5 de ancho (29 en el crucero) y torre de 68,65 ----------
const LADRI = 0xa4604a,
  ARENA = 0xcfc0a2,
  ARENA2 = 0xb9a988,
  COBRE = 0x55796b,
  PLOMO = 0x434c56;
function* sanIsidro({ cerca, lejos }) {
  const v = new Vista(cerca, { foco: 0.55 }),
    cuerpo = (v, fino) => {
      // Nave alta, naves laterales, crucero y cabecera con la sacristía.
      v.caja(0, 0, -12, 10.4, 18.6, 33, ARENA2);
      dosAguas(v, 0, 5.5, -28, 26, 18.6, 26, COBRE, ARENA);
      for (const s of [-1, 1]) {
        v.caja(s * 7.7, 0, -12.2, 5.2, 10.2, 32, LADRI);
        v.caras([s > 0 ? [[10.3, 10.2, 3.8], [10.3, 10.2, -28.2], [5.2, 13, -28.2], [5.2, 13, 3.8]] : [[-10.3, 10.2, -28.2], [-10.3, 10.2, 3.8], [-5.2, 13, 3.8], [-5.2, 13, -28.2]]], COBRE);
      }
      v.caja(0, 0, 8, 26.5, 17.5, 9, LADRI);
      dosAguas(v.otra({ z: 8, giro: 90 }), 0, 4.9, -13.25, 13.25, 17.5, 25, COBRE, ARENA);
      v.caja(0, 0, 18, 10.4, 18.6, 12, ARENA2).cil(0, 0, 24, 5.2, 5.2, 18.6, ARENA2, { lados: 10 }).torno(0, 18.6, 24, [[5.6, 0], [0.1, 7.4]], COBRE, { lados: 10 });
      for (const s of [-1, 1]) v.caja(s * 8.4, 0, 20.6, 6.8, 9, 16, LADRI);
      v.caja(0, 0, 32.4, 22, 9.5, 7.6, LADRI).caja(0, 9.5, 32.4, 22.6, 0.5, 8.2, ARENA);
      v.torno(0, 25, 8, [[0.7, 0], [0.7, 3], [0.05, 12]], COBRE, { lados: 6 });
    },
    torre = (v, fino) => {
      v.caja(0, 0, 0, 8.4, 39, 8.4, ARENA2);
      for (const y of [9.6, 21.5, 38.4]) v.caja(0, y, 0, 9.2, 0.6, 9.2, ARENA);
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        v.cuad(x * 4.4, 0, z * 4.4, [[1.35, 0], [1.3, 10], [1.05, 10.8], [1, 22], [0.8, 23], [0.8, 38.6]], ARENA).pinaculo(x * 4.1, 38.6, z * 4.1, 0.85, 9.5, ARENA);
      }
      v.torno(0, 39, 0, [[4, 0], [3.6, 6], [3.9, 6.3], [3.9, 7], [2.7, 7.2], [2.7, 9]], ARENA, { lados: 8, vuelta: PI / 8 }).torno(0, 46.4, 0, [[3, 0], [2.95, 0.3], [0.1, 20.2]], PLOMO, { lados: 8, vuelta: PI / 8 });
      v.cil(0, 65.4, 0, 0.09, 0.06, 3.25, 0x3a3a38, { lados: 4 }).caja(0, 67.3, 0, 1.4, 0.13, 0.13, 0x3a3a38);
    };
  v.caja(0, 0, -1, 24, 0.25, 78, 0x9a958b, { foco: 0.1 });
  cuerpo(v, true);
  yield;
  const t = v.otra({ z: -31.4 });
  torre(t, true);
  yield;
  for (let i = 0; i < 4; i++) {
    const w = t.otra({ giro: i * 90 });
    // Las dos lancetas altas del campanario, el reloj, la franja de ladrillo y el gablete de la linterna.
    for (const x of [-1.25, 1.25]) {
      w.vano(x, 24, -4.27, 1.5, 9.6, 0x2f3a40).vano(x, 25, -4.24, 2.1, 9.6, ARENA, { mat: "mate" });
      for (let k = 0; k < 4; k++) w.caja(x, 25.5 + k * 1.7, -4.3, 1.5, 0.14, 0.1, ARENA2);
    }
    for (let k = 0; k < 8; k++) for (const x of [-3, 3]) w.caja(x, 11.2 + k * 1.25, -4.24, 1.1, 0.62, 0.1, LADRI).caja(x, 23.2 + k * 1.8, -4.24, 0.9, 0.8, 0.1, LADRI);
    reloj(w, 0, 36.4, -4.35, 1.35);
    gablete(w, 0, 39.2, -4.5, 5, 6.4, 1.2, ARENA);
    w.vano(0, 39.4, -4.56, 1.7, 4.2, 0x2f3a40);
    gablete(w, 0, 46.2, -3.3, 2.4, 4.4, 1.6, ARENA);
    for (let k = 0; k < 9; k++) w.caja(-3.6 + k * 0.9, 38.9, -4.6, 0.22, 1, 0.22, ARENA);
  }
  yield;
  // Portada y rosetón al pie de la torre.
  portada(t, 0, -4.3, 3.9, 7.2, ARENA, LADRI);
  gablete(t, 0, 7.9, -5.2, 7.4, 7.6, 0.9, ARENA);
  roseton(t.otra({ y: 10.6, z: -5.32 }), 0, 0, 0, 0.85, ARENA2, 6);
  roseton(t, 0, 17.2, -4.3, 2.7, ARENA, 10);
  yield;
  // Costados: ladrillo entre fajas de piedra, contrafuertes con pináculo, ventanas ojivales y balaustrada.
  for (const s of [-1, 1]) {
    const w = v.otra({ x: s * 10.32, z: -12.2, giro: s * 90 }),
      a = v.otra({ x: s * 5.22, z: -12.2, giro: s * 90 });
    for (const y of [0, 3, 8.4]) w.caja(0, y, 0, 32, y ? 0.45 : 1.3, 0.25, ARENA);
    w.caja(0, 10.1, 0.1, 32, 0.45, 0.7, ARENA).caja(0, 11.1, 0, 32, 0.18, 0.25, ARENA);
    a.caja(0, 18.4, 0, 32.4, 0.5, 0.8, ARENA).caja(0, 19.5, -0.2, 32.4, 0.16, 0.2, ARENA);
    for (let i = 0; i <= 6; i++) {
      const X = -15.6 + i * 5.2;
      w.caja(X, 0, -0.5, 1.1, 8.4, 1.5, ARENA).caja(X, 8.4, -0.3, 0.9, 2.6, 1.1, ARENA).pinaculo(X, 11, -0.3, 0.42, 4.6, ARENA);
      a.caja(X, 12.6, -0.2, 0.7, 6.4, 0.6, ARENA).pinaculo(X, 19, -0.2, 0.36, 4, ARENA);
      if (i === 6) continue;
      w.vano(X + 2.6, 3.4, -0.16, 2, 5.2, ARENA, { mat: "mate" }).vano(X + 2.6, 3.7, -0.2, 1.45, 4.5, 0x39454d);
      a.vano(X + 2.6, 14, -0.06, 2.4, 3.6, LADRI, { mat: "mate" }).vano(X + 2.6, 14.4, -0.1, 1.5, 2.9, 0x39454d);
      for (let k = 0; k < 5; k++) w.caja(X + 0.95 + k * 0.85, 10.5, 0, 0.16, 0.65, 0.16, ARENA), a.caja(X + 0.95 + k * 0.85, 18.9, -0.2, 0.14, 0.65, 0.14, ARENA);
    }
    // La punta del crucero.
    const c = v.otra({ x: s * 13.3, z: 8, giro: s * 90 });
    c.vano(0, 6.5, -0.06, 4, 9.5, ARENA, { mat: "mate" }).vano(0, 7, -0.1, 3.1, 8.2, 0x39454d).caja(0, 5, 0, 9, 0.5, 0.3, ARENA).caja(0, 0, 0, 9, 1.3, 0.3, ARENA).caja(0, 17.2, 0, 9.2, 0.5, 0.4, ARENA);
    roseton(c, 0, 20.4, -0.06, 1.2, ARENA2, 6);
    for (const x of [-4.4, 4.4]) c.caja(x, 0, -0.3, 1.2, 17.5, 1.2, ARENA).pinaculo(x, 17.5, -0.3, 0.6, 7, ARENA);
    const b = v.otra({ x: s * 11.82, z: 20.6, giro: s * 90 });
    b.caja(0, 8.6, 0, 16, 0.6, 0.4, ARENA).caja(0, 0, 0, 16, 1.2, 0.3, ARENA);
    for (let i = 0; i < 3; i++) b.vano(-5 + i * 5, 2.6, -0.06, 1.8, 4.6, ARENA, { mat: "mate" }).vano(-5 + i * 5, 2.9, -0.1, 1.3, 3.9, 0x39454d);
    yield;
  }
  for (let i = 0; i < 4; i++) v.vano(-7.5 + i * 5, 2.6, 36.26, 1.7, 4.6, ARENA, { mat: "mate", giro: 180 }).vano(-7.5 + i * 5, 2.9, 36.3, 1.2, 3.9, 0x39454d, { giro: 180 });
  yield;
  const l = new Vista(lejos, { foco: 0.5 });
  cuerpo(l, false);
  torre(l.otra({ z: -31.4 }), false);
  for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) l.pinaculo(s * 10.4, 10, -27.8 + i * 5.2, 0.45, 5.5, ARENA).caja(s * 10.4, 0, -27.8 + i * 5.2, 1.4, 10, 1, ARENA);
  for (let i = 0; i < 4; i++) l.otra({ z: -31.4, giro: i * 90 }).vano(0, 24, -4.27, 3.4, 9.6, 0x4a4c49, { mat: "mate" });
}

export default { "basilica-lujan": lujan, "catedral-san-isidro": sanIsidro };
