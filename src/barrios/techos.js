// Qué techo lleva cada casa baja según dónde está. El censo dice la proporción (censo.js: en Posadas y
// Ushuaia ocho de cada diez hogares tienen chapa; en Mendoza y San Juan, casi ninguno), la ortofoto dice lo
// que midió, y el estilo regional, la forma: a la vista a dos aguas (Patagonia, NEA) o detrás de un pretil
// (pueblo pampeano, casa chorizo). Antes, sin faldones medidos, casi todo el país salía de losa.
// `techoPara` decide (sin three: techos.test.js); `faldones` y `mediaAgua` arman las caras.
import { pick } from "./regional.js";

const unit = (seed, salt) => pick(seed, salt, 100000) / 100000;

// Por estilo. chapa: proporción de hogares si falta el censo. pretil: de las casas de chapa, cuántas la
// tapan con el frente. empinado: subida de la chapa sobre la media luz. alero: metros. colores: chapa sin
// medir [[hex, peso]]. madera: cenefa (color de la tabla del borde).
const GALVANIZADA = [[0xb4b9ba, 4], [0x9da3a5, 3], [0xc6c9c7, 2], [0x8d7d6e, 1]];
export const TECHOS = {
  capital: { chapa: 0.05, pretil: 0.85, empinado: 0.26, alero: 0.25, colores: GALVANIZADA, cenefa: 0x514d49 },
  conurbano: { chapa: 0.3, pretil: 0.4, empinado: 0.28, alero: 0.35, colores: GALVANIZADA, cenefa: 0x5a4636 },
  pampeano: { chapa: 0.65, pretil: 0.68, empinado: 0.3, alero: 0.35, colores: GALVANIZADA, cenefa: 0x5a4a3c },
  costa: { chapa: 0.3, pretil: 0.25, empinado: 0.4, alero: 0.4, colores: [[0x5b5f63, 2], [0x9da3a5, 3], [0x7a3424, 1]], cenefa: 0x5b3a2e },
  cordoba: { chapa: 0.08, pretil: 0.6, empinado: 0.28, alero: 0.35, colores: GALVANIZADA, cenefa: 0x5a4636 },
  rosario: { chapa: 0.25, pretil: 0.7, empinado: 0.28, alero: 0.3, colores: GALVANIZADA, cenefa: 0x514d49 },
  litoral: { chapa: 0.5, pretil: 0.45, empinado: 0.3, alero: 0.45, colores: GALVANIZADA, cenefa: 0x5a4636 },
  cuyo: { chapa: 0.05, pretil: 0.6, empinado: 0.25, alero: 0.4, colores: GALVANIZADA, cenefa: 0x5a4636 },
  noa: { chapa: 0.4, pretil: 0.5, empinado: 0.26, alero: 0.35, colores: GALVANIZADA, cenefa: 0x5c3a22 },
  riojano: { chapa: 0.12, pretil: 0.8, empinado: 0.22, alero: 0.35, colores: GALVANIZADA, cenefa: 0x5a4636 },
  calchaqui: { chapa: 0.3, pretil: 0.7, empinado: 0.22, alero: 0.35, colores: [[0xa9a59c, 3], [0x8d7d6e, 3], [0xc6c9c7, 1]], cenefa: 0x6b4a2e },
  gales: { chapa: 0.75, pretil: 0.25, empinado: 0.5, alero: 0.3, colores: [[0x9da3a5, 4], [0x7a4236, 3], [0x4d6b57, 2], [0x5b5f63, 2]], cenefa: 0xe9e6de },
  quebrada: { chapa: 0.35, pretil: 0.75, empinado: 0.18, alero: 0.3, colores: [[0xa9a59c, 3], [0x8d7d6e, 3], [0xc6c9c7, 1]], cenefa: 0x6b4a2e },
  nea: { chapa: 0.74, pretil: 0.22, empinado: 0.36, alero: 0.65, colores: [...GALVANIZADA, [0x8a4634, 2], [0x4d6b57, 1]], cenefa: 0xe8e2d4 },
  misiones: { chapa: 0.85, pretil: 0.1, empinado: 0.42, alero: 0.7, colores: [[0xaab0b1, 4], [0x8b5a44, 3], [0x8a4634, 2], [0x4d6b57, 1]], cenefa: 0xd9d2c2 },
  valle: { chapa: 0.6, pretil: 0.2, empinado: 0.34, alero: 0.45, colores: [[0xaab0b1, 4], [0x7c8084, 2], [0x7a4236, 1], [0x48604f, 1]], cenefa: 0x5a4636 },
  patagonia: { chapa: 0.75, pretil: 0.05, empinado: 0.52, alero: 0.35, colores: [[0x8a463b, 3], [0x3f6b4c, 3], [0x3c5a85, 2], [0x9da3a5, 4], [0x5b5f63, 2]], cenefa: 0xe9e6de },
  fueguino: { chapa: 0.85, pretil: 0.02, empinado: 0.68, alero: 0.4, colores: [[0x8a463b, 3], [0x3f6b4c, 3], [0x3c5a85, 2], [0x6d7276, 4], [0x3d4043, 2]], cenefa: 0xefece4 },
  andino: { chapa: 0.8, pretil: 0, empinado: 0.78, alero: 0.6, colores: [[0x3f4a3f, 3], [0x2f4436, 3], [0x3d3f42, 4], [0x6b2f26, 2]], cenefa: 0x4a3222 },
};

