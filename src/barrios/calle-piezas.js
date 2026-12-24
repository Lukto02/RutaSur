// Las piezas de las calles vividas (calle-viva.js): lo que hay en balcones y terrazas, la mercadería de los locales, talleres,
// obras, ferias y bocas de subte. Cada una agrega a la malla de color de la celda (`g`, Geo de villa.js) y al atlas de dibujos
// (`calcos`, grafitis.js): no suman mallas. Un marco M(a, b, h) es a m a lo largo, b hacia la calle y h de alto.
import { PLANO, glifo } from "./grafitis.js";
import { cubierta, monton, tambor } from "./basura.js";

const uno = (l, r) => l[Math.min(l.length - 1, Math.floor(r() * l.length))];
/** Marco con el origen en (x, y, z), a lo largo de u y hacia afuera n (perpendicular a u). */
export const marco = (x, y, z, [ux, uz], [nx, nz]) => (a, b, h) => [x + ux * a + nx * b, y + h, z + uz * a + nz * b];

export function caja(g, M, a0, a1, b0, b1, h0, h1, c, tapa = c) {
  const e = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
  for (let k = 0; k < 4; k++) {
    const p = e[k],
      q = e[(k + 1) % 4];
    g.poly([M(...p, h0), M(...q, h0), M(...q, h1), M(...p, h1)], c);
  }
  g.poly(e.map((p) => M(...p, h1)), tapa);
}
/** Un dibujo del atlas en el plano del marco: de a0 a a1, a b m, de h0 a h1. Derecho mirado desde la calle. */
export function dibujo(calcos, M, a0, a1, b, h0, h1, r, luz = 1, columnas = 1) {
  const O = M(0, 0, 0),
    A = M(1, 0, 0),
    B = M(0, 1, 0),
    n = [B[0] - O[0], 0, B[2] - O[2]];
  // La derecha, mirando de afuera, es (nz, -nx).
  if ((A[0] - O[0]) * n[2] - (A[2] - O[2]) * n[0] < 0) [a0, a1] = [a1, a0];
  calcos.cuad(M(a0, b, h0), M(a1, b, h0), M(a1, b, h1), M(a0, b, h1), r, n, luz, columnas);
}
const ANCHO = 0.7; // ancho de una letra sobre su alto
export const largoLetras = (t, alto) => [...t].reduce((s, c) => s + (c === " " || c === "I" || c === "." ? 0.42 : ANCHO), 0) * alto;
/** Un renglón de letras de imprenta, centrado en a = 0. */
export function letras(calcos, M, texto, b, h, alto, color, ancho = Infinity) {
  const t = texto.toUpperCase().normalize("NFD").replace(/N\u0303/g, "Ñ").replace(/[\u0300-\u036f]/g, ""),
    k = Math.min(1, ancho / largoLetras(t, alto)),
    O = M(0, 0, 0),
    A = M(1, 0, 0),
    B = M(0, 1, 0),
    s = (A[0] - O[0]) * (B[2] - O[2]) - (A[2] - O[2]) * (B[0] - O[0]) < 0 ? -1 : 1,
    n = [B[0] - O[0], 0, B[2] - O[2]];
  let a = (-largoLetras(t, alto) * k) / 2;
  for (const c of t) {
    const w = largoLetras(c, alto) * k,
      r = glifo(c),
      m = (alto * ANCHO * k) / 2,
      q = a + w / 2;
    if (r) calcos.cuad(M(s * (q - m), b, h), M(s * (q + m), b, h), M(s * (q + m), b, h + alto), M(s * (q - m), b, h + alto), r, n, color);
    a += w;
  }
}

// ---------------------------------------------------------------- balcones, frentes y terrazas

