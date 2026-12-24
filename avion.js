// Aviones estacionados, por código: uno de pasillo único (38 m) o uno ejecutivo (motores en la cola). Diseños de pintura propios,
// sin ninguna aerolínea de verdad. Todo va a un Lote (hitos-kit.js): una malla por material para toda la plataforma.
import * as T from "three";

const BLANCO = 0xf1f3f4,
  GRIS = 0xb9c0c5,
  OSCURO = 0x1d2329;
// lomo, panza, cola y franja de la cola; barrido: desde qué metro del fuselaje entra el color de la cola.
export const PINTURAS = [
  { lomo: BLANCO, panza: GRIS, cola: 0x1c2f5c, franja: 0xf07d1e, barrido: 27 },
  { lomo: BLANCO, panza: BLANCO, cola: 0x1f7a4d, franja: 0xb7d433, barrido: 25 },
  { lomo: 0x57a9d6, panza: BLANCO, cola: 0x57a9d6, franja: BLANCO, barrido: 40 },
  { lomo: 0xf4c430, panza: BLANCO, cola: 0x5b2a86, franja: 0xf4c430, barrido: 29 },
  { lomo: BLANCO, panza: 0xd9dcde, cola: 0x8a1f3a, franja: 0xe8a0a8, barrido: 28 },
  { lomo: BLANCO, panza: 0x12806f, cola: 0x12806f, franja: 0xf2f2ee, barrido: 30 },
];
// Fuselaje: [z desde la nariz, radio, alto del eje].
const FUSELAJE = [[0, 0.06, 3.2], [0.5, 0.62, 3.28], [1.5, 1.2, 3.42], [2.7, 1.6, 3.6], [4.2, 1.88, 3.74], [6, 1.98, 3.8], [12, 1.98, 3.8], [18, 1.98, 3.8], [24.5, 1.98, 3.8], [28, 1.8, 4.0], [31.5, 1.35, 4.4], [35, 0.75, 4.85], [37.2, 0.28, 5.1]];
const LADOS = 14;

/**
 * lote: donde se agrega. x, y, z: la nariz, en el piso; giro: grados, horario visto de arriba, hacia dónde mira la nariz (0 = -z);
 * escala: 1 = 38 m; pintura: índice de PINTURAS; ejecutivo: con los motores en la cola. Devuelve lo sólido: [[z0, z1, x, r], ...].
 */
