// Tucumán: la Casa Histórica y la Casa de Gobierno.
import { CylinderGeometry, TorusGeometry } from "three";
import { Marco } from "./cuyo-noa-piezas.js";

function* casaHistorica({ cerca, lejos }) {
  const CAL = 0xf3eee1,
    CAL2 = 0xe6dfcf,
    AZUL = 0x2c5884,
    TEJA = 0x6e4c3c,
    HIERRO = 0x1f2226,
    p = new Marco(cerca, { z: -18.5, foco: 0.8 }),
    b = new Marco(cerca);
  // Frente: muro bajo con cornisa y tejas; la portada sobresale y es más alta.
  p.caja(0, 0, 0.35, 29.2, 4.7, 0.7, CAL).caja(0, 0, 0.26, 29.24, 0.75, 0.7, CAL2).caja(0, 4.35, 0.2, 29.3, 0.18, 0.7, CAL).caja(0, 4.65, 0.12, 29.4, 0.22, 0.9, CAL);
  b.dosAguas(0, 4.8, -15.2, 29.4, 1.7, 6.8, TEJA);
  for (let i = 0; i < 58; i++) if (Math.abs(i - 28.5) > 7) p.malla(new CylinderGeometry(0.13, 0.13, 0.5, 5).rotateX(1.35), 0x5b4035, { x: -14.4 + i * 0.505, y: 4.98, z: -0.12 });
  yield;
  p.caja(0, 0, 0.3, 7.4, 6, 1, CAL).caja(0, 5.85, 0.25, 7.7, 0.2, 1.3, CAL);
  // Portón, su arco y el escudo.
  p.vano(0, 0.15, -0.22, 1.9, 3.5, AZUL, { curva: 4 });
  for (const s of [-1, 1]) {
    for (const [y, h] of [[0.35, 0.9], [1.4, 0.75], [2.3, 0.6]]) p.caja(s * 0.46, y, -0.3, 0.64, h, 0.06, 0x386a99);
    p.caja(s * 1.12, 0, -0.42, 0.26, 2.72, 0.34, CAL);
    // Columnas salomónicas pareadas sobre plinto.
    p.caja(s * 1.78, 0, -0.55, 0.85, 1.2, 0.75, CAL).caja(s * 1.78, 1.2, -0.55, 0.95, 0.12, 0.85, CAL);
    const vueltas = [];
    for (let i = 0; i <= 18; i++) vueltas.push([i % 2 ? 0.215 : 0.15, i * 0.158]);
    p.torno(s * 1.78, 1.32, -0.55, vueltas, CAL, { lados: 10 });
    p.caja(s * 1.78, 4.15, -0.55, 0.62, 0.16, 0.62, CAL).caja(s * 1.78, 4.3, -0.5, 0.5, 0.75, 0.6, CAL).caja(s * 1.78, 5, -0.5, 0.75, 0.16, 0.8, CAL);
    p.caja(s * 2.75, 0, -0.32, 0.5, 5.2, 0.3, CAL).caja(s * 2.75, 5.1, -0.34, 0.7, 0.14, 0.5, CAL);
  }
  p.caja(0, 5.05, -0.5, 4.5, 0.55, 0.7, CAL).caja(0, 5.55, -0.55, 5, 0.2, 1, CAL).caja(0, 5.75, -0.3, 3.9, 0.55, 0.8, CAL).caja(0, 6.25, -0.32, 4.3, 0.18, 1, CAL);
  p.arco(0, 2.72, -0.5, 2, 0.22, 0.3, CAL).recorte([[-2.2, 4.3], [-1.3, 4.35], [-0.8, 4.75], [0, 4.95], [0.8, 4.75], [1.3, 4.35], [2.2, 4.3], [2.2, 4.5], [1.35, 4.56], [0.85, 4.95], [0, 5.12], [-0.85, 4.95], [-1.35, 4.56], [-2.2, 4.5]], -0.56, 0.2, CAL);
  p.bola(0, 4.32, -0.36, 0.42, 0x4a4238, { ey: 1.2, ez: 0.3 }).malla(new TorusGeometry(0.42, 0.07, 5, 12), 0x3c3a28, { x: 0, y: 4.32, z: -0.42 }).caja(0, 0, -0.65, 2.4, 0.15, 0.7, 0x8d7a68, { foco: 0 });
  yield;
  // Dos ventanas con reja, farol y bandera.
  for (const s of [-1, 1]) {
    const v = p.otro({ x: s * 5.3 });
    v.vano(0, 1.25, -0.02, 1.3, 2, 0x27496b, { mat: "vidrio", curva: 3 }).arco(0, 2.7, -0.16, 1.3, 0.28, 0.2, CAL).caja(0, 0.98, -0.18, 1.9, 0.2, 0.5, CAL).caja(0, 3.4, -0.1, 1.3, 0.14, 0.3, CAL);
    for (let i = 0; i < 8; i++) v.caja(-0.63 + i * 0.18, 1.2, -0.3, 0.03, 1.95, 0.03, HIERRO);
    for (const y of [1.2, 1.85, 2.5, 3.12]) v.caja(0, y, -0.3, 1.32, 0.04, 0.04, HIERRO);
    p.bandera(s * 7.1, 2.9, -0.05, 2.2);
  }
  // Atrás: alas del primer patio y el salón de la Jura.
  b.caja(0, 0, -15, 29.2, 4.6, 5.6, CAL);
  for (const s of [-1, 1]) b.caja(s * 12.1, 0, -3, 5, 4.2, 19, CAL).dosAguas(s * 12.1, 4.2, -3, 19, 1.4, 5.8, TEJA, { giro: 90 });
  b.caja(0, 0, 8.5, 29.2, 4.4, 6, CAL).dosAguas(0, 4.4, 8.5, 29.6, 1.7, 7, TEJA).caja(-14.4, 0, 15, 0.4, 3, 7, CAL).caja(14.4, 0, 15, 0.4, 3, 7, CAL).caja(0, 0, 18.3, 29.2, 3, 0.4, CAL).caja(0, 0, -3, 19, 0.06, 18, 0x9c7a62);
  const l = new Marco(lejos, { foco: 0.6 });
  l.caja(0, 0, -15.3, 29.2, 4.8, 6.4, CAL).dosAguas(0, 4.8, -15.2, 29.4, 1.7, 6.8, TEJA).caja(0, 0, -18.4, 7.4, 6, 1.4, CAL).caja(0, 5.8, -18.6, 4.8, 0.6, 1.4, CAL).vano(0, 0, -19.12, 1.9, 3.6, AZUL);
  for (const s of [-1, 1]) l.vano(s * 5.3, 1.25, -18.55, 1.3, 2, 0x27303a).caja(s * 12.1, 0, -3, 5, 4.2, 19, CAL).dosAguas(s * 12.1, 4.2, -3, 19, 1.4, 5.8, TEJA, { giro: 90 }).caja(s * 1.78, 0, -19.1, 0.7, 5.2, 0.6, CAL2);
  l.caja(0, 0, 8.5, 29.2, 4.4, 6, CAL).dosAguas(0, 4.4, 8.5, 29.6, 1.7, 7, TEJA);
}

