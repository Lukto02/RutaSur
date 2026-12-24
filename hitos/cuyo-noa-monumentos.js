// Los que están al aire libre o en pendiente: portones de Mendoza, Cerro de la Gloria, Humahuaca y la iglesia de Purmamarca.
import { TorusGeometry } from "three";
import { Marco, azar, chapa, penasco, roca } from "./cuyo-noa-piezas.js";

function* portones({ cerca, lejos, altura }) {
  const N = 0x202321,
    OR = 0xb48a35,
    PI = 0xa9765c,
    PI2 = 0x946350,
    m = new Marco(cerca, { foco: 0.8 }),
    ay = (x) => altura(x, 0),
    rulo = (q, x, y, r, a0, a1, c = N, g = 0.04) => q.malla(new TorusGeometry(r, g, 4, 9, a1 - a0).rotateZ(a0), c, { x, y });
  // Pilar de hierro calado: cuatro montantes, anillos y farol de cuatro caras.
  const pilar = (x, h, a, base) => {
    const q = m.otro({ x, y: ay(x) });
    if (base) q.caja(0, -0.5, 0, a + 0.5, 0.5 + 0.85, a + 0.5, PI).caja(0, 0.72, 0, a + 0.6, 0.16, a + 0.6, PI2);
    const y0 = base ? 0.88 : 0;
    if (!base) q.caja(0, -0.4, 0, a + 0.1, 0.95, a + 0.1, N);
    for (const s of [-1, 1]) for (const t of [-1, 1]) q.caja((s * a) / 2, y0, (t * a) / 2, 0.09, h - y0, 0.09, N);
    q.caja(0, y0, 0, a * 0.3, h - y0, a * 0.3, N);
    for (let y = y0 + 0.5; y < h - 0.3; y += 0.72) q.caja(0, y, 0, a + 0.12, 0.05, a + 0.12, N).bola(0, y + 0.36, -a / 2, 0.11, OR, { lados: 6 }).bola(0, y + 0.36, a / 2, 0.11, OR, { lados: 6 });
    q.caja(0, h - 0.7, 0, a + 0.14, 0.5, a + 0.14, OR).caja(0, h, 0, a + 0.3, 0.14, a + 0.3, N);
    for (const s of [-1, 1]) for (const t of [-1, 1]) q.pinaculo((s * a) / 2, h + 0.1, (t * a) / 2, 0.55, OR);
    q.cil(0, h + 0.1, 0, 0.12, 0.07, 0.55, N, { lados: 6 }).cil(0, h + 0.62, 0, 0.13, 0.26, 0.62, 0xf3e6c4, { lados: 6, mat: "luz" }).cil(0, h + 1.22, 0, 0.32, 0.08, 0.3, N, { lados: 6 }).bola(0, h + 1.58, 0, 0.07, OR, { lados: 6 });
    for (let i = 0; i < 6; i++) q.otro({ giro: i * 60 }).palo([0, h + 0.62, -0.14], [0, h + 1.24, -0.29], 0.018, 0.018, N, { lados: 3 });
  };
  for (const s of [-1, 1]) {
    pilar(s * 3.6, 6.35, 0.66, false);
    pilar(s * 7.45, 4.6, 0.5, true);
    pilar(s * 12, 4.6, 0.5, true);
    yield;
  }
  yield;
  // Coronamiento: viga en arco con rulos dorados y el escudo; el central lleva el cóndor.
  const corona = (x, w, y0, y1, h, condor) => {
    const q = m.otro({ x, y: ay(x) }),
      n = 12,
      curva = (t) => y0 + (y1 - y0) * Math.sin(Math.PI * t);
    for (let i = 0; i < n; i++) {
      const a = [(i / n - 0.5) * w, curva(i / n), 0],
        c = [((i + 1) / n - 0.5) * w, curva((i + 1) / n), 0],
        up = (p, k) => [p[0], p[1] + k, 0],
        alto = (t) => 0.32 + (h - y1 - 0.5) * Math.sin(Math.PI * t) ** 2.2;
      q.palo(a, c, 0.09, 0.09, N, { lados: 4 }).palo(up(a, 0.22), up(c, 0.22), 0.05, 0.05, N, { lados: 4 }).palo(up(a, alto(i / n)), up(c, alto((i + 1) / n)), 0.05, 0.05, i % 2 ? OR : N, { lados: 4 });
      const r = Math.max(0.12, (alto((i + 0.5) / n) - 0.24) * 0.42);
      rulo(q, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.24 + r, r, i < n / 2 ? 0 : 1.6, i < n / 2 ? 4.8 : 6.4, i % 2 ? OR : N, 0.05);
      q.bola((a[0] + c[0]) / 2, (a[1] + c[1]) / 2 + 0.24 + r, 0, r * 0.4, OR, { lados: 5 });
    }
    const e = condor ? 0.52 : 0.36;
    for (const z of [-0.12, 0.12]) q.bola(0, h - e * 0.9, z, e, OR, { ey: 1.25, ez: 0.35 });
    if (condor) {
      q.bola(0, h + 0.4, 0, 0.2, N, { ez: 2.1, ey: 0.9 }).palo([0, h + 0.45, -0.35], [0, h + 0.62, -0.62], 0.1, 0.06, N).bola(0, h + 0.64, -0.68, 0.09, N, { lados: 6 }).palo([0, h, 0], [0, h + 0.3, 0], 0.12, 0.08, N).caja(0, h + 0.32, 0.5, 0.28, 0.05, 0.4, N);
      for (const s of [-1, 1]) q.malla(chapa([[0, 0], [s * 0.45, 0.2], [s * 0.95, 0.75], [s * 0.92, 0.42], [s * 0.8, 0.22], [s * 0.6, 0], [s * 0.3, -0.16], [0, -0.14]].reverse()), N, { y: h + 0.5 }).malla(chapa([[0, 0], [s * 0.45, 0.2], [s * 0.95, 0.75], [s * 0.92, 0.42], [s * 0.8, 0.22], [s * 0.6, 0], [s * 0.3, -0.16], [0, -0.14]]), N, { y: h + 0.5 });
    } else for (const [a, l] of [[0, 0.75], [-0.5, 0.6], [0.5, 0.6]]) q.palo([0, h - 0.1, 0], [Math.sin(a) * l, h - 0.1 + Math.cos(a) * l, 0], 0.1, 0.02, OR, { lados: 4 });
  };
  corona(0, 6.5, 5.95, 6.7, 8.35, true);
  yield;
  for (const s of [-1, 1]) corona(s * 9.73, 4, 4.1, 4.71, 5.75, false);
  yield;
  // Hojas abiertas hacia el parque.
  const hoja = (x, w, h, lado) => {
    const q = m.otro({ x, y: ay(x), z: 0.3, giro: -lado * 84 }),
      u = (t) => lado * -t * w,
      n = Math.round(w / 0.19);
    for (let i = 0; i <= n; i++) q.caja(u(i / n), 0.12, 0, 0.035, h * (0.93 + 0.07 * (i / n)) - 0.12, 0.035, N);
    for (const y of [0.12, 1, 1.12, h * 0.62, h * 0.9]) q.caja(u(0.5), y, 0, w, 0.07, 0.07, N);
    for (let i = 0; i < 3; i++) for (const z of [-0.04, 0.04]) q.bola(u((i + 0.5) / 3), 0.6, z, w * 0.12, OR, { ey: 1.3, ez: 0.2 });
    for (const y of [1.6, h * 0.62 + 0.05, h * 0.78]) for (const t of [0.28, 0.72]) rulo(q, u(t), y + 0.1, w * 0.15, 0, 5.2, N), q.bola(u(t), y + 0.1, 0, 0.09, OR, { lados: 5 });
    q.bola(u(0.5), h * 0.64, 0, w * 0.13, OR, { ey: 1.2, ez: 0.3 });
  };
  for (const s of [-1, 1]) {
    hoja(s * 3.2, 3.05, 5.9, s);
    yield;
    for (const t of [-1, 1]) hoja(s * 9.73 + t * 1.98, 1.9, 4, t);
    yield;
  }
  // Verjas con lanzas sobre zócalo de piedra.
  for (const [a, z] of [[4, 7.1], [12.3, 17.1]])
    for (const s of [-1, 1]) {
      const w = z - a,
        q = m.otro({ x: (s * (a + z)) / 2, y: ay((s * (a + z)) / 2) }),
        n = Math.round(w / 0.19);
      q.caja(0, -0.6, 0, w, 1.35, 0.62, PI).caja(0, 0.75, 0, w, 0.14, 0.74, PI2).caja(0, 0.98, 0, w, 0.06, 0.06, N).caja(0, 2.95, 0, w, 0.07, 0.07, N).caja(0, 2.7, 0, w, 0.05, 0.05, N);
      for (let i = 0; i < n; i++) q.caja(((i + 0.5) / n - 0.5) * w, 0.88, 0, 0.032, 2.35 + (i % 3 ? 0 : 0.2), 0.032, N).cil(((i + 0.5) / n - 0.5) * w, 3.2 + (i % 3 ? 0 : 0.2), 0, 0.05, 0.004, 0.24, OR, { lados: 4 });
      for (let i = 0; i < Math.round(w / 0.6); i++) q.caja(((i + 0.5) / Math.round(w / 0.6) - 0.5) * w, 0.1, -0.33, 0.5, 0.5, 0.05, i % 2 ? PI2 : PI);
      yield;
    }
  const l = new Marco(lejos, { foco: 0.5 });
  for (const s of [-1, 1]) {
    for (const [x, h, a] of [[3.6, 6.35, 0.6], [7.45, 4.6, 0.45], [12, 4.6, 0.45]]) l.caja(s * x, ay(s * x), 0, a, h, a, N).caja(s * x, ay(s * x) + h + 0.5, 0, 0.35, 0.8, 0.35, 0xf3e6c4).caja(s * x, ay(s * x) - 0.4, 0, a + 0.3, 1.2, a + 0.3, PI);
    for (const [a, z] of [[4, 7.1], [12.3, 17.1]]) {
      const x = (s * (a + z)) / 2,
        n = Math.round((z - a) / 0.5);
      l.caja(x, ay(x) - 0.6, 0, z - a, 1.45, 0.62, PI).caja(x, ay(x) + 2.85, 0, z - a, 0.2, 0.08, N);
      for (let i = 0; i < n; i++) l.caja(x + ((i + 0.5) / n - 0.5) * (z - a), ay(x) + 0.85, 0, 0.07, 2.3, 0.05, N);
    }
    l.frontis(s * 9.73, ay(s * 9.73) + 4.6, -0.05, 3.9, 1.2, 0.1, N).caja(s * 9.73, ay(s * 9.73) + 4.4, 0, 3.9, 0.25, 0.1, N);
  }
  l.recorte([[-3.3, 6], [-1.6, 6.5], [0, 6.7], [1.6, 6.5], [3.3, 6], [3.2, 6.4], [1.4, 7.2], [0.5, 8.4], [-0.5, 8.4], [-1.4, 7.2], [-3.2, 6.4]], -0.05, 0.1, N).caja(0, 7.4, -0.08, 0.8, 1, 0.16, OR).recorte([[0, 8.7], [1, 9.35], [0.5, 8.6], [0, 8.4], [-0.5, 8.6], [-1, 9.35]], 0, 0.06, N);
}