/** Equipo de aire: el split colgado, con su rejilla. (a, b): contra la pared; h: abajo. */
export function aire(g, M, a, b, h, r) {
  const c = uno([0xd9d8d2, 0xcfccc2, 0xe2e1dc], r);
  caja(g, M, a - 0.4, a + 0.4, b, b + 0.3, h, h + 0.55, c);
  g.poly([M(a - 0.32, b + 0.31, h + 0.06), M(a + 0.14, b + 0.31, h + 0.06), M(a + 0.14, b + 0.31, h + 0.49), M(a - 0.32, b + 0.31, h + 0.49)], 0x5b5e60);
}
export function maceta(g, calcos, M, a, b, h, r, k = 1) {
  const s = 0.14 * k,
    c = uno([0xa65a3c, 0x8d4c34, 0xd8d2c4, 0x3e4447, 0xb9b3a6], r),
    p = uno(PLANO.planta, r),
    e = (0.5 + r() * 0.5) * k,
    w = e * 0.85;
  caja(g, M, a - s, a + s, b - s, b + s, h, h + 0.26 * k, c, 0x3f3225);
  const [x, y, z] = M(a, b, h + 0.24 * k);
  calcos.yuyo(x, y, z, w, e, r() * 3, p);
}
/** Ropa tendida entre a0 y a1, de la soga (a la altura h) para abajo. */
export function ropa(calcos, M, a0, a1, b, h, r, alto = 0.62) {
  const n = Math.max(1, Math.round((a1 - a0) / 1.9));
  for (let k = 0; k < n; k++) dibujo(calcos, M, a0 + ((a1 - a0) * k) / n, a0 + ((a1 - a0) * (k + 1)) / n, b, h - alto, h, uno(PLANO.ropa, r), 0.85 + r() * 0.15, 5);
}
export function reposera(g, M, a, b, h, r) {
  const c = uno([0xe8e4da, 0x3f77a8, 0x4d8a5c, 0xc9583e], r);
  g.poly([M(a - 0.28, b - 0.25, h + 0.38), M(a + 0.28, b - 0.25, h + 0.38), M(a + 0.28, b + 0.3, h + 0.34), M(a - 0.28, b + 0.3, h + 0.34)], c);
  g.poly([M(a - 0.28, b - 0.25, h + 0.38), M(a + 0.28, b - 0.25, h + 0.38), M(a + 0.28, b - 0.5, h + 0.95), M(a - 0.28, b - 0.5, h + 0.95)], c);
  for (const s of [-0.28, 0.28]) g.bar(M(a + s, b - 0.4, h), M(a + s, b + 0.25, h + 0.4), 0.015, 0xbdbfc0), g.bar(M(a + s, b + 0.25, h), M(a + s, b - 0.3, h + 0.4), 0.015, 0xbdbfc0);
}
export function sombrilla(g, M, a, b, h, r) {
  const c = uno([[0xc9432f, 0xf0ebdf], [0x2c6ca3, 0xf0ebdf], [0x3a8453, 0x3a8453], [0xe0a733, 0xe8e2d4]], r),
    N = 8;
  g.bar(M(a, b, h), M(a, b, h + 2.2), 0.025, 0xd6d4cc);
  for (let k = 0; k < N; k++) {
    const e = (q) => M(a + Math.cos((q / N) * 6.2832) * 1.15, b + Math.sin((q / N) * 6.2832) * 1.15, h + 1.85);
    g.poly([e(k), e(k + 1), M(a, b, h + 2.25)], c[k % 2]);
  }
}
/** Parrilla de material con la campana y el tiraje. */
export function parrilla(g, M, a, b, h, r) {
  const c = uno([0x9a5540, 0xd6cfc0, 0x8e4d3a], r),
    H = 2.3 + r() * 0.7;
  caja(g, M, a - 0.6, a + 0.6, b - 0.35, b + 0.35, h, h + 0.8, c, 0x6f6a62);
  g.poly([M(a - 0.5, b + 0.36, h + 0.9), M(a + 0.5, b + 0.36, h + 0.9), M(a + 0.5, b + 0.36, h + 1.4), M(a - 0.5, b + 0.36, h + 1.4)], 0x191817);
  caja(g, M, a - 0.6, a + 0.6, b - 0.35, b + 0.35, h + 0.8, h + 1.55, c);
  caja(g, M, a - 0.22, a + 0.22, b - 0.2, b + 0.2, h + 1.55, h + H, c, 0x2a2826);
  caja(g, M, a - 0.28, a + 0.28, b - 0.26, b + 0.26, h + H + 0.14, h + H + 0.2, 0x8f8b82);
}
/** Tendedero de terraza: dos parantes en T y la ropa. */
export function tendedero(g, calcos, M, a0, a1, b, h, r) {
  for (const a of [a0, a1]) g.bar(M(a, b, h), M(a, b, h + 1.95), 0.03, 0x8d9092), g.bar(M(a, b - 0.4, h + 1.9), M(a, b + 0.4, h + 1.9), 0.02, 0x8d9092);
  for (const q of [-0.36, 0.36]) {
    g.bar(M(a0, b + q, h + 1.92), M(a1, b + q, h + 1.92), 0.006, 0xd8d6cc);
    if (q > 0 || r() < 0.5) ropa(calcos, M, a0 + 0.1, a1 - 0.1, b + q, h + 1.92, r, 0.85);
  }
}

