// Barrios populares: villas, asentamientos y conjuntos del RENABAP (Registro Nacional de Barrios
// Populares, datos.gob.ar), con sus casas autoconstruidas y su calle. Agente "conurbano"; ver README,
// "Barrios populares".
//
// - Dónde: los polígonos del RENABAP partidos por tesela z11 en public/villa/ (survey/villa-datos.py),
//   con el tipo (villa, asentamiento, conjunto), la década en que empezó y las viviendas por hectárea.
// - Casas (villaHouses, al cargar la tesela): las plantas que caen adentro se parten en lotes angostos
//   (GBA junta en una mancha las casas pegadas de una manzana de villa) y cada lote tiene sus pisos,
//   sorteados según el tipo, la densidad y la edad del barrio, partiendo de la altura de GBA.
// - Armado (VillaParts + villaHouse, desde Neighborhood.build de suburb.js): ladrillo hueco cerámico a
//   la vista con la estructura de hormigón (vigas y columnas), revoque grueso a medias o pintado en la
//   planta baja; losa con hierros esperando el piso siguiente, tanque de agua, escaleras exteriores,
//   ropa tendida y techos de chapa con piedras encima.
// - Calle (villaStreet, desde Barrio.build de barrio.js): sin cordón, vereda de baldosa ni rejas de
//   jardín; postes de madera con la maraña de acometidas y, en los asentamientos, lotes con alambrado.
// Todo sale de semillas por posición: la misma tesela se arma igual en cualquier PC.
import { remember } from "../mapa/lru.js";
import * as T from "three";
import earcut from "earcut";
import { weathered } from "./walls.js";
import { marcar } from "./desgaste.js";
import { Anotador, Vidriera } from "./vidrios.js";
import { zapatillas } from "./basura.js";
import { caracol, parabolica, antena, tanqueTorre } from "./villa-piezas.js";

// ---------------------------------------------------------------- datos

const files = new Map();
function load(i11, j11) {
  const key = i11 + "-" + j11;
  // Con tope (lru.js): las teselas z11 de los últimos lugares, no las de todos los viajes.
  return remember(
    files,
    key,
    () =>
      fetch("/villa/" + key + ".json", { signal: AbortSignal.timeout(15000) })
        .then((r) => (r.ok ? r.json() : null))
        // Sin archivo: no hay barrios populares registrados en esa zona.
        .catch(() => null),
    8,
  );
}

export const KINDS = ["villa", "asentamiento", "conjunto"];

/** Punto adentro de un anillo [[x, z], ...] (par-impar). */
export function inRing(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i],
      [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Zonas de barrio popular de una tesela, con búsqueda por punto. */
export class Popular {
  constructor(zones) {
    this.zones = zones;
    for (const zone of zones) {
      const xs = zone.ring.map((p) => p[0]),
        zs = zone.ring.map((p) => p[1]);
      zone.box = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    }
  }
  /** La zona que contiene (x, z), o null. */
  at(x, z) {
    for (const zone of this.zones) {
      const b = zone.box;
      if (x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3] && inRing(zone.ring, x, z)) return zone;
    }
    return null;
  }
}

/**
 * Lee las filas de un archivo de public/villa/ ({ b: [[id, tipo, década, densidad, x, z, ...]] }) para
 * la tesela z14 (i, j). at(fi, fj) pasa coordenadas z14 fraccionarias al mundo. Devuelve un Popular
 * con los barrios que tocan la tesela (más un margen), o null si no hay ninguno.
 */
export function zonesFrom(data, i, j, at, margin = 0.05) {
  const i0 = (i >> 3) * 8,
    j0 = (j >> 3) * 8,
    k = 8 / 65536;
  const zones = [];
  for (const [id, kind, decade, density, ...xz] of data?.b || []) {
    let touches = false;
    const ring = [];
    for (let n = 0; n + 1 < xz.length; n += 2) {
      const fi = i0 + xz[n] * k,
        fj = j0 + xz[n + 1] * k;
      ring.push(at(fi, fj));
      touches ||= fi >= i - margin && fi <= i + 1 + margin && fj >= j - margin && fj <= j + 1 + margin;
    }
    // Un barrio más grande que la tesela no tiene vértices adentro: se mira también la caja.
    if (!touches) {
      const fis = [],
        fjs = [];
      for (let n = 0; n + 1 < xz.length; n += 2) fis.push(i0 + xz[n] * k), fjs.push(j0 + xz[n + 1] * k);
      touches = Math.min(...fis) < i + 1 && Math.max(...fis) > i && Math.min(...fjs) < j + 1 && Math.max(...fjs) > j;
    }
    if (touches && ring.length >= 3) zones.push({ id, kind: KINDS[kind] || "asentamiento", decade: decade * 10, density, ring });
  }
  return zones.length ? new Popular(zones) : null;
}

/** ¿La calle r va entera por adentro de un barrio popular, de los dos lados? */
export const enVilla = (popular, r) => {
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
    o = r[4] / 2 + 4;
  return [0.1, 0.5, 0.9].every((t) =>
    [-o, o].every((d) => popular.at(r[0] + (r[2] - r[0]) * t - ((r[3] - r[1]) / L) * d, r[1] + (r[3] - r[1]) * t + ((r[2] - r[0]) / L) * d)),
  );
};

/** Barrios populares de la tesela z14 (i, j) (ver zonesFrom). */
export async function popularZones(i, j, at) {
  return zonesFrom(await load(i >> 3, j >> 3), i, j, at);
}

// Barrios humildes que el RENABAP no marca (Laferrere, Cuartel V, Solano): personas por hogar del censo 2010 en celdas de 125 m
// (survey/hogar-datos.py, sólo la provincia de Buenos Aires). De 3,6 a 4 ahí, contra 2,5 a 2,75 en Olivos, Ramos o Banfield.
const grillas = new Map();
/** Para la tesela z14 (i, j): (fi, fj) en coordenadas z14 → 0 a 1, de a poco entre celdas; null si no hay dato. */
export async function hogares(i, j) {
  const key = (i >> 3) + "-" + (j >> 3),
    d = await remember(grillas, key, () => fetch("/hogar/" + key + ".json", { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null), 8);
  return d ? nivelDe(d.g, (i >> 3) * 8, (j >> 3) * 8) : null;
}
export function nivelDe(g, i0, j0) {
  const v = (a, b) => (g.charCodeAt(Math.max(0, Math.min(127, b)) * 128 + Math.max(0, Math.min(127, a))) - 48) / 9;
  return (fi, fj) => {
    const u = (fi - i0) * 16 - 0.5,
      w = (fj - j0) * 16 - 0.5,
      a = Math.floor(u),
      b = Math.floor(w),
      p = u - a,
      q = w - b;
    return (v(a, b) * (1 - p) + v(a + 1, b) * p) * (1 - q) + (v(a, b + 1) * (1 - p) + v(a + 1, b + 1) * p) * q;
  };
}
// Una casa autoconstruida suelta en una manzana común: más revocada y pintada que en una villa y casi sin casillas.
export const HUMILDE = { id: 0, kind: "asentamiento", decade: 1980, density: 40, humilde: true };

// ---------------------------------------------------------------- lotes y pisos

// Número de 0 a n−1 por rasgo, a partir de una semilla (como trait de suburb.js: no reusar la misma
// cuenta para dos cosas del mismo objeto).
export const trait = (seed, salt, n) => (Math.imul(seed ^ Math.imul(salt, 0x9e3779b9), 0x85ebca6b) >>> 7) % n;
const seedOf = (x, z) => Math.abs(Math.round(x * 31.7) * 7919 + Math.round(z * 17.3) * 104729) | 0;

/** Sorteo con pesos: pick(r 0..99, [[valor, peso], ...]). */
function pick(r, table) {
  let acc = 0;
  for (const [value, w] of table) if (r < (acc += w)) return value;
  return table.at(-1)[0];
}

/**
 * Pisos de un lote según el barrio. Las villas viejas y densas crecen hacia arriba (la Villa 31, la
 * 1-11-14: tres y cuatro pisos son comunes); los asentamientos y los barrios nuevos son casi todos de
 * una planta, con alguna de dos. `gba` son los pisos que da la altura medida (suburb.js).
 */
export function lotFloors(zone, gba, seed) {
  const r = trait(seed, 3, 100);
  const old = zone.decade && zone.decade <= 1990;
  let sample;
  if (zone.kind === "villa")
    sample =
      zone.density >= 150 && old
        ? pick(r, [[1, 12], [2, 33], [3, 35], [4, 15], [5, 5]])
        : zone.density >= 80
          ? pick(r, [[1, 25], [2, 45], [3, 25], [4, 5]])
          : pick(r, [[1, 45], [2, 45], [3, 10]]);
  else if (zone.kind === "conjunto") sample = pick(r, [[1, 85], [2, 15]]);
  else sample = old ? pick(r, [[1, 62], [2, 33], [3, 5]]) : pick(r, [[1, 75], [2, 23], [3, 2]]);
  const max = zone.kind === "villa" ? 5 : 3;
  // La altura medida pesa un tercio: no distingue una casa de la de al lado (README, "Casas de una
  // planta"), pero sí un barrio alto de uno bajo.
  return Math.max(1, Math.min(max, Math.round((gba + 2 * sample) / 3)));
}

// Recorte de un polígono con un semiplano (Sutherland-Hodgman) en coordenadas locales.
function clip(poly, axis, value, above) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const p = poly[k],
      q = poly[(k + 1) % poly.length];
    const pin = above ? p[axis] >= value : p[axis] <= value,
      qin = above ? q[axis] >= value : q[axis] <= value;
    if (pin) out.push(p);
    if (pin !== qin) {
      const t = (value - p[axis]) / (q[axis] - p[axis]);
      out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]);
    }
  }
  return out;
}

