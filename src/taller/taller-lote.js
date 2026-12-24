// Talleres: dónde va cada uno y qué ocupa. No salen de ningún mapa: se reparten, a lo sumo uno por tesela de ~2 km, en
// tres de cada cuatro, siempre en el mismo lugar. El lote se reserva como el de una estación (forecourt.js), así que
// casas, cercos, árboles y autos estacionados le dejan sitio. El edificio, en taller.js.
import { Forecourt } from "../barrios/forecourt.js";
import { box } from "../fisica/collide.js";
import { closest } from "../fisica/physics.js";
import { fichaTaller } from "./taller-nombre.js";

export const LOT = { w: 17, d: 21 };
// Edificio, en ejes del lote (z hacia la calle): galpón de 15 × 10 al fondo con dos bocas; la izquierda, abierta.
export const SHED = { x: 0, z: -4.6, w: 15, d: 10, h: 5.2, bays: [[-6.6, -0.9], [0.9, 6.6]] };

export class Workshop extends Forecourt {
  constructor(x, z, angle) {
    super({ id: "taller", brand: "Taller", taller: true, w: LOT.w, d: LOT.d, angle }, x, z);
    this.aw = LOT.w / 2;
    this.ad = LOT.d / 2;
  }
  islands() {
    return [];
  }
  /** Quién es: nombre, colores, techo (taller-nombre.js). */
  get ficha() {
    return (this._ficha ??= fichaTaller(this.semilla || 0));
  }
  get nombre() {
    return this.ficha.nombre;
  }
  /** Altura del lote: la de la calle en el frente (cordón a 2,6 m), promediada en el ancho de la entrada. */
  nivel(alto) {
    let y = 0;
    for (const u of [-6, -2, 2, 6]) y += alto(...this.point(u, LOT.d / 2 + 5)) / 4;
    return y;
  }
  /** Donde se deja el auto: afuera, frente a la boca abierta, mirando para adentro. */
  arrival() {
    const [x, z] = this.point(-3.75, 5);
    return { x, z, h: this.angle };
  }
  /** Abre la persiana con un auto a menos de 17 m de la boca y la baja cuando se va. Devuelve si se movió. */
  abrir(x, z, dt) {
    const [u, v] = this.local(x, z),
      cerca = Math.hypot(u + 3.75, v - (SHED.z + SHED.d / 2)) < (this.abierta ? 21 : 17);
    this.abierta = cerca;
    const antes = (this.puerta ??= 0);
    this.puerta = Math.min(1, Math.max(0, antes + (cerca ? dt / 1.3 : -dt / 2.2)));
    return this.puerta !== antes;
  }
  /** Adentro del lote, con el auto entero sobre el piso. */
  parked(x, z) {
    return this.edge(x, z) < -0.8;
  }
  obstacles(x, z, R, out) {
    if (this.edge(x, z) > R + 1) return;
    const wall = (a, b, hu, hv) => {
      const [X, Z] = this.point(a, b);
      box(out, X, Z, this.c, this.s, hu, hv);
    };
    const { w, d, z: cz } = SHED,
      front = cz + d / 2;
    wall(0, cz - d / 2 + 0.1, w / 2, 0.1);
    for (const s of [-1, 1]) wall(s * (w / 2 - 0.1), cz, 0.1, d / 2);
    // Pilares de las bocas, la persiana baja de la derecha y el banco de trabajo del fondo.
    wall(0, front - 0.15, 0.9, 0.15);
    for (const s of [-1, 1]) wall(s * 7.05, front - 0.15, 0.45, 0.15);
    wall(3.75, front - 0.15, 2.85, 0.1);
    // La boca izquierda, mientras la persiana no subió lo que mide un auto (taller.js puerta).
    if (this.puerta < 0.55) wall(-3.75, front - 0.15, 2.85, 0.1);
    wall(-3.75, cz - d / 2 + 0.65, 2.4, 0.4);
    // Estantería y gabinete de la pared izquierda.
    wall(-7.05, -3.9, 0.3, 2.1);
  }
  hit(x, z) {
    const near = [];
    this.obstacles(x, z, 1.1, near);
    return near.some((e) => closest(x, z, e).d < 1.1);
  }
}

// Azar fijo por tesela.
function random(i, j) {
  let a = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const LIKED = { tertiary: 0, secondary: 1, minor: 4, primary: 4, trunk: 6 };
const inRing = (ring, x, z) => {
  let odd = false;
  for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
    const [a, b] = ring[k],
      [c, d] = ring[l];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) odd = !odd;
  }
  return odd;
};

