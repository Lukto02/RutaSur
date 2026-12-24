// Basura y vereda vivida: bolsas, canastos, cajones, escombro, microbasurales, cubiertas, muebles tirados, materiales
// de obra, autos abandonados, zapatillas en los cables. Agente "conurbano"; ver README, "Grafitis, basura y vereda
// vivida".
//
// Cada función agrega su pieza a un lote `g` con la forma de Geo (villa.js: poly, box, bar): todo lo de una celda
// queda en una sola malla de color por vértice. No son instancias a propósito: una malla instanciada por tipo eran diez dibujos por celda
// y las piezas tienen de 10 a 80 triángulos. (x, y, z) es el piso; r() da el azar (0 a 1) de esa pieza.
const TAU = Math.PI * 2;

/** Polígono de n lados echado o parado: tambor con eje vertical, de radio r0 abajo y r1 arriba. */
export function tambor(g, x, z, r0, r1, y0, y1, n, color, tapa = color) {
  const P = (k, r, y) => [x + Math.cos((k / n) * TAU) * r, y, z + Math.sin((k / n) * TAU) * r];
  for (let k = 0; k < n; k++) g.poly([P(k + 1, r0, y0), P(k, r0, y0), P(k, r1, y1), P(k + 1, r1, y1)], color);
  if (tapa !== null) g.poly(Array.from({ length: n }, (_, k) => P(n - k, r1, y1)), tapa);
}

const BOLSAS = [0x17181a, 0x17181a, 0x1c1d20, 0x26272b, 0xd9d8d2, 0xc7cdc4, 0x3f7a4b, 0x31548a];
/** Bolsa de consorcio o de supermercado, atada arriba y vencida para un lado. */
export function bolsa(g, x, y, z, r, k = 1) {
  const c = BOLSAS[Math.floor(r() * BOLSAS.length)],
    R = (0.2 + r() * 0.12) * k,
    H = R * (1.35 + r() * 0.45),
    a0 = r() * TAU,
    dx = (r() - 0.5) * 0.12,
    dz = (r() - 0.5) * 0.12,
    n = 6;
  // Panza, hombro, cuello atado y el moño abierto arriba: con menos anillos parecía una punta de flecha.
  const anillo = (rad, yy, m, k) => Array.from({ length: n }, (_, q) => [x + dx * m + Math.cos(a0 + (q / n) * TAU) * R * rad * (0.9 + 0.1 * ((q * 7 + k) % 3)), y + H * yy, z + dz * m + Math.sin(a0 + (q / n) * TAU) * R * rad]);
  const L = [anillo(0.82, 0, 0, 0), anillo(1.06, 0.26, 0.3, 1), anillo(0.88, 0.6, 0.7, 2), anillo(0.2, 0.84, 1, 0), anillo(0.36, 1, 1.2, 1)];
  for (let k = 0; k < 4; k++)
    for (let q = 0; q < n; q++) {
      const t = (q + 1) % n;
      g.poly([L[k][t], L[k][q], L[k + 1][q], L[k + 1][t]], c);
    }
}

/** Canasto de reja sobre un caño, con las bolsas adentro (vacío de mañana). */
export function canasto(g, x, y, z, ux, uz, r) {
  const c = [0x3c4144, 0x4d5a52, 0x6d5140][Math.floor(r() * 3)],
    w = 0.38,
    d = 0.22,
    y0 = y + 0.95,
    y1 = y0 + 0.34;
  g.bar([x, y, z], [x, y0, z], 0.025, c);
  const P = (a, b, yy) => [x + ux * a - uz * b, yy, z + uz * a + ux * b];
  const esq = [[-w, -d], [w, -d], [w, d], [-w, d]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = esq[k],
      [p, q] = esq[(k + 1) % 4];
    g.poly([P(a, b, y1 - 0.03), P(p, q, y1 - 0.03), P(p, q, y1), P(a, b, y1)], c);
    g.poly([P(a, b, y0), P(p, q, y0), P(p, q, y0 + 0.03), P(a, b, y0 + 0.03)], c);
    for (const f of [0, 0.33, 0.66]) g.bar([...P(a + (p - a) * f, b + (q - b) * f, y0)], [...P(a + (p - a) * f, b + (q - b) * f, y1)], 0.008, c);
  }
  g.poly(esq.map(([a, b]) => P(a, b, y0 + 0.01)), c);
  const n = Math.floor(r() * 3);
  for (let k = 0; k < n; k++) bolsa(g, ...P((k - (n - 1) / 2) * 0.36, 0, y0 + 0.02), r, 0.72);
}