export function avion(lote, { x, y, z, giro, escala = 1, pintura = 0, ejecutivo = false }) {
  const P = PINTURAS[pintura % PINTURAS.length],
    o = { x, y, z, giro, escala },
    porColor = new Map();
  const cara = (color, a, b, c, na, nb, nc) => {
    if (!porColor.has(color)) porColor.set(color, { p: [], n: [] });
    const q = porColor.get(color);
    q.p.push(...a, ...b, ...c);
    q.n.push(...na, ...nb, ...nc);
  };
  // Tubo por secciones [z, radio, alto], con normales redondas. pinta(k, j): el color de cada paño.
  const tubo = (secciones, lados, dx, pinta) => {
    const punto = ([sz, r, h], j) => {
      const a = (j / lados) * Math.PI * 2;
      return [[dx + Math.sin(a) * r, h + Math.cos(a) * r, sz], [Math.sin(a), Math.cos(a), 0]];
    };
    for (let k = 1; k < secciones.length; k++)
      for (let j = 0; j < lados; j++) {
        const [a, na] = punto(secciones[k - 1], j),
          [b, nb] = punto(secciones[k], j),
          [c, nc] = punto(secciones[k], j + 1),
          [d, nd] = punto(secciones[k - 1], j + 1),
          color = pinta(k, j);
        cara(color, a, b, c, na, nb, nc);
        cara(color, a, c, d, na, nc, nd);
      }
  };
  // Cuerpo de ocho puntas (dos caras de cuatro): alas, deriva, timones.
  const cuerpo = (A, B, color, puntaColor) => {
    const M = [0, 1, 2].map((e) => [...A, ...B].reduce((s, p) => s + p[e], 0) / 8);
    const plano = (a, b, c, d, col) => {
      const u = [0, 1, 2].map((e) => b[e] - a[e]),
        v = [0, 1, 2].map((e) => c[e] - a[e]);
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(...n) || 1;
      n = n.map((e) => e / l);
      const afuera = [0, 1, 2].reduce((s, e) => s + n[e] * ((a[e] + c[e]) / 2 - M[e]), 0) > 0;
      if (!afuera) (n = n.map((e) => -e)), ([b, d] = [d, b]);
      cara(col, a, b, c, n, n, n);
      cara(col, a, c, d, n, n, n);
    };
    for (let k = 0; k < 4; k++) plano(A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], color);
    plano(...B, puntaColor ?? color);
  };
  // Perfil de ala: cuatro puntas en el corte dx, con la cuerda de z0 a z1.
  const corte = (dx, h, z0, z1, e) => [[dx, h - e / 2, z0 + (z1 - z0) * 0.3], [dx, h, z1], [dx, h + e / 2, z0 + (z1 - z0) * 0.3], [dx, h, z0]];
  tubo(FUSELAJE, LADOS, 0, (k, j) => {
    const arriba = Math.cos(((j + 0.5) / LADOS) * Math.PI * 2),
      [sz] = FUSELAJE[k - 1];
    if (k === 4 && arriba > 0.42 && arriba < 0.95) return OSCURO; // la cabina
    if (sz + arriba * 3 > P.barrido) return P.cola;
    return arriba > -0.35 ? P.lomo : P.panza;
  });
  // Ventanillas y puertas.
  for (const l of [-1, 1]) {
    const placa = (z0, z1, h0, h1, color) => {
      const e = (h) => l * (Math.sqrt(Math.max(0, 1.99 ** 2 - (h - 3.8) ** 2)) + 0.012),
        a = [e(h0), h0, z0],
        b = [e(h0), h0, z1],
        c = [e(h1), h1, z1],
        d = [e(h1), h1, z0],
        n = [l, 0, 0];
      if (l > 0) cara(color, a, c, b, n, n, n), cara(color, a, d, c, n, n, n);
      else cara(color, a, b, c, n, n, n), cara(color, a, c, d, n, n, n);
    };
    const paso = ejecutivo ? 2.6 : 0.95;
    for (let s = 7.6; s < 24.4; s += paso) placa(s, s + (ejecutivo ? 1.1 : 0.34), 4.05, 4.5, OSCURO);
    placa(6.1, 6.95, 3.2, 5, GRIS);
    if (!ejecutivo) placa(24.9, 25.7, 3.3, 5, GRIS);
    // Ala, con la punta doblada, y el timón de profundidad.
    const raiz = corte(l * 1.6, 2.75, 12.6, 20.2, 0.95),
      quiebre = corte(l * 6.4, 3.05, 15.6, 20.4, 0.6),
      punta = corte(l * 16.9, 3.75, 21.3, 23.1, 0.22);
    cuerpo(raiz, quiebre, GRIS);
    cuerpo(quiebre, punta, GRIS);
    cuerpo(punta, corte(l * 17.5, 5.7, 22.6, 23.5, 0.12), P.cola);
    const T0 = ejecutivo ? 10.4 : 5.2;
    cuerpo(corte(l * 0.3, T0, 32, 36, 0.4), corte(l * 6.2, T0 + 0.7, 35.4, 37.2, 0.14), GRIS);
    // Motores.
    const mx = l * (ejecutivo ? 3 : 5.75),
      mz = ejecutivo ? 24.5 : 12.6,
      mh = ejecutivo ? 4.7 : 1.72;
    tubo([[mz, 0.92, mh], [mz + 0.5, 1.08, mh], [mz + 2.4, 1.08, mh], [mz + 4, 0.72, mh], [mz + 4.8, 0.42, mh]], 10, mx, (k) => (k === 1 ? GRIS : k < 4 ? (P.panza === P.lomo ? P.cola : P.lomo) : 0x6b7277));
    for (let j = 0; j < 10; j++) {
      const p = (g) => [mx + Math.sin((g * Math.PI) / 5) * 0.93, mh + Math.cos((g * Math.PI) / 5) * 0.93, mz + 0.15],
        n = [0, 0, -1];
      cara(OSCURO, [mx, mh, mz + 0.15], p(j), p(j + 1), n, n, n);
    }
    if (!ejecutivo) cuerpo(corte(mx, 2.6, mz + 1.5, mz + 5, 0.25), corte(mx, 3.0, mz + 3, mz + 6, 0.25), GRIS);
    // Tren principal.
    cuerpo([[l * 3.5, 0.3, 19], [l * 3.8, 0.3, 19], [l * 3.8, 0.3, 19.3], [l * 3.5, 0.3, 19.3]], [[l * 3.5, 2.8, 19], [l * 3.8, 2.8, 19], [l * 3.8, 2.8, 19.3], [l * 3.5, 2.8, 19.3]], GRIS);
  }
  // Deriva, con su franja.
  const D = [[29.6, 36.2, 4.9], [32.6, 37.1, 8.2], [35, 38.2, 11.7]].map(([a, b, h]) => {
    const e = 0.42 - (h - 4.9) * 0.035;
    return [[-e / 2, h, a + (b - a) * 0.35], [0, h, b], [e / 2, h, a + (b - a) * 0.35], [0, h, a]];
  });
  cuerpo(D[0], D[1], P.cola);
  const f = [0.55, 0.45].map((t) => D[1].map((p, k) => p.map((v, e) => v * t + D[2][k][e] * (1 - t))));
  cuerpo(D[1], f[0], P.franja);
  cuerpo(f[0], D[2], P.cola);
  for (const [color, q] of porColor) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(q.p, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(q.n, 3));
    lote.malla(g, color, { ...o, foco: 0.1 });
  }
  // Ruedas.
  const c = Math.cos((giro * Math.PI) / 180),
    s = Math.sin((giro * Math.PI) / 180);
  for (const [rx, rz, r] of [[-3.65, 19.15, 0.55], [3.65, 19.15, 0.55], [0, 4.9, 0.36]]) {
    const g = new T.CylinderGeometry(r, r, rx ? 1.1 : 0.55, 8).rotateZ(Math.PI / 2);
    lote.malla(g, OSCURO, { ...o, x: x + (rx * c - rz * s) * escala, y: y + r * escala, z: z + (rx * s + rz * c) * escala });
  }
  lote.malla(new T.BoxGeometry(0.25, 1.8, 0.25), GRIS, { ...o, x: x - 4.9 * s * escala, y: y + 1.2 * escala, z: z + 4.9 * c * escala });
  return ejecutivo ? [[1.5, 36, 0, 1.6]] : [[1.5, 36, 0, 1.7], [13, 17, -5.75, 1], [13, 17, 5.75, 1]];
}
