// Piezas de los barrios populares: escalera caracol, antenas, altar del Gauchito Gil, canchita de tierra, perros
// echados, pasillos, mesa con sillas. Agente "conurbano"; ver README, "Barrios populares". Todas agregan a un lote
// con la forma de Geo (villa.js: poly, box, bar, cable), así no suman dibujos.
import { tambor } from "./basura.js";
const TAU = Math.PI * 2;

/** Escalera caracol de hierro: el caño del medio, los escalones en abanico y la baranda. (x, z): el caño. */
export function caracol(g, x, y, z, H, a0, color = 0x3a3d40, vueltas = 1.1) {
  const n = Math.max(8, Math.round(H / 0.21)),
    R = 0.72;
  g.bar([x, y, z], [x, y + H + 0.95, z], 0.045, color);
  let antes = null;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * TAU * vueltas,
      b = a + (TAU * vueltas * 1.25) / n,
      yy = y + ((k + 1) * H) / n,
      P = (t, h) => [x + Math.cos(t) * R, yy + h, z + Math.sin(t) * R];
    g.poly([[x, yy, z], P(b, 0), P(a, 0)], color);
    g.poly([P(a, -0.04), P(b, -0.04), P(b, 0), P(a, 0)], color);
    const alto = P(a, 0.9);
    if (k % 2 === 0) g.bar(P(a, 0), alto, 0.012, color);
    if (antes) g.bar(antes, alto, 0.017, color);
    antes = alto;
  }
}
/** Antena parabólica de la tele, apuntando al satélite (norte y arriba) desde un brazo. */
export function parabolica(g, x, y, z, k = 1) {
  const n = 8,
    R = 0.33 * k,
    c = [x, y + 0.45, z],
    // Mira al norte (−z) y 40° para arriba.
    e = Array.from({ length: n }, (_, q) => {
      const a = (q / n) * TAU;
      return [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R * 0.77, c[2] - 0.08 + Math.sin(a) * R * 0.64];
    });
  g.bar([x, y, z], [x, y + 0.45, z + 0.04], 0.018, 0x6d7072);
  for (let q = 0; q < n; q++) g.poly([[c[0], c[1] - 0.05, c[2] + 0.06], e[q], e[(q + 1) % n]], 0xb9bcbc);
  g.bar([c[0], c[1] - R * 0.7, c[2] - R * 0.6], [c[0], c[1] + 0.12, c[2] - 0.4 * k], 0.01, 0x505355);
}
/** Antena de tele vieja: mástil con las varillas. */
export function antena(g, x, y, z, H, a) {
  g.bar([x, y, z], [x, y + H, z], 0.016, 0x8b8e90);
  const c = Math.cos(a),
    s = Math.sin(a);
  g.bar([x - c * 0.5, y + H, z - s * 0.5], [x + c * 0.5, y + H, z + s * 0.5], 0.01, 0x8b8e90);
  for (let k = 0; k < 4; k++) {
    const t = -0.42 + k * 0.28,
      L = 0.34 - k * 0.05;
    g.bar([x + c * t + s * L, y + H, z + s * t - c * L], [x + c * t - s * L, y + H, z + s * t + c * L], 0.007, 0x9a9da0);
  }
}
/**
 * Altar del Gauchito Gil: la casillita roja de material con el techo a dos aguas, la cruz, las banderas y cintas rojas
 * en cañas y las botellas de ofrenda. (ux, uz): a lo largo del frente; (nx, nz): hacia la calle.
 */