function areaOf(v) {
  let a = 0;
  for (let k = 0; k < v.length; k++) {
    const [x, z] = v[k],
      [u, w] = v[(k + 1) % v.length];
    a += x * w - z * u;
  }
  return Math.abs(a) / 2;
}

/**
 * Parte una planta en lotes: franjas de `front` m a lo largo del lado más largo y de `deep` m de
 * fondo. Devuelve [{ vertices, x, z, area }] (la misma planta si no hace falta partirla).
 */
export function splitLots(house, front, deep, seed) {
  const v = house.vertices;
  let best = 0,
    angle = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length],
      L = Math.hypot(c - a, d - b);
    if (L > best) [best, angle] = [L, Math.atan2(d - b, c - a)];
  }
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  const local = v.map(([x, z]) => [(x - house.x) * cs + (z - house.z) * sn, -(x - house.x) * sn + (z - house.z) * cs]);
  const us = local.map((p) => p[0]),
    ws = local.map((p) => p[1]);
  const u0 = Math.min(...us),
    u1 = Math.max(...us),
    w0 = Math.min(...ws),
    w1 = Math.max(...ws);
  if (u1 - u0 < front * 1.6 && w1 - w0 < deep * 1.6) return [{ vertices: v, x: house.x, z: house.z, area: areaOf(v) }];
  const pieces = [];
  let n = 0;
  for (let u = u0; u < u1 - 0.8; n++) {
    // Frentes desparejos, como los lotes que se fueron dividiendo: de 0,7 a 1,3 veces el típico.
    const W = front * (0.7 + trait(seed, 40 + n, 60) / 100);
    const D = (w1 - w0) / Math.max(1, Math.round((w1 - w0) / deep));
    for (let w = w0; w < w1 - 0.8; w += D) {
      let poly = clip(local, 0, u, true);
      poly = clip(poly, 0, u + W, false);
      poly = clip(poly, 1, w, true);
      poly = clip(poly, 1, w + D, false);
      if (poly.length < 3) continue;
      const area = areaOf(poly);
      if (area < 9) continue;
      const vertices = poly.map(([p, q]) => [house.x + p * cs - q * sn, house.z + p * sn + q * cs]);
      const x = vertices.reduce((s, p) => s + p[0], 0) / vertices.length,
        z = vertices.reduce((s, p) => s + p[1], 0) / vertices.length;
      pieces.push({ vertices, x, z, area });
    }
    u += W;
  }
  return pieces.length ? pieces : [{ vertices: v, x: house.x, z: house.z, area: areaOf(v) }];
}

const FLOOR = 2.7; // alto de un piso autoconstruido (losa a losa)

/**
 * Las casas de la tesela (después de refineHouses de suburb.js) con las de los barrios populares
 * partidas en lotes y marcadas (house.villa = zona, house.floors). Lo que no cae en un barrio, igual.
 * Los edificios grandes (escuela, galpón, iglesia: más de 600 m² sin partir) quedan para suburb.js.
 */
