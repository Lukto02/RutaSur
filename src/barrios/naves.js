// Edificios que no son casas ni departamentos: el galpón con sus naves a dos aguas, el frontis que las tapa y el portón; el hipermercado con su
// entrada; y la puerta con marquesina y cartel de una escuela, un hospital o una comisaría. Antes un galpón era un prisma de persianas metálicas
// de punta a punta con techo liso, y el relieve de los frentes de casa (rejas, jambas de puerta) le quedaba encima. Sin three: naves.test.js.
// Todo sale por `pinta`: { liso(caras, color), muro(caras, color, franja, repeticiones), cartel(caras, k) }; los colores son hex o T.Color.
import { pick } from "./regional.js";
import { BLOQUE, CHAPA, NAVE, ROTULO, rotuloDeNave } from "./fachadas.js";
import { caja } from "./azoteas.js";

const PINTURA = [0xdedad0, 0xcfcabd, 0xc3ccce, 0xc9b79a, 0xb3bfae, 0xd8cfc0, 0xaebcc6, 0xe6e4de, 0xc7b6a4];
export const colorDeNave = (seed) => PINTURA[pick(seed, 240, PINTURA.length)];
const lerp = (p, q, t) => p + (q - p) * t;

/**
 * Cómo es la nave de una planta de cuatro lados: por dónde va la cumbrera, cuántas naves, alto de la pared y del faldón, y el frontis.
 * L: frente; D: fondo; h: alto medido (llega cerca de la cumbrera).
 */
export function planDeNave(L, D, h, seed) {
  // La cumbrera va para el fondo (el hastial a la calle) salvo en una planta mucho más ancha que honda.
  const fondo = D >= L * 0.45,
    ancho = fondo ? L : D,
    naves = Math.max(1, Math.min(8, Math.round(ancho / 19))),
    sube = Math.min(3, (ancho / naves / 2) * 0.2 + 0.15),
    pared = Math.max(3.4, h - sube * 0.6);
  // 0: frontis recto que tapa el techo; 1: hastial a la vista; 2: frontis escalonado; 3: frontis en arco.
  const frontis = !fondo ? (pick(seed, 241, 10) < 6 ? 0 : 1) : [0, 0, 0, 1, 1, 1, 2, 2, 3][pick(seed, 241, 9)],
    modulos = Math.max(1, Math.round(L / 11)),
    // Uno o dos portones, repartidos.
    portones = modulos < 3 ? [pick(seed, 242, modulos)] : modulos < 6 || pick(seed, 243, 2) ? [pick(seed, 242, modulos)] : [Math.floor(modulos * 0.2), Math.floor(modulos * 0.75)];
  return { fondo, naves, sube, pared, frontis, modulos, portones, material: [BLOQUE, BLOQUE, BLOQUE, BLOQUE, CHAPA, CHAPA, CHAPA][pick(seed, 244, 7)], ladrillo: pick(seed, 245, 10) < 3 };
}