/** Escalinata de z0 (arriba, a y0) a z1 siguiendo el terreno, con murete de piedra a cada lado. */
function* escalinata(cerca, lejos, altura, { x, w, z0, z1, y0, huella = 0.75, colores, muro, descanso = 9 }) {
  const n = Math.round(Math.abs(z1 - z0) / huella),
    suelo = (z) => Math.max(...[-w / 2 - 0.5, 0, w / 2 + 0.5].map((a) => altura(x + a, z))) + 0.1,
    m = new Marco(cerca),
    l = new Marco(lejos),
    largo = (z1 - z0) / n,
    y = [];
  // De abajo hacia arriba nunca baja, y llega justo a la plataforma.
  for (let i = n; i >= 0; i--) y[i] = Math.min(Math.max(suelo(z0 + i * largo), y[i + 1] ?? -1e9), y0);
  for (let i = 0; i < n; i++) {
    m.caja(x, y[i] - 1.2, z0 + (i + 0.5) * largo, w, 1.2, Math.abs(largo) + 0.02, colores[i % descanso === 0 ? 1 : 0]);
    if (i % 12 === 11) yield;
  }
  for (let i = 0; i < n; i += 4)
    for (const s of [-1, 1]) m.caja(x + s * (w / 2 + 0.4), y[Math.min(n, i + 4)] - 1.6, z0 + (i + 2) * largo, 0.7, y[i] - y[Math.min(n, i + 4)] + 2.35, Math.abs(largo) * 4 + 0.05, muro[(i / 4) % muro.length]);
  for (let i = 0; i < n; i += 6) l.caja(x, y[Math.min(n, i + 3)] - 1.4, z0 + (i + 3) * largo, w + 1.4, 1.5, Math.abs(largo) * 6 + 0.05, colores[(i / 6) % 2]);
}