export function villaHouses(houses, popular, nivel) {
  if (!popular && !nivel) return houses;
  const out = [];
  for (const h of houses) {
    let zone = popular?.at(h.x, h.z);
    // Hasta seis de cada diez, donde el censo da 3,9 personas por hogar o más.
    if (!zone && nivel && trait(seedOf(h.x, h.z), 150, 1000) < 600 * nivel(h.x, h.z)) zone = HUMILDE;
    if (!zone || h.box || h.canopy || h.zone === "industrial" || h.tagged || ((h.area || areaOf(h.vertices)) > 600 && zone.kind !== "villa")) {
      out.push(h);
      continue;
    }
    const seed = seedOf(h.x, h.z);
    // Villa: lotes de 4 a 7 m de frente pegados; asentamiento y conjunto: loteo de 8 a 10 m.
    const [front, deep] = zone.kind === "villa" ? [5.5, 9] : [9, 12];
    const gba = Math.max(1, Math.round(h.h / 3.4));
    for (const lot of splitLots(h, front, deep, seed)) {
      const s = seedOf(lot.x, lot.z);
      const floors = lotFloors(zone, gba, s);
      out.push({
        ...h,
        vertices: lot.vertices,
        x: lot.x,
        z: lot.z,
        area: lot.area,
        split: true,
        villa: zone,
        floors,
        h: floors * FLOOR + 0.2,
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------- texturas

// Franjas del atlas de paredes (1024 × 256 px cada una = un módulo de 5,5 m por un piso de 2,7 m):
const S = {
  brickGround: 0, // ladrillo hueco a la vista: puerta de chapa y ventana con reja
  brickUpper: 1, // ladrillo hueco, piso alto: ventana
  brickBlind: 2, // ladrillo hueco sin aberturas (medianera, fondo)
  renderGround: 3, // revoque grueso gris: puerta y ventana
  renderUpper: 4,
  renderBlind: 5,
  paintGround: 6, // pintado (blanco teñido por vértice): puerta, ventana con reja
  paintUpper: 7,
  shop: 8, // almacén o kiosco: ventana grande con reja y cartel pintado
  gate: 9, // portón de chapa (ladrillo)
  tinFront: 10, // casilla de chapa acanalada (blanca, la tiñe el vértice): puerta y ventana
  tinBlind: 11,
  woodFront: 12, // casilla de madera: tablas a tingladillo
  woodBlind: 13, // tablas, chapones y puertas viejas de distintos tonos
};
const STRIPS = 14;
const PX = 1024 / 5.5; // píxeles por metro a lo largo
const PY = 256 / FLOOR; // píxeles por metro de alto

function atlas(ultra) {
  const rec = ultra || new Vidriera(1024, 256 * STRIPS);
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256 * STRIPS;
  if (ultra) (c.width /= 2), (c.height /= 2);
  const g = c.getContext("2d");
  if (ultra) g.scale(0.5, 0.5);
  let state = 91;
  const rnd = () => (state = (state * 1664525 + 1013904223) >>> 0) / 4294967296;
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
    rec?.tapa(x, y, w, h, color);
  };
  // Ladrillo hueco cerámico de 18 × 33 cm (18 de alto a la vista) con junta gruesa de cemento.
  const bricks = (y0) => {
    rect(0, y0, 1024, 256, "#6f675e");
    const bw = 0.33 * PX,
      bh = 0.18 * PY,
      j = 0.015 * PY;
    for (let r = 0; r * (bh + j) < 256; r++)
      for (let k = -1; k * (bw + j) < 1024; k++) {
        const x = k * (bw + j) + (r % 2) * (bw / 2),
          y = y0 + r * (bh + j);
        const t = rnd();
        // Más apagado que el naranja de fábrica: a la intemperie el hueco se ve rojo ladrillo tirando a
        // marrón (Villa del Parque en Luján, foto vp1); con #c96d42 y aun con #9d563c, con el sol del juego, se veía
        // naranja de juguete. En la Villa 31 el #7f4531 salía rojo bermellón: el tono del juego satura los rojos.
        rect(x, y, bw, bh, t < 0.15 ? "#73493a" : t < 0.5 ? "#7d5241" : t < 0.85 ? "#875d4b" : "#785042");
        // Los agujeros del ladrillo asoman en algunos rotos o cortados.
        if (rnd() < 0.03) for (let q = 0; q < 3; q++) rect(x + 6 + q * (bw / 3), y + 4, bw / 3 - 8, bh - 8, "#5b3423");
      }
  };
  // Revoque grueso gris (sin fino ni pintura), con manchas.
  const render = (y0) => {
    rect(0, y0, 1024, 256, "#97938a");
    for (let k = 0; k < 220; k++) rect(rnd() * 1024, y0 + rnd() * 256, 6 + rnd() * 40, 4 + rnd() * 26, rnd() < 0.5 ? "#9e9a9155" : "#b8b4aa55");
  };
  // Estructura de hormigón: viga (encadenado) arriba y columna en la punta del módulo.
  const frame = (y0, color = "#8b8780") => {
    rect(0, y0, 1024, 0.2 * PY, color);
    rect(0, y0, 0.2 * PX, 256, color);
    rect(0, y0 + 0.2 * PY, 1024, 2, "#00000033");
  };
  const win = (x, y0, w, h, bars = true) => {
    rect(x - 4, y0 + 256 - (0.9 + h) * PY - 4, w * PX + 8, h * PY + 8, "#6e6a62");
    const top = y0 + 256 - (0.9 + h) * PY;
    const grad = g.createLinearGradient(0, top, 0, top + h * PY);
    grad.addColorStop(0, "#56656c");
    grad.addColorStop(1, "#1d2326");
    rect(x, top, w * PX, h * PY, grad);
    rec?.hueco(x, top, w * PX, h * PY);
    rec?.vidrio(x, top, w * PX, h * PY);
    rect(x + (w * PX) / 2 - 2, top, 4, h * PY, "#8d8f8a");
    if (bars) for (let q = x + 8; q < x + w * PX - 4; q += 14) rect(q, top - 3, 3, h * PY + 6, "#1e2224");
  };
  const door = (x, y0, color) => {
    const w = 0.85 * PX,
      h = 2.0 * PY,
      top = y0 + 256 - h;
    rect(x - 4, top - 4, w + 8, h + 4, "#4b4741");
    rect(x, top, w, h, color);
    // Chapa plegada: líneas verticales.
    for (let q = x + 10; q < x + w - 6; q += 18) rect(q, top + 6, 3, h - 10, "#00000030");
    rect(x + w - 16, top + h * 0.5, 6, 10, "#c9c2a8");
  };
  // Casillas: chapa acanalada o tablas, con parches de otra chapa y la suciedad de abajo.
  const casilla = (i, y0) => {
    const tin = i <= S.tinBlind;
    if (tin) {
      for (let x = 0; x < 1024; x += 14) {
        rect(x, y0, 14, 256, "#dcdcd8");
        rect(x + 8, y0, 4, 256, "#a6a7a4");
        rect(x + 2, y0, 3, 256, "#f4f4f0");
      }
      for (let k = 0; k < 26; k++) rect(Math.floor(rnd() * 72) * 14, y0 + rnd() * 200, 14, 20 + rnd() * 60, rnd() < 0.5 ? "#8a5a3c55" : "#6b4a3440");
      rect(0, y0 + 126, 1024, 3, "#00000038");
    } else
      for (let k = 0; k < (i === S.woodBlind ? 38 : 13); k++) {
        const t = ["#a08a6c", "#927c60", "#ab9577", "#85705a", "#9b8568"][Math.floor(rnd() * 5)];
        if (i === S.woodBlind) {
          rect(k * 27, y0 + rnd() * 10, 26, 256, rnd() < 0.16 ? ["#8fa0a8", "#a9a9a4", "#7f9484"][k % 3] : t);
          rect(k * 27 + 25, y0, 2, 256, "#2b221a");
        } else {
          rect(0, y0 + k * 20, 1024, 19, t);
          rect(0, y0 + k * 20 + 17, 1024, 3, "#4a3c2d");
          for (let q = 0; q < 4; q++) rect(rnd() * 1024, y0 + k * 20, 2, 18, "#4a3c2d");
        }
      }
    for (let k = 0; k < (tin ? 3 : 2); k++) {
      const x = 1024 * (0.05 + rnd() * 0.75);
      rect(x, y0 + 30 + rnd() * 120, 60 + rnd() * 110, 50 + rnd() * 50, ["#8b9296", "#9a7a62", "#b9b5a8"][k]);
    }
    if (i === S.tinFront || i === S.woodFront) {
      door(0.6 * PX, y0, tin ? "#5d4a39" : "#3f5a6b");
      win(2.4 * PX, y0, 1.0, 0.8, false);
    }
    const dirt = g.createLinearGradient(0, y0 + 190, 0, y0 + 256);
    dirt.addColorStop(0, "#4a382800");
    dirt.addColorStop(1, "#4a382870");
    rect(0, y0 + 190, 1024, 66, dirt);
  };
  const doors = ["#2f4f6e", "#5b2f2a", "#2c4a35", "#3a3b3d", "#6b5a2b"];
  for (let i = 0; i < STRIPS; i++) {
    const y = i * 256;
    if (i >= S.tinFront) {
      casilla(i, y);
      continue;
    }
    if (i <= 2 || i === S.gate) bricks(y);
    else if (i <= 5) render(y);
    else rect(0, y, 1024, 256, "#f2efe9");
    frame(y, i >= 6 && i <= 8 ? "#e4e0d8" : "#8b8780");
    if (i === S.brickGround || i === S.renderGround || i === S.paintGround) {
      door(0.6 * PX, y, doors[i % doors.length]);
      win(2.2 * PX, y, 1.2, 1.0);
      win(4.0 * PX, y, 0.6, 0.6, i !== S.renderGround);
    } else if (i === S.brickUpper || i === S.renderUpper || i === S.paintUpper) {
      win(1.0 * PX, y, 1.2, 1.0, i === S.paintUpper);
      win(3.6 * PX, y, 1.0, 1.0, false);
    } else if (i === S.shop) {
      // Ventana-mostrador con reja y cartel pintado sobre la pared.
      win(0.7 * PX, y, 2.2, 1.2);
      door(3.6 * PX, y, "#2f4f6e");
      const names = ["KIOSCO", "ALMACÉN", "DESPENSA"];
      g.font = "bold 52px Arial";
      g.textAlign = "left";
      for (const [k, name] of names.entries()) {
        // Tres carteles distintos a lo largo del módulo no: uno solo, el resto se repite con el módulo.
        if (k) break;
        rect(0.6 * PX, y + 0.28 * PY, 2.4 * PX, 0.42 * PY, "#ffffff");
        g.fillStyle = "#a32a22";
        g.fillText(name, 0.7 * PX, y + 0.62 * PY);
      }
    } else if (i === S.gate) {
      const x0 = 1.2 * PX,
        w = 2.6 * PX,
        top = y + 256 - 2.2 * PY;
      rect(x0 - 5, top - 5, w + 10, 2.2 * PY + 5, "#4b4741");
      rect(x0, top, w, 2.2 * PY, "#5f6366");
      for (let q = x0 + 8; q < x0 + w - 4; q += 16) rect(q, top + 4, 4, 2.2 * PY - 8, "#4a4e51");
      rect(x0 + w / 2 - 2, top, 4, 2.2 * PY, "#2c2f31");
    }
    // Chorreado y suciedad de abajo (salpicado del barro de la calle), sin exagerar.
    const dirt = g.createLinearGradient(0, y + 200, 0, y + 256);
    dirt.addColorStop(0, "#4a382800");
    dirt.addColorStop(1, "#4a38283a");
    rect(0, y + 200, 1024, 56, dirt);
  }
  if (ultra) return ultra.texturas(c);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.wrapS = T.RepeatWrapping;
  return rec.marcar(g, tex);
}

let materials = null;
function mats() {
  if (!materials) {
    materials = {
      walls: weathered(new T.MeshLambertMaterial({ userData: { huecos: () => atlas(new Anotador(1024, 256 * STRIPS)) }, map: atlas(), vertexColors: true, side: T.DoubleSide })),
      plain: weathered(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })),
    };
  }
  return materials;
}

// ---------------------------------------------------------------- geometría

const linear = new Map();
function rgb(hex) {
  let c = linear.get(hex);
  if (!c) {
    const { r, g, b } = new T.Color(hex);
    linear.set(hex, (c = [r, g, b]));
  }
  return c;
}

/** Lote de triángulos con color (y uv de franja del atlas, opcional). */
export class Geo {
  xyz = [];
  rgb = [];
  uv = [];
  idx = [];
  constructor(strips = 0) {
    this.strips = strips;
  }
  poly(vertices, hex, strip = -1, repeat = 1, mirror = false) {
    const n = this.xyz.length / 3;
    let [r, g, b] = typeof hex === "number" ? rgb(hex) : hex;
    if (this.marca) (r += this.marca.r), (b += this.marca.b); // el uso (desgaste.js)
    for (const v of vertices) {
      this.xyz.push(v[0], v[1], v[2]);
      this.rgb.push(r, g, b);
    }
    if (this.strips) {
      if (strip >= 0) {
        const lo = 1 - (strip + 0.995) / this.strips,
          hi = 1 - (strip + 0.005) / this.strips;
        const [u0, u1] = mirror ? [repeat, 0] : [0, repeat];
        this.uv.push(u0, lo, u1, lo, u1, hi, u0, hi);
      } else for (let k = 0; k < vertices.length; k++) this.uv.push(0, 0);
    }
    for (let k = 1; k + 1 < vertices.length; k++) this.idx.push(n, n + k, n + k + 1);
  }
  // Caja con eje vertical: centro (x, z), medio ancho a lo largo (ux, uz) y de costado, de y0 a y1.
  box(x, z, ux, uz, hu, hv, y0, y1, hex, top = hex) {
    const vx = -uz,
      vz = ux;
    const c = [
      [x - ux * hu - vx * hv, z - uz * hu - vz * hv],
      [x + ux * hu - vx * hv, z + uz * hu - vz * hv],
      [x + ux * hu + vx * hv, z + uz * hu + vz * hv],
      [x - ux * hu + vx * hv, z - uz * hu + vz * hv],
    ];
    for (let k = 0; k < 4; k++) {
      const [a, b] = c[k],
        [p, q] = c[(k + 1) % 4];
      this.poly([[a, y0, b], [p, y0, q], [p, y1, q], [a, y1, b]], hex);
    }
    this.poly(c.map(([a, b]) => [a, y1, b]), top);
  }
  // Barra entre dos puntos (cuatro caras), como beam de barrio.js.
  bar(A, B, r, hex) {
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
      L = Math.hypot(...d) || 1;
    const v = d.map((e) => e / L);
    // Parada: con [v2, 0, -v0] una barra vertical daba grosor cero y no se dibujaba (el caño y la rejilla de los canastos).
    let u = Math.abs(v[1]) > 0.9 ? [v[1], -v[0], 0] : [-v[2], 0, v[0]];
    const lu = Math.hypot(...u) || 1;
    u = u.map((e) => (e / lu) * r);
    const w = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]];
    const off = [u, w, u.map((e) => -e), w.map((e) => -e)];
    for (let k = 0; k < 4; k++) {
      const p = off[k],
        q = off[(k + 1) % 4];
      this.poly(
        [
          [A[0] + p[0], A[1] + p[1], A[2] + p[2]],
          [A[0] + q[0], A[1] + q[1], A[2] + q[2]],
          [B[0] + q[0], B[1] + q[1], B[2] + q[2]],
          [B[0] + p[0], B[1] + p[1], B[2] + p[2]],
        ],
        hex,
      );
    }
  }
  // Cable colgado de A a D: cinta vertical en 6 tramos con la panza en el medio.
  cable(A, D, sag, thick, hex) {
    const at = (k) => [A[0] + (D[0] - A[0]) * k, A[1] + (D[1] - A[1]) * k - sag * 4 * k * (1 - k), A[2] + (D[2] - A[2]) * k];
    for (let j = 0; j < 6; j++) {
      const P = at(j / 6),
        Q = at((j + 1) / 6);
      this.poly([P, Q, [Q[0], Q[1] - thick, Q[2]], [P[0], P[1] - thick, P[2]]], hex);
    }
  }
  mesh(material, shadow = true) {
    if (!this.xyz.length) return null;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
    if (this.strips) g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new T.Mesh(g, material);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}

/** Lo que arma villaHouse en una celda de suburb.js: las paredes con el atlas y el resto liso. */
export class VillaParts {
  constructor(overlaps) {
    this.overlaps = overlaps;
    this.walls = new Geo(STRIPS);
    this.plain = new Geo();
  }
  meshes() {
    const m = mats();
    const out = [this.walls.mesh(m.walls), this.plain.mesh(m.plain)].filter(Boolean);
    for (const o of out) o.userData.wall = o.material === m.walls;
    return out;
  }
}

// Colores: pintura de fachada del conurbano (lavada por el sol), revoque y ladrillo con poca variación.
const PAINT = [0xe9e4d8, 0xa9cfd8, 0xb8d8b4, 0xead08a, 0xe5b2a4, 0xf0c28a, 0xc9c4e0, 0x9fc6a5, 0xd9d3c3];
// Las villas consolidadas (Barrio Mugica, fotos de Commons 177165160 a 62) mezclan ladrillo con frentes de colores
// fuertes: azul, verde, naranja, bordó, turquesa.
const PAINT_VIVO = [0x3f7fc4, 0x3fa06a, 0xd9773a, 0xb04a3c, 0x46a9b5, 0xe0b23c, 0x8f6bb5, 0xd98aa6, 0xe9e4d8, 0xd9d3c3];
const TIN = [0xb9bdbd, 0xa8abaa, 0x8fa3ad, 0x9a7a66, 0x86a08d, 0xc2b79e];
const BRICK_TINT = [0xffffff, 0xf4ece6, 0xe9ddd4, 0xfff3ea];
const RENDER_TINT = [0xffffff, 0xeeebe5, 0xdedbd4];
const CONCRETE = 0x8d8982;
const TANKS = [0x1b1c1d, 0x1b1c1d, 0x1b1c1d, 0x4f97c4, 0x4f97c4, 0xb9b2a3];
const CLOTHES = [0xd8d4cc, 0x2f4f8a, 0xb33a3a, 0x2c2c2e, 0xe0c24a, 0x6aa0c9, 0xd77fa1, 0x4f7a3f];

/**
 * Terminación de cada piso: 0 ladrillo a la vista, 1 revoque grueso, 2 pintado. La planta baja es la
 * más terminada; los pisos de arriba, casi siempre ladrillo (se van haciendo de a poco). Los barrios
 * más viejos tienen más revocado y pintado. En conjunto manda el ladrillo hueco: dos de cada tres paredes (survey/villas-material.mjs);
 * con 41 % la villa se confundía con un barrio de casas pintadas.
 */
export function finishes(zone, floors, seed) {
  const old = zone.decade && zone.decade <= 1980;
  const out = [];
  const alta = zone.kind === "villa" && zone.density >= 150;
  const r0 = trait(seed, 11, 100);
  if (zone.humilde) return Array.from({ length: floors }, (_, f) => (f ? pick(trait(seed, 20 + f, 100), [[0, 72], [1, 20], [2, 8]]) : pick(r0, [[0, 45], [1, 27], [2, 28]])));
  out.push(old ? pick(r0, [[0, 52], [1, 21], [2, 27]]) : pick(r0, [[0, 66], [1, 18], [2, 16]]));
  for (let f = 1; f < floors; f++) {
    const r = trait(seed, 12 + f, 100);
    // En la villa densa y vieja se pintan también los pisos de arriba.
    out.push(r < (alta ? 25 : 20) ? out[f - 1] : pick(trait(seed, 20 + f, 100), alta ? [[0, 80], [1, 9], [2, 11]] : [[0, 84], [1, 12], [2, 4]]));
  }
  return out;
}

/**
 * ¿Casilla de madera o de chapa? Son las de una planta de los asentamientos nuevos (la primera casa del lote, antes de
 * la de material); en los viejos y en las villas quedan pocas. Devuelve "madera", "chapa" o null.
 */
export function casillaDe(zone, floors, seed) {
  if (floors > 1 || zone.kind === "conjunto") return null;
  const p = zone.humilde ? 3 : zone.kind === "villa" ? 6 : zone.decade >= 2010 ? 48 : zone.decade >= 2000 ? 36 : zone.decade >= 1990 ? 22 : 12;
  if (trait(seed, 140, 100) >= p) return null;
  return trait(seed, 141, 10) < 6 ? "madera" : "chapa";
}

/**
 * Arma una casa de barrio popular (house.villa) en `parts` y suma sus paredes a `edges` (choques,
 * con el formato de suburb.js). y: altura del terreno.
 */
export function villaHouse(house, y, parts, edges) {
  const { vertices: v, x, z } = house;
  const n = v.length;
  const zone = house.villa;
  const floors = house.floors || 1;
  const seed = seedOf(x, z);
  const H = floors * FLOOR;
  // En ladera (Ushuaia): el piso sube para que el terreno no tape la pared de atrás; abajo ya va el cimiento.
  if (parts.suelo) {
    let hi = y;
    for (const [a, b] of v) hi = Math.max(hi, parts.suelo(a, b));
    y += Math.min(2.4, Math.max(0, hi - y - 0.8));
  }
  house.base = y;
  const top = y + H;
  const fin = finishes(zone, floors, seed);
  const paint = house.paint
    ? new T.Color().setRGB(house.paint[0] / 255, house.paint[1] / 255, house.paint[2] / 255, T.SRGBColorSpace).toArray()
    : zone.kind === "villa" && trait(seed, 142, 100) < 60
      ? PAINT_VIVO[trait(seed, 5, PAINT_VIVO.length)]
      : PAINT[trait(seed, 5, PAINT.length)];
  const casilla = casillaDe(zone, floors, seed),
    lata = TIN[trait(seed, 143, TIN.length)];
  marcar([parts.plain], parts.walls, { house, seed, material: fin.includes(0) || casilla ? null : "colonial", pisos: floors, base: y });
  const tintOf = (f) => (f === 2 ? paint : f === 1 ? RENDER_TINT[trait(seed, 6, 3)] : BRICK_TINT[trait(seed, 7, 4)]);
  let signed = 0;
  for (let k = 0; k < n; k++) signed += v[k][0] * v[(k + 1) % n][1] - v[k][1] * v[(k + 1) % n][0];
  const mirror = signed > 0;
  // Qué paredes dan a la calle (las que llevan puerta, ventanas y escalera).
  const facing = v.map(([a, b], k) => {
    const [c, d] = v[(k + 1) % n],
      len = Math.hypot(c - a, d - b);
    if (len < 2.5) return false;
    const side = Math.sign((a - x) * (d - b) - (b - z) * (c - a)),
      ox = (side * (d - b)) / len,
      oz = (side * (a - c)) / len;
    return [2.5, 5, 8].some((r) => parts.overlaps((a + c) / 2 + r * ox, (b + d) / 2 + r * oz, 1.5));
  });
  const fronted = facing.some(Boolean);
  // Almacén o kiosco en la planta baja: uno de cada catorce lotes sobre la calle.
  const shop = !casilla && fronted && fin[0] !== 1 && trait(seed, 8, 14) === 0;
  const gate = !shop && !casilla && fin[0] === 0 && trait(seed, 9, 9) === 0;
  let stairDone = false;
  // Para los carteles (conurbano.js): qué pared lleva el almacén, el merendero o la capilla.
  house.villaShop = shop;
  for (let k = 0; k < n; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % n];
    const len = Math.hypot(c - a, d - b);
    if (len < 0.05) continue;
    edges.push([a, b, c, d, Math.min(a, c) - 1.1, Math.max(a, c) + 1.1, Math.min(b, d) - 1.1, Math.max(b, d) + 1.1]);
    const front = (!fronted && len >= 3) || facing[k];
    const repeat = Math.max(1, Math.round(len / 5.5));
    const side = Math.sign((a - x) * (d - b) - (b - z) * (c - a)),
      ox = (side * (d - b)) / len,
      oz = (side * (a - c)) / len;
    // Voladizo: los pisos de arriba avanzan sobre la vereda, sostenidos por la losa.
    const fly = facing[k] && zone.kind === "villa" && floors >= 2 && len > 3 && trait(seed, 144, 100) < 42 && !parts.overlaps((a + c) / 2 + ox * 0.75, (b + d) / 2 + oz * 0.75, 0.25) ? 0.65 : 0;
    if (fly) {
      const y1 = y + FLOOR,
        q = [[a, b], [c, d]].map(([p, w]) => [p + ox * fly, w + oz * fly]);
      parts.plain.poly([[a, y1, b], [c, y1, d], [q[1][0], y1, q[1][1]], [q[0][0], y1, q[0][1]]], 0x7f7b74);
      parts.plain.poly([[a, top, b], [c, top, d], [q[1][0], top, q[1][1]], [q[0][0], top, q[0][1]]], CONCRETE);
      for (const [p, w] of [[[a, b], q[0]], [[c, d], q[1]]]) parts.walls.poly([[p[0], y1, p[1]], [w[0], y1, w[1]], [w[0], top, w[1]], [p[0], top, p[1]]], BRICK_TINT[1], S.brickBlind, 0.12);
    }
    for (let f = 0; f < floors; f++) {
      const y0 = y + f * FLOOR,
        y1 = y0 + FLOOR;
      const e = f ? fly : 0,
        ex = ox * e,
        ez = oz * e;
      const corners = [
        [a + ex, y0, b + ez],
        [c + ex, y0, d + ez],
        [c + ex, y1, d + ez],
        [a + ex, y1, b + ez],
      ];
      if (casilla) {
        const de = casilla === "chapa" ? [S.tinFront, S.tinBlind, lata] : [S.woodFront, S.woodBlind, 0xffffff];
        parts.walls.poly(corners, de[2], de[front && len >= 2.2 ? 0 : 1], repeat, mirror);
        continue;
      }
      let strip;
      if (len < 2.2) strip = fin[f] === 0 ? S.brickBlind : S.renderBlind;
      else if (!front) strip = fin[f] === 0 ? S.brickBlind : S.renderBlind;
      else if (f === 0) strip = shop ? S.shop : gate ? S.gate : [S.brickGround, S.renderGround, S.paintGround][fin[0]];
      else strip = [S.brickUpper, S.renderUpper, S.paintUpper][fin[f]];
      // Medianeras y fondos pintados no: el vecino ve el ladrillo o el revoque.
      const tint = !front && fin[f] === 2 ? RENDER_TINT[0] : tintOf(strip === S.shop ? 2 : fin[f]);
      parts.walls.poly(corners, tint, strip, repeat, mirror);
    }
    // Cimiento hasta abajo del terreno (en pendiente no queda la casa colgando).
    parts.plain.poly([[a, y - 1.5, b], [c, y - 1.5, d], [c, y, d], [a, y, b]], 0x6f675c);
    // Escalera exterior al primer piso sobre el frente: de material (con la losa como rampa) o de
    // hierro, pegada a la pared. En las villas es la manera de tener una casa arriba de otra.
    // Caracol de hierro, donde no hay largo para la recta o el lote ya tiene voladizo.
    if (!stairDone && floors >= 2 && facing[k] && len >= 2.6 && zone.kind === "villa" && trait(seed, 145, 100) < 22 && !parts.overlaps((a + c) / 2 + ox * 1.6, (b + d) / 2 + oz * 1.6, 0.2)) {
      stairDone = true;
      const t = trait(seed, 146, 2) ? 0.85 : len - 0.85,
        o = 0.78 + fly;
      caracol(parts.plain, a + ((c - a) * t) / len + ox * o, y, b + ((d - b) * t) / len + oz * o, FLOOR, Math.atan2(-oz, -ox) + 0.4, [0x3a3d40, 0x5a3a2e, 0x2f4f6e][trait(seed, 147, 3)]);
    }
    if (!stairDone && !fly && floors >= 2 && facing[k] && len >= 4.2 && trait(seed, 30, 100) < (zone.kind === "villa" ? 40 : 25)) {
      stairDone = true;
      const ux = (c - a) / len,
        uz = (d - b) / len;
      const iron = trait(seed, 31, 3) === 0;
      const run = Math.min(len - 0.4, 3.8),
        steps = 14,
        w = 0.8;
      const t0 = trait(seed, 32, 2) ? 0.2 : len - 0.2 - run;
      const dir = t0 < 0.5 ? 1 : -1;
      const start = dir > 0 ? t0 : len - 0.2;
      for (let s = 0; s < steps; s++) {
        const ta = start + dir * (run * s) / steps,
          tb = start + dir * (run * (s + 1)) / steps,
          hy = y + (FLOOR * (s + 1)) / steps;
        const P = (t, o, yy) => [a + ux * t + ox * o, yy, b + uz * t + oz * o];
        // Huella y contrahuella.
        parts.plain.poly([P(ta, 0.02, hy), P(tb, 0.02, hy), P(tb, w, hy), P(ta, w, hy)], iron ? 0x3b3d3f : 0x9a968e);
        parts.plain.poly([P(ta, 0.02, hy - FLOOR / steps), P(ta, w, hy - FLOOR / steps), P(ta, w, hy), P(ta, 0.02, hy)], iron ? 0x2e3032 : 0x8a867f);
        if (!iron) parts.plain.poly([P(ta, w, y), P(tb, w, y), P(tb, w, hy), P(ta, w, hy)], 0x8f8b84);
      }
      // Baranda de caño.
      const Pb = (t, yy) => [a + ux * t + ox * w, yy, b + uz * t + oz * w];
      const tEnd = start + dir * run;
      parts.plain.bar(Pb(start, y + 0.95), Pb(tEnd, y + FLOOR + 0.95), 0.025, 0x2b2d2f);
      for (const t of [start, (start + tEnd) / 2, tEnd]) {
        const hy = y + (FLOOR * Math.abs(t - start)) / run;
        parts.plain.bar(Pb(t, hy), Pb(t, hy + 0.95), 0.02, 0x2b2d2f);
      }
    }
  }
  // ---- Techo.
  const info = house.roof,
    measured = info && info[0] >= 0 && info[3] !== 5 && info[3] !== 4;
  // Chapa: la medida en la ortofoto (kind 3) o, sin dato, una de cada tres casas de una planta de
  // asentamiento y alguna de villa (las que todavía no tienen losa).
  // Parabólica en el techo o la baranda, y alguna antena vieja.
  if (trait(seed, 148, 100) < 34) {
    const q = v[trait(seed, 149, n)];
    parabolica(parts.plain, q[0] + (x - q[0]) * 0.12, top - (casilla ? 0.15 : 0), q[1] + (z - q[1]) * 0.12, 0.8 + trait(seed, 150, 40) / 100);
  } else if (trait(seed, 148, 100) < 46) antena(parts.plain, x, top - 0.2, z, 2 + trait(seed, 151, 150) / 100, trait(seed, 152, 6));
  const sheet = casilla ? true : measured ? info[3] === 3 : floors === 1 && trait(seed, 40, 100) < (zone.kind === "villa" ? 18 : 40);
  const tris = earcut(v.flat());
  if (sheet) {
    // Chapa con caída a un lado: más baja que la pared del frente (la pared queda como un pretil).
    const color = measured && info[3] === 3
      ? [Math.min(1, info[0] * 1.1 + 0.02), Math.min(1, info[1] * 1.1 + 0.02), Math.min(1, info[2] * 1.1 + 0.02)].map((c) => Math.pow(c, 2.2))
      : [0x9a9d9c, 0x8c9091, 0x7c5a44, 0x6d6f6e][trait(seed, 41, 4)];
    const ang = (trait(seed, 42, 4) * Math.PI) / 2,
      dx = Math.cos(ang),
      dz = Math.sin(ang);
    const proj = v.map(([p, q]) => (p - x) * dx + (q - z) * dz);
    const lo = Math.min(...proj),
      hi = Math.max(...proj);
    const roofY = (k) => top - 0.05 - 0.35 * ((proj[k] - lo) / (hi - lo || 1));
    for (let i = 0; i < tris.length; i += 3)
      parts.plain.poly([tris[i], tris[i + 1], tris[i + 2]].map((t) => [v[t][0], roofY(t), v[t][1]]), color);
    // Piedras y ladrillos sueltos encima para que el viento no la levante.
    for (let k = 0; k < 4; k++) {
      const t = trait(seed, 43 + k, n),
        p = v[t];
      const px = x + (p[0] - x) * 0.55,
        pz = z + (p[1] - z) * 0.55;
      const yy = top - 0.05 - 0.35 * (((px - x) * dx + (pz - z) * dz - lo) / (hi - lo || 1));
      parts.plain.box(px, pz, 1, 0, 0.14, 0.09, yy, yy + 0.1, k % 2 ? 0xa9573a : 0x8b8a86);
    }
    // En la casilla: una lona azul o negra tapando la gotera y el tanque en su torrecita al lado.
    if (casilla) {
      const Y = (px, pz) => top - 0.02 - 0.35 * (((px - x) * dx + (pz - z) * dz - lo) / (hi - lo || 1));
      if (trait(seed, 153, 100) < 38) {
        const c = [0x2f66a5, 0x2f66a5, 0x24282b, 0x4f7d5a][trait(seed, 154, 4)],
          q = tris.length ? v.map(([p, w]) => [x + (p - x) * 0.62, z + (w - z) * 0.62]) : [];
        for (let i = 0; i < tris.length; i += 3) parts.plain.poly([tris[i], tris[i + 1], tris[i + 2]].map((t) => [q[t][0], Y(...q[t]), q[t][1]]), c);
      }
      if (trait(seed, 155, 100) < 40) {
        const q = v[trait(seed, 156, n)],
          L = Math.hypot(q[0] - x, q[1] - z) || 1,
          tx = q[0] + ((q[0] - x) / L) * 0.9,
          tz = q[1] + ((q[1] - z) / L) * 0.9;
        if (!parts.overlaps(tx, tz, 1)) tanqueTorre(parts.plain, tx, y, tz, 2.3, TANKS[trait(seed, 157, TANKS.length)]);
      }
    }
    return;
  }
  // Losa: hormigón a la vista, con el borde de la losa algo salido.
  const slab = measured && info[3] !== 2 ? [info[0], info[1], info[2]].map((c) => Math.pow(Math.min(1, c * 1.1 + 0.02), 2.2)) : CONCRETE;
  for (let i = 0; i < tris.length; i += 3) parts.plain.poly([tris[i], tris[i + 1], tris[i + 2]].map((t) => [v[t][0], top, v[t][1]]), slab);
  // Obra en curso: en el techo arrancan las columnas del piso siguiente, con los hierros al aire.
  const growing = floors < (zone.kind === "villa" ? 5 : 3) && trait(seed, 50, 100) < (zone.kind === "villa" ? 45 : 22);
  if (growing)
    for (let k = 0; k < n && k < 6; k++) {
      const [p, q] = v[k];
      const L = Math.hypot(p - x, q - z) || 1,
        px = p + ((x - p) / L) * 0.15,
        pz = q + ((z - q) / L) * 0.15;
      const stub = 0.15 + trait(seed, 51 + k, 40) / 100;
      parts.plain.box(px, pz, 1, 0, 0.1, 0.1, top, top + stub, 0x86827b);
      for (const [ex, ez] of [[-0.06, -0.06], [0.06, -0.06], [0.06, 0.06], [-0.06, 0.06]])
        parts.plain.bar([px + ex, top + stub, pz + ez], [px + ex * 1.4, top + stub + 0.7 + trait(seed, 60 + k, 30) / 100, pz + ez * 1.4], 0.012, 0x5e3f2e);
    }
  else if (fin[floors - 1] !== 0 || trait(seed, 52, 3) === 0)
    // Pretil bajo en las terminadas.
    for (let k = 0; k < n; k++) {
      const [a, b] = v[k],
        [c, d] = v[(k + 1) % n];
      parts.walls.poly([[a, top, b], [c, top, d], [c, top + 0.5, d], [a, top + 0.5, b]], tintOf(fin[floors - 1]), fin[floors - 1] === 0 ? S.brickBlind : S.renderBlind, 0.1, mirror);
    }
  // Tanque de agua: el tricapa negro (casi todos), alguno celeste o de fibrocemento; sobre una base de
  // caño para tener presión, o directo en la losa.
  const area = house.area || areaOf(v);
  if (area > 12 && trait(seed, 70, 100) < 78) {
    const corner = v[trait(seed, 71, n)];
    let tx = x + (corner[0] - x) * 0.5,
      tz = z + (corner[1] - z) * 0.5;
    if (!inRing(v, tx, tz)) [tx, tz] = [x, z];
    const raised = trait(seed, 72, 2) ? 0.9 : 0;
    const col = TANKS[trait(seed, 73, TANKS.length)];
    if (raised) {
      parts.plain.poly([[tx - 0.6, top + raised, tz - 0.6], [tx + 0.6, top + raised, tz - 0.6], [tx + 0.6, top + raised, tz + 0.6], [tx - 0.6, top + raised, tz + 0.6]], 0x6e6b66);
      for (const [ex, ez] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) parts.plain.bar([tx + ex, top, tz + ez], [tx + ex, top + raised, tz + ez], 0.03, 0x4a4b4c);
    }
    const r = 0.55,
      y0 = top + raised,
      y1 = y0 + 1.05;
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2,
        a1 = ((k + 1) / 8) * Math.PI * 2;
      const P = (ang, yy) => [tx + Math.cos(ang) * r, yy, tz + Math.sin(ang) * r];
      parts.plain.poly([P(a0, y0), P(a1, y0), P(a1, y1), P(a0, y1)], col);
      parts.plain.poly([[tx, y1 + 0.12, tz], P(a1, y1), P(a0, y1)], col);
    }
  }
  // Ropa tendida en la terraza: dos caños y una soga con prendas.
  if (area > 20 && trait(seed, 80, 100) < 30) {
    const [p, q] = v[trait(seed, 81, n)],
      [p2, q2] = v[(trait(seed, 81, n) + 1) % n];
    const A = [x + (p - x) * 0.6, top, z + (q - z) * 0.6],
      B = [x + (p2 - x) * 0.6, top, z + (q2 - z) * 0.6];
    const L = Math.hypot(B[0] - A[0], B[2] - A[2]);
    if (L > 1.5) {
      parts.plain.bar(A, [A[0], top + 1.7, A[2]], 0.025, 0x55585a);
      parts.plain.bar(B, [B[0], top + 1.7, B[2]], 0.025, 0x55585a);
      parts.plain.cable([A[0], top + 1.7, A[2]], [B[0], top + 1.7, B[2]], 0.05 * L, 0.012, 0x777777);
      const ux = (B[0] - A[0]) / L,
        uz = (B[2] - A[2]) / L;
      for (let t = 0.35; t < L - 0.4; t += 0.55) {
        const w = 0.18 + trait(seed, 82 + Math.round(t * 10), 20) / 100,
          h = 0.4 + trait(seed, 90 + Math.round(t * 10), 40) / 100;
        const k = t / L,
          sagY = top + 1.7 - 0.05 * L * 4 * k * (1 - k);
        const cx = A[0] + ux * t,
          cz = A[2] + uz * t;
        parts.plain.poly(
          [
            [cx - ux * w, sagY, cz - uz * w],
            [cx + ux * w, sagY, cz + uz * w],
            [cx + ux * w, sagY - h, cz + uz * w],
            [cx - ux * w, sagY - h, cz - uz * w],
          ],
          CLOTHES[trait(seed, 100 + Math.round(t * 10), CLOTHES.length)],
        );
      }
    }
  }
}