// ---------------------------------------------------------------- comercios

/** Cartel en bandera: la caja de chapa que sale de la pared, con el rubro de los dos lados. */
export function bandera(g, calcos, M, a, h, texto, [fondo, tinta], w = 1.1, alto = 0.42) {
  const b0 = 0.25;
  g.bar(M(a, 0, h + alto * 0.5), M(a, b0, h + alto * 0.5), 0.025, 0x3a3c3f);
  caja(g, M, a - 0.05, a + 0.05, b0, b0 + w, h, h + alto, fondo);
  for (const s of [-1, 1]) {
    // El plano del cartel va de la pared hacia la calle: marco girado.
    const O = M(a, b0 + w / 2, h),
      A = M(a, b0 + w / 2 + 1, h),
      B = M(a + s, b0 + w / 2, h);
    letras(calcos, marco(...O, [A[0] - O[0], A[2] - O[2]], [B[0] - O[0], B[2] - O[2]]), texto, 0.065, alto * 0.22, alto * 0.56, tinta, w * 0.9);
  }
}
/** Pizarra de caballete en la vereda. */
export function pizarra(g, calcos, M, a, b, r) {
  const R = uno(PLANO.pizarra, r);
  for (const s of [-1, 1]) {
    g.poly([M(a - 0.3, b + s * 0.24, 0), M(a + 0.3, b + s * 0.24, 0), M(a + 0.3, b + s * 0.04, 0.95), M(a - 0.3, b + s * 0.04, 0.95)], 0x5b3f28);
    const O = M(a, b, 0),
      A = M(a + 1, b, 0),
      B = M(a, b + s, 0),
      Q = marco(...O, [A[0] - O[0], A[2] - O[2]], [B[0] - O[0], B[2] - O[2]]),
      n = [B[0] - O[0], 0.2, B[2] - O[2]],
      d = (A[0] - O[0]) * n[2] - (A[2] - O[2]) * n[0] < 0 ? -1 : 1;
    calcos.cuad(Q(-0.27 * d, 0.245, 0.09), Q(0.27 * d, 0.245, 0.09), Q(0.27 * d, 0.06, 0.92), Q(-0.27 * d, 0.06, 0.92), R, n);
  }
}
/** Perchero con ropa. */
export function perchero(g, calcos, M, a, b, r, w = 1.5) {
  for (const s of [-w / 2, w / 2]) g.bar(M(a + s, b, 0), M(a + s, b, 1.55), 0.018, 0xb9bcbe), g.bar(M(a + s, b - 0.22, 0.03), M(a + s, b + 0.22, 0.03), 0.018, 0xb9bcbe);
  g.bar(M(a - w / 2, b, 1.55), M(a + w / 2, b, 1.55), 0.018, 0xb9bcbe);
  dibujo(calcos, M, a - w / 2 + 0.05, a + w / 2 - 0.05, b + 0.03, 0.45, 1.55, uno(PLANO.perchero, r));
}
/** Los cajones de la verdulería, en escalera contra la pared. b: el fondo. */
export function verduleria(g, calcos, M, a, b, r, w = 2.4) {
  const n = Math.max(2, Math.round(w / 0.55)),
    filas = [[0.95, 0], [0.62, 0.36], [0.28, 0.72]];
  for (const [h, q] of filas) {
    caja(g, M, a - w / 2, a + w / 2, b + q, b + q + 0.04, 0, h, 0x7d5b39);
    for (let k = 0; k < n; k++) {
      const a0 = a - w / 2 + (w * k) / n + 0.02,
        a1 = a - w / 2 + (w * (k + 1)) / n - 0.02,
        R = uno(PLANO.fruta, r);
      g.poly([M(a0, b + q + 0.36, h - 0.04), M(a1, b + q + 0.36, h - 0.04), M(a1, b + q + 0.36, h + 0.12), M(a0, b + q + 0.36, h + 0.12)], 0xa8814f);
      g.poly([M(a0, b + q + 0.36, h + 0.1), M(a1, b + q + 0.36, h + 0.1), M(a1, b + q, h + 0.24), M(a0, b + q, h + 0.24)], 0x6b4a2c);
      calcos.cuad(M(a0, b + q + 0.36, h + 0.12), M(a1, b + q + 0.36, h + 0.12), M(a1, b + q, h + 0.27), M(a0, b + q, h + 0.27), R, [0, 1, 0]);
    }
  }
}
/** Mesa de saldos con cajas de colores. */
export function saldos(g, M, a, b, r, w = 1.5) {
  for (const s of [-w / 2 + 0.06, w / 2 - 0.06]) caja(g, M, a + s - 0.03, a + s + 0.03, b - 0.25, b + 0.25, 0, 0.72, 0x6d6f70);
  caja(g, M, a - w / 2, a + w / 2, b - 0.3, b + 0.3, 0.72, 0.76, 0xd9d3c4);
  for (let k = 0; k < 6; k++) {
    const q = a - w / 2 + 0.15 + (k * (w - 0.3)) / 5.5,
      o = b - 0.12 + r() * 0.2;
    caja(g, M, q - 0.1, q + 0.1, o - 0.12, o + 0.12, 0.76, 0.84 + r() * 0.2, uno([0xc4472f, 0x2f6ea8, 0xe3b63a, 0x3c8a58, 0xe9e6dd, 0x7a4c8c, 0x2c2e30], r));
  }
}
/** Lo de una ferretería o pinturería: latas, baldes y una escalera apoyada. */
export function ferreteria(g, M, a, b, r) {
  for (let k = 0; k < 5; k++) {
    const [x, y, z] = M(a - 0.7 + k * 0.3, b + 0.05, 0);
    tambor(g, x, z, 0.13, 0.13, y, y + 0.3 + (k % 2) * 0.28, 8, uno([0xe8e6df, 0xc9432f, 0x2f6ea8, 0xe3b63a], r), 0xb9bbbc);
  }
  for (const s of [0.95, 1.3]) g.bar(M(a + s, b + 0.25, 0), M(a + s, b - 0.12, 2.1), 0.022, 0xc6c8c9);
  for (let k = 1; k < 7; k++) g.bar(M(a + 0.95, b + 0.25 - k * 0.053, k * 0.3), M(a + 1.3, b + 0.25 - k * 0.053, k * 0.3), 0.014, 0xc6c8c9);
}
export function garrafas(g, M, a, b, r) {
  for (let k = 0, n = 2 + Math.floor(r() * 4); k < n; k++) {
    const [x, y, z] = M(a + (k % 3) * 0.36, b + Math.floor(k / 3) * 0.36, 0),
      c = uno([0xc7492c, 0x9aa0a3, 0x2f6ea8], r);
    tambor(g, x, z, 0.15, 0.15, y, y + 0.42, 8, c, c);
    tambor(g, x, z, 0.09, 0.09, y + 0.42, y + 0.52, 6, 0x707375);
  }
}
/** Pilas de cubiertas de la gomería, una pintada de blanco. */
export function gomas(g, M, a, b, r) {
  for (let p = 0; p < 3; p++) {
    const n = 2 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const [x, y, z] = M(a + p * 0.74 + (r() - 0.5) * 0.06, b + (r() - 0.5) * 0.06, k * 0.18);
      cubierta(g, x, y, z, r);
    }
  }
}
/** Lo de un corralón: ladrillos en tarima, bolsas de cemento, caños y arena. */
export function corralon(g, M, a, b, r) {
  caja(g, M, a - 0.55, a + 0.55, b - 0.4, b + 0.4, 0, 0.12, 0x9b7a4f);
  for (let k = 0; k < 4; k++) caja(g, M, a - 0.5, a + 0.5, b - 0.36, b + 0.36, 0.12 + k * 0.2, 0.31 + k * 0.2, k % 2 ? 0xa5593c : 0x97503a, 0x82462f);
  for (let k = 0; k < 5; k++) caja(g, M, a + 0.8, a + 1.4, b - 0.22 + (k % 2) * 0.03, b + 0.2 + (k % 2) * 0.03, k * 0.13, k * 0.13 + 0.12, k % 2 ? 0xb8b2a2 : 0xaaa494);
  for (let k = 0; k < 6; k++) g.bar(M(a + 1.65, b - 0.3 + k * 0.07, 0.05), M(a + 1.65 + 0.5, b - 0.42 + k * 0.03, 2.5), 0.03, k % 2 ? 0xe4e2da : 0x8b5a3a);
  const [x, y, z] = M(a - 1.35, b, 0);
  monton(g, x, y, z, 0.62, 0.5, r() < 0.5 ? 0xb39c70 : 0x8d8b86, r);
}