const BRONCE = 0x3d4a42,
  BRONCE2 = 0x2f3933;

function* gloria({ cerca, lejos, altura }) {
  const P = 0xbd8763,
    P2 = 0xa9734f,
    P3 = 0xcf9c78,
    CX = 3.3,
    CZ = 3.8;
  // Plazoleta: un disco a nivel, con muro de contención hasta el terreno.
  let D = -99,
    d = 99;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    for (const r of [14, 22, 29.5]) {
      const h = altura(CX + Math.cos(a) * r, CZ + Math.sin(a) * r);
      D = Math.max(D, h);
      d = Math.min(d, h);
    }
  }
  D = Math.max(D, altura(0, 0)) + 0.15;
  const T = new Marco(cerca, { x: CX, z: CZ });
  T.cil(0, d - 1.5, 0, 29.6, 29.4, D - d + 1.5, 0xc08a5e, { lados: 40 });
  for (let i = 0; i < 40; i++) {
    const g = (i + 0.5) * 9;
    if (g > 163 && g < 197) continue; // la llegada de la escalinata, al norte (el giro 0 apunta a +z en este marco)
    T.otro({ giro: g }).caja(0, D - 0.4, 29.2, 4.75, 1.25, 0.6, i % 3 ? P2 : P);
  }
  yield;
  const m = new Marco(cerca, { y: D, foco: 0.55 }),
    piedra = (x, y, z, rx, ry, rz, s, c = P, o = {}) => m.malla(roca(rx, ry, rz, s, { detalle: 1, ...o }), c, { x, y, z });
  // Cantero y basamento de peñascos, más largo de sur a norte.
  m.malla(penasco([[13, 19.5, 0], [12.4, 19, 0.35]], 5, { lados: 24, rugoso: 0.05 }), 0x66723f, { foco: 0.1 });
  m.malla(penasco([[10.6, 16.4, 0], [9.8, 15.4, 1.1], [8.8, 14, 2.3]], 11, { lados: 26, rugoso: 0.09 }), P2, { z: 1 });
  const r = azar(77);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + r() * 0.15,
      k = 0.94 + r() * 0.16;
    piedra(Math.sin(a) * 9.6 * k, -0.3, 1 - Math.cos(a) * 15 * k, 1 + r() * 0.9, 0.5 + r() * 0.7, 1 + r() * 1.1, 100 + i, [P, P2, P3][i % 3], { detalle: 0 });
  }
  yield;
  // Cuerpo alto, con los tres frisos de bronce.
  m.caja(0, 2, 4, 12, 3.6, 14.5, P2).caja(0, 2.6, 4, 12.25, 2.5, 14.75, BRONCE).caja(0, 5.15, 4, 12.5, 0.3, 15, P);
  m.malla(penasco([[6.2, 7.6, 0], [5.5, 6.6, 1.8], [4.6, 5.6, 3.2], [3.9, 4.6, 5], [3.5, 4.1, 6.4], [3.1, 3.7, 7.3]], 21, { lados: 18, rugoso: 0.1 }), P, { y: 5.2, z: 3.4 });
  m.malla(penasco([[2.4, 2.6, 0], [2, 2, 2.4], [1.1, 1.2, 3.8]], 24, { lados: 9 }), P3, { x: -3, y: 5.2, z: 7 }).malla(penasco([[2.6, 2.4, 0], [2, 1.9, 2], [1.2, 1.1, 3]], 25, { lados: 9 }), P2, { x: 3, y: 5.2, z: -0.4 });
  for (let i = 0; i < 26; i++) {
    const z = -2.6 + (i % 13) * 1.05,
      s = i < 13 ? -1 : 1;
    if (i % 3 === 0) m.caballo(s * 6.1, 2.75, z, 1.2, BRONCE2, { jinete: false });
    else m.persona(s * 6.12, 2.75, z, 1.85, i % 2 ? BRONCE2 : BRONCE, { giro: s * 90 });
    if (i % 5 === 4) yield;
  }
  m.bola(0, 9.6, -1.45, 1, BRONCE2, { ez: 0.28, ey: 1.2 }); // el escudo
  yield;
  // Frente norte: San Martín a caballo en su peñasco y los granaderos a los lados.
  m.malla(penasco([[3.2, 3.6, 0], [2.7, 3.1, 2], [2.3, 2.8, 3.6], [1.9, 2.4, 4.7]], 31, { lados: 12, rugoso: 0.08 }), P, { x: 1.2, z: -11.2 });
  m.malla(penasco([[7.4, 4.6, 0], [6.8, 4, 1.9], [6, 3.4, 2.9]], 32, { lados: 14 }), P2, { z: -6.6 });
  m.caja(1.2, 1, -14.3, 1.5, 1.7, 0.5, BRONCE2);
  m.caballo(1.2, 4.65, -11, 2.1, BRONCE);
  for (const s of [-1, 1]) for (const [x, z] of [[5.4, -7.4], [7, -6.2], [5.9, -4.8]]) m.caballo(s * x, 2.9, z, 1.75, x === 7 ? BRONCE2 : BRONCE, { giro: s * 24 });
  yield;
  // Grupo de arriba: la carga y la Libertad alada con las cadenas rotas; un cóndor sale del costado.
  m.malla(penasco([[3.2, 3.9, 0], [2.6, 3.3, 0.7], [1.5, 2, 1.5]], 41, { lados: 12 }), BRONCE2, { y: 12.3, z: 2.4 });
  for (const [x, z, g] of [[-1.5, 0.3, -14], [0.9, -0.5, 6], [2, 2, 18], [-1.9, 3, -8], [0.2, 4, 4]]) m.caballo(x, 12.8, z, 1.85, x > 0 ? BRONCE : BRONCE2, { giro: g, galope: true });
  for (const [x, z] of [[-0.6, 1.8], [2.3, 0.2], [-2.4, 1.5], [1, 3.4]]) m.persona(x, 13.4, z, 2.2, BRONCE2, { brazos: [[-0.3, 0.95, -0.2], [0.35, 0.7, -0.3]] }).palo([x + 0.6, 14, z - 0.5], [x + 1, 16.2, z - 1.2], 0.03, 0.02, BRONCE2, { lados: 4 });
  m.persona(0, 13.9, 0.4, 4.9, BRONCE, { falda: true, brazos: [[-0.27, 1.12, -0.1], [0.27, 1.14, -0.1]] });
  for (const s of [-1, 1]) {
    const ala = [[0, 0], [0.5, 0.75], [1.2, 1.25], [2.1, 1.3], [3, 0.9], [2.6, 0.72], [2.75, 0.3], [2.3, 0.25], [2.4, -0.3], [1.95, -0.25], [2, -0.9], [1.55, -0.8], [1.5, -1.5], [1.1, -1.25], [0.9, -1.9], [0.45, -1.2], [0.1, -0.7]].map(([a, h]) => [s * a, h]);
    m.otro({ x: s * 0.25, y: 17.6, z: 1, giro: s * 30 }).malla(chapa(s > 0 ? ala.reverse() : ala, 0.12), BRONCE);
  }
  const c = m.otro({ x: -3.2, y: 12.3, z: 2, giro: -80 });
  c.bola(0, 0, 0, 0.32, BRONCE, { ez: 2.6 }).palo([0, 0.05, -0.6], [0, 0.2, -1.4], 0.15, 0.09, BRONCE);
  for (const s of [-1, 1]) c.caja(s * 1.15, 0.12, 0.1, 2.1, 0.09, 0.85, BRONCE).caja(s * 2.5, 0.2, 0.25, 0.9, 0.07, 0.5, BRONCE);
  yield;
  const l = new Marco(lejos, { y: D, foco: 0.4 }),
    R = (x, y, z, rx, ry, rz, s, c, det = 1) => l.malla(roca(rx, ry, rz, s, { detalle: det }), c, { x, y, z });
  l.cil(CX, d - D - 1.5, CZ, 29.6, 29.4, D - d + 1.5, 0xc08a5e, { lados: 24 });
  l.malla(penasco([[10.6, 16.4, 0], [8.8, 14, 2.3]], 11, { lados: 14 }), P2, { z: 1 }).caja(0, 2, 4, 12.3, 3.3, 14.8, BRONCE);
  l.malla(penasco([[6.2, 7.6, 0], [4.6, 5.6, 3.2], [3.1, 3.7, 7.3]], 21, { lados: 12 }), P, { y: 5.2, z: 3.4 }).malla(penasco([[3.2, 3.6, 0], [1.9, 2.4, 4.7]], 31, { lados: 9 }), P, { x: 1.2, z: -11.2 });
  l.caja(1.2, 5.7, -11, 0.9, 1.4, 3.6, BRONCE).caja(1.2, 7, -11, 0.8, 1.4, 0.7, BRONCE);
  for (const s of [-1, 1]) l.caja(s * 6, 2.6, -6.2, 3, 2.6, 4, BRONCE2);
  R(0, 12, 2, 3, 1.4, 3.8, 41, BRONCE2);
  l.torno(0, 14.2, 0.4, [[0.9, 0], [0.45, 2.4], [0.4, 3.4], [0, 4.6]], BRONCE, { lados: 6 }).caja(-1.7, 16.4, 1.4, 2.6, 2.2, 0.12, BRONCE).caja(1.7, 16.4, 1.4, 2.6, 2.2, 0.12, BRONCE).caja(-1, 18, 0.3, 0.2, 1.4, 0.2, BRONCE).caja(1, 18, 0.3, 0.2, 1.4, 0.2, BRONCE);
  yield* escalinata(cerca, lejos, altura, { x: 2.7, w: 13, z0: -25, z1: -74, y0: D, colores: [0xa98468, 0xb99478], muro: [P2, P] });
}