/** Cajones de verdulería apilados. */
export function cajones(g, x, y, z, ux, uz, r) {
  const n = 2 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) {
    const c = [0xb08a56, 0xa57f4d, 0xbd9763, 0x3f6fa0, 0x9c3b30][Math.floor(r() * 5)],
      j = (r() - 0.5) * 0.08;
    g.box(x + ux * j, z + uz * j, ux, uz, 0.26, 0.18, y + k * 0.27, y + k * 0.27 + 0.235, c, 0x4c3b26);
  }
}
/** Cajas de cartón aplastadas contra la pared. */
export function cartones(g, x, y, z, ux, uz, r) {
  for (let k = 0; k < 3; k++) {
    const h = 0.4 + r() * 0.5,
      w = 0.3 + r() * 0.3,
      o = 0.07 * k,
      P = (a, b, yy) => [x + ux * a - uz * b, y + yy, z + uz * a + ux * b];
    g.poly([P(-w, o + 0.28, 0), P(w, o + 0.26, 0), P(w, o, h), P(-w, o, h * 0.95)], [0xa9835a, 0xb8946a, 0x96724a][k]);
  }
}

/** Montón (tierra, arena o escombro): cono bajo de n lados con el borde desparejo. */
export function monton(g, x, y, z, R, H, color, r) {
  const n = 8,
    borde = Array.from({ length: n }, (_, k) => {
      const q = R * (0.75 + r() * 0.5);
      return [x + Math.cos((k / n) * TAU) * q, y - 0.03, z + Math.sin((k / n) * TAU) * q];
    }),
    alto = borde.map(([a, , b]) => [x + (a - x) * 0.42, y + H * (0.7 + r() * 0.25), z + (b - z) * 0.42]),
    punta = [x + (r() - 0.5) * 0.2, y + H, z + (r() - 0.5) * 0.2];
  for (let k = 0; k < n; k++) {
    const s = (k + 1) % n;
    g.poly([borde[s], borde[k], alto[k], alto[s]], color);
    g.poly([alto[s], alto[k], punta], color);
  }
}
const CASCOTES = [0x9b5a3f, 0x8b8780, 0xa8a297, 0x7d4a36, 0xb9b3a6];
function cascotes(g, x, y, z, R, H, n, r) {
  for (let k = 0; k < n; k++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * R,
      b = r() * TAU,
      s = 0.06 + r() * 0.11,
      yy = y + H * Math.max(0, 1 - d / R) * 0.9;
    g.box(x + Math.cos(a) * d, z + Math.sin(a) * d, Math.cos(b), Math.sin(b), s, s * 0.6, yy - 0.05, yy + s * 0.9, CASCOTES[Math.floor(r() * 5)]);
  }
}
export function escombro(g, x, y, z, r) {
  const R = 0.7 + r() * 0.7,
    H = 0.3 + r() * 0.35;
  monton(g, x, y, z, R, H, 0x8d8478, r);
  cascotes(g, x, y, z, R * 1.15, H, 9, r);
}
/** Materiales de obra en la vereda: el montón de arena y la pila de ladrillos huecos. */
export function obra(g, x, y, z, ux, uz, r) {
  monton(g, x, y, z, 0.8 + r() * 0.4, 0.5 + r() * 0.2, 0xb39c70, r);
  const a = 1.7 + r() * 0.4,
    filas = 2 + Math.floor(r() * 4);
  for (let k = 0; k < filas; k++) g.box(x + ux * a, z + uz * a, ux, uz, 0.5, 0.33, y + k * 0.185, y + k * 0.185 + 0.175, k % 2 ? 0x9a563d : 0x8c4c37, 0x7c4433);
}
/** Cubierta tirada. */
export function cubierta(g, x, y, z, r) {
  const R = 0.3 + r() * 0.04,
    n = 10,
    P = (k, q, yy) => [x + Math.cos((k / n) * TAU) * q, y + yy, z + Math.sin((k / n) * TAU) * q];
  for (let k = 0; k < n; k++) {
    g.poly([P(k + 1, R, 0), P(k, R, 0), P(k, R, 0.18), P(k + 1, R, 0.18)], 0x1d1d1e);
    g.poly([P(k + 1, R, 0.18), P(k, R, 0.18), P(k, R * 0.6, 0.17), P(k + 1, R * 0.6, 0.17)], 0x262627);
    g.poly([P(k + 1, R * 0.6, 0.17), P(k, R * 0.6, 0.17), P(k, R * 0.6, 0), P(k + 1, R * 0.6, 0)], 0x101011);
  }
}
/** Sillón, colchón, heladera o lavarropas que alguien sacó a la calle. */
export function mueble(g, x, y, z, ux, uz, r) {
  const k = Math.floor(r() * 4);
  if (k === 0) {
    const c = [0x6b4438, 0x4b5648, 0x7c6a4c][Math.floor(r() * 3)];
    g.box(x, z, ux, uz, 0.75, 0.36, y + 0.08, y + 0.42, c);
    g.box(x - uz * 0.33, z + ux * 0.33, ux, uz, 0.75, 0.1, y + 0.4, y + 0.82, c);
    for (const s of [-1, 1]) g.box(x + ux * 0.68 * s, z + uz * 0.68 * s, ux, uz, 0.09, 0.36, y + 0.4, y + 0.6, c);
  } else if (k === 1) {
    // Colchón parado contra la pared.
    const P = (a, b, yy) => [x + ux * a - uz * b, y + yy, z + uz * a + ux * b];
    g.poly([P(-0.95, -0.2, 0), P(0.95, -0.2, 0), P(0.9, 0.15, 0.85), P(-0.9, 0.15, 0.85)], 0xc4b7a2);
    g.poly([P(-0.9, 0.15, 0.85), P(0.9, 0.15, 0.85), P(0.9, 0.33, 0.82), P(-0.9, 0.33, 0.82)], 0x9fa9b4);
  } else if (k === 2) {
    g.box(x, z, ux, uz, 0.7, 0.3, y, y + 0.58, 0xcfcfc9, 0xb5b5ae); // heladera acostada
    g.box(x, z, ux, uz, 0.69, 0.305, y + 0.27, y + 0.29, 0x77776f);
  } else g.box(x, z, ux, uz, 0.3, 0.3, y, y + 0.85, 0xc9cac6, 0xaeb0ac);
}
/** Microbasural: el montón, las bolsas, los cascotes, una cubierta y algún mueble, en un radio R. */
export function microbasural(g, x, y, z, R, r, alto = null) {
  const piso = (a, b) => (alto ? alto(a, b) : y);
  monton(g, x, y, z, R * 0.6, 0.35 + r() * 0.3, 0x77705f, r);
  cascotes(g, x, y, z, R * 0.9, 0.4, 7, r);
  const n = 5 + Math.floor(r() * 7);
  for (let k = 0; k < n; k++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * R,
      X = x + Math.cos(a) * d,
      Z = z + Math.sin(a) * d;
    bolsa(g, X, piso(X, Z) + Math.max(0, 0.3 - d * 0.3), Z, r, 0.9);
  }
  // Ramas de poda.
  for (let k = 0; k < 5; k++) {
    const a = r() * TAU,
      d = r() * R * 0.8,
      X = x + Math.cos(a) * d,
      Z = z + Math.sin(a) * d,
      b = r() * TAU,
      L = 0.6 + r() * 0.8;
    g.bar([X, piso(X, Z) + 0.1, Z], [X + Math.cos(b) * L, piso(X, Z) + 0.25 + r() * 0.4, Z + Math.sin(b) * L], 0.018, 0x6b5a43);
  }
  if (r() < 0.6) cubierta(g, x + R * 0.8, piso(x + R * 0.8, z), z, r);
  if (r() < 0.55) {
    const a = r() * TAU,
      X = x + Math.cos(a) * R * 0.75,
      Z = z + Math.sin(a) * R * 0.75;
    mueble(g, X, piso(X, Z), Z, Math.cos(a + 1.57), Math.sin(a + 1.57), r);
  }
}
/** Contenedor de chapa abierto (los del municipio en los barrios sin recolección puerta a puerta), con bolsas al tope. */
export function contenedor(g, x, y, z, ux, uz, r) {
  const c = [0x5a3a2c, 0x3f5a46, 0x4c4f52][Math.floor(r() * 3)],
    P = (a, b, yy) => [x + ux * a - uz * b, y + yy, z + uz * a + ux * b];
  const abajo = [[-0.7, -0.5], [0.7, -0.5], [0.7, 0.5], [-0.7, 0.5]],
    arriba = [[-0.9, -0.6], [0.9, -0.6], [0.9, 0.6], [-0.9, 0.6]];
  for (let k = 0; k < 4; k++) {
    const s = (k + 1) % 4;
    g.poly([P(...abajo[k], 0.08), P(...abajo[s], 0.08), P(...arriba[s], 1.15), P(...arriba[k], 1.15)], c);
  }
  g.poly(arriba.map(([a, b]) => P(a * 0.96, b * 0.96, 0.95)), 0x2a2a28);
  const n = 2 + Math.floor(r() * 4);
  for (let k = 0; k < n; k++) bolsa(g, ...P((k - (n - 1) / 2) * 0.4, (r() - 0.5) * 0.4, 0.92), r);
}