const lados = (v) => v.map(([a, b], k) => Math.hypot(v[(k + 1) % v.length][0] - a, v[(k + 1) % v.length][1] - b));

/**
 * Techo de una casa baja, o null si no toca (edificio, galpón, iglesia, escuela, estación, local de marca,
 * barrio cerrado, bóveda o diente de sierra medidos): sigue lo de siempre. Si no:
 * { chapa: bool, pitch (0 a 3), media (a un agua), rise (m), alero (m), color (hex o null: el medido), cenefa }.
 * censo: fila de techoAt o null. chalet: la casa ya va de teja a dos aguas (regional.js).
 */
export function techoPara({ censo, look, seed, house, area, chalet }) {
  const E = look && TECHOS[look.style];
  if (!E || house.h > 8 || house.box || house.canopy || house.church || house.school || house.station || house.gated || house.shop >= 0) return null;
  if ((house.zone === "industrial" && area > 300) || area > 490 || area < 12) return null;
  const v = house.vertices,
    n = v.length,
    info = house.roof,
    clase = info ? info[3] : 0,
    medido = !!info && info[0] >= 0 && clase !== 5,
    caida = medido ? info[4] : 0;
  if (clase === 4 || caida >= 4) return null;
  // Rojizo en la foto: teja o chapa pintada u oxidada.
  const rojizo = medido && info[0] > 0.3 && info[0] > info[2] * 1.35;
  // Casi todos los departamentos tienen losa o membrana: la chapa del censo es de las casas.
  const p = censo ? Math.min(0.97, censo.chapa / Math.max(0.15, 1 - censo.depto)) : E.chapa,
    otras = censo ? censo.cubierta + censo.losa : 1 - E.chapa;
  let c;
  if (chalet) c = look.style === "andino" || look.style === "fueguino" ? 1 : 0;
  else if (!medido) c = p;
  else if (caida && !rojizo) c = 1; // gris y con dos faldones: chapa
  else if (rojizo) c = (p * 0.25) / (p * 0.25 + otras * 0.45 + 1e-6);
  // Pareja y gris: la chapa de poca caída casi no muestra diferencia entre faldones.
  else c = (p * 0.7) / (p * 0.7 + otras * 0.95 + 1e-6);
  const chapa = unit(seed, 131) < c;
  if (!chapa) return null;
  const L = lados(v);
  const largo = Math.max(...L);
  // Un bloque largo son varias casas pegadas (cuadra.js `lotes`): cada una con su pretil.
  const bloque = largo > 20 || area > 330;
  const pretil = !caida && !chalet && (bloque || unit(seed, 132) < E.pretil);
  // Del color medido queda el tono; sin medir, los de la región.
  let color = null;
  if (!medido) {
    let x = unit(seed, 133) * E.colores.reduce((s, [, w]) => s + w, 0);
    for (const [hex, w] of E.colores) {
      color = hex;
      if ((x -= w) < 0) break;
    }
  }
  const out = { chapa: true, pitch: 0, media: false, rise: 0, alero: E.alero, color, cenefa: E.cenefa };
  if (pretil) return out;
  if (n === 4) {
    out.pitch = caida || (unit(seed, 134) < 0.82 ? 1 : unit(seed, 135) < 0.5 ? 2 : 3);
    const largoAB = L[0] >= L[1],
      luz = (out.pitch === 2) === largoAB ? L[0] : L[1];
    out.rise = Math.min(2.9, (luz / 2) * E.empinado);
  } else {
    out.media = true;
    out.rise = Math.min(1.5, 0.12 * Math.max(...L));
  }
  return out;
}