function* humahuaca({ cerca, lejos, altura }) {
  const ROJA = 0x85452f,
    ROJA2 = 0x763b2a,
    PIRCA = 0xa07c66,
    PIRCA2 = 0x8c6a58,
    VERDE = 0x5d6f44,
    E = Math.max(altura(0, -14), altura(-18, -24), altura(18, -24), altura(2, -33)) + 0.15,
    e0 = Math.min(altura(-19, -33), altura(20, -33), altura(-19, -14), altura(20, -14)),
    m = new Marco(cerca, { y: E, foco: 0.6 });
  // Explanada de piedra delante del monumento.
  new Marco(cerca).caja(0, e0 - 1.5, -23, 40, E - e0 + 1.5, 21, 0xa3705a);
  for (const s of [-1, 1]) m.caja(s * 19.6, -0.2, -23, 0.7, 1.1, 21, PIRCA).caja(s * 16.5 + 1, -0.2, -33.2, s > 0 ? 6.8 : 8.8, 1.1, 0.7, PIRCA);
  // Bastión rojo de sillares: proa al frente y dos alas que se abren.
  const muro = (pl, y, h, c) => cerca.prisma(pl, E + y, h, c, { foco: 0.6 });
  muro([[-5.6, -12.4], [5.6, -12.4], [7.4, -6], [-7.4, -6]], -1, 9, ROJA);
  muro([[-13.4, -3.6], [-7, -9.4], [7, -9.4], [13.4, -3.6], [13.4, 2], [-13.4, 2]], -1, 7.4, ROJA2);
  // Juntas de los sillares.
  for (let i = 1; i < 8; i++) m.caja(0, i, -12.41, 11.3, 0.05, 0.05, 0x6f3223);
  for (let i = 0; i < 28; i++) m.caja(-4.8 + (i % 7) * 1.55 + ((i / 7) & 1) * 0.7, Math.floor(i / 7) * 2, -12.41, 0.05, 1, 0.05, 0x6f3223);
  m.caja(0, 7.9, -9.2, 12.6, 0.35, 7.4, ROJA);
  yield;
  // Atrás, el cerro de pirca que lo corona, con pasto y cardones.
  const cerro = [[16.2, 9.8, -2], [15.8, 9.6, 3.5], [15, 9.2, 8], [13.6, 8.6, 11.6], [11, 7.4, 14.2]];
  m.malla(penasco(cerro, 3, { lados: 26, rugoso: 0.05 }), PIRCA, { z: 6 });
  m.malla(penasco([[11.3, 7.7, 13.8], [8, 5, 15], [3, 2, 15.4]], 4, { lados: 16, rugoso: 0.06 }), 0x8b7f50, { z: 6, foco: 0.2 });
  const r = azar(9);
  for (let i = 0; i < 130; i++) {
    const a = r() * Math.PI * 2,
      y = r() * 13,
      n = Math.max(0, cerro.findIndex((q) => q[2] > y) - 1),
      t = (y - cerro[n][2]) / (cerro[n + 1][2] - cerro[n][2]),
      f = (j) => cerro[n][j] + (cerro[n + 1][j] - cerro[n][j]) * t;
    m.malla(roca(0.5 + r() * 0.5, 0.35 + r() * 0.3, 0.5 + r() * 0.5, i + 50, { detalle: 0 }), [PIRCA2, 0xb59079, 0x7f5a4c][i % 3], { x: Math.sin(a) * f(0) * 0.985, y, z: 6 + Math.cos(a) * f(1) * 0.985 });
    if (i % 30 === 29) yield;
  }
  const cardon = (q, x, y, z, h, brazo) => {
    q.cil(x, y, z, 0.24, 0.22, h, VERDE, { lados: 7, foco: 0.2 }).bola(x, y + h, z, 0.22, VERDE, { lados: 6, foco: 0.2 });
    if (brazo) q.palo([x, y + h * 0.45, z], [x + 0.7, y + h * 0.55, z], 0.16, 0.16, VERDE).cil(x + 0.7, y + h * 0.52, z, 0.17, 0.15, h * 0.35, VERDE, { lados: 6 });
  };
  for (const [x, z, h] of [[-7, 3.4, 3.6], [-6, 8, 2.4], [6, 3.4, 4], [8, 6, 2.8], [3, 9, 3], [-8.4, 6, 2.2], [4, 4, 1.8]]) cardon(m, x, 14.2, z, h, h > 3);
  yield;
  // Los dos grupos de bronce que suben hacia el pedestal: caballos y gauchos en montón.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) m.malla(penasco([[2.2, 1.7, 0], [2, 1.5, 2 + i * 0.25], [1, 0.8, 3.4 + i * 0.45]], 60 + i + s * 9, { lados: 8, rugoso: 0.2 }), i % 2 ? BRONCE : BRONCE2, { x: s * (11.6 - i * 1.6), y: 6.2, z: -3.2 - i * 0.5 });
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        x = s * (12 - t * 8.4),
        z = -4.6 - t * 3.6,
        y = 6.6 + t * 1.2;
      if (i % 3 === 1) m.caballo(x, y + 0.9, z, 2.1, BRONCE, { giro: s * -58, galope: true });
      else m.persona(x, y + 0.4 + t * 1.4, z - 0.4, 3, i % 2 ? BRONCE : BRONCE2, { giro: s * -40, brazos: [[-0.35, 0.95, -0.2], [0.3, 0.75, -0.35]], paso: 0.2 });
      if (i % 4 === 3) yield;
    }
  }
  // Pedestal de bronce rugoso y el indio con el brazo en alto (el derecho).
  m.malla(penasco([[3.8, 3, 0], [3.2, 2.6, 2], [2.4, 2, 4], [1.5, 1.3, 5.8]], 81, { lados: 12, rugoso: 0.16 }), BRONCE2, { y: 8.2, z: -8.6 });
  m.persona(0, 13.9, -8.4, 8.4, BRONCE2, { paso: 0.07, brazos: [[-0.27, 0.4, 0.06], [0.2, 1.14, -0.06]] });
  m.torno(0, 13.9 + 8.4 * 0.44, -8.4, [[0.95, 0], [0.8, 0.9], [0.6, 1.2]], BRONCE, { lados: 9 }).caja(-2.5, 15.6, -7.9, 0.5, 1.9, 0.9, BRONCE2).bola(0, 13.9 + 8.4 * 0.955, -8.25, 0.62, BRONCE2, { ey: 0.9 }).palo([1.68, 23.4, -8.9], [1.75, 24, -8.95], 0.09, 0.06, BRONCE2);
  yield;
  const l = new Marco(lejos, { y: E, foco: 0.4 });
  new Marco(lejos).caja(0, e0 - 1.5, -23, 40, E - e0 + 1.5, 21, 0xa3705a);
  lejos.prisma([[-5.6, -12.4], [5.6, -12.4], [7.4, -6], [-7.4, -6]], E - 1, 9.2, ROJA, { foco: 0.4 });
  lejos.prisma([[-13.4, -3.6], [-7, -9.4], [7, -9.4], [13.4, -3.6], [13.4, 2], [-13.4, 2]], E - 1, 7.4, ROJA2, { foco: 0.4 });
  l.malla(penasco(cerro, 3, { lados: 16, rugoso: 0.05 }), PIRCA, { z: 6 });
  for (const s of [-1, 1]) l.malla(roca(5, 2.4, 1.8, 7 + s, { rugoso: 0.25 }), BRONCE2, { x: s * 7.6, y: 6.2, z: -4.8, giro: s * 20 });
  l.malla(penasco([[3.8, 3, 0], [1.5, 1.3, 5.8]], 81, { lados: 8 }), BRONCE2, { y: 8.2, z: -8.6 }).persona(0, 13.9, -8.4, 8.4, BRONCE2, { paso: 0.07, brazos: [[-0.27, 0.4, 0.06], [0.2, 1.14, -0.06]] });
  yield* escalinata(cerca, lejos, altura, { x: 2, w: 20, z0: -33.4, z1: -102.5, y0: E, colores: [0xa87a62, 0xb98d74], muro: [PIRCA, PIRCA2], descanso: 11 });
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1,
      x = 2 + s * 12.6,
      z = -38 - i * 5.2;
    cardon(new Marco(cerca), x, altura(x, z) - 0.2, z, 2.6 + (i % 3) * 0.9, i % 3 === 0);
  }
}