const CHAPA = [0x7d3b2a, 0x5f6b72, 0x8a8478, 0x3f5d73, 0x9a8a52, 0x6b2f2a];
/**
 * Auto abandonado: la carrocería de un sedán viejo, oxidada, sin ruedas (sobre ladrillos) o en llanta, con los
 * vidrios rotos y el capó distinto. (ux, uz): para dónde mira.
 */
export function autoViejo(g, x, y, z, ux, uz, r) {
  const c = CHAPA[Math.floor(r() * CHAPA.length)],
    oxido = 0x6a4030,
    W = 0.78,
    s = 0.22 + r() * 0.06,
    P = (a, b, yy) => [x + ux * a - uz * b, y + yy, z + uz * a + ux * b];
  // Perfil [largo, alto]: baúl, luneta, techo, parabrisas, capó.
  const cintura = [[-2.05, 0.35], [-2.0, 0.86], [-1.25, 0.92], [0.75, 0.9], [1.95, 0.76], [2.05, 0.35]],
    techo = [[-1.05, 1.34], [0.2, 1.36]];
  for (const m of [-1, 1]) {
    const lado = cintura.map(([a, h]) => P(a, W * m, h - 0.35 + s));
    g.poly(m > 0 ? lado : lado.reverse(), c);
    const ventana = [[-1.25, 0.92], [0.75, 0.9], [0.2, 1.36], [-1.05, 1.34]].map(([a, h]) => P(a, (h > 1 ? 0.62 : W) * m, h - 0.35 + s));
    g.poly(ventana, 0x15181a);
    // Parantes.
    g.bar(P(-0.42, W * m, 0.56 + s), P(-0.42, 0.63 * m, 1 + s), 0.035, c);
  }
  const franja = (a, b, w0, w1, col) => g.poly([P(a[0], -w0, a[1] - 0.35 + s), P(a[0], w0, a[1] - 0.35 + s), P(b[0], w1, b[1] - 0.35 + s), P(b[0], -w1, b[1] - 0.35 + s)], col);
  franja(cintura[0], cintura[1], W, W, c);
  franja(cintura[1], cintura[2], W, W, c);
  franja(cintura[2], techo[0], W, 0.62, 0x1b2022);
  franja(techo[0], techo[1], 0.62, 0.62, r() < 0.5 ? oxido : c);
  franja(techo[1], cintura[3], 0.62, W, 0x20272a);
  franja(cintura[3], cintura[4], W, W, r() < 0.6 ? oxido : c);
  franja(cintura[4], cintura[5], W, W, 0x3a3a38);
  const ladrillos = r() < 0.55;
  for (const a of [-1.3, 1.3])
    for (const m of [-1, 1]) {
      const [X, , Z] = P(a, (W - 0.14) * m, 0);
      if (ladrillos) g.box(X, Z, ux, uz, 0.16, 0.12, y - 0.03, y + s, 0x8f523b);
      else for (let k = 0; k < 8; k++) {
        const q = (k / 8) * TAU,
          p = ((k + 1) / 8) * TAU,
          R = 0.27,
          pt = (t, o) => P(a + Math.cos(t) * R, W * m + o * m, R - 0.04 + Math.sin(t) * R);
        g.poly([pt(q, 0.01), pt(p, 0.01), P(a, W * m + 0.01 * m, R - 0.04)], k % 2 ? 0x2a2a2a : 0x5d4536);
      }
    }
  // Sombra de contacto.
  g.poly([P(-2, -0.75, 0.015), P(-2, 0.75, 0.015), P(2, 0.75, 0.015), P(2, -0.75, 0.015)].reverse(), 0x2b2a28);
}

