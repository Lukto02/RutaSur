// Azoteas: lo que se ve de un techo plano desde un puente, una barranca, el mapa o la cámara de atrás. Dos cosas:
// - `losaColor` marca el color del techo (es un float, como la chapa y la marca de uso) y LOSA_GLSL dibuja en el sombreador de `solid` la membrana en
//   rollos, la baldosa de azotea o la membrana pintada, con charcos secos, remiendos y verdín. Sin mallas ni texturas nuevas.
// - `sobreTecho` pone lo que asoma por encima del pretil: caños con sombrerete, antenas, parabólicas, claraboyas, termotanques solares, aires,
//   lavaderos. Sólo números y caras: azoteas.test.js.
import { pick } from "./regional.js";

/** Corre un color hacia el gris de su mismo brillo, lo justo para que el canal más bajo llegue a `piso` veces el más alto (lineal). */
export function apagar(c, piso) {
  const max = Math.max(c.r, c.g, c.b),
    min = Math.min(c.r, c.g, c.b);
  if (min >= piso * max) return c;
  const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11,
    k = (piso * max - min) / ((1 - piso) * l + piso * max - min);
  for (const q of ["r", "g", "b"]) c[q] += (l - c[q]) * k;
  return c;
}
const PASOS = 64;
/** Índice (0 a 63) del rumbo de los rollos: el del lado más largo de la planta, en un cuarto de vuelta. */
export function rumboDe(v) {
  let best = 0, ang = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k], [c, d] = v[(k + 1) % v.length], L = Math.hypot(c - a, d - b);
    if (L > best) (best = L), (ang = Math.atan2(d - b, c - a));
  }
  const q = Math.PI / 2;
  return Math.round((((ang % q) + q) % q) / q * PASOS) % PASOS;
}
/** Marca de techo plano para el verde del color: 4 es chapa (regional-piezas.js); de 8 en adelante, losa con su rumbo. */
export const marcaLosa = (rumbo) => 4 * (2 + rumbo);
/** Color (T.Color lineal, no se toca) de un techo plano con su marca. */
export function losaColor(color, v) {
  // Una losa no lleva la pintura de la chapa: sin medir, el rojo o el azul de los techos de la región (regional.js) caía en un techo plano y en
  // Esquel era un plano rojo puro. La membrana roja y la baldosa llegan a .7.
  const c = apagar(color.clone(), 0.3);
  c.g += marcaLosa(rumboDe(v));
  return c;
}
// Va adentro de tejaFragment (regional-piezas.js): chapaK - 2 es el rumbo; dist, la distancia; wallPlaster, wallUso y wallClima vienen de walls.js.
export const LOSA_GLSL = `
  float ang = (chapaK - 2.) * ${(Math.PI / 2 / PASOS).toFixed(9)}, ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(ca * tejaPos.x + sa * tejaPos.z, ca * tejaPos.z - sa * tejaPos.x);
  vec3 ojo = cameraPosition - tejaPos;
  float dist = length(ojo), px = dist * .0013 / max(.06, abs(ojo.y) / dist); // metros por píxel, a lo largo de la mirada
  float edad = .35, tipo = .3, verdin = .3;
  #ifdef WALL_USO
  if (wallUso.x >= 0.) edad = wallUso.x;
  tipo = fract(wallUso.y * 7.3 + .07);
  verdin = wallClima.x;
  vec2 corr = vec2(wallUso.y * 41., wallUso.y * 23.);
  float n1 = texture2D(wallPlaster, (q + corr) / 13.).r * 2. - 1., n2 = texture2D(wallPlaster, (q - corr) / 3.7).r * 2. - 1.;
  #else
  float n1 = 0., n2 = 0.;
  #endif
  vec3 c = diffuseColor.rgb;
  float gris = dot(c, vec3(.3, .55, .15));
  c = mix(c, vec3(gris * 1.05 + .015), .16 + .3 * edad); // el sol le come el color: el rojo de una membrana dura un verano
  if (tipo < .45) {
    // Membrana asfáltica con aluminio: rollos de 1 m con el solape quemado, y el negro donde se gastó.
    c = mix(c, vec3(gris * .7 + .1), .35);
    float rollo = floor(q.x), h = fract(sin(rollo * 12.9898 + tipo * 91.) * 43758.5453), largo = q.y / 10. + h;
    float cerca = 1. - smoothstep(.12, .5, px), linea = max(smoothstep(.07, .02, fract(q.x)), smoothstep(.007, .002, fract(largo)));
    c *= 1. + mix(0., .13, cerca) * (h - .5) + .05 * (fract(h * 17. + floor(largo) * .37) - .5);
    c *= 1. - .45 * linea * cerca;
    c = mix(c, vec3(.055, .055, .06), clamp((n2 * 3.2 + n1 * 2. - 1.5 + edad) * .8, 0., .7) * edad);
  } else if (tipo < .72) {
    // Baldosa de azotea de 20 cm, con las juntas de dilatación tomadas con brea.
    vec2 b = fract(q * 5.), P = abs(fract(q / 3.2) - .5) * 3.2;
    float cerca = 1. - smoothstep(.02, .08, px), t = fract(sin(dot(floor(q * 5.), vec2(12.9898, 78.233))) * 43758.5453);
    c *= mix(1., (.93 + .14 * t) * (1. - .3 * max(step(b.x, .07), step(b.y, .07))), cerca);
    c = mix(c, vec3(.07), .75 * smoothstep(1.55, 1.58, max(P.x, P.y)) * (1. - smoothstep(.1, .35, px)));
  } else {
    // Membrana pintada o carpeta: pasadas de rodillo y remiendos de otro tono.
    vec2 m = q / vec2(3.9, 5.3) + tipo * 9., im = floor(m), e = abs(fract(m) - .5);
    float r = fract(sin(dot(im, vec2(39.35, 11.13))) * 24634.63);
    c *= 1. + .06 * (fract(sin(floor(q.x / .23) * 7.7) * 311.) - .5) * (1. - smoothstep(.05, .2, px));
    if (r < .25 + .35 * edad) c = mix(c, r < .15 ? vec3(gris * .6 + .16) : c * .78, step(max(e.x - .12 - .3 * fract(r * 9.), e.y - .1 - .3 * fract(r * 23.)), 0.) * .7);
  }
  // Charcos secos: el barro del medio y la orla clara; hollín y tierra en general; verdín donde llueve.
  float charco = n1 * 1.9 + n2 * .35;
  c *= 1. - (.1 + .22 * edad) * smoothstep(.1, .75, charco);
  c = mix(c, c * 1.12 + .02, .6 * smoothstep(.16, .0, abs(charco - .12)));
  c *= 1. + .16 * n2 * (1. - smoothstep(.3, 1.2, px)) + .12 * n1;
  c = mix(c, vec3(.075, .09, .045) + c * .35, verdin * edad * .8 * smoothstep(.35, 1., charco - n2 * .5));
  diffuseColor.rgb = max(c, vec3(.012));`;