/**
 * roads: [{ path, w, kind, ok }] (ok: asfaltada, a nivel y no rampa: se puede poner sobre ella; las demás sólo
 * estorban). buildings: [{ ring, h }]. blocked: anillos de agua, plazas, escuelas... level(x, z): el terreno.
 * box: [x0, z0, lado] de la tesela. Devuelve un Workshop o null.
 */
export function placeWorkshop({ i, j, roads, buildings, blocked, sites, level, box: [X, Z, S], chance = 0.75, tries = 90 }) {
  const rnd = random(i, j);
  if (rnd() > chance) return null;
  const segs = [],
    good = [];
  let total = 0;
  for (const r of roads)
    for (let k = 1; k < r.path.length; k++) {
      const [a, b] = r.path[k - 1],
        [c, d] = r.path[k],
        L = Math.hypot(c - a, d - b);
      if (L < 0.1) continue;
      const s = [a, b, c, d, r.w];
      segs.push(s);
      if (r.ok && r.kind in LIKED && L > 24) good.push({ s, L, r, at: (total += L) });
    }
  if (!good.length) return null;
  const boxes = (rings) =>
    rings.map((ring) => {
      const xs = ring.map((q) => q[0]),
        zs = ring.map((q) => q[1]);
      return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    });
  const bb = boxes(buildings.map((b) => b.ring)),
    tb = boxes(blocked);
  let best = null,
    cost = 60;
  for (let n = 0; n < tries; n++) {
    const pick = rnd() * total,
      g = good.find((q) => q.at >= pick) || good.at(-1),
      side = rnd() < 0.5 ? -1 : 1,
      t = (12 + rnd() * (g.L - 24)) / g.L,
      [a, b, c, d, w] = g.s,
      ux = (c - a) / g.L,
      uz = (d - b) / g.L,
      // Hacia la calle desde el lote.
      nx = -uz * side,
      nz = ux * side,
      off = w / 2 + 2.6 + LOT.d / 2,
      x = a + (c - a) * t - nx * off,
      z = b + (d - b) * t - nz * off;
    if (x < X + 40 || x > X + S - 40 || z < Z + 40 || z > Z + S - 40) continue;
    if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 90)) continue;
    // z del lote = (-s, c) = (nx, nz)
    const shop = new Workshop(x, z, Math.atan2(-nx, nz));
    let price = LIKED[g.r.kind] + rnd() * 4;
    if (price >= cost) continue;
    const spots = [];
    for (const p of [-1, -0.5, 0, 0.5, 1]) for (const q of [-1, -0.33, 0.33, 1]) spots.push(shop.point(p * shop.aw, q * shop.ad));
    // Ninguna otra calle encima ni pegada (la propia pasa a 2,6 m del borde).
    if (segs.some((s) => Math.min(s[0], s[2]) < x + 40 && Math.max(s[0], s[2]) > x - 40 && Math.min(s[1], s[3]) < z + 40 && Math.max(s[1], s[3]) > z - 40 && spots.some(([p, q]) => closest(p, q, s).d < s[4] / 2 + 2.3))) continue;
    if (tb.some((b, k) => b[0] < x + 14 && b[2] > x - 14 && b[1] < z + 14 && b[3] > z - 14 && spots.some(([p, q]) => inRing(blocked[k], p, q)))) continue;
    let heights = spots.map(([p, q]) => level(p, q));
    const drop = Math.max(...heights) - Math.min(...heights);
    if (drop > 1.6) continue;
    price += drop * 8;
    // Las casas de abajo se sacan enteras: que sean pocas, bajas y chicas.
    for (let k = 0; k < bb.length && price < cost; k++) {
      const b = bb[k];
      if (b[0] > x + 14 || b[2] < x - 14 || b[1] > z + 14 || b[3] < z - 14) continue;
      const { ring, h } = buildings[k];
      if (!spots.some(([p, q]) => inRing(ring, p, q)) && !ring.some(([p, q]) => shop.edge(p, q) < 0.8)) continue;
      const size = (b[2] - b[0]) * (b[3] - b[1]);
      price += h > 10 || size > 900 ? 1000 : 1 + size / 150;
    }
    if (price < cost) (cost = price), (best = shop);
  }
  // Por tesela y no por posición: las coordenadas del juego cambian según dónde se aparece.
  if (best) best.semilla = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0;
  return best;
}
