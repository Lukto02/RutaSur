// Salta: Catedral, Cabildo y San Francisco.
import { CylinderGeometry } from "three";
import { Marco } from "./cuyo-noa-piezas.js";

const ROSA = 0xd3a9a8,
  CREMA = 0xe9d9b4,
  CREMA2 = 0xf1e7cf,
  OSCURO = 0x2b2622,
  TEJA = 0x9a5a40;

function* catedral({ cerca, lejos }) {
  const p = new Marco(cerca, { z: -47, foco: 0.9 }), // el frente
    b = new Marco(cerca);
  // Naves, crucero y cúpula.
  b.caja(-1, 0, 6, 36, 11, 82, 0xdcccb8).caja(-1, 11, 6, 36.8, 0.8, 82.6, CREMA);
  b.dosAguas(-1, 11.8, -2, 66, 6.5, 17, TEJA, { giro: 90 }).caja(-1, 11.8, 16, 34, 5.5, 15, ROSA).caja(-1, 17.3, 16, 34.8, 0.7, 15.8, CREMA);
  for (let i = 0; i < 7; i++) for (const x of [-19.05, 17.05]) b.caja(x, 0, -28 + i * 11, 0.7, 11, 1.2, CREMA2).caja(x, 5.5, -22.5 + i * 11, 0.1, 3, 1.6, OSCURO, { mat: "vidrio" });
  yield;
  const c = b.otro({ x: -1, z: 16, foco: 0.7 });
  c.cil(0, 17.5, 0, 7.4, 7.4, 1.2, CREMA, { lados: 20 }).cil(0, 18.7, 0, 6.6, 6.6, 6, ROSA, { lados: 20 }).cil(0, 24.7, 0, 7.2, 7.2, 0.8, CREMA, { lados: 20 });
  for (let i = 0; i < 10; i++) {
    const a = i * 36,
      m = c.otro({ giro: a });
    m.vano(0, 19.6, -6.6, 1.7, 4.2, OSCURO, { mat: "vidrio" }).otro({ giro: 18 }).caja(0, 18.7, -6.7, 0.9, 6, 0.6, CREMA2);
  }
  c.torno(0, 25.5, 0, [[6.7, 0], [6.4, 1.8], [5.4, 3.8], [3.8, 5.4], [1.9, 6.4], [1.5, 6.6]], 0x8c9cbc, { lados: 20 });
  c.cil(0, 32, 0, 1.6, 1.6, 0.5, CREMA).cil(0, 32.5, 0, 1.1, 1.1, 2.2, CREMA2).torno(0, 34.7, 0, [[1.5, 0], [1.2, 0.8], [0.3, 1.7], [0, 2.4]], 0x8c9cbc, { lados: 10 }).cruz(0, 37, 0, 1.6, 0x55504a);
  yield;
  // Cuerpo bajo: pórtico de tres arcos con columnas pareadas.
  const arcos = [-5.3, 0, 5.3].map((x) => ({ x, w: 3.2, h: 8.2 }));
  p.muro(0, 0, 0, 41, 12.4, 1.6, ROSA, arcos).caja(0, 0, 7.4, 41, 12.4, 9.2, ROSA).caja(0, 0, 2.7, 15, 12, 0.3, 0xd8b684, { foco: 1 });
  for (const q of arcos) p.vano(q.x, 0.6, 2.5, 2.3, 5.4, 0x5a3a26).arco(q.x, 6.6, -0.15, 3.2, 0.45, 0.3, CREMA2).caja(q.x, 8.1, -0.3, 0.6, 1, 0.5, CREMA2);
  for (let i = 0; i < 4; i++) p.caja(0, 0, -0.9 - i * 0.45, 17 + i * 0.9, 0.72 - i * 0.18, 0.5, 0xb7aca0, { foco: 0 });
  yield;
  for (const s of [-1, 1]) {
    for (const x of [2.1, 3.2, 7.4, 8.5]) p.columna(s * x, 0.7, -0.75, 0.42, 9.6, CREMA2);
    for (const x of [10.6, 19.7]) p.caja(s * x, 0, -0.35, 1.5, 1.4, 1, CREMA).caja(s * x, 1.4, -0.2, 1.1, 8.2, 0.7, CREMA2).caja(s * x, 9.6, -0.3, 1.5, 0.8, 0.9, CREMA2);
    p.vano(s * 15.2, 1.4, -0.05, 4, 6.8, 0xc99c9a).arco(s * 15.2, 6.2, -0.2, 4, 0.35, 0.3, CREMA2).bola(s * 15.2, 9, 0, 0.9, CREMA2, { ez: 0.35 });
    p.caja(s * 20.3, 0, 6, 0.5, 12.4, 12.3, ROSA).vano(s * 15.2, 1.4, -0.15, 1.2, 2.4, 0xbb8d8b);
    // La puerta del costado, bajo el reloj.
    p.otro({ x: s * 20.6, z: 6, giro: s * 90 }).vano(0, 0, 0, 2.4, 4.8, 0x5a3a26).arco(0, 3.6, -0.15, 2.4, 0.4, 0.3, CREMA2).cil(0, 8.1, 0, 1, 1, 0.1, 0x35506a).caja(0, 7.4, 0, 2, 2, 0.2, 0x35506a);
  }
  p.caja(0, 10.3, -0.45, 18.4, 1, 1.9, CREMA2).caja(0, 11.3, -0.2, 41.4, 1.1, 1.6, CREMA2);
  p.frontis(0, 12.4, -1.5, 12, 2.5, 1.6, CREMA).frontis(0, 12.75, -1.62, 8.6, 1.65, 0.2, ROSA);
  p.caja(0, 12.4, 6, 42.6, 0.55, 14, CREMA);
  for (const [a, z] of [[-10.6, -4.8], [4.8, 10.6]]) p.baranda(a, z, 12.95, -0.2, 1.3, CREMA2);
  yield;
  // Ático con el rosetón y la peineta.
  p.caja(0, 12.9, 3, 12.4, 7.6, 4, ROSA).caja(0, 19.6, 2.8, 13.2, 0.9, 4.4, CREMA2);
  for (const s of [-1, 1]) {
    for (const x of [3.4, 5.6]) p.caja(s * x, 12.9, 0.85, 0.8, 6.7, 0.5, CREMA2);
    p.recorte([[s * 6.2, 13], [s * 10.4, 13], [s * 10.2, 13.8], [s * 8.4, 14.6], [s * 7.2, 16.4], [s * 6.9, 18.6], [s * 6.2, 19]].map((q, i, l) => (s > 0 ? q : l[l.length - 1 - i])), 1.4, 1.2, CREMA2);
    p.pinaculo(s * 6, 20.5, 1.6, 2, CREMA2).pinaculo(s * 9.8, 14.2, 0.2, 1.7, CREMA2).pinaculo(s * 5.4, 14.2, 0.2, 1.7, CREMA2);
  }
  for (const [x, y] of [[0, 0.8], [0, -0.8], [0.8, 0], [-0.8, 0]]) p.malla(new CylinderGeometry(0.95, 0.95, 0.2, 10).rotateX(Math.PI / 2), 0x3a4a66, { x, y: 16.4 + y, z: 0.95, mat: "vidrio" }).malla(new CylinderGeometry(1.35, 1.35, 0.2, 12).rotateX(Math.PI / 2), CREMA2, { x, y: 16.4 + y, z: 1.02 });
  p.recorte([[-4.4, 20.5], [4.4, 20.5], [4.2, 21.2], [3.1, 21.5], [2.6, 22.6], [1.6, 22.9], [1.2, 24], [0, 24.7], [-1.2, 24], [-1.6, 22.9], [-2.6, 22.6], [-3.1, 21.5], [-4.2, 21.2]], 1.2, 0.8, CREMA2).bola(0, 22.4, 1.1, 0.9, CREMA, { ez: 0.4 });
  yield;
  // Dos torres iguales: campanario, cuerpo del reloj y cupulín.
  for (const s of [-1, 1]) {
    const t = p.otro({ x: s * 15.3, z: 4.6 });
    t.caja(0, 12.95, 0, 8.6, 2.6, 8.6, ROSA).caja(0, 15.5, 0, 9, 0.6, 9, CREMA2);
    t.caja(0, 16.1, 0, 5.4, 7.6, 5.4, ROSA).caja(0, 23.7, 0, 8.2, 1.1, 8.2, CREMA2).caja(0, 24.8, 0, 5, 5.2, 5, ROSA).caja(0, 30, 0, 6.6, 0.8, 6.6, CREMA2);
    for (let i = 0; i < 4; i++) {
      const m = t.otro({ giro: i * 90 });
      m.vano(0, 17, -2.75, 2.4, 5.6, OSCURO).arco(0, 21.4, -3.05, 2.4, 0.4, 0.4, CREMA2).torno(0, 18.6, -2.9, [[0.75, 0], [0.55, 0.4], [0.35, 1.2], [0, 1.4]], 0x4a4a3a, { lados: 8 });
      m.caja(3.1, 16.1, -3.1, 1.5, 7.6, 1.5, CREMA2).caja(0, 16.1, -3, 3, 1, 0.5, CREMA);
      m.vano(0, 25.3, -2.55, 1.6, 3.4, OSCURO).arco(0, 27.9, -2.8, 1.6, 0.3, 0.3, CREMA2).cil(2.5, 24.8, -2.5, 0.45, 0.4, 5.2, CREMA2);
      m.pinaculo(3.6, 24.8, -3.6, 1.6, CREMA2).pinaculo(2.8, 30.8, -2.8, 1.3, CREMA2);
      if (!i) m.malla(new CylinderGeometry(0.75, 0.75, 0.15, 12).rotateX(Math.PI / 2), 0xf4efe2, { y: 29.2, z: -2.7, foco: 1 });
    }
    t.torno(0, 30.8, 0, [[2.5, 0], [2.4, 0.8], [1.6, 1.8], [1.3, 2.6], [1.5, 2.9], [0.7, 3.8], [0.5, 4.6], [0.7, 5], [0, 5.8]], CREMA2, { lados: 12 }).cruz(0, 36.4, 0, 1.7, 0x4a443e);
    yield;
  }
  const l = new Marco(lejos, { foco: 0.7 });
  l.caja(-1, 0, 6, 36, 11.8, 82, 0xdcccb8).dosAguas(-1, 11.8, -2, 66, 6.5, 17, TEJA, { giro: 90 }).caja(-1, 11.8, 16, 34, 6, 15, ROSA);
  l.cil(-1, 17.5, 16, 7, 6.8, 8, ROSA, { lados: 12 }).torno(-1, 25.5, 16, [[6.7, 0], [5.4, 3.8], [1.9, 6.4], [1.1, 9], [0, 12.5]], 0x8c9cbc, { lados: 12 });
  const f = l.otro({ z: -47 });
  f.caja(0, 0, 6, 41, 12.4, 12, ROSA).caja(0, 11.3, 6, 42, 1.7, 13.6, CREMA2).caja(0, 12.9, 3, 12.4, 7.6, 4, ROSA).frontis(0, 20.4, 1.6, 8, 4, 0.8, CREMA2).caja(0, 15, 0.95, 2.6, 2.8, 0.2, 0x3a4a66);
  for (const x of [-5.3, 0, 5.3]) f.vano(x, 0, -0.05, 3.2, 8.2, 0x6a4c38);
  for (const x of [-8, -2.6, 2.6, 8, -10.6, 10.6, -19.7, 19.7]) f.caja(x, 0, -0.3, 1.5, 11.4, 0.6, CREMA2);
  for (const s of [-1, 1]) {
    const t = f.otro({ x: s * 15.3, z: 4.6 });
    t.caja(0, 12.9, 0, 8.6, 3.2, 8.6, ROSA).caja(0, 16.1, 0, 7.2, 7.6, 7.2, CREMA2).caja(0, 23.7, 0, 8.2, 1.1, 8.2, CREMA2).caja(0, 24.8, 0, 5.6, 5.2, 5.6, ROSA).caja(0, 30, 0, 6.6, 0.8, 6.6, CREMA2).torno(0, 30.8, 0, [[2.5, 0], [1.4, 2.4], [0.5, 4.6], [0, 7]], CREMA2, { lados: 8 });
    for (let i = 0; i < 4; i++) t.otro({ giro: i * 90 }).caja(0, 17, -3.62, 2.4, 5.4, 0.1, OSCURO).caja(0, 25.3, -2.82, 1.6, 3.2, 0.1, OSCURO);
  }
}

