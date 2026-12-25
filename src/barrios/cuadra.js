// Cómo se arma la planta baja y el frente de una cuadra (suburb.js, Neighborhood.build): lotes de un bloque
// largo, a qué altura apoya cada tramo sobre la vereda en pendiente, qué local le toca a cada vidriera, colores
// de los edificios en altura, ladrillo visto y pisos retirados. Sin three ni document: lo usan las pruebas
// (cuadra.test.js). Todo sale de la semilla de la casa (determinista).
import { paintKind, pick } from "./regional.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Altura del piso de cada tramo de un frente (n tramos iguales entre (a, b) y (c, d)), para que la puerta o la
 * vidriera arranque en la vereda y no en la altura del centro de la planta: en Bv. San Juan (Córdoba) quedaba un
 * zócalo de hormigón de hasta 2 m debajo de los locales. Va con la punta alta del tramo: con el promedio, la vereda
 * tapaba media ventana en diagonal. Baja hasta 6 pisos (arriba se completa con `rellenoPB`) y sube mientras quede el
 * alto de una puerta. Devuelve null si la vereda está a nivel (±12 cm) y el piso no pasa de `tope` (techoPB).
 */
export function pisadas(height, a, b, c, d, ox, oz, n, y, H, tope = TOPE_PB) {
  const at = (f) => height(a + (c - a) * f + ox * 0.4, b + (d - b) * f + oz * 0.4);
  const out = [];
  let level = true,
    prev = at(0);
  for (let j = 0; j < n; j++) {
    const next = at((j + 1) / n),
      g = clamp(Math.max(prev, next) - 0.05, y - 6 * H, Math.max(y, y + H - 2.4));
    if (Math.abs(g - y) > 0.12) level = false;
    out.push(g);
    prev = next;
  }
  return level && H <= tope ? null : out;
}

/** La pisada en la parte f (0 a 1) del frente. Por lugar y no por número de tramo: quien pega afiches o carteles parte la pared en otra cantidad que
 * el estilo del frente, y pedía un tramo que no existe (calcos con altura NaN en Gaiman). */
export const pisadaEn = (foot, f, y) => (foot?.length ? foot[Math.min(foot.length - 1, Math.max(0, Math.floor(f * foot.length)))] : y);

/**
 * Alto del dibujo de una planta baja que arranca en `lo`, con el piso de arriba en `upper` y pisos de H: el de un piso (hasta un 12 % más),
 * no lo que haya hasta arriba (las puertas salían de 4 o 5 m). Lo que sobra es pared, con pisos enteros si entran (`rellenoPB`).
 * Una casa de un piso medida en 5 m tampoco tiene la puerta y las ventanas un 50 % más altas: pasa de `tope` y lo de arriba es pretil (Córdoba).
 */
export const TOPE_PB = 4.2;
export const techoPB = (lo, upper, H, tope = TOPE_PB) => (upper - lo <= Math.min(H * 1.12, tope) ? upper : lo + Math.min(H, tope));
/** Lo que hay entre el dibujo de la planta baja y el piso de arriba: [[desde, hasta, conVentanas], ...]. */
export function rellenoPB(lo, upper, H, tope) {
  const t = techoPB(lo, upper, H, tope);
  if (t >= upper) return [];
  const q = H > 2.2 && H < 5 ? Math.floor((upper - t + 0.05) / H) : 0,
    m = Math.min(upper, upper - q * H),
    out = m - t > 0.02 ? [[t, m, false]] : [];
  for (let i = q; i > 0; i--) out.push([Math.max(t, upper - i * H), upper - (i - 1) * H, true]);
  return out;
}

/** Cuántos pisos de más entran debajo de la planta baja del lado bajo de una barranca: `falta` m hasta el suelo, pisos de `alto` m. */
export const pisosBajos = (falta, alto) => (alto > 2.2 && alto < 5 ? clamp(Math.floor((falta + 0.6) / alto), 0, 6) : 0);

/**
 * Frentes de un bloque largo y bajo: GBA y Overture juntan en una sola planta las casas pegadas entre
 * medianeras, y 40 m de cuadra salían como una casa sola, del mismo color y con el pretil parejo. Lotes de
 * unos 8,66 m (10 varas) con algo de variación. Devuelve [[f0, f1], ...] o null si es un solo frente.
 */