/**
 * De qué se dibuja un techo: "teja", "chapa" o "losa". Un faldón que no es de teja es de chapa, lo haya decidido `techoPara` o no: los
 * locales, las iglesias y las casas de tres pisos de Esquel o Comodoro quedaban con un plano rojo sin ondas.
 */
export const cubiertaDe = ({ tc, pitch, teja, industrial, metal }) => (pitch >= 1 && pitch <= 3 && teja && !industrial && !metal ? "teja" : tc || pitch >= 1 ? "chapa" : "losa");

/** Color [r, g, b] sRGB de 0 a 1 de una chapa medida: la foto trae el sol y el óxido; se apaga la saturación. */
export function chapaMedida(r, g, b) {
  const l = 0.3 * r + 0.59 * g + 0.11 * b,
    max = Math.max(r, g, b),
    sat = max ? (max - Math.min(r, g, b)) / max : 0,
    k = sat > 0.22 ? 0.85 : 0.35, // pintada: guarda el tono; galvanizada: casi gris
    piso = Math.max(0, 0.3 - l) * 0.6; // sombra de la foto
  return [r, g, b].map((x) => Math.min(0.8, l + (x - l) * k + piso));
}

/**
 * Techo a dos o a cuatro aguas con alero, sobre las cuatro puntas de arriba de las paredes. a-b es paralela
 * a la cumbrera u-w. El faldón entero baja hasta el alero (antes el alero era una tapa plana en cada pared).
 * add(caras, color): de a cuatro o tres puntas. Dos aguas: 8 caras; cuatro aguas: 8.
 */
export function faldones(add, [a, b, c, d], u, w, top, alero, techo, cenefa, cuatro) {
  const ancho = Math.hypot(a[0] - d[0], a[2] - d[2]) || 1,
    largo = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1,
    ex = (a[0] - d[0]) / ancho,
    ez = (a[2] - d[2]) / ancho,
    lx = (b[0] - a[0]) / largo,
    lz = (b[2] - a[2]) / largo,
    baja = ((u[1] - top) / (ancho / 2)) * alero,
    P = (p, s, t) => [p[0] + ex * alero * s + lx * alero * t, top - baja + 0.05, p[2] + ez * alero * s + lz * alero * t],
    A = P(a, 1, -1),
    B = P(b, 1, 1),
    C = P(c, -1, 1),
    D = P(d, -1, -1),
    k = cuatro ? 0 : alero,
    U = [u[0] - lx * k, u[1] + 0.05, u[2] - lz * k],
    W = [w[0] + lx * k, w[1] + 0.05, w[2] + lz * k],
    bajo = (p) => [p[0], p[1] - 0.16, p[2]];
  add([A, B, W, U], techo);
  add([C, D, U, W], techo);
  if (cuatro) {
    add([D, A, U], techo);
    add([B, C, W], techo);
    for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) add([bajo(p), bajo(q), q, p], cenefa);
  } else for (const [p, q] of [[A, B], [C, D], [A, U], [U, D], [B, W], [W, C]]) add([bajo(p), bajo(q), q, p], cenefa);
}

/**
 * Techo a un agua sobre cualquier planta: sube `rise` del frente al fondo. tris: índices de earcut; (fx, fz): hacia
 * dónde mira el frente. Cierra cada pared hasta el faldón.
 */
export function mediaAgua(add, v, tris, top, fx, fz, rise, techo, pared) {
  const s = v.map(([x, z]) => -(x * fx + z * fz)),
    lo = Math.min(...s),
    span = Math.max(...s) - lo || 1,
    y = s.map((t) => top + 0.04 + (rise * (t - lo)) / span);
  for (let i = 0; i < tris.length; i += 3) add([tris[i], tris[i + 1], tris[i + 2]].map((k) => [v[k][0], y[k], v[k][1]]), techo);
  for (let k = 0; k < v.length; k++) {
    const q = (k + 1) % v.length;
    if (y[k] - top < 0.06 && y[q] - top < 0.06) continue;
    add([[v[k][0], top, v[k][1]], [v[q][0], top, v[q][1]], [v[q][0], y[q], v[q][1]], [v[k][0], y[k], v[k][1]]], pared);
  }
}