// ---------------------------------------------------------------- obras

export function cono(g, x, y, z) {
  g.box(x, z, 1, 0, 0.17, 0.17, y, y + 0.03, 0x2b2b2b);
  tambor(g, x, z, 0.13, 0.085, y + 0.03, y + 0.3, 8, 0xd9531e, null);
  tambor(g, x, z, 0.085, 0.055, y + 0.3, y + 0.48, 8, 0xe9e7df, null);
  tambor(g, x, z, 0.055, 0.025, y + 0.48, y + 0.68, 8, 0xd9531e);
}
/** Valla de caño con el tablero a rayas. */
export function valla(g, calcos, M, a, b, w = 1.5) {
  for (const s of [-w / 2, w / 2]) {
    g.bar(M(a + s, b, 0), M(a + s, b, 1), 0.02, 0xc9cbcb);
    g.bar(M(a + s, b - 0.28, 0.03), M(a + s, b + 0.28, 0.03), 0.02, 0xc9cbcb);
  }
  caja(g, M, a - w / 2, a + w / 2, b - 0.012, b + 0.012, 0.68, 0.94, 0xe9e7df);
  const f = (s) => { const O = M(0, b, 0), A = M(1, b, 0), B = M(0, b + s, 0); return marco(...O, [A[0] - O[0], A[2] - O[2]], [B[0] - O[0], B[2] - O[2]]); };
  for (const s of [-1, 1]) dibujo(calcos, f(s), a - w / 2, a + w / 2, 0.016, 0.68, 0.94, PLANO.cinta[0]);
  g.bar(M(a - w / 2, b, 0.35), M(a + w / 2, b, 0.35), 0.016, 0xc9cbcb);
}
/** Andamio de caño contra una pared de w × H, con tablones y la media sombra por afuera. */
export function andamio(g, calcos, M, w, H, r, { fondo = 0.9, pie = 0, tela = true } = {}) {
  const n = Math.max(2, Math.round(w / 2.2)),
    pisos = Math.max(1, Math.floor(H / 2)),
    c = uno([0xc79a2e, 0x8f9496, 0x3f6f9e], r),
    R = PLANO.sombra[Math.floor(r() * PLANO.sombra.length)];
  for (let k = 0; k <= n; k++) {
    const a = (w * k) / n;
    for (const b of [0.08, fondo]) g.bar(M(a, b, pie), M(a, b, pisos * 2 + 1), 0.026, c);
    for (let p = 1; p <= pisos; p++) g.bar(M(a, 0.08, p * 2), M(a, fondo, p * 2), 0.02, c);
  }
  for (let p = 1; p <= pisos; p++) {
    g.bar(M(0, fondo, p * 2 + 0.95), M(w, fondo, p * 2 + 0.95), 0.02, c);
    caja(g, M, 0, w, 0.12, fondo - 0.05, p * 2 - 0.05, p * 2, 0xa98a5c);
    const k = p % n;
    g.bar(M((w * k) / n, fondo, p * 2 - 2 + (p === 1 ? pie : 0)), M((w * (k + 1)) / n, fondo, p * 2), 0.018, c);
  }
  if (!tela) return;
  // Paños de 4 × 4 m como mucho; alguno falta o quedó corto.
  const na = Math.max(1, Math.round(w / 4)),
    alto = pisos * 2 + 1 - 2.1,
    nh = Math.max(1, Math.round(alto / 4));
  for (let i = 0; i < na; i++)
    for (let j = 0; j < nh; j++) {
      if (r() < 0.12) continue;
      const h0 = 2.1 + (alto * j) / nh + (r() < 0.2 ? 0.8 : 0);
      dibujo(calcos, M, (w * i) / na, (w * (i + 1)) / na, fondo + 0.04, h0, 2.1 + (alto * (j + 1)) / nh, R, 0.9 + r() * 0.1);
    }
}