const HIERRO = 0x55595b, GALVA = 0xb4b8b8, BLANCO = 0xe4e3de;
const dentro = (v, x, z) => {
  let c = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) c = !c;
  return c;
};
/** Caja de lados 2·hu × 2·hw × alto apoyada en y, con ejes (ux, uz) y su perpendicular. Sin la cara de abajo. */
export function caja(add, x, y, z, ux, uz, hu, hw, alto, color, tapa = color) {
  const P = (s, t, h) => [x + ux * s * hu - uz * t * hw, y + h, z + uz * s * hu + ux * t * hw], Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) {
    const [a, b] = Q[k], [c, d] = Q[(k + 1) % 4];
    add([P(a, b, 0), P(c, d, 0), P(c, d, alto), P(a, b, alto)], color);
  }
  add(Q.map(([a, b]) => P(a, b, alto)), tapa);
}
// Caño de tres caras de a a b.
function cano(add, a, b, r, color) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1;
  let u = Math.abs(d[1]) > 0.8 * L ? [1, 0, 0] : [-d[2] / L, 0, d[0] / L];
  const m = Math.hypot(...u) || 1;
  u = u.map((q) => q / m);
  const w = [(d[1] * u[2] - d[2] * u[1]) / L, (d[2] * u[0] - d[0] * u[2]) / L, (d[0] * u[1] - d[1] * u[0]) / L];
  const O = [0, 1, 2].map((k) => { const t = (k * 2 * Math.PI) / 3; return u.map((q, i) => r * (q * Math.cos(t) + w[i] * Math.sin(t))); });
  for (let k = 0; k < 3; k++) {
    const p = O[k], q = O[(k + 1) % 3], S = (e, o) => [e[0] + o[0], e[1] + o[1], e[2] + o[2]];
    add([S(a, p), S(a, q), S(b, q), S(b, p)], color);
  }
}
/** Caño de ventilación o de calefactor con su sombrerete. */
export function sombrerete(add, x, y, z, alto, r, color = GALVA) {
  cano(add, [x, y, z], [x, y + alto, z], r, color);
  const R = r * 2.1, y1 = y + alto + 0.05;
  for (let k = 0; k < 4; k++) {
    const p = (j) => [x + R * Math.cos((j * Math.PI) / 2), y1, z + R * Math.sin((j * Math.PI) / 2)];
    add([p(k), p(k + 1), [x, y1 + R * 0.7, z]], color);
  }
}
/** Antena de televisión: caño de 2 a 4 m con los elementos en una vara apuntando a (ux, uz). */
export function antena(add, x, y, z, ux, uz, alto) {
  cano(add, [x, y, z], [x, y + alto, z], 0.022, HIERRO);
  const h = y + alto - 0.12;
  cano(add, [x - ux * 0.75, h, z - uz * 0.75], [x + ux * 0.75, h, z + uz * 0.75], 0.016, GALVA);
  for (let k = 0; k < 6; k++) {
    const t = -0.7 + k * 0.28, m = 0.42 - k * 0.035, cx = x + ux * t, cz = z + uz * t;
    add([[cx - uz * m, h - 0.012, cz + ux * m], [cx + uz * m, h - 0.012, cz - ux * m], [cx + uz * m, h + 0.012, cz - ux * m], [cx - uz * m, h + 0.012, cz + ux * m]], GALVA);
  }
}
/** Parabólica de 60 cm mirando al norte y arriba (el satélite, desde acá, siempre está de ese lado). Norte: -z. */
export function parabolica(add, x, y, z) {
  const c = [x, y + 0.55, z], n = [0.25, 0.68, -0.69], u = [0.94, 0, 0.34], w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  cano(add, [x, y, z], [x, y + 0.5, z], 0.025, HIERRO);
  const p = (k) => { const a = (k * Math.PI) / 4; return [0, 1, 2].map((i) => c[i] + 0.32 * (u[i] * Math.cos(a) + w[i] * Math.sin(a)) + n[i] * 0.09); };
  for (let k = 0; k < 8; k++) add([p(k), p(k + 1), c], k % 2 ? 0xc6c7c5 : 0xcfd0ce);
  cano(add, p(6), [0, 1, 2].map((i) => c[i] + n[i] * 0.42), 0.012, HIERRO);
}
/** Unidad exterior de aire: caja con la rejilla redonda del ventilador. */
export function aire(add, x, y, z, ux, uz) {
  caja(add, x, y + 0.08, z, ux, uz, 0.42, 0.16, 0.58, BLANCO, 0xcfcec8);
  const cx = x - uz * 0.165, cz = z + ux * 0.165, p = (k) => [cx + ux * (0.08 + 0.23 * Math.cos((k * Math.PI) / 3)), y + 0.37 + 0.23 * Math.sin((k * Math.PI) / 3), cz + uz * (0.08 + 0.23 * Math.cos((k * Math.PI) / 3))];
  add([p(0), p(1), p(2), p(3)], 0x3b4042), add([p(3), p(4), p(5), p(0)], 0x3b4042);
}
/** Claraboya de casa chorizo: marco de hierro a dos aguas con vidrio. */
function claraboya(add, x, y, z, ux, uz, L) {
  const P = (s, t, h) => [x + ux * s - uz * t, y + h, z + uz * s + ux * t], B = 0.75, H = 0.95;
  caja(add, x, y, z, ux, uz, L, B, 0.35, 0xb9b2a5);
  for (const t of [-1, 1]) {
    add([P(-L, t * B, 0.35), P(L, t * B, 0.35), P(L, 0, H), P(-L, 0, H)], 0x7f979c);
    for (let k = 0; k <= 4; k++) { const s = -L + (k * L) / 2; add([P(s - 0.025, t * (B + 0.01), 0.36), P(s + 0.025, t * (B + 0.01), 0.36), P(s + 0.025, 0, H + 0.02), P(s - 0.025, 0, H + 0.02)], 0x4c4a45); }
  }
  for (const s of [-L, L]) add([P(s, -B, 0.35), P(s, B, 0.35), P(s, 0, H)], 0x6d8287);
}
/** Termotanque solar: tubos inclinados al norte y el tanque arriba. */
function solar(add, x, y, z) {
  const P = (s, t, h) => [x + s, y + h, z + t];
  for (let k = 0; k < 7; k++) { const s = -0.78 + k * 0.26; add([P(s - 0.07, -0.75, 0.2), P(s + 0.07, -0.75, 0.2), P(s + 0.07, 0.55, 1.15), P(s - 0.07, 0.55, 1.15)], 0x1d2433); }
  for (const s of [-0.95, 0.95]) cano(add, P(s, 0.6, 0), P(s, 0.6, 1.1), 0.025, GALVA), cano(add, P(s, -0.75, 0.15), P(s, 0.6, 1.1), 0.02, GALVA);
  const R = 0.23, q = (s, k) => P(s, 0.68 + R * Math.cos((k * Math.PI) / 3), 1.28 + R * Math.sin((k * Math.PI) / 3));
  for (let k = 0; k < 6; k++) add([q(-1, k), q(1, k), q(1, k + 1), q(-1, k + 1)], 0xd6d8d8);
  for (const s of [-1, 1]) add([q(s, 0), q(s, 1), q(s, 2), q(s, 3)], 0xa9acac), add([q(s, 3), q(s, 4), q(s, 5), q(s, 0)], 0xa9acac);
}
// Con cuántas de cada cien casas de losa lo tienen: [claraboya, termotanque solar, columnas con hierros en espera].
const LUGAR = { capital: [26, 4, 2], rosario: [24, 4, 3], litoral: [12, 6, 6], pampeano: [8, 6, 3], conurbano: [4, 5, 13], cordoba: [5, 14, 6], cuyo: [3, 22, 6], riojano: [2, 24, 8], noa: [5, 24, 12], quebrada: [0, 26, 14], calchaqui: [0, 22, 8], nea: [2, 10, 8], costa: [3, 9, 3] };