function* purmamarca({ cerca, lejos }) {
  const CAL = 0xf1ede4,
    CAL2 = 0xe4ded1,
    BARRO = 0xa5794f,
    VERDE = 0x274a38,
    PIEDRA = 0x8d7566,
    armar = (b) => {
      // Nave larga de adobe con techo de torta de barro y alero al frente.
      b.caja(-0.7, 0, 1.2, 7.4, 4.3, 25.4, CAL).recorte([[-5, 4.15], [-0.7, 6.2], [3.6, 4.15], [3.6, 4.4], [-0.7, 6.5], [-5, 4.4]], -13.6, 27.7, BARRO);
      b.recorte([[-4.4, 4.2], [3, 4.2], [-0.7, 6.1]], -11.5, 25.3, CAL);
      // Contrafuertes que abren el atrio y la capilla baja del lado oeste.
      for (const x of [-4.7, 3.2]) b.caja(x, 0, -12.2, 1.1, 4.5, 2.4, CAL);
      b.recorte([[-9, 0], [-5, 0], [-5, 4.4], [-9, 2.9]], -10.4, 1, CAL).caja(-6.4, 0, -6, 3.2, 2.7, 8, CAL);
      // Torre maciza de dos cuerpos con cupulín de barro.
      b.cuadrado(6.1, 0, -11.2, [[2.3, 0], [2, 7.4], [1.8, 7.6]], CAL).cuadrado(6.1, 7.5, -11.2, [[1.55, 0], [1.5, 2.5], [1.72, 2.55], [1.72, 2.75]], CAL).cuadrado(6.1, 10.2, -11.2, [[1.6, 0], [1.35, 0.4], [0.75, 0.9], [0.1, 1.15]], CAL2);
      for (let i = 0; i < 4; i++) b.otro({ x: 6.1, z: -11.2, giro: i * 90 }).vano(0, 8, -1.53, 0.85, 1.7, 0x2c2a27);
      // Puerta, dintel y ventanita verdes.
      b.caja(-0.7, 0.5, -11.75, 1.75, 2.6, 0.4, VERDE).caja(-0.7, 3.1, -11.85, 3.1, 0.22, 0.5, VERDE).caja(-0.7, 3.65, -11.62, 0.7, 1.05, 0.12, VERDE);
      b.caja(0.4, 0, -16.6, 13, 0.5, 4.4, PIEDRA);
    },
    b = new Marco(cerca, { foco: 0.7 });
  armar(b);
  yield;
  // Vigas de cardón, rejillas, campana, cruz verde sobre su peana, faroles y pirca del atrio.
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.caja(-0.7 + s * 4.1, 4.15, -13 + i * 3.2, 0.7, 0.14, 0.14, 0x6b4c30);
  b.palo([-0.7, 6.2, -13.7], [-4.95, 4.25, -13.7], 0.09, 0.09, 0x6b4c30).palo([-0.7, 6.2, -13.7], [3.55, 4.25, -13.7], 0.09, 0.09, 0x6b4c30);
  b.torno(6.1, 8.7, -12.3, [[0.33, 0], [0.24, 0.2], [0.17, 0.55], [0, 0.65]], 0x4c463a, { lados: 8 }).cruz(6.1, 11.3, -11.2, 0.75, 0x37322c);
  b.vano(6.3, 0.2, -13.6, 0.9, 1.6, 0xb9b2a4).caja(-0.7, 0.55, -11.98, 0.05, 2.5, 0.04, 0x172e22);
  for (const x of [-7.6, -6.5, -5.7]) b.caja(x, 2.2, -10.45, 0.4, 0.75, 0.1, 0x5e5a52);
  b.caja(-6.6, 0, -11.7, 1.7, 0.6, 1.4, CAL).caja(-6.6, 0.6, -11.7, 1.1, 0.5, 0.9, CAL).cruz(-6.6, 1.1, -11.7, 2.4, VERDE);
  for (const s of [-1, 1]) b.caja(-0.7 + s * 1.9, 3.9, -11.8, 0.22, 0.4, 0.22, 0xffdf9e, { mat: "luz" });
  b.caja(-0.7, 0, -19.2, 4, 0.3, 0.8, PIEDRA);
  const r = azar(4);
  for (let i = 0; i < 60; i++) b.malla(roca(0.32, 0.17, 0.2, i, { detalle: 0 }), i % 2 ? 0x7c6456 : 0xa08878, { x: -6 + (i % 20) * 0.66 + r() * 0.2, y: Math.floor(i / 20) * 0.15 - 0.05, z: -18.85 + Math.floor(i / 20) * 0.03, foco: 0.2 });
  armar(new Marco(lejos, { foco: 0.6 }));
}
export default { "portones-mendoza": portones, "cerro-gloria": gloria, "heroes-humahuaca": humahuaca, "iglesia-purmamarca": purmamarca };