function* cabildo({ cerca, lejos }) {
  const BLANCO = 0xf0eadb,
    SOMBRA = 0xd9d2c2,
    w = 53.4,
    p = new Marco(cerca, { z: -17, foco: 0.75 }),
    paso = 3.46,
    // De oeste (la calle Alberdi) a este; el cuarto vano va suelto entre pilastras, debajo de la torre.
    X = [];
  let x = w / 2 - 3.1;
  for (let i = 0; i < 14; i++) {
    X.push(x);
    x -= paso + (i === 2 || i === 3 ? 0.75 : 0) + (i < 3 ? 0.25 : 0);
  }
  // Arriba hay uno más: los del fondo son más angostos.
  const A = [...X.slice(0, 9), ...Array.from({ length: 6 }, (_, i) => X[8] - (i + 1) * ((X[8] - X[13]) / 5.6))];
  p.muro(0, 0, 0, w, 5, 1, BLANCO, X.map((x) => ({ x, w: 2.75, h: 3.95 })));
  yield;
  p.muro(0, 5, 0, w, 3.5, 0.8, BLANCO, A.map((x, i) => ({ x, w: i > 8 ? 2.15 : 2.6, h: 2.95 })));
  yield;
  // Galería: fondo, piso alto y puertas.
  p.caja(0, 0, 3.7, w, 8.5, 0.3, SOMBRA).caja(0, 4.7, 2.2, w, 0.35, 3, 0x7b5c40).caja(0, 8.2, 2.2, w, 0.3, 3.4, 0x6b4e36);
  for (const s of [-1, 1]) p.caja(s * (w / 2 - 0.3), 0, 2.3, 0.6, 8.5, 3.2, BLANCO);
  for (const [i, x] of X.entries()) if (i % 2 === 0) p.caja(x - 0.4, 0, 3.5, 1.5, 2.9, 0.1, 0x3b2f24).caja(x + 0.3, 5, 3.5, 1.3, 2.3, 0.1, 0x3b2f24);
  for (const [y, h, z] of [[4.75, 0.22, -0.12], [8.05, 0.2, -0.1], [9.5, 0.28, -0.22], [9.2, 0.3, -0.12]]) p.caja(0, y, 0.2 + z, w + 0.4, h, 0.9, BLANCO);
  p.caja(0, 8.4, 0.4, w, 1.2, 0.8, BLANCO).caja(0, 8.45, 7, w, 0.25, 13, 0x8c7f70);
  // Plintos, impostas y pilastras.
  const pilar = (x, g) => p.caja(x, 0, 0.42, g, 0.9, 1.25, BLANCO).caja(x, 2.42, 0.42, g * 0.96, 0.18, 1.2, BLANCO);
  for (let i = 0; i < 13; i++) pilar((X[i] + X[i + 1]) / 2, X[i] - X[i + 1] - 2.55);
  pilar(w / 2 - 0.75, 1.7);
  pilar(-w / 2 + 0.75, 1.7);
  for (let i = 0; i < A.length - 1; i++) p.caja((A[i] + A[i + 1]) / 2, 6.55, 0.36, A[i] - A[i + 1] - (i > 8 ? 2.1 : 2.45), 0.15, 0.95, BLANCO);
  for (const i of [2, 3]) p.caja((X[i] + X[i + 1]) / 2, 0.9, -0.1, 0.85, 7.4, 0.3, BLANCO);
  for (const x of A) {
    p.caja(x, 5.95, 0.25, 2.6, 0.06, 0.06, 0x24201c).caja(x, 9.0, -0.4, 0.16, 0.16, 0.9, SOMBRA);
    for (let j = 0; j < 7; j++) p.caja(x - 1.05 + j * 0.35, 5, 0.25, 0.04, 0.95, 0.04, 0x24201c);
  }
  yield;
  // Balcón corrido de hierro y madera, y el remate curvo encima.
  const bx = (A[5] + A[7]) / 2;
  p.caja(bx, 4.75, -0.65, 10.8, 0.28, 1.2, 0x2b241e).caja(bx, 5.95, -1.2, 10.8, 0.07, 0.07, 0x1f1b18);
  for (let j = 0; j < 32; j++) p.caja(bx - 5.3 + j * 0.342, 5, -1.2, 0.04, 0.95, 0.04, 0x1f1b18);
  p.recorte([[bx - 6.4, 9.7], [bx + 6.4, 9.7], [bx + 6, 10.1], [bx + 5, 10.4], [bx + 4.6, 11.1], [bx - 4.6, 11.1], [bx - 5, 10.4], [bx - 6, 10.1]], 0.1, 0.7, BLANCO).caja(bx, 11.1, 0.4, 9.8, 0.2, 1, BLANCO);
  p.bandera(bx, 5.6, -1.2, 2.6);
  for (const i of [2, 3]) p.caja((X[i] + X[i + 1]) / 2, 3.1, -0.45, 0.34, 0.6, 0.34, 0xffe2ab, { mat: "luz", foco: 0.8 }).cil((X[i] + X[i + 1]) / 2, 3.7, -0.45, 0.26, 0.03, 0.3, 0x24201c, { lados: 4 });
  // Cuerpo de atrás, con sus dos aguas (el muro ciego de la punta oeste) y las alas del patio.
  const b = new Marco(cerca);
  b.caja(0, 0, -8, w, 8.4, 10, BLANCO).dosAguas(0, 8.4, -8, w + 0.3, 2.7, 10.6, TEJA);
  for (const s of [-1, 1]) b.dosAguas(s * (w / 2 - 0.1), 8.4, -8, 0.6, 2.95, 11.2, BLANCO);
  b.caja(21.7, 0, 14, 10, 5, 34, BLANCO).dosAguas(21.7, 5, 14, 34.4, 2.3, 10.8, TEJA, { giro: 90 }).caja(-13, 0, 14, 26, 4.2, 9, BLANCO).dosAguas(-13, 4.2, 14, 26.4, 2, 9.8, TEJA);
  yield;
  // Torre.
  const t = p.otro({ x: X[3], z: 3.4, foco: 0.9 });
  t.caja(0, 8.4, 0, 4.9, 3.2, 4.9, BLANCO).cuadrado(0, 11.6, 0, [[2.5, 0], [2.9, 0.3], [2.9, 0.55], [2.2, 0.9]], BLANCO).caja(0, 12.3, 0, 3.7, 4.3, 3.7, BLANCO).cuadrado(0, 16.4, 0, [[1.95, 0], [2.4, 0.35], [2.4, 0.6], [2.0, 0.8]], BLANCO);
  for (let i = 0; i < 4; i++) {
    const m = t.otro({ giro: i * 90 });
    m.vano(0, 13.5, -1.86, 1.1, 2.4, 0x2e2a26).arco(0, 15.35, -2, 1.1, 0.18, 0.2, BLANCO).vano(0, 12.5, -1.86, 0.45, 0.8, 0x2e2a26).caja(1.55, 12.3, -1.55, 0.75, 4.2, 0.75, BLANCO).pinaculo(2.1, 17.1, -2.1, 0.8, BLANCO);
  }
  t.cuadrado(0, 17.2, 0, [[2, 0], [1.3, 0.8], [0.75, 1.7], [0.3, 2.5]], 0xcfc4ae).bola(0, 19.9, 0, 0.3, BLANCO).palo([0, 20, 0], [0, 22, 0], 0.05, 0.03, 0x2a2724).caja(0, 20.8, 0, 0.9, 0.06, 0.06, 0x2a2724).persona(0, 21, 0, 0.9, 0x2a2724, { brazos: [[-0.3, 0.9, 0], [0.3, 0.6, 0]] });
  const l = new Marco(lejos, { foco: 0.6 });
  l.caja(0, 0, -11, w, 9.6, 12, BLANCO).caja(0, 9.5, -11, w + 0.4, 0.3, 12.4, SOMBRA).caja(21.7, 0, 14, 10, 5, 34, BLANCO).dosAguas(21.7, 5, 14, 34, 2.3, 10.8, TEJA, { giro: 90 }).dosAguas(0, 8.6, -8, w, 2.6, 10, TEJA).caja(-13, 0, 14, 26, 5, 9, BLANCO).caja(bx, 9.7, -16.6, 9.8, 1.5, 0.7, BLANCO);
  const f = l.otro({ z: -17 });
  for (const x of X) f.vano(x, 0, -0.02, 2.75, 3.95, 0x8b8272, { curva: 3 });
  for (const x of A) f.vano(x, 5, -0.02, 2.3, 2.95, 0x8b8272, { curva: 3 });
  f.caja(bx, 4.75, -0.65, 10.8, 1.2, 1.2, 0x2b241e);
  const u = f.otro({ x: X[3], z: 3.4 });
  u.caja(0, 8.4, 0, 4.9, 3.6, 4.9, BLANCO).caja(0, 12, 0, 3.9, 4.8, 3.9, BLANCO).caja(0, 16.6, 0, 4.7, 0.5, 4.7, BLANCO).cuadrado(0, 17.1, 0, [[2, 0], [0.75, 1.8], [0, 3.6]], 0xcfc4ae);
  for (let i = 0; i < 4; i++) u.otro({ giro: i * 90 }).caja(0, 13.5, -1.96, 1.1, 2.2, 0.1, 0x2e2a26);
}