/** Un galpón. v: cuatro puntas; f: el lado del frente; suelo(x, z): el terreno. Devuelve { portones, cumbreras, plan } para el relieve de cerca. */
export function nave(pinta, { v, f, y, h, seed, color, techo, suelo }) {
  const [a, b, c, d] = [0, 1, 2, 3].map((k) => v[(f + k) % 4]),
    L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    D = (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2,
    plan = planDeNave(L, D, h, seed),
    { fondo, naves, sube, pared, frontis, modulos, portones, material } = plan,
    top = y + pared,
    // s: a lo largo del frente; t: hacia el fondo. Fuera de 0 a 1 sale del plano (aleros).
    P = (s, t, yy) => [lerp(lerp(a[0], b[0], s), lerp(d[0], c[0], s), t), yy, lerp(lerp(a[1], b[1], s), lerp(d[1], c[1], s), t)],
    { liso, muro } = pinta;
  // Paredes: el frente por módulos y los otros tres lados corridos.
  for (let m = 0; m < modulos; m++) muro([P(m / modulos, 0, y), P((m + 1) / modulos, 0, y), P((m + 1) / modulos, 0, top), P(m / modulos, 0, top)], color, portones.includes(m) ? NAVE : material, 1);
  const lados = [[[1, 0], [1, 1], D], [[1, 1], [0, 1], L], [[0, 1], [0, 0], D]];
  for (const [p, q, largo] of lados) muro([P(...p, y), P(...q, y), P(...q, top), P(...p, top)], color, material, Math.max(1, Math.round(largo / 11)));
  // Cimiento.
  for (const [p, q] of [[[0, 0], [1, 0]], ...lados]) {
    const A = P(...p, y), B = P(...q, y), bajo = Math.min(suelo(A[0], A[2]), suelo(B[0], B[2]), y) - 0.5;
    liso([[A[0], bajo, A[2]], [B[0], bajo, B[2]], B, A], 0x756e64);
  }
  // Techo: Q(i, j): i a través de las naves, j a lo largo de la cumbrera.
  const Q = fondo ? (i, j, yy) => P(i, j, yy) : (i, j, yy) => P(j, i, yy),
    // Detrás de un frontis el techo no asoma a la calle.
    a0 = 0.3 / (fondo ? D : L), ad = fondo && frontis !== 1 ? 0 : a0, aw = 0.3 / (fondo ? L : D), cumbreras = [], traslucidas = Math.min(6, Math.max(1, Math.floor((fondo ? D : L) / 8)));
  for (let n = 0; n < naves; n++) {
    const i0 = n / naves, i1 = (n + 1) / naves, im = (i0 + i1) / 2, alto = top + sube,
      e0 = n ? 0 : aw, e1 = n < naves - 1 ? 0 : aw, cae = (e) => (e ? (sube * e) / (im - i0) : 0);
    liso([Q(i0 - e0, -ad, top - cae(e0) + 0.04), Q(im, -ad, alto + 0.04), Q(im, 1 + a0, alto + 0.04), Q(i0 - e0, 1 + a0, top - cae(e0) + 0.04)], techo);
    liso([Q(i1 + e1, -ad, top - cae(e1) + 0.04), Q(im, -ad, alto + 0.04), Q(im, 1 + a0, alto + 0.04), Q(i1 + e1, 1 + a0, top - cae(e1) + 0.04)], techo);
    // Hastiales.
    for (const j of [0, 1]) liso([Q(i0, j, top), Q(i1, j, top), Q(im, j, alto)], color);
    // Chapas traslúcidas, un paño cada tantos metros en las dos aguas.
    for (let k = 0; k < traslucidas; k++) {
      if (naves > 5 && (k + n) % 2) continue;
      const j0 = (k + 0.42) / traslucidas, j1 = j0 + 1.05 / (fondo ? D : L);
      for (const [u, w] of [[i0, im], [i1, im]]) {
        const u0 = lerp(u, w, 0.15), u1 = lerp(u, w, 0.85);
        liso([Q(u0, j0, top + sube * 0.15 + 0.08), Q(u0, j1, top + sube * 0.15 + 0.08), Q(u1, j1, top + sube * 0.85 + 0.08), Q(u1, j0, top + sube * 0.85 + 0.08)], 0xcfdad0);
      }
    }
    cumbreras.push([Q(im, 0.06, alto), Q(im, 0.94, alto)]);
  }
  // Frontis: una pared de 20 cm por encima del techo, con su remate.
  const paño = (s0, s1, alto) => {
    const g = 0.2 / D;
    liso([P(s0, 0, top), P(s1, 0, top), P(s1, 0, alto), P(s0, 0, alto)], color);
    liso([P(s0, g, top - 0.2), P(s1, g, top - 0.2), P(s1, g, alto), P(s0, g, alto)], 0xa8a296);
    liso([P(s0, -g * 0.4, alto), P(s1, -g * 0.4, alto), P(s1, g, alto), P(s0, g, alto)], 0x8d8a83);
    for (const s of [s0, s1]) liso([P(s, 0, top), P(s, g, top), P(s, g, alto), P(s, 0, alto)], color);
  };
  const cima = top + sube + 0.65;
  if (frontis === 0) paño(0, 1, fondo ? cima : top + 0.9);
  else if (frontis === 2) for (let n = 0; n < naves; n++) {
    const w = 1 / naves, s = n * w;
    paño(s, s + w * 0.22, top + sube * 0.45 + 0.4), paño(s + w * 0.22, s + w * 0.78, cima), paño(s + w * 0.78, s + w, top + sube * 0.45 + 0.4);
  } else if (frontis === 3) for (let n = 0; n < naves; n++) {
    const w = 1 / naves, s = n * w, alto = (t) => top + 0.55 + (sube + 0.5) * Math.sin(Math.PI * t) ** 0.8;
    for (let k = 0; k < 8; k++) {
      const t0 = k / 8, t1 = (k + 1) / 8, g = 0.2 / D;
      liso([P(s + w * t0, 0, top), P(s + w * t1, 0, top), P(s + w * t1, 0, alto(t1)), P(s + w * t0, 0, alto(t0))], color);
      liso([P(s + w * t0, g, top - 0.2), P(s + w * t1, g, top - 0.2), P(s + w * t1, g, alto(t1)), P(s + w * t0, g, alto(t0))], 0xa8a296);
      liso([P(s + w * t0, 0, alto(t0)), P(s + w * t1, 0, alto(t1)), P(s + w * t1, g, alto(t1)), P(s + w * t0, g, alto(t0))], 0x8d8a83);
    }
  }
  return { plan, cumbreras, L, D, top, P, cima: frontis ? top : fondo ? cima : top + 0.9 };
}

/** Lo de cerca de un galpón: extractores eólicos en la cumbrera, alero del portón, canaletas y el cartel. `n`: lo que devolvió nave. */
export function naveDeCerca(pinta, n, seed) {
  const { plan, cumbreras, L, top, P } = n, { liso } = pinta;
  let eolicos = 0;
  if (pick(seed, 246, 10) < 6) for (const [A, B] of cumbreras) {
    const largo = Math.hypot(B[0] - A[0], B[2] - A[2]), k = Math.min(4, Math.floor(largo / 11));
    for (let i = 0; i < k && eolicos < 10; i++, eolicos++) {
      const t = (i + 0.5) / k, x = lerp(A[0], B[0], t), z = lerp(A[2], B[2], t), y = A[1];
      const aro = (r, h, j) => [x + r * Math.cos((j * Math.PI) / 3), y + h, z + r * Math.sin((j * Math.PI) / 3)];
      for (let j = 0; j < 6; j++) {
        liso([aro(0.24, -0.1, j), aro(0.24, -0.1, j + 1), aro(0.24, 0.3, j + 1), aro(0.24, 0.3, j)], 0x9ea3a4);
        liso([aro(0.24, 0.3, j), aro(0.24, 0.3, j + 1), aro(0.36, 0.52, j + 1), aro(0.36, 0.52, j)], j % 2 ? 0xc6cbcc : 0xaab0b1);
        liso([aro(0.36, 0.52, j), aro(0.36, 0.52, j + 1), [x, y + 0.78, z]], j % 2 ? 0xd2d6d6 : 0xb7bcbd);
      }
    }
  }
  const D = n.D, caras = (s0, s1, y0, y1, out) => {
    const o = -out / D;
    return [P(s0, o, y0), P(s1, o, y0), P(s1, o, y1), P(s0, o, y1)];
  };
  // Alero de chapa sobre cada portón y bajadas en las puntas.
  const m = plan.modulos, piso = top - plan.pared;
  for (const q of plan.portones) {
    const s0 = (q + 0.03) / m, s1 = (q + 0.5) / m, yy = piso + plan.pared * 0.73, o = -1.1 / D;
    liso([P(s0, 0, yy + 0.3), P(s1, 0, yy + 0.3), P(s1, o, yy), P(s0, o, yy)], 0x8f9495);
    liso([P(s0, o, yy - 0.14), P(s1, o, yy - 0.14), P(s1, o, yy), P(s0, o, yy)], 0x5d6264);
  }
  for (const s of [0.12 / L, 1 - 0.12 / L]) liso(caras(s - 0.05 / L, s + 0.05 / L, piso, top, 0.07), 0x9a9d9c);
  // El cartel, arriba del portón si hay frontis; si no, sobre la pared.
  if (pick(seed, 247, 10) < 7) {
    const w = Math.min(7, L * 0.42), alto = w * 0.17, s = plan.frontis === 0 && plan.fondo ? 0.5 : (plan.portones[0] + 0.5) / m,
      yc = plan.frontis === 0 ? (top + n.cima) / 2 : top - alto * 0.62, s0 = Math.max(0.01, s - w / L / 2), s1 = Math.min(0.99, s0 + w / L);
    pinta.cartel(caras(s0, s1, yc - alto / 2, yc + alto / 2, 0.09), rotuloDeNave(seed));
  }
}

const CADENA = [[0xa8453d, 0xf1efe9], [0x4a7d5a, 0xf1efe9], [0x3f6590, 0xe6c04a], [0xc9803f, 0xf1efe9], [0x3b3f44, 0xd8a02c]];
/** Entrada, franja de color y equipos de techo de un hipermercado. w: { a, b, c, d, len, ox, oz }, la pared de la entrada. */
export function hiper(pinta, { w, v, x, z, y, top, seed, area }) {
  const { a, b, c, d, len, ox, oz } = w, [fuerte, claro] = CADENA[pick(seed, 250, CADENA.length)], { liso } = pinta,
    an = Math.min(26, len * 0.42), centro = 0.35 + 0.3 * (pick(seed, 251, 100) / 100), f0 = centro - an / len / 2, f1 = centro + an / len / 2, S = 1.1, cima = top + 1.7,
    P = (f, yy, o) => [a + (c - a) * f + ox * o, yy, b + (d - b) * f + oz * o];
  // El volumen de la entrada: vidriera de 3,4 m, marquesina y el paño de color con el cartel.
  const vid = y + 3.4, nMod = Math.max(4, Math.round(an / 1.6)), cara = (g0, g1, y0, y1, o, col) => liso([P(g0, y0, o), P(g1, y0, o), P(g1, y1, o), P(g0, y1, o)], col);
  cara(f0, f1, y, vid, S, 0x33454e);
  cara(f0, f1, y, y + 0.18, S + 0.03, 0x6d6f6e);
  cara(f0, f1, y + 2.35, y + 2.43, S + 0.03, 0xc4c8c7);
  for (let k = 0; k <= nMod; k++) { const g = lerp(f0, f1, k / nMod); cara(g - 0.04 / len, g + 0.04 / len, y, vid, S + 0.04, 0xc4c8c7); }
  // Las puertas corredizas del medio, con el salón iluminado detrás.
  for (const q of [-0.12, 0.12]) cara(centro + (q - 0.09) * (an / len), centro + (q + 0.09) * (an / len), y + 0.05, y + 2.3, S + 0.02, 0x8b9a98);
  liso([P(f0, vid, S), P(f1, vid, S), P(f1, cima, S), P(f0, cima, S)], fuerte);
  for (const f of [f0, f1]) liso([P(f, y, -0.1), P(f, y, S), P(f, cima, S), P(f, cima, -0.1)], fuerte);
  liso([P(f0, cima, -0.6), P(f1, cima, -0.6), P(f1, cima, S), P(f0, cima, S)], 0x77797a);
  liso([P(f0, top - 0.2, -0.6), P(f1, top - 0.2, -0.6), P(f1, cima, -0.6), P(f0, cima, -0.6)], 0x8d8f8f);
  for (const f of [f0, f1]) liso([P(f, top - 0.2, -0.6), P(f, top - 0.2, -0.1), P(f, cima, -0.1), P(f, cima, -0.6)], fuerte);
  const m0 = f0 - 1.2 / len, m1 = f1 + 1.2 / len;
  for (const h of [vid + 0.05, vid + 0.4]) liso([P(m0, h, S), P(m1, h, S), P(m1, h, S + 2.4), P(m0, h, S + 2.4)], 0xe9e7e1);
  liso([P(m0, vid + 0.05, S + 2.4), P(m1, vid + 0.05, S + 2.4), P(m1, vid + 0.4, S + 2.4), P(m0, vid + 0.4, S + 2.4)], claro);
  for (const f of [m0, m1]) liso([P(f, vid + 0.05, S), P(f, vid + 0.05, S + 2.4), P(f, vid + 0.4, S + 2.4), P(f, vid + 0.4, S)], claro);
  const cw = Math.min(an * 0.8, 13), ch = Math.min(cw * 0.2, cima - vid - 1.1), cy = (vid + 0.6 + cima) / 2;
  pinta.cartel([P(centro - cw / len / 2, cy - ch / 2, S + 0.06), P(centro + cw / len / 2, cy - ch / 2, S + 0.06), P(centro + cw / len / 2, cy + ch / 2, S + 0.06), P(centro - cw / len / 2, cy + ch / 2, S + 0.06)], fuerte === CADENA[0][0] ? ROTULO.MAYORISTA : fuerte === CADENA[2][0] || pick(seed, 252, 3) ? ROTULO.SUPERMERCADO : ROTULO.MAYORISTA); // que no se pierda sobre el paño
  // Equipos de frío y aire sobre el techo.
  const ux = (c - a) / len, uz = (d - b) / len, n = Math.min(12, 2 + Math.floor(area / 900)), puestos = [];
  for (let k = 0; k < n; k++) {
    const e = v[pick(seed + k, 253, v.length)], t = 0.15 + 0.5 * (pick(seed + k, 254, 100) / 100);
    const px = x + (e[0] - x) * t, pz = z + (e[1] - z) * t;
    if (puestos.some(([q, r]) => Math.hypot(q - px, r - pz) < 5)) continue; // amontonados parecían cajas tiradas
    puestos.push([px, pz]);
    caja((p, col) => liso(p, col), px, top, pz, ux, uz, 1.3, 0.9, 1.1, 0xb9bdbd, 0x6f7475);
  }
  return { fuerte, f0, f1 };
}

const PUERTA = { escuela: ["ESCUELA", 0x2d5f8f], jardin: ["JARDÍN DE INFANTES", 0xc9762c], hospital: ["HOSPITAL", 0x1b5d8c], comisaria: ["COMISARÍA", 0x2a3d5c], bomberos: ["BOMBEROS", 0xa8241f], biblioteca: ["BIBLIOTECA", 0x5a4636] };
/** Entrada de un edificio público sobre su frente w (el más largo a la calle): puerta de vidrio de dos hojas, marquesina y cartel. H: alto del piso. */
export function institucional(pinta, { w, y, H, tipo, seed }) {
  const [nombre, tono] = PUERTA[tipo] || PUERTA.escuela, { a, b, c, d, len, ox, oz } = w, { liso } = pinta;
  if (len < 7 || H < 2.6) return false;
  const f = 0.5 + 0.12 * (pick(seed, 260, 3) - 1), P = (m, h, o) => [a + (c - a) * (f + m / len) + ox * o, y + h, b + (d - b) * (f + m / len) + oz * o];
  const an = tipo === "hospital" ? 2.6 : 1.7, alto = Math.min(H - 0.45, 2.5), sale = tipo === "hospital" ? 2 : 1.2;
  // Paño de revestimiento con la puerta: marco, dos hojas de vidrio oscuro y el tirador.
  liso([P(-an - 0.5, 0, 0.05), P(an + 0.5, 0, 0.05), P(an + 0.5, Math.min(H, alto + 0.9), 0.05), P(-an - 0.5, Math.min(H, alto + 0.9), 0.05)], tono);
  liso([P(-an, 0, 0.08), P(an, 0, 0.08), P(an, alto, 0.08), P(-an, alto, 0.08)], 0xc9ccca);
  for (const [m0, m1] of [[-an + 0.08, -0.04], [0.04, an - 0.08]]) {
    liso([P(m0, 0.12, 0.1), P(m1, 0.12, 0.1), P(m1, alto - 0.08, 0.1), P(m0, alto - 0.08, 0.1)], 0x2b3a42);
    liso([P(m0, alto - 0.55, 0.11), P(m1, alto - 0.55, 0.11), P(m1, alto - 0.5, 0.11), P(m0, alto - 0.5, 0.11)], 0xc9ccca);
  }
  // Marquesina.
  const A = an + 0.9, z0 = alto + 0.05, z1 = alto + 0.23;
  liso([P(-A, z1, 0), P(A, z1, 0), P(A, z1, sale), P(-A, z1, sale)], 0xbdb8ad);
  liso([P(-A, z0, 0), P(A, z0, 0), P(A, z0, sale), P(-A, z0, sale)], 0x8d897f);
  liso([P(-A, z0, sale), P(A, z0, sale), P(A, z1, sale), P(-A, z1, sale)], 0xd9d5ca);
  for (const m of [-A, A]) liso([P(m, z0, 0), P(m, z0, sale), P(m, z1, sale), P(m, z1, 0)], 0xcac5b9);
  const cw = tipo === "hospital" ? 5 : 3.6, ch = cw * 0.19, cy = z1 + 0.12 + ch / 2;
  pinta.cartel([P(-cw / 2, cy - ch / 2, 0.12), P(cw / 2, cy - ch / 2, 0.12), P(cw / 2, cy + ch / 2, 0.12), P(-cw / 2, cy + ch / 2, 0.12)], ROTULO[nombre]);
  return true;
}

/** La glorieta de una plaza: zócalo de un metro, columnas, baranda y cupolín, con la planta que dibuja el mapa. */
export function glorietaDePlaza(add, v, x, y, z, seed, suelo) {
  const r = v.reduce((s, [a, b]) => s + Math.hypot(a - x, b - z), 0) / v.length, n = r > 5 ? 12 : 8, blanco = [0xefece2, 0xe8e2d2, 0x3b5648][pick(seed, 270, 3)],
    tejado = [0x8d4a3a, 0x6f7a7c, 0x4d6e5c][pick(seed, 271, 3)], piso = y + 0.9, alero = piso + 3.1, sube = Math.min(2.6, 0.9 + r * 0.32),
    bajo = Math.min(...v.map(([a, b]) => suelo(a, b)), y) - 0.4,
    Q = (k, q, h) => [x + Math.cos((k / n) * 2 * Math.PI) * q, h, z + Math.sin((k / n) * 2 * Math.PI) * q];
  if (r < 2.6) {
    // El quiosco de la plaza (4 m, ocho lados): los dos de la 25 de Mayo de San Juan eran un octógono de ladrillo sin puerta ni techo.
    const cuerpo = [0x2f4f43, 0x35506b, 0x6a2f2b][pick(seed, 272, 3)], alto = y + 2.55;
    for (let k = 0; k < n; k++) {
      const abre = k % 2 === 0, m = (q, h) => { const [a, , b] = Q(k, q, h), [c, , d] = Q(k + 1, q, h); return (t) => [a + (c - a) * t, h, b + (d - b) * t]; };
      add([Q(k, r, bajo), Q(k + 1, r, bajo), Q(k + 1, r, alto), Q(k, r, alto)], cuerpo);
      if (abre) {
        // El mostrador con la boca oscura, la repisa y el toldo de chapa levantado.
        add([m(r + 0.02, y + 1)(0.12), m(r + 0.02, y + 1)(0.88), m(r + 0.02, y + 2.15)(0.88), m(r + 0.02, y + 2.15)(0.12)], 0x1d2124);
        add([m(r + 0.02, y + 0.98)(0.08), m(r + 0.02, y + 0.98)(0.92), m(r + 0.28, y + 0.98)(0.92), m(r + 0.28, y + 0.98)(0.08)], 0xb9b2a4);
        add([m(r + 0.02, y + 2.2)(0.08), m(r + 0.02, y + 2.2)(0.92), m(r + 0.75, y + 2.05)(0.92), m(r + 0.75, y + 2.05)(0.08)], blanco);
      }
      add([Q(k, r + 0.4, alto), Q(k + 1, r + 0.4, alto), Q(k + 1, r + 0.4, alto + 0.22), Q(k, r + 0.4, alto + 0.22)], blanco);
      add([Q(k, r + 0.4, alto + 0.22), Q(k + 1, r + 0.4, alto + 0.22), [x, alto + 1.15, z]], tejado);
      add([Q(k, r + 0.4, alto), Q(k + 1, r + 0.4, alto), [x, alto, z]], 0xd9d3c4);
    }
    return;
  }
  for (let k = 0; k < n; k++) {
    add([Q(k, r, bajo), Q(k + 1, r, bajo), Q(k + 1, r, piso), Q(k, r, piso)], 0xb5aea0);
    add([Q(k, r, piso), Q(k + 1, r, piso), [x, piso, z]], 0xc3b8a4);
    // Techo en dos quiebres, cielorraso y cenefa.
    add([Q(k, r + 0.45, alero), Q(k + 1, r + 0.45, alero), Q(k + 1, r * 0.45, alero + sube * 0.55), Q(k, r * 0.45, alero + sube * 0.55)], tejado);
    add([Q(k, r * 0.45, alero + sube * 0.55), Q(k + 1, r * 0.45, alero + sube * 0.55), [x, alero + sube, z]], tejado);
    add([Q(k, r + 0.45, alero - 0.02), Q(k + 1, r + 0.45, alero - 0.02), [x, alero - 0.02, z]], 0xd9d3c4);
    add([Q(k, r + 0.45, alero - 0.28), Q(k + 1, r + 0.45, alero - 0.28), Q(k + 1, r + 0.45, alero), Q(k, r + 0.45, alero)], blanco);
    // Columna, con dos caras cruzadas y en caja: se ve de todos lados.
    const [cx, , cz] = Q(k, r - 0.25, 0), a = (k / n) * 2 * Math.PI;
    caja((p, c) => add(p, c), cx, piso, cz, Math.cos(a), Math.sin(a), 0.11, 0.11, alero - piso, blanco);
    // Baranda en todos los lados menos el de la escalera.
    if (k) for (const h of [0.45, 0.85]) add([Q(k, r - 0.2, piso + h), Q(k + 1, r - 0.2, piso + h), Q(k + 1, r - 0.2, piso + h + 0.09), Q(k, r - 0.2, piso + h + 0.09)], blanco);
  }
  // Escalera de cuatro peldaños.
  const a = Math.PI / n, ux = Math.cos(a), uz = Math.sin(a), q = r * Math.cos(Math.PI / n);
  for (let k = 0; k < 4; k++) {
    const w = 0.3 * (4 - k);
    caja((p, c) => add(p, c), x + ux * (q + w / 2), y - 0.2, z + uz * (q + w / 2), -uz, ux, 0.9, w / 2, 0.2 + (0.9 * (k + 1)) / 5, 0xb9b2a4);
  }
}