export function altar(g, x, y, z, ux, uz, nx, nz, r) {
  const ROJO = 0xb3201c,
    P = (a, b, yy) => [x + ux * a + nx * b, y + yy, z + uz * a + nz * b];
  g.box(x, z, ux, uz, 0.8, 0.65, y - 0.1, y + 0.14, 0xa8a297);
  // Paredes y fondo; el frente, abierto y oscuro con el santito adentro.
  g.box(x, z, ux, uz, 0.5, 0.35, y + 0.14, y + 1.15, ROJO);
  g.poly([P(-0.36, 0.36, 0.4), P(0.36, 0.36, 0.4), P(0.36, 0.36, 1.05), P(-0.36, 0.36, 1.05)], 0x2a0d0c);
  g.box(x + nx * 0.4, z + nz * 0.4, ux, uz, 0.08, 0.03, y + 0.42, y + 0.8, 0x7fb0cf); // la imagen: camisa celeste
  g.box(x + nx * 0.4, z + nz * 0.4, ux, uz, 0.05, 0.03, y + 0.8, y + 0.92, 0x5a3d2c);
  for (const s of [-1, 1]) g.poly([P(0, -0.45, 1.55), P(0, 0.5, 1.55), P(0.62 * s, 0.5, 1.1), P(0.62 * s, -0.45, 1.1)], 0x8f1a17);
  g.poly([P(-0.5, 0.35, 1.15), P(0.5, 0.35, 1.15), P(0, 0.35, 1.52)], ROJO);
  g.bar(P(0, 0, 1.5), P(0, 0, 2), 0.025, 0xd8d2c4);
  g.bar(P(-0.16, 0, 1.84), P(0.16, 0, 1.84), 0.025, 0xd8d2c4);
  for (let k = 0; k < 5; k++) {
    const a = -1.3 + k * 0.65 + (r() - 0.5) * 0.2,
      b = -0.5 - r() * 0.4,
      H = 2 + r() * 1.1,
      w = 0.5 + r() * 0.3;
    g.bar(P(a, b, 0), P(a + 0.05, b, H), 0.018, 0x9a8a5e);
    g.poly([P(a + 0.05, b, H), P(a + 0.05 + w, b + 0.12, H - 0.06), P(a + 0.05 + w * 0.92, b + 0.1, H - 0.5), P(a + 0.05, b, H - 0.45)], k % 3 === 2 ? 0x8f1a17 : 0xc2231d);
  }
  for (let k = 0; k < 7; k++) {
    const a = -0.65 + k * 0.21,
      b = 0.5 + (k % 2) * 0.1,
      [px, , pz] = P(a, b, 0);
    g.box(px, pz, ux, uz, 0.03, 0.03, y + 0.14, y + 0.36, [0x2f5d3a, 0x6b3a22, 0xc2231d][k % 3]);
  }
}
/**
 * Canchita de tierra: el piso gastado, los dos arcos de caño y los bordes. (x, z): el centro; (ux, uz): a lo largo;
 * L × W en metros; alto(x, z): el suelo.
 */