function* sanFrancisco({ cerca, lejos }) {
  const ROJO = 0x7f352c,
    ORO = 0xdcae56,
    ORO2 = 0xc99a48,
    COL = 0xf2ede2,
    p = new Marco(cerca, { z: -35, foco: 0.9 }),
    b = new Marco(cerca);
  b.caja(0, 0, 1, 18, 12.5, 68, 0xa4483c).caja(0, 12.5, 1, 18.5, 0.6, 68.4, ORO2).dosAguas(0, 13.1, 1, 68, 4, 18.4, TEJA, { giro: 90 });
  b.cil(0, 13, 20, 6.4, 6.4, 5, ROJO, { lados: 16 }).torno(0, 18, 20, [[6.7, 0], [6.4, 0.5], [6, 2.2], [4.4, 4.4], [2, 5.7], [0.9, 6.1], [0.9, 7.6], [0, 8.6]], 0xb8653f, { lados: 16 });
  for (let i = 0; i < 9; i++) b.caja(9, 0, -28 + i * 7.4, 0.5, 12.5, 1, ORO2).otro({ x: 9, z: -24.3 + i * 7.4, giro: 90 }).vano(0, 6.5, 0, 1.6, 3.4, OSCURO, { mat: "vidrio" });
  yield;
  // Frente, orden bajo: tres arcos entre columnas pareadas.
  const arcos = [-5.6, 0, 5.6].map((x) => ({ x, w: x ? 2.3 : 2.9, h: x ? 5.4 : 6.6 }));
  p.muro(0, 0, 0, 18, 11.6, 1, ROJO, arcos).caja(0, 0, 1.3, 16, 11, 0.3, 0x3a2420);
  for (const q of arcos) {
    p.arco(q.x, q.h - q.w / 2, -0.2, q.w, 0.4, 0.4, ORO).recorte([[q.x - q.w / 2, q.h - q.w / 2 - 0.7], [q.x + q.w / 2, q.h - q.w / 2 - 0.7], [q.x + q.w * 0.42, q.h - q.w * 0.25], [q.x, q.h - 0.05], [q.x - q.w * 0.42, q.h - q.w * 0.25]], 0.4, 0.2, COL);
    for (const s of [-1, 1]) p.caja(q.x + s * (q.w / 2 + 0.22), 0, -0.05, 0.4, q.h - q.w / 2, 0.3, ORO);
    p.caja(q.x, q.h + 0.75, -0.08, q.w * 0.9, 1.1, 0.2, ORO2).bola(q.x, q.h + 1.3, -0.1, 0.6, ORO, { ez: 0.4 });
  }
  const pares = [2.3, 3.35, 7.45, 8.5];
  for (const s of [-1, 1]) for (const x of pares) p.columna(s * x, 0.9, -0.75, 0.38, 8.7, COL, { cap: ORO, lados: 10 }).caja(s * x, 0, -0.75, 1.05, 0.9, 1.05, 0x9b7a62);
  p.caja(0, 9.6, -0.35, 18.2, 0.5, 1.7, ORO).caja(0, 10.1, -0.25, 18, 0.95, 1.5, ORO2).caja(0, 11.05, -0.5, 18.8, 0.55, 2.1, ORO);
  // Las letras del friso: a esta escala alcanzan barras rojas.
  for (let i = 0; i < 26; i++) p.caja(-6.6 + i * 0.53, 10.32, -1.02, i % 5 === 2 ? 0.12 : 0.3, 0.5, 0.06, ROJO);
  p.frontis(0, 11.6, -1.5, 8.6, 1.9, 1.4, ORO).frontis(0, 11.95, -1.6, 5.6, 1.1, 0.2, ROJO);
  yield;
  // Orden alto.
  p.caja(0, 11.6, 0.9, 17.4, 8.6, 1.8, ROJO).caja(0, 11.6, 6, 14, 5, 9, ROJO);
  for (const x of [-5.6, 0, 5.6]) {
    p.vano(x, 13.2, -0.05, 2.4, 5, 0x35353a, { mat: "vidrio" }).arco(x, 17, -0.25, 2.4, 0.4, 0.4, ORO).caja(x, 13.2, -0.15, 0.09, 4.9, 0.1, ORO).caja(x, 15.2, -0.15, 2.4, 0.09, 0.1, ORO);
    for (const s of [-1, 1]) p.caja(x + s * 1.42, 13.2, -0.08, 0.4, 3.8, 0.3, ORO);
    if (x) p.baranda(x - 1.7, x + 1.7, 11.8, -0.45, 1.3, ORO);
  }
  for (const s of [-1, 1]) {
    for (const x of pares) p.columna(s * x, 12.9, -0.6, 0.31, 6.1, COL, { cap: ORO, lados: 10 }).caja(s * x, 11.6, -0.6, 0.95, 1.3, 0.95, ORO2);
    if (s > 0) p.recorte([[9, 11.6], [11.4, 11.6], [11.2, 12.6], [10.2, 13.2], [9.6, 14.6], [9, 15]].map(([a, h]) => [s * a, h])[s > 0 ? "slice" : "reverse"](), 0.6, 0.8, ORO2);
    p.pinaculo(s * 8.3, 21, -0.1, 2, ORO).pinaculo(s * 4.4, 21, -0.1, 1.6, ORO);
  }
  p.caja(0, 19, -0.1, 17.8, 0.4, 1.6, ORO).caja(0, 19.4, 0, 17.6, 0.8, 1.5, ORO2).caja(0, 20.2, -0.2, 18.6, 0.5, 2, ORO).caja(0, 20.7, 0.3, 17, 0.5, 1, ROJO);
  // Remate con el escudo franciscano.
  p.caja(0, 21, 0.3, 5.6, 4, 1.2, ORO2).caja(0, 21.7, -0.35, 3, 2.7, 0.15, ROJO).bola(0, 23, -0.4, 1.05, ORO, { ez: 0.3 }).caja(0, 25, 0.3, 6.2, 0.4, 1.6, ORO);
  p.recorte([[-3, 25.4], [3, 25.4], [2.3, 26.1], [1.2, 26.6], [0, 26.8], [-1.2, 26.6], [-2.3, 26.1]], -0.3, 1.2, ORO).cruz(0, 26.8, 0.3, 1.9, 0x3c332b);
  for (const s of [-1, 1]) p.caja(s * 2.3, 21, -0.4, 0.6, 4, 0.4, ORO).recorte([[2.8, 21], [4, 21], [3.6, 22], [2.8, 23.4]].map(([a, h]) => [s * a, h])[s > 0 ? "slice" : "reverse"](), 0, 0.7, ORO);
  yield;
  // Torre: cuatro cuerpos que se achican y el cupulín.
  const t = p.otro({ x: -13.2, z: -2.9 }),
    nivel = [[4.25, 2.4, 15.2, 17.2, 0.46, 9], [3.6, 17.2, 28.4, 30, 0.38, 8], [2.95, 30, 37.9, 39.2, 0.31, 7], [2.2, 39.2, 45.2, 46.2, 0.25, 6]];
  t.caja(0, 0, 0, 9.4, 2.4, 9.4, 0xa87f63);
  for (const [n, [w, y0, y1, y2, r]] of nivel.entries()) {
    const v = w - r - 0.35;
    t.caja(0, y0, 0, v * 2, y1 - y0, v * 2, ROJO);
    t.caja(0, y1, 0, w * 2, (y2 - y1) * 0.55, w * 2, ORO2).caja(0, y1 + (y2 - y1) * 0.55, 0, w * 2 + 0.9, (y2 - y1) * 0.45, w * 2 + 0.9, ORO);
    for (let i = 0; i < 4; i++) {
      const m = t.otro({ giro: i * 90 }),
        ped = n ? 1.5 : 0;
      if (i !== 2 || n) for (const x of n ? [w - r, w - r * 3.7] : [w - r, w - r * 3.7]) for (const s of [-1, 1]) if (s < 0 || x < w - r) m.columna(s * x, y0 + ped, -w + r, r, y1 - y0 - ped, COL, { cap: ORO, lados: 8 });
      if (n) m.baranda(-w + 0.3, w - 0.3, y0, -w + 0.1, 1.3, ORO, { paso: 0.7 }).pinaculo(w + 0.05, y0, -w - 0.05, 2.1, ORO);
      if (n === 0) m.caja(0, 5, -v - 0.05, 2.2, 1.4, 0.15, 0xd8c7a4).bola(0, 7.6, -v, 0.9, ORO, { ez: 0.3 });
      if (n === 1) m.caja(0, 20, -v - 0.05, 2.6, 6.4, 0.15, ORO2).caja(0, 20.4, -v - 0.14, 2, 5.6, 0.1, ROJO).bola(0, 23.4, -v - 0.1, 0.95, ORO, { ez: 0.3 });
      if (n > 1) {
        const a = n === 2 ? 1.9 : 1.4,
          h = n === 2 ? 4.8 : 3.4;
        m.vano(0, y0 + 1.4, -v - 0.03, a, h, OSCURO).arco(0, y0 + 1.4 + h - a / 2, -v - 0.25, a, 0.3, 0.3, ORO).torno(0, y0 + 2.6, -v - 0.1, [[0.62, 0], [0.42, 0.4], [0.28, 1.1], [0, 1.25]], 0x6a5a3a, { lados: 8 });
      }
    }
    yield;
  }
  t.torno(0, 46.2, 0, [[2.1, 0], [2.1, 0.5], [1.7, 1], [1.7, 1.6], [1.9, 1.9], [1.7, 2.8], [1, 3.7], [0.6, 4.1], [0.6, 4.9], [0.8, 5.1], [0.3, 5.7], [0, 6.3]], 0xb8653f, { lados: 10 }).cruz(0, 52.3, 0, 1.8, 0x3c332b);
  const l = new Marco(lejos, { foco: 0.75 });
  l.caja(0, 0, 1, 18, 13, 68, 0xa4483c).dosAguas(0, 13, 1, 68, 4, 18.4, TEJA, { giro: 90 }).cil(0, 13, 20, 6.4, 6.4, 5, ROJO).torno(0, 18, 20, [[6.7, 0], [6, 2.2], [4.4, 4.4], [0.9, 6.1], [0, 8.6]], 0xb8653f, { lados: 10 });
  const f = l.otro({ z: -35 });
  f.caja(0, 0, 0.6, 18, 21, 1.6, ROJO).caja(0, 9.6, 0, 18.6, 2, 2.4, ORO).caja(0, 19, 0, 18.4, 1.8, 2.2, ORO).caja(0, 20.8, 0.3, 5.6, 5.2, 1.2, ORO).frontis(0, 26, -0.3, 5, 2, 1.2, ORO);
  for (const s of [-1, 1]) for (const x of [2.8, 8]) f.caja(s * x, 0, -0.6, 1.7, 9.6, 0.5, COL).caja(s * x, 12.5, -0.6, 1.5, 6.5, 0.5, COL);
  for (const x of [-5.6, 0, 5.6]) f.vano(x, 0, -0.3, 2.6, 6, 0x3a2420, { curva: 3 }).vano(x, 13.2, -0.3, 2.4, 5, 0x35353a, { curva: 3 });
  const u = f.otro({ x: -13.2, z: -2.9 });
  u.caja(0, 0, 0, 9.4, 2.4, 9.4, 0xa87f63);
  for (const [n, [w, y0, y1, y2, r]] of nivel.entries()) {
    u.caja(0, y0, 0, w * 2 - 0.8, y1 - y0, w * 2 - 0.8, ROJO).caja(0, y1, 0, w * 2 + 0.6, y2 - y1, w * 2 + 0.6, ORO);
    for (let i = 0; i < 4; i++) {
      const m = u.otro({ giro: i * 90 });
      for (const s of [-1, 1]) m.caja(s * (w - r * 2.3), y0, -w + 0.35, r * 4, y1 - y0, 0.3, COL);
      if (n > 1) m.caja(0, y0 + 1.4, -w + 0.4, 1.6, 4, 0.1, OSCURO);
    }
  }
  u.torno(0, 46.2, 0, [[2.1, 0], [1.8, 2.2], [0.6, 4.4], [0, 7.5]], 0xb8653f, { lados: 8 });
}
export default { "catedral-salta": catedral, "cabildo-salta": cabildo, "san-francisco-salta": sanFrancisco };