// ---------------------------------------------------------------- calle

const WOOD = [0x6a5843, 0x5d4d3b, 0x77654f];

/**
 * Un costado de una calle en un barrio popular (desde barrio.js). Devuelve false si el costado no está
 * en un barrio popular (barrio.js sigue con lo suyo). ctx: { r, s, start, end, width, pt(t, o, h),
 * free(t, o, pad), b (lote de barrio.js con quad), edges, builtAt(x, z), beam(batch, A, B, r, color),
 * motos (lista de barrio.js para motos.js `parkedMotos`, opcional) }.
 * Sin cordón, vereda de baldosa, rejas de jardín ni autos estacionados (sí motos contra las casas): postes de madera con la maraña
 * de cables y acometidas a cada casa y, en los asentamientos, alambrado o chapa en los lotes sin casa
 * sobre la línea.
 */
export function villaStreet(popular, ctx) {
  const { r, s, start, end, width, pt, free, b, edges, builtAt, beam } = ctx;
  const mid = pt((start + end) / 2, 4, 0);
  const zone = popular.at(mid[0], mid[2]);
  if (!zone) return false;
  const seed0 = seedOf(r[0] + s * 3.1, r[1] + start);
  const rnd = (k) => trait(seed0, k, 1000) / 1000;
  // Primera pared a menos de 9 m del borde de la calle, mirando cada 0,5 m (null si no hay).
  const wallAt = (t) => {
    for (let o = 0.4; o < 9; o += 0.5) {
      const [X, , Z] = pt(t, o, 0);
      if (builtAt(X, Z)) return o;
    }
    return null;
  };
  // Asentamiento o conjunto: lotes con frente libre cerrados con alambrado de postes de madera o chapa.
  if (zone.kind !== "villa")
    for (let a = start + 1, k = 0; a < end - 4; a += 9, k++) {
      const d = Math.min(a + 8.8, end - 1);
      if (!free(a, 1.6, 0.8) || !free(d, 1.6, 0.8)) continue;
      if ([a + 1, (a + d) / 2, d - 1].some((t) => (wallAt(t) ?? 99) < 2.2)) continue;
      if (rnd(10 + k) < 0.3) continue;
      const o = 1.6;
      const kind = rnd(30 + k);
      if (kind < (zone.decade >= 1990 ? 0.36 : 0.2)) {
        // Cerco de chapas, tablas y puertas viejas, cada una de su alto y su color (fotos de Commons 910068 a 910110).
        for (let t = a, q = 0; t < d - 0.3; q++) {
          const w = Math.min(d - t, 0.55 + rnd(700 + k * 20 + q) * 0.7),
            h = 1.35 + rnd(701 + k * 20 + q * 3) * 0.6,
            dh = (rnd(702 + k * 20 + q * 3) - 0.5) * 0.12;
          b.quad(pt(t, o, 0.02), pt(t + w - 0.02, o, 0.02), pt(t + w - 0.02, o, h + dh), pt(t, o, h), [0x8f9394, 0x7a5d48, 0x9b8a6d, 0x5f7a86, 0x84503c, 0xa9a598, 0x6d6152, 0x6f8a72][Math.floor(rnd(703 + k * 20 + q * 5) * 8)]);
          t += w;
        }
      } else if (kind < 0.45) {
        // Alambrado con media sombra verde atada (la foto vp1 tiene varios): postes y la tela.
        for (let t = a; t <= d + 0.01; t += (d - a) / Math.max(1, Math.round((d - a) / 2.5)))
          beam(b, pt(t, o, 0), pt(t, o, 1.6), 0.05, WOOD[Math.floor(rnd(t * 3) * 3)]);
        b.quad(pt(a, o + 0.04, 0.15), pt(d, o + 0.04, 0.1), pt(d, o + 0.04, 1.5), pt(a, o + 0.04, 1.55), [0x2b5f4c, 0x31684f, 0x285846][Math.floor(rnd(70 + k) * 3)]);
      } else {
        for (let t = a; t <= d + 0.01; t += (d - a) / Math.max(1, Math.round((d - a) / 2.5)))
          beam(b, pt(t, o, 0), pt(t + (rnd(t * 7) - 0.5) * 0.08, o, 1.35), 0.05, WOOD[Math.floor(rnd(t * 3) * 3)]);
        for (const h of [0.45, 0.85, 1.25]) b.quad(pt(a, o, h), pt(d, o, h), pt(d, o, h + 0.012), pt(a, o, h + 0.012), 0x6f7274);
      }
      const A = pt(a, o, 0),
        D = pt(d, o, 0);
      edges.push([A[0], A[2], D[0], D[2], 0.08]);
    }
  // Motos (agente "motos"; ctx.motos de barrio.js, que las arma con motos.js `parkedMotos`): en el
  // barrio popular la moto es el vehículo de casi todos y se deja en la calle pegada a la casa, de
  // trompa a la pared. Cada ~7 m, en la mitad de los lugares, 1 o 2 con la rueda a 10 cm de la primera
  // pared (si está entre 1,3 y 4 m del borde de la calle). wallAt mira cada 0,5 m: se afina de a 10 cm
  // para que la trompa no entre en la casa.
  if (ctx.motos) {
    const ax = pt(start + 1, 0, 0),
      bx = pt(start, 0, 0),
      ox = pt(start, 1, 0);
    const dx = ax[0] - bx[0],
      dz = ax[2] - bx[2],
      nx = ox[0] - bx[0],
      nz = ox[2] - bx[2];
    for (let a = start + 3, k = 0; a < end - 3; a += 7, k++) {
      if (rnd(500 + k) < 0.5) continue;
      const n = rnd(520 + k) < 0.3 ? 2 : 1;
      for (let j = 0; j < n; j++) {
        const t = a + j * 1.05;
        let w = wallAt(t);
        if (w == null || w > 4) continue;
        for (let q = w - 0.4; q < w; q += 0.1) {
          const [X, , Z] = pt(t, q, 0);
          if (builtAt(X, Z)) {
            w = q;
            break;
          }
        }
        const o = w - 1.05;
        if (o < 0.2 || !free(t, o, 0.5)) continue;
        const tilt = (rnd(540 + k * 3 + j) - 0.5) * 0.7,
          fx = nx + dx * tilt,
          fz = nz + dz * tilt,
          P = pt(t, o, 0);
        ctx.motos.push({ P, fx, fz, seed: seed0 + 31 * k + j });
        edges.push([P[0] - fx * 0.6, P[2] - fz * 0.6, P[0] + fx * 0.6, P[2] + fz * 0.6, 0.35]);
      }
    }
  }
  if (s !== 1) return true;
  // Postes de madera (algo torcidos) cada ~28 m, con el transformador en alguno, y cables: dos de
  // media tensión arriba, el haz de baja y las acometidas colgadas a cada casa de los dos lados.
  const n = Math.max(1, Math.round((end - start) / 28));
  let last;
  for (let i = 0; i <= n && end - start > 10; i++) {
    const t = start + 2 + ((end - start - 4) * i) / n;
    if (!free(t, 0.6, 0.5)) continue;
    const lean = (rnd(200 + i) - 0.5) * 0.5,
      lean2 = (rnd(220 + i) - 0.5) * 0.3;
    const base = pt(t, 0.6, 0),
      head = pt(t + lean, 0.6 + lean2, 7.6);
    edges.push([base[0], base[2], base[0], base[2], 0.13]);
    beam(b, base, head, 0.12, WOOD[i % 3]);
    beam(b, pt(t + lean, -0.4 + lean2, 7.2), pt(t + lean, 1.6 + lean2, 7.2), 0.06, 0x4f4334);
    if (rnd(240 + i) < 0.15) {
      // Transformador: un tambor gris colgado del poste.
      const c = pt(t + lean, 0.6 + lean2 + 0.35, 5.6);
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2,
          a1 = ((k + 1) / 6) * Math.PI * 2;
        b.quad(
          [c[0] + Math.cos(a0) * 0.3, c[1], c[2] + Math.sin(a0) * 0.3],
          [c[0] + Math.cos(a1) * 0.3, c[1], c[2] + Math.sin(a1) * 0.3],
          [c[0] + Math.cos(a1) * 0.3, c[1] + 0.9, c[2] + Math.sin(a1) * 0.3],
          [c[0] + Math.cos(a0) * 0.3, c[1] + 0.9, c[2] + Math.sin(a0) * 0.3],
          0x7d8387,
        );
      }
    }
    // Luminaria en uno de cada dos.
    if (i % 2 === 0) {
      beam(b, pt(t + lean, 0.6, 6), pt(t + lean, -1.4, 6.6), 0.05, 0x5d605f);
      beam(b, pt(t + lean, -1.4, 6.6), pt(t + lean, -2, 6.62), 0.13, 0x454c4a);
    }
    const cable = (A, D, sag, thick, color) => {
      const at = (k) => [A[0] + (D[0] - A[0]) * k, A[1] + (D[1] - A[1]) * k - sag * 4 * k * (1 - k), A[2] + (D[2] - A[2]) * k];
      for (let j = 0; j < 6; j++) {
        const P = at(j / 6),
          Q = at((j + 1) / 6);
        b.quad(P, Q, [Q[0], Q[1] - thick, Q[2]], [P[0], P[1] - thick, P[2]], color);
      }
    };
    if (last) {
      for (const [o, h] of [[-0.2, 7.2], [1.4, 7.2]]) cable(pt(last.t + last.lean, o + last.lean2, h), pt(t + lean, o + lean2, h), 0.02 * (t - last.t), 0.02, 0x3a3c3f);
      if (rnd(230 + i) < 0.1) {
        const [p, q] = [pt(last.t + last.lean, 1.4 + last.lean2, 7.2), pt(t + lean, 1.4 + lean2, 7.2)];
        zapatillas((...v) => b.quad(...v), p.map((v, k) => (v + q[k]) / 2 - (k === 1 ? 0.02 * (t - last.t) : 0)), (r[2] - r[0]) / r.lengthM, (r[3] - r[1]) / r.lengthM, i);
      }
      // Haz de baja tensión y dos o tres cables más, colgados distinto (los que se fueron sumando).
      for (let k = 0; k < 4; k++) {
        const h = 5.4 - k * 0.35;
        cable(pt(last.t + last.lean, 0.75, h), pt(t + lean, 0.75, h), (0.03 + rnd(260 + i * 4 + k) * 0.03) * (t - last.t), k ? 0.018 : 0.04, 0x2c2e30);
      }
    }
    // Acometidas: de 5 a 10 cables del poste a las casas de los dos lados, a 3 m de alto en la pared.
    const count = 5 + Math.floor(rnd(300 + i) * 6);
    for (let k = 0; k < count; k++) {
      const across = rnd(320 + i * 11 + k) < 0.5;
      const along = t + (rnd(340 + i * 11 + k) - 0.5) * 26;
      if (along < start || along > end) continue;
      const P = across ? (tt, o, h) => pt(tt, -width - o, h) : pt;
      let o = null;
      for (let q = 0.4; q < 9; q += 0.7) {
        const [X, , Z] = P(along, q, 0);
        if (builtAt(X, Z)) {
          o = q;
          break;
        }
      }
      if (o == null) continue;
      const A = pt(t + lean, 0.75, 5.2 - (k % 4) * 0.3),
        D = P(along, o - 0.05, 2.7 + rnd(360 + k) * 0.6);
      cable(A, D, 0.02 * Math.hypot(D[0] - A[0], D[2] - A[2]), 0.012, 0x2f3134);
    }
    last = { t, lean, lean2 };
  }
  return true;
}