export function lotes(len, seed) {
  if (len < 14.5) return null;
  const n = Math.max(2, Math.round(len / 8.66)),
    cuts = [0];
  for (let i = 1; i < n; i++) cuts.push((i + (pick(seed + i, 201, 100) / 100 - 0.5) * 0.3) / n);
  cuts.push(1);
  return cuts.slice(1).map((f, i) => [cuts[i], f]);
}

// Medios módulos (5,5 m) de planta baja en el atlas de suburb.js: franja + mitad / 2. tono: se tiñe con el color
// de la casa; toldo: puede llevar toldo; cartel: el cartel se elige aparte (franja CARTELES, 16 carteles).
export const LOCALES = [
  { t: 10, toldo: true, cartel: true }, // vidriera de tres paños con zócalo de granito
  { t: 10.5, toldo: true, cartel: true }, // vidriera empapelada con ofertas
  { t: 11, toldo: true, cartel: true }, // persiana metálica gris
  { t: 11.5, cartel: true }, // persiana pintada con un grafiti
  { t: 15, cartel: true }, // vidrio de piso a techo, fondo claro
  { t: 15.5, toldo: true, cartel: true }, // bar o panadería: marcos de madera y puerta abierta
  { t: 16 }, // hall de edificio: revestimiento oscuro, puerta de vidrio
  { t: 16.5 }, // cochera de edificio
  { t: 17, tono: true, cartel: true }, // casa vieja con local: dos aberturas altas
  { t: 17.5, tono: true, cartel: true }, // kiosco: ventana chica con reja y puerta
  { t: 18, tono: true }, // planta baja de departamento: ventana con persiana y reja
  { t: 18.5, toldo: true, cartel: true }, // persiana a medio levantar
];
const HALL = 6,
  COCHERA = 7,
  VENTANA = 10;
export const CARTELES = 19; // franja con 4 × 4 carteles

/**
 * Qué va en cada medio módulo de la planta baja (n tramos): índices de LOCALES. Un edificio de 4 pisos o más
 * tiene siempre un hall y, si entra, casi siempre una cochera; sin locales, el resto son ventanas de la planta
 * baja. Antes abajo de una torre sin locales salía el frente de una casa chorizo de ladrillo (Palermo).
 */
export function plantaBaja(n, seed, floors, shops) {
  const out = [];
  // Sin repetir al vecino: en una cuadra real no hay dos vidrieras iguales seguidas.
  const bag = floors >= 4 ? [0, 1, 2, 3, 4, 5, 11, 0, 4, 2] : [0, 1, 2, 3, 4, 5, 8, 9, 11, 8, 2];
  for (let j = 0; j < n; j++) {
    let q = shops ? bag[pick(seed + j * 37, 202, bag.length)] : VENTANA;
    for (let i = pick(seed + j, 203, bag.length); shops && q === out[j - 1]; i++) q = bag[i % bag.length];
    out.push(q);
  }
  if (floors >= 4) {
    const hall = pick(seed, 204, n);
    out[hall] = HALL;
    if (n > 1 && pick(seed, 205, 10) < (shops ? 3 : 8)) out[(hall + 1) % n] = COCHERA;
  }
  return out;
}

// Edificios en altura: revoque, símil piedra y hormigón. El color de las casas (coral, celeste, mostaza) en una
// torre de diez pisos con balcones del mismo color no se parecía a ninguna foto de Rosario, Córdoba o Palermo.
const TORRES = [
  0xe6e0d4, 0xe6e0d4, 0xd8d0c0, 0xcfc6b5, 0xc3bdb2, 0xb5b0a7, 0xeeebe4, 0xd9cdb6, 0xc8b79c, 0xa9a59d, 0xd3c4b0, 0xbfae98,
];
export const colorTorre = (seed) => TORRES[pick(seed, 206, TORRES.length)];

// Parte de los frentes con ladrillo a la vista, [casas, edificios de 4 pisos o más], por estilo regional.
const LADRILLO = { quebrada: [0.02, 0.1], calchaqui: [0.02, 0.1], riojano: [0.16, 0.25], gales: [0.16, 0.25], cordoba: [0.2, 0.34], litoral: [0.18, 0.28], rosario: [0.08, 0.3], capital: [0.05, 0.2], cuyo: [0.18, 0.25], conurbano: [0.12, 0.25], patagonia: [0.05, 0.12], andino: [0, 0.05], noa: [0.05, 0.12] };
/** ¿Frente de ladrillo visto? Con el color medido en la foto decide el color; si no, la proporción del lugar. */
export function ladrilloVisto(style, seed, floors, paint) {
  if (paint) return paintKind(paint) === "ladrillo";
  return pick(seed, 207, 1000) < 1000 * (LADRILLO[style] || [0.09, 0.22])[floors >= 4 ? 1 : 0];
}