function* casaGobierno({ cerca, lejos }) {
  const P = 0xb7a894,
    P2 = 0xcbbda6,
    PO = 0xa39480,
    ZINC = 0x7e8a90,
    HIERRO = 0x26282a,
    VID = 0x2a2d30;
  // Un tramo de fachada de `n` ventanas y ancho w en el marco m (el frente en z = 0).
  const tramo = (m, w, n, { dos = 1 } = {}) => {
    m.caja(0, 1.7, -0.12, w, 0.35, 0.5, P2).caja(0, 8, -0.14, w, 0.5, 0.6, P2).caja(0, 14.3, -0.3, w, 0.4, 0.9, P2).caja(0, 14.7, -0.55, w, 0.45, 1.4, P2);
    m.baranda(-w / 2, w / 2, 15.15, -0.3, 1.15, P2, { paso: 1.1 });
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w;
      m.vano(x, 2.6, -0.04, 1.35, 4.2, VID, { mat: "vidrio", arco: false, d: 0.1 }).vano(x, 9.1, -0.04, 1.35, 4, VID, { mat: "vidrio", arco: false, d: 0.1 });
      m.caja(x, 6.8, -0.12, 2, 0.7, 0.35, P2).caja(x, 13.1, -0.12, 2, 0.45, 0.35, P2);
      if (dos) for (const y of [2.1, 8.55]) m.caja(x, y - 0.1, -0.35, 2.1, 0.15, 0.7, P2).caja(x, y + 0.95, -0.62, 2.1, 0.07, 0.07, HIERRO).caja(x, y + 0.05, -0.62, 2, 0.9, 0.03, 0x3c3f40);
      m.caja(x, 0.5, -0.03, 1, 0.8, 0.1, VID);
    }
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (w - 0.7);
      m.caja(x, 2.05, -0.16, 0.7, 5.95, 0.4, PO).caja(x, 8.5, -0.16, 0.7, 5.8, 0.4, PO).pinaculo(x, 16.2, -0.3, 1.3, P2, { lados: 5 });
    }
  };
  const cupulin = (m) => {
    m.caja(0, 15.2, 0, 8, 2.6, 8, P).caja(0, 17.7, 0, 8.6, 0.4, 8.6, P2);
    m.torno(0, 18.1, 0, [[4.1, 0], [3.9, 1], [3.2, 2.4], [2.2, 3.4], [1, 3.9], [0.8, 4.4], [0.5, 4.8], [0.15, 5.3], [0.06, 8.4]], ZINC, { lados: 16 });
    for (let i = 0; i < 4; i++) m.otro({ giro: i * 90 }).vano(0, 18, -3.95, 1.3, 1.9, VID).arco(0, 19.2, -4.1, 1.3, 0.3, 0.5, P2);
  };
  const b = new Marco(cerca),
    p = new Marco(cerca, { x: 1, z: -36, foco: 1 });
  // Cuerpos en U con patio.
  b.caja(1, 0, -26, 62, 15.2, 20, P).caja(-21, 0, 11, 18, 15.2, 54, P).caja(23, 0, 11, 18, 15.2, 54, P).caja(1, 0, 34, 62, 15.2, 10, P);
  for (const [x, w] of [[-26.5, 9], [26.5, 9]]) p.caja(x, 0, -0.6, w, 15.2, 1.4, P);
  yield;
  tramo(p.otro({ x: -15.9 }), 12.2, 4);
  tramo(p.otro({ x: 15.9 }), 12.2, 4);
  yield;
  for (const s of [-1, 1]) {
    tramo(p.otro({ x: s * 26.5, z: -1.3 }), 9, 3);
    cupulin(p.otro({ x: s * 26.3, z: 3.6, foco: 0.7 }));
    yield;
    // Costados: menos detalle.
    tramo(new Marco(cerca, { x: 1 + s * 31, z: 1.5, giro: s * 90, foco: 0.8 }), 75, 19, { dos: 0 });
    yield;
  }
  // Pabellón central: tres arcos en cada piso, ventanas a los lados, reloj y la gran cúpula.
  const c = p.otro({ z: -2.2 });
  for (const [y, h, a, w] of [[1.7, 6.3, 5.4, 2.5], [8.5, 6.6, 5.6, 2.3]]) c.muro(0, y, 0, 19.6, h, 1, P, [-3.6, 0, 3.6].map((x) => ({ x, w, h: a })));
  c.caja(0, 0, 1.4, 19.6, 1.7, 3, PO).caja(0, 1.7, 1.6, 19.6, 13, 0.3, 0x5c5248, { foco: 1 }).caja(0, 15, 3, 19.6, 0.4, 6, P);
  for (const s of [-1, 1]) c.caja(s * 9.65, 1.7, 1.6, 0.3, 13.5, 3.2, P);
  c.caja(0, 8, -0.3, 20.2, 0.5, 1, P2).caja(0, 15, -0.2, 20.2, 0.5, 1.4, P2).caja(0, 15.5, -0.4, 20.8, 0.55, 2, P2).caja(0, 16, 1.2, 20, 0.9, 3, P);
  for (const x of [-3.6, 0, 3.6]) {
    c.arco(x, 5.85, -0.16, 2.5, 0.35, 0.3, P2).arco(x, 12.95, -0.16, 2.3, 0.35, 0.3, P2).vano(x, 1.7, 0.75, 2.4, 5.2, HIERRO, { mat: "vidrio" });
    c.baranda(x - 1.15, x + 1.15, 8.5, 0.1, 1, P2);
  }
  for (const s of [-1, 1]) {
    for (const [x, y] of [[7.4, 2.7], [7.4, 9.2]]) c.vano(s * x, y, -0.05, 1.5, 4, VID, { mat: "vidrio", arco: false }).caja(s * x, y + 4, -0.15, 2.2, 0.6, 0.4, P2);
    for (const x of [1.8, 5.5, 9.2]) c.columna(s * x, 8.5, -0.35, 0.3, 6.4, P2).columna(s * x, 1.7, -0.35, 0.34, 6.2, PO).pinaculo(s * x, 16.9, -0.2, 1.7, P2);
  }
  yield;
  c.caja(0, 16.9, 0.2, 4.6, 2.6, 1.2, P2).frontis(0, 19.5, -0.4, 5.2, 1.1, 1.2, P2).malla(new CylinderGeometry(0.95, 0.95, 0.15, 14).rotateX(Math.PI / 2), 0xf6f1e2, { y: 18.2, z: -0.45 });
  for (const s of [-1, 1]) c.persona(s * 3.1, 16.9, 0, 2, P2, { falda: true }).caja(s * 5.6, 16.9, 0.2, 5, 0.9, 0.6, P);
  const d = c.otro({ z: 9, foco: 0.9 });
  d.caja(0, 15.2, 0, 14.6, 3.6, 13.6, P).caja(0, 18.7, 0, 15.4, 0.5, 14.4, P2);
  // Cúpula escalonada: faldones curvos de planta cuadrada.
  d.cuadrado(0, 19.2, 0, [[7, 0], [6.9, 0.9], [6.5, 0.95], [6.4, 1.9], [5.9, 1.95], [5.7, 2.9], [5.1, 2.95], [4.8, 3.8], [4, 3.9], [3.7, 4.5], [2.9, 4.6]], ZINC).caja(0, 23.7, 0, 5.8, 0.35, 5.8, 0x9aa5a9);
  for (let i = 0; i < 4; i++) d.otro({ giro: i * 90 }).vano(0, 19.2, -6.9, 1.8, 2.3, VID).arco(0, 20.6, -7.2, 1.8, 0.35, 0.8, P2).pinaculo(6.9, 19.2, -6.6, 1.6, P2).baranda(-2.6, 2.6, 24, -2.7, 0.8, 0x9aa5a9, { paso: 0.9, d: 0.15 });
  d.torno(0, 24, 0, [[1.5, 0], [1.2, 0.6], [0.7, 1], [0.6, 1.7], [0.9, 2]], P2, { lados: 8 }).persona(0, 26, 0, 3, 0xb9c0bd, { falda: true, brazos: [[-0.24, 0.5, 0], [0.22, 1.05, -0.05]] });
  yield;
  // Explanada con balaustrada, escalera y farolas.
  c.caja(0, 0, -1.4, 9, 1.5, 1.6, 0x9b9184, { foco: 0 });
  for (let i = 0; i < 5; i++) c.caja(0, 0, -2.4 - i * 0.35, 9 + i * 0.4, 1.25 - i * 0.25, 0.4, 0xaaa092, { foco: 0 });
  const l = new Marco(lejos, { foco: 0.7 });
  l.caja(1, 0, -26, 62, 15.8, 20, P).caja(-21, 0, 11, 18, 15.8, 54, P).caja(23, 0, 11, 18, 15.8, 54, P).caja(1, 0, 34, 62, 15.8, 10, P);
  const f = l.otro({ x: 1, z: -36 }),
    vent = (m, w, n) => {
      m.caja(0, 14.4, -0.4, w, 0.8, 1.2, P2).caja(0, 8, -0.1, w, 0.5, 0.4, P2);
      for (let i = 0; i < n; i++) m.caja(((i + 0.5) / n - 0.5) * w, 2.6, -0.02, 1.35, 4.2, 0.1, VID).caja(((i + 0.5) / n - 0.5) * w, 9.1, -0.02, 1.35, 4, 0.1, VID);
    };
  vent(f, 62, 18);
  f.caja(0, 0, -1, 19.6, 17, 3, P).caja(0, 15.2, -1.2, 20.6, 0.9, 3.4, P2).caja(0, 16.9, -2, 4.6, 3, 1.2, P2);
  for (const x of [-3.6, 0, 3.6]) f.vano(x, 1.7, -2.5, 2.5, 5.4, VID, { curva: 3 }).vano(x, 8.5, -2.5, 2.3, 5.4, VID, { curva: 3 });
  for (const s of [-1, 1]) {
    f.caja(s * 26.5, 0, -0.6, 9, 16, 1.6, P).caja(s * 26.3, 15.2, 3.6, 8.2, 3, 8.2, P).torno(s * 26.3, 18.1, 3.6, [[4.1, 0], [3.2, 2.4], [1, 3.9], [0.2, 5.3], [0.1, 8.4]], ZINC, { lados: 8 });
    vent(new Marco(lejos, { x: 1 + s * 31, z: 1.5, giro: s * 90, foco: 0.6 }), 75, 9);
  }
  f.caja(0, 15.2, 6.8, 14.8, 4, 13.8, P).cuadrado(0, 19.2, 6.8, [[7, 0], [6.4, 1.9], [4.8, 3.8], [2.9, 4.6], [2.8, 4.9]], ZINC).torno(0, 24, 6.8, [[1.5, 0], [0.7, 1.4], [0.7, 4], [0, 5]], 0xb9c0bd, { lados: 6 });
}
export default { "casa-historica-tucuman": casaHistorica, "casa-gobierno-tucuman": casaGobierno };