/** Falta mirarlas en pantalla: apagadas (como VER de conurbano.js). */
export const VER_ZAPATILLAS = false;
/** Par de zapatillas colgadas de los cordones en un cable, en p (el punto del cable). quad(a, b, c, d, color). */
export function zapatillas(quad, [x, y, z], ux, uz, semilla = 0) {
  if (!VER_ZAPATILLAS) return;
  const c = [0xd8d6cf, 0x2a2b2e, 0xa8392f, 0x2f5f9a][semilla % 4];
  for (const s of [-1, 1]) {
    const L = 0.42 + 0.12 * ((semilla + s) & 1),
      a = x + ux * 0.05 * s,
      b = z + uz * 0.05 * s,
      y1 = y - L;
    quad([a - 0.006, y1, b], [a + 0.006, y1, b], [x + 0.006, y, z], [x - 0.006, y, z], 0xc9c6bd);
    const dx = uz * 0.05,
      dz = -ux * 0.05;
    quad([a - dx, y1 - 0.27, b - dz], [a + dx, y1 - 0.27, b + dz], [a + dx, y1, b + dz], [a - dx, y1, b - dz], c);
    quad([a - ux * 0.05, y1 - 0.27, b - uz * 0.05], [a + ux * 0.07, y1 - 0.27, b + uz * 0.07], [a + ux * 0.05, y1, b + uz * 0.05], [a - ux * 0.05, y1, b - uz * 0.05], c);
  }
}