/**
 * Lo que hay arriba de un techo plano, en caras: add(caras, color). v: planta; y: la losa; pisos; estilo: el regional; frente: { a, b, c, d, ox, oz }
 * de la pared a la calle o null. `ocupados`: [x, z, radio] del tanque y la sala de máquinas. Todo sale de la semilla.
 */
export function sobreTecho(add, { v, x, z, y, area, pisos, seed, estilo, frente, ocupados = [] }) {
  if (area < 24) return 0;
  const r = (salt, n) => pick(seed, salt, n), puestos = [...ocupados];
  let ux = 1, uz = 0, best = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k], [c, d] = v[(k + 1) % v.length], L = Math.hypot(c - a, d - b);
    if (L > best) (best = L), (ux = (c - a) / L), (uz = (d - b) / L);
  }
  // Un lugar libre: hacia un vértice, entre el medio y el borde, sin encimar con lo que ya está.
  const lugar = (salt, sep) => {
    for (let q = 0; q < 5; q++) {
      const e = v[r(salt + q * 3, v.length)], t = 0.15 + 0.62 * (r(salt + q * 3 + 1, 100) / 100), w = v[(v.indexOf(e) + 1) % v.length], s = r(salt + q * 3 + 2, 100) / 250,
        px = x + (e[0] + (w[0] - e[0]) * s - x) * t, pz = z + (e[1] + (w[1] - e[1]) * s - z) * t;
      if (puestos.some(([a, b, m]) => Math.hypot(a - px, b - pz) < m + sep)) continue;
      if (![[sep, 0], [-sep, 0], [0, sep], [0, -sep]].every(([a, b]) => dentro(v, px + a, pz + b))) continue;
      puestos.push([px, pz, sep]);
      return [px, pz];
    }
    return null;
  };
  const poner = (salt, sep, f) => { const p = lugar(salt, sep); if (p) f(...p); };
  const L = LUGAR[estilo] || [4, 7, 5];
  if (pisos >= 4) {
    // Edificio: ventilaciones de baños en hilera, aires, antena colectiva y el lavadero.
    poner(301, 1.5, (a, b) => caja(add, a, y, b, ux, uz, 1.5, 1.1, 2.3, 0xc9c4b8, 0x8f8b82));
    for (let k = 0; k < Math.min(6, 2 + Math.floor(area / 90)); k++) poner(320 + k * 17, 0.35, (a, b) => (caja(add, a, y, b, ux, uz, 0.3, 0.22, 1.15, 0xc6c1b5), sombrerete(add, a, y + 1.15, b, 0.35, 0.09)));
    for (let k = 0; k < 1 + r(302, 4); k++) poner(440 + k * 17, 0.6, (a, b) => aire(add, a, y, b, ux, uz));
    if (r(303, 10) < 6) poner(520, 0.4, (a, b) => antena(add, a, y, b, ux, uz, 3.4));
    if (r(304, 10) < 5) poner(540, 0.5, (a, b) => parabolica(add, a, y, b));
  } else {
    // Casa: uno o dos caños de calefactor o cocina, antena, y lo propio del lugar.
    for (let k = 0; k < 1 + r(305, 3); k++) poner(560 + k * 17, 0.3, (a, b) => sombrerete(add, a, y, b, 0.8 + 0.25 * r(306 + k, 4), 0.07 + 0.02 * r(307, 2), r(308 + k, 4) ? GALVA : 0x7c7f7e));
    if (r(309, 100) < 26) poner(620, 0.5, (a, b) => antena(add, a, y, b, ux, uz, 2.3 + 0.4 * r(310, 4)));
    if (r(311, 100) < 16) poner(640, 0.6, (a, b) => aire(add, a, y, b, ux, uz));
    if (r(312, 100) < L[0] && area > 70) poner(660, 1.7, (a, b) => claraboya(add, a, y, b, ux, uz, 1.5));
    if (r(313, 100) < L[1] && area > 40) poner(680, 1.2, (a, b) => solar(add, a, y, b));
    // El segundo piso que no llegó: columnas cortas con los hierros en espera, en las puntas.
    if (r(314, 100) < L[2] && pisos <= 2) for (const [a, b] of v.length <= 6 ? v : []) {
      const px = a + (x - a) * 0.06, pz = b + (z - b) * 0.06;
      caja(add, px, y, pz, ux, uz, 0.12, 0.12, 0.95, 0xa7a39a);
      for (const [s, t] of [[-0.07, -0.07], [0.07, -0.07], [0.07, 0.07], [-0.07, 0.07]]) cano(add, [px + s, y + 0.95, pz + t], [px + s * 1.5, y + 1.6, pz + t * 1.5], 0.008, 0x6b4632);
    }
  }
  // La parabólica, casi siempre sobre el pretil del frente o en la punta de la medianera.
  if (frente && pisos <= 3 && r(315, 100) < 34) {
    const t = r(316, 2) ? 0.12 : 0.86;
    parabolica(add, frente.a + (frente.c - frente.a) * t - frente.ox * 0.32, y + 0.45, frente.b + (frente.d - frente.b) * t - frente.oz * 0.32);
  }
  return puestos.length - ocupados.length;
}

/** Conductos de ventilación de una medianera: caños de chapa que suben por la pared y asoman sobre la terraza. */
export function conductos(add, { a, b, c, d, len, ox, oz, y0, y1, seed }) {
  const n = Math.min(3, Math.floor(len / 6));
  for (let k = 0; k < n; k++) {
    if (pick(seed + k, 317, 10) >= 6) continue;
    const t = (k + 0.25 + 0.5 * (pick(seed + k, 318, 100) / 100)) / n, x = a + (c - a) * t + ox * 0.13, z = b + (d - b) * t + oz * 0.13;
    sombrerete(add, x, y0, z, y1 - y0 + 1.7, 0.1, pick(seed + k, 319, 3) ? GALVA : 0x8f8a82);
  }
}