/**
 * Pisos de arriba retirados del frente (el código de edificación de casi todas las ciudades los pide): cuántos
 * pisos (0, 1 o 2) y la planta de esos pisos, o null. v: planta de cuatro lados; facing: qué paredes dan a la
 * calle (truthy). Cada una de ésas se corre 2,8 m hacia adentro.
 */
export function retiro(v, facing, floors, seed, style) {
  if (v.length !== 4 || floors < 6 || !facing.some(Boolean)) return null;
  if (pick(seed, 208, 100) >= (style === "capital" || style === "rosario" ? 60 : 40)) return null;
  const n = 4;
  let area = 0;
  for (let k = 0; k < n; k++) area += v[k][0] * v[(k + 1) % n][1] - v[k][1] * v[(k + 1) % n][0];
  const s = Math.sign(area) || 1;
  const line = v.map(([a, b], k) => {
    const [c, d] = v[(k + 1) % n],
      L = Math.hypot(c - a, d - b) || 1,
      r = facing[k] ? 2.8 : 0.02;
    // Hacia adentro: con área positiva en (x, z) la normal interior es (-dz, dx).
    return [a - (s * (d - b) * r) / L, b + (s * (c - a) * r) / L, (c - a) / L, (d - b) / L];
  });
  const out = [];
  for (let k = 0; k < n; k++) {
    const [x, z, ux, uz] = line[(k + n - 1) % n],
      [p, q, vx, vz] = line[k],
      det = ux * vz - uz * vx;
    if (Math.abs(det) < 0.3) return null;
    const t = ((p - x) * vz - (q - z) * vx) / det;
    out.push([x + ux * t, z + uz * t]);
  }
  let inner = 0;
  for (let k = 0; k < n; k++) {
    const [a, b] = out[k],
      [c, d] = out[(k + 1) % n];
    inner += a * d - b * c;
    if (Math.hypot(c - a, d - b) < 4.5) return null;
  }
  if (Math.sign(inner) !== s || inner / area < 0.45) return null;
  return { floors: floors >= 9 ? 2 : 1, v: out };
}

/** Los balcones de un frente: cada vano [desde, hasta] en metros, si la baranda es de material y cuánto salen (suburb.js los arma y calle-viva.js los llena). */
export function vanosDeBalcon(len, seed) {
  const rasgo = (salt, n) => (Math.imul(seed ^ (salt * 0x9e3779b9), 0x85ebca6b) >>> 7) % n; // el `trait` de suburb.js
  const spans = [];
  if (rasgo(12, 3) === 0) spans.push([0.6, len - 0.6]);
  else {
    const n = Math.max(1, Math.round(len / 4.2)),
      w = Math.min(2.8, (len / n) * 0.72);
    for (let i = 0; i < n; i++) {
      const m = ((i + 0.5) * len) / n;
      spans.push([m - w / 2, m + w / 2]);
    }
  }
  return { spans, masonry: rasgo(13, 2) === 0, deep: 0.9 + 0.15 * rasgo(14, 3) };
}
/** Piso y alto de una casa para que la ladera no la tape: hasta 1,2 m más arriba con frente a la calle, lo que haga falta sin él. */
export function enLadera(v, height, y, h, frente) {
  let hi = -Infinity,
    lo = Infinity;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length];
    for (const g of [height(a, b), height((a + c) / 2, (b + d) / 2)]) (hi = Math.max(hi, g)), (lo = Math.min(lo, g));
  }
  // Un pie del terraplén de una ruta en una punta no es la ladera de la casa: con más de 7 m de desnivel no se sigue.
  const tapa = Math.min(hi, lo + 7) - y,
    aire = Math.min(1, h * 0.3);
  if (!(tapa > aire)) return { y, h };
  const sube = Math.min(tapa - aire, frente ? 1.2 : 4);
  y += sube;
  const falta = tapa - sube - (h - 1.4);
  if (falta > 0) h += Math.ceil(falta / 3) * 3;
  return { y, h };
}