// ---------------------------------------------------------------- ferias y subte

const LONAS = [[0x2f7a4a, 0x2f7a4a], [0xb5352b, 0xefeade], [0x2a5f9e, 0xefeade], [0xe2ab35, 0xe2ab35], [0xeae5d8, 0xeae5d8], [0x7a3f7c, 0xefeade]];
/** Puesto de feria: cuatro caños, el techo de lona y la mesa con mercadería. 2,6 m de frente. */
export function puesto(g, calcos, M, r) {
  const [c, d] = uno(LONAS, r),
    w = 1.3,
    p = 0.95,
    que = r();
  for (const a of [-w, w]) for (const b of [-p, p]) g.bar(M(a, b, 0), M(a, b, 2.15), 0.035, 0x7c8184);
  const n = 6;
  for (let k = 0; k < n; k++) {
    const a0 = -w - 0.1 + ((2 * w + 0.2) * k) / n,
      a1 = -w - 0.1 + ((2 * w + 0.2) * (k + 1)) / n,
      col = k % 2 ? d : c;
    for (const s of [-1, 1]) g.poly([M(a0, s * (p + 0.15), 2.1), M(a1, s * (p + 0.15), 2.1), M(a1, 0, 2.6), M(a0, 0, 2.6)], col);
    g.poly([M(a0, p + 0.15, 1.88), M(a1, p + 0.15, 1.88), M(a1, p + 0.15, 2.1), M(a0, p + 0.15, 2.1)], col);
  }
  for (const a of [-w - 0.1, w + 0.1]) g.poly([M(a, -p - 0.15, 2.1), M(a, p + 0.15, 2.1), M(a, 0, 2.6)], c);
  if (que < 0.4) verduleria(g, calcos, M, 0, -0.35, r, 2.3);
  else if (que < 0.65) {
    perchero(g, calcos, M, 0, 0.45, r, 2.2);
    perchero(g, calcos, M, 0, -0.4, r, 2.2);
  } else {
    // La mesa con el mantel hasta el piso.
    caja(g, M, -w + 0.1, w - 0.1, 0, 0.75, 0, 0.78, uno([0x3b5d7d, 0xe8e2d3, 0x8c3b34, 0x46664d], r));
    for (let k = 0; k < 9; k++) {
      const a = -w + 0.3 + (k % 5) * 0.5 + r() * 0.1,
        b = 0.2 + Math.floor(k / 5) * 0.32;
      caja(g, M, a - 0.11, a + 0.11, b - 0.1, b + 0.1, 0.78, 0.86 + r() * 0.22, uno([0xc4472f, 0xe3b63a, 0x3c8a58, 0xe9e6dd, 0x8a5a36, 0x2f6ea8, 0xcf8fa6], r));
    }
  }
}
/** Los colores de cada línea. */
export const LINEAS = { A: 0x18a0d0, B: 0xd8292f, C: 0x1b57a6, D: 0x0f8a5f, E: 0x6b2a80, H: 0xf0b51e };
/**
 * Boca de subte: vereda propia, murete revestido con remate de granito, baranda, la escalera que baja a lo oscuro y el pórtico con el
 * nombre. La boca se abre hacia -a; k: tamaño (1: 4,6 × 2,1 m). El piso es opaco: el hueco se finge con las caras de adentro cada vez
 * más negras hacia el fondo. Antes era un cajón de cemento de 50 cm hundido en el pasto, con el cartel sobre dos caños que no se veían.
 */