export function canchita(g, x, z, ux, uz, L, W, alto) {
  const P = (a, b, h) => {
    const X = x + ux * a - uz * b,
      Z = z + uz * a + ux * b;
    return [X, alto(X, Z) + h, Z];
  };
  const na = Math.ceil(L / 5),
    nb = Math.ceil(W / 5);
  for (let i = 0; i < na; i++)
    for (let j = 0; j < nb; j++) {
      const a0 = -L / 2 + (i * L) / na,
        a1 = a0 + L / na,
        b0 = -W / 2 + (j * W) / nb,
        b1 = b0 + W / nb,
        // Más pelada y clara en el medio y en las áreas.
        medio = Math.abs((b0 + b1) / 2) < W * 0.28;
      g.poly([P(a0, b1, 0.035), P(a1, b1, 0.035), P(a1, b0, 0.035), P(a0, b0, 0.035)], medio ? 0x9c8463 : (i + j) % 2 ? 0x8d7757 : 0x877354);
    }
  for (const s of [-1, 1]) {
    const a = s * (L / 2 - 0.4),
      A = P(a, -1.6, 0),
      B = P(a, 1.6, 0),
      C = P(a, -1.6, 2),
      D = P(a, 1.6, 2);
    for (const [p, q] of [[A, C], [B, D], [C, D], [C, P(a + s * 0.9, -1.6, 0)], [D, P(a + s * 0.9, 1.6, 0)]]) g.bar(p, q, 0.04, 0xd9d6cc);
  }
}
const PELOS = [0x8a6239, 0x2a2622, 0xb99a6c, 0x5d4a38, 0xcfc6b4];
/** Perro echado (o sentado), quieto. a: para dónde mira. */
export function perro(g, x, y, z, a, r) {
  const c = PELOS[Math.floor(r() * PELOS.length)],
    k = 0.85 + r() * 0.3,
    u = Math.cos(a),
    v = Math.sin(a),
    en = (s, o) => [x + (u * s - v * o) * k, z + (v * s + u * o) * k];
  const caja = (s, o, hs, ho, y0, y1, col = c) => g.box(...en(s, o), u, v, hs * k, ho * k, y + y0 * k, y + y1 * k, col);
  if (r() < 0.3) {
    // Sentado.
    caja(0, 0, 0.13, 0.11, 0, 0.3);
    caja(0.12, 0, 0.09, 0.1, 0.18, 0.46);
    for (const o of [-0.06, 0.06]) caja(0.2, o, 0.025, 0.025, 0, 0.3);
    caja(0.2, 0, 0.09, 0.075, 0.46, 0.6);
    caja(0.32, 0, 0.06, 0.04, 0.47, 0.54);
    for (const o of [-0.06, 0.06]) caja(0.15, o, 0.02, 0.025, 0.6, 0.67);
    return;
  }
  caja(0, 0, 0.3, 0.12, 0, 0.19);
  caja(-0.2, 0.05, 0.13, 0.13, 0, 0.2);
  caja(0.38, 0.03, 0.1, 0.075, 0.05, 0.2);
  caja(0.51, 0.03, 0.055, 0.04, 0.05, 0.13);
  for (const o of [-0.04, 0.09]) caja(0.35, o, 0.02, 0.022, 0.2, 0.26);
  for (const o of [-0.09, 0.1]) caja(0.4, o, 0.15, 0.025, 0, 0.05);
  const [p, q] = en(-0.3, 0),
    [m, n] = en(-0.52, 0.12);
  g.bar([p, y + 0.09, q], [m, y + 0.03, n], 0.02, c);
}
/** Mesa de plástico con sillas en la vereda. */
export function mesa(g, x, y, z, a, r) {
  const c = r() < 0.6 ? 0xe4e2da : 0xa9342b,
    u = Math.cos(a),
    v = Math.sin(a);
  g.box(x, z, u, v, 0.36, 0.36, y + 0.69, y + 0.72, c);
  for (const [p, q] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) g.bar([x + u * p - v * q, y, z + v * p + u * q], [x + u * p * 0.9 - v * q * 0.9, y + 0.7, z + v * p * 0.9 + u * q * 0.9], 0.018, c);
  for (const s of r() < 0.5 ? [-1, 1] : [1]) {
    const X = x + u * 0.72 * s,
      Z = z + v * 0.72 * s;
    g.box(X, Z, u, v, 0.21, 0.21, y + 0.4, y + 0.43, c);
    g.poly([[X + u * 0.2 * s - v * 0.2, y + 0.43, Z + v * 0.2 * s + u * 0.2], [X + u * 0.2 * s + v * 0.2, y + 0.43, Z + v * 0.2 * s - u * 0.2], [X + u * 0.27 * s + v * 0.18, y + 0.82, Z + v * 0.27 * s - u * 0.18], [X + u * 0.27 * s - v * 0.18, y + 0.82, Z + v * 0.27 * s + u * 0.18]], c);
    for (const o of [-0.17, 0.17]) for (const w of [-0.17, 0.17]) g.bar([X + u * w - v * o, y, Z + v * w + u * o], [X + u * w - v * o, y + 0.41, Z + v * w + u * o], 0.014, c);
  }
}
/**
 * Pasillo: la carpeta de cemento de 1,5 m con la canaleta del desagüe en el medio, de A a B ([x, z]).
 */
export function pasillo(g, A, B, alto, ancho = 1.5) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (L < 0.5) return;
  const ux = (B[0] - A[0]) / L,
    uz = (B[1] - A[1]) / L,
    n = Math.ceil(L / 4),
    P = (t, o, h) => {
      const X = A[0] + ux * t - uz * o,
        Z = A[1] + uz * t + ux * o;
      return [X, alto(X, Z) + h, Z];
    };
  for (let k = 0; k < n; k++) {
    const a = (k * L) / n,
      b = ((k + 1) * L) / n - 0.03,
      c = k % 3 ? 0x928d83 : 0x9b968b;
    for (const s of [-1, 1]) g.poly(s > 0 ? [P(a, ancho / 2, 0.05), P(b, ancho / 2, 0.05), P(b, 0.11, 0.045), P(a, 0.11, 0.045)] : [P(a, -0.11, 0.045), P(b, -0.11, 0.045), P(b, -ancho / 2, 0.05), P(a, -ancho / 2, 0.05)], c);
    g.poly([P(a, 0.11, 0.03), P(b, 0.11, 0.03), P(b, -0.11, 0.03), P(a, -0.11, 0.03)], 0x4d4a43);
  }
}
/** Tanque de agua en una torrecita de caño, para la casilla sin losa. */
export function tanqueTorre(g, x, y, z, H, color) {
  for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) g.bar([x + a, y, z + b], [x + a * 0.9, y + H, z + b * 0.9], 0.035, 0x6a5843);
  g.box(x, z, 1, 0, 0.55, 0.55, y + H, y + H + 0.06, 0x6a5843);
  tambor(g, x, z, 0.5, 0.5, y + H + 0.06, y + H + 0.95, 8, color);
}