export function bocaDeSubte(g, calcos, M, linea, estacion, k = 1) {
  const L = 4.6 * k,
    w = 0.92 * k,
    e = 0.12, // espesor del murete
    H = 0.92,
    col = LINEAS[linea] || 0x3a3d40,
    gris = (v) => (v << 16) | (v << 8) | Math.round(v * 0.95);
  // Vereda alrededor, con el cordoncito.
  caja(g, M, -L / 2 - 1.1, L / 2 + 0.55, -w - 0.6, w + 0.6, -0.08, 0.05, 0x9b978e, 0xa9a59b);
  for (let q = 1; q < 6; q++) {
    const a = -L / 2 - 1.1 + ((L + 1.65) * q) / 6;
    for (const [b0, b1] of [[-w - 0.58, -w - e], [w + e, w + 0.58]]) g.poly([M(a - 0.012, b0, 0.056), M(a + 0.012, b0, 0.056), M(a + 0.012, b1, 0.056), M(a - 0.012, b1, 0.056)], 0x7d7a72);
  }
  // Escalones: cada uno más oscuro y más angosto en perspectiva, con la nariz amarilla los primeros.
  const n = 10,
    paso = (L - e) / n;
  for (let q = 0; q < n; q++) {
    const a0 = -L / 2 + q * paso,
      v = Math.round(132 * Math.max(0.03, 1 - q / 5.5) ** 1.3);
    g.poly([M(a0, -w, 0.062), M(a0 + paso, -w, 0.062), M(a0 + paso, w, 0.062), M(a0, w, 0.062)], gris(v));
    if (q < 5) g.poly([M(a0, -w, 0.068), M(a0 + 0.05, -w, 0.068), M(a0 + 0.05, w, 0.068), M(a0, w, 0.068)], q < 3 ? 0xc9a227 : 0x5d4c17);
  }
  // Muretes: afuera, revestidos; adentro, a oscuras hacia el fondo; arriba, el granito.
  for (const s of [-1, 1]) {
    const b = s * w,
      o = s * (w + e);
    g.poly([M(-L / 2, o, 0), M(L / 2 + e, o, 0), M(L / 2 + e, o, H), M(-L / 2, o, H)], 0xb7b1a3);
    g.poly([M(-L / 2, o + s * 0.012, 0.05), M(L / 2 + e, o + s * 0.012, 0.05), M(L / 2 + e, o + s * 0.012, 0.2), M(-L / 2, o + s * 0.012, 0.2)], 0x55524c);
    g.poly([M(-L / 2, b, 0), M(-L / 2, o, 0), M(-L / 2, o, H), M(-L / 2, b, H)], 0xa8a294);
    for (let q = 0; q < 4; q++) {
      const a0 = -L / 2 + (L * q) / 4,
        a1 = a0 + L / 4;
      g.poly([M(a0, b, 0.05), M(a1, b, 0.05), M(a1, b, H), M(a0, b, H)], gris([112, 70, 38, 20][q]));
    }
    caja(g, M, -L / 2 - 0.04, L / 2 + e + 0.04, Math.min(b, o) - 0.04, Math.max(b, o) + 0.04, H, H + 0.07, 0x4a4845, 0x5e5b57);
    // Baranda de caño sobre el granito y el pasamanos de adentro.
    const m = (b + o) / 2;
    for (let q = 0; q <= 5; q++) g.bar(M(-L / 2 + 0.05 + (q * L) / 5.05, m, H + 0.07), M(-L / 2 + 0.05 + (q * L) / 5.05, m, H + 0.4), 0.02, 0x2c3a33);
    g.bar(M(-L / 2, m, H + 0.4), M(L / 2 + e, m, H + 0.4), 0.03, 0x2c3a33);
    g.bar(M(-L / 2, b - s * 0.07, 0.86), M(-L / 2 + L * 0.45, b - s * 0.07, 0.6), 0.022, 0xb9bcbd);
  }
  g.poly([M(L / 2 + e, -w - e, 0), M(L / 2 + e, w + e, 0), M(L / 2 + e, w + e, H), M(L / 2 + e, -w - e, H)], 0xb7b1a3);
  g.poly([M(L / 2, -w, 0.05), M(L / 2, w, 0.05), M(L / 2, w, H), M(L / 2, -w, H)], 0x0d0d0c);
  caja(g, M, L / 2 - 0.04, L / 2 + e + 0.04, -w - e - 0.04, w + e + 0.04, H, H + 0.07, 0x4a4845, 0x5e5b57);
  g.bar(M(L / 2 + e / 2, -w - e / 2, H + 0.4), M(L / 2 + e / 2, w + e / 2, H + 0.4), 0.03, 0x2c3a33);
  // El pórtico: dos parantes que se ven y el tablero entre ellos, a 2,3 m, con el canto del color de la línea.
  const W = w + e;
  for (const s of [-1, 1]) caja(g, M, -L / 2 - 0.06, -L / 2 + 0.06, s * W - 0.055, s * W + 0.055, 0, 2.95, 0x23282a, 0x23282a);
  caja(g, M, -L / 2 - 0.09, -L / 2 + 0.09, -W - 0.06, W + 0.06, 2.35, 2.95, 0x17191b, 0x23282a);
  caja(g, M, -L / 2 - 0.095, -L / 2 + 0.095, -W - 0.065, W + 0.065, 2.29, 2.35, col, col);
  for (const s of [-1, 1]) {
    const O = M(-L / 2, 0, 0),
      A = M(-L / 2, 1, 0),
      B = M(-L / 2 + s, 0, 0),
      Q = marco(...O, [A[0] - O[0], A[2] - O[2]], [B[0] - O[0], B[2] - O[2]]),
      // La derecha de quien mira.
      d = (A[0] - O[0]) * (B[2] - O[2]) - (A[2] - O[2]) * (B[0] - O[0]) < 0 ? -1 : 1,
      N = 16,
      u = W - 0.3;
    g.poly(Array.from({ length: N }, (_, q) => Q(d * -u + Math.cos((q / N) * 6.2832) * 0.23, 0.1, 2.65 + Math.sin((q / N) * 6.2832) * 0.23)), col);
    letras(calcos, (a, b, h) => Q(a + d * -u, b, h), linea, 0.115, 2.5, 0.3, linea === "H" ? 0x222222 : 0xffffff);
    letras(calcos, (a, b, h) => Q(a + d * 0.24, b, h), "SUBTE", 0.1, 2.69, 0.17, 0xffffff);
    letras(calcos, (a, b, h) => Q(a + d * 0.24, b, h), estacion, 0.1, 2.44, 0.14, 0xffffff, 1.35 * k);
  }
}
