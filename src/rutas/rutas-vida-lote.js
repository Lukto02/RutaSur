// Rutas con vida: dónde va cada cosa al costado de las rutas del campo y qué ocupa. Paradores con parrilla y camiones,
// puestos de venta de lo que da cada región, altares del Gauchito Gil y la Difunta Correa, garitas de colectivo y el
// aviso amarillo de animales sueltos. No salen de ningún mapa: se reparten con el azar de la tesela, siempre en el mismo
// lugar, como los talleres (taller-lote.js). Sin three.js; los modelos, en rutas-vida.js.
//
// Lo que ya pone roadside.js (alambrados, carteles verdes, mojones, peajes, controles y los comercios de OpenStreetMap)
// no se repite: se esquiva (`avoid`).
import { Forecourt } from "../barrios/forecourt.js";
import { box } from "../fisica/collide.js";
import { closest } from "../fisica/physics.js";

/**
 * Cada cosa: lote (w a lo largo de la ruta, d hacia el campo), gap: del borde de la calzada al lote, km: cuántas por km de
 * ruta según la clase, max: tope por tesela, drop: desnivel que acepta en el lote.
 */
export const TIPOS = {
  parador: { w: 46, d: 27, gap: 3.2, km: { trunk: 0.07, primary: 0.07, secondary: 0.03 }, max: 1, drop: 1.3 },
  puesto: { w: 13, d: 8, gap: 3.2, km: { trunk: 0.08, primary: 0.09, secondary: 0.07, tertiary: 0.02 }, max: 1, drop: 0.6 },
  altar: { w: 8, d: 6, gap: 4, km: { trunk: 0.1, primary: 0.11, secondary: 0.1, tertiary: 0.06 }, max: 1, drop: 0.6 },
  parada: { w: 7, d: 4.4, gap: 2.8, km: { trunk: 0.1, primary: 0.13, secondary: 0.12, tertiary: 0.08 }, max: 1, drop: 0.5 },
  aviso: { w: 1.4, d: 1.4, gap: 2.9, km: { trunk: 0.09, primary: 0.1, secondary: 0.1, tertiary: 0.06 }, max: 1, drop: 1 },
};

/** Qué se vende en el puesto según el lugar. */
export function venta(bioma, lat, lon) {
  if (lat < -36.8 && lat > -41.2 && lon < -64.5 && lon > -71) return "fruta"; // Alto Valle y valle medio
  if (bioma === "serrano" || bioma === "pastizal") return "alfajores";
  if (["selva", "campos", "ibera", "delta", "chacoHumedo"].includes(bioma) || (lat > -32.5 && lon > -59.2)) return "naranjas"; // con Concordia y Chajarí
  if (["puna", "altosAndes", "yungas"].includes(bioma) || (lat > -29.5 && lon < -64.5)) return "tejidos";
  if (["estepa", "bosque"].includes(bioma)) return "tortas";
  if (bioma === "monte") return "fruta"; // oasis de Cuyo
  return "salame";
}
// Parte de los altares que son del Gauchito Gil (rojo); el resto, de la Difunta Correa (botellas de agua): nacieron en
// Corrientes y en San Juan, y cada uno abunda en lo suyo.
const gauchito = (bioma, lon) => (["selva", "campos", "ibera", "delta", "chaco", "chacoHumedo"].includes(bioma) ? 0.88 : lon < -66 ? 0.35 : 0.65);

// Lo sólido de cada cosa, en ejes del lote: ["caja", x, z, medio ancho, medio fondo] o ["palo", x, z, radio] o
// ["barra", x0, z0, x1, z1, radio]. Los modelos de rutas-vida.js salen de estas mismas medidas.
export const CASA = { x: 12.5, z: -7.2, w: 15, d: 7.6, h: 3.3, galeria: 3.4 };
export const PARRILLA = { x: 1.2, z: -8.6 };
export const PLAZAS = [-19.6, -15.2, -10.8, -6.4]; // lugares para camiones, en batería y de culata al campo
export const TOTEM = { x: 21.4, z: 11.6 };
export const MESAS = [[2.6, -2.2], [8.2, 0.9], [14.4, 1.1], [20, 0.7]];
const frente = CASA.z + CASA.d / 2 + CASA.galeria;
export const SOLIDOS = {
  parador: [
    ["caja", CASA.x, CASA.z, CASA.w / 2, CASA.d / 2],
    ...[-1, -1 / 3, 1 / 3, 1].map((k) => ["palo", CASA.x + k * (CASA.w / 2 - 0.3), frente - 0.15, 0.1]),
    ["caja", PARRILLA.x, PARRILLA.z, 1.7, 0.6],
    ...MESAS.map(([x, z]) => ["palo", x, z, 0.75]),
    ["caja", TOTEM.x, TOTEM.z, 0.22, 1.2],
  ],
  puesto: [
    ["caja", 0, -0.9, 2.5, 0.75],
    ["palo", -2.6, 1, 0.07],
    ["palo", 2.6, 1, 0.07],
    ["barra", 4.4, 2.7, 5.6, 2.7, 0.12],
  ],
  altar: [
    ["caja", 0, -0.9, 0.85, 0.6],
    ["palo", -2.4, 0.1, 0.06],
    ["palo", 2.4, 0.1, 0.06],
  ],
  parada: [
    ["barra", -1.9, -1.1, 1.9, -1.1, 0.12],
    ["barra", -1.9, -1.1, -1.9, 0.7, 0.12],
    ["barra", 1.9, -1.1, 1.9, 0.7, 0.12],
    ["palo", 2.9, 1.5, 0.05],
  ],
  aviso: [["palo", 0, 0, 0.06]],
};
// Lo que ocupa un camión estacionado: medio largo del eje de la cápsula (sin las puntas redondas) y radio.
const CAMION = { z: -1.4, half: 7.4, r: 1.32 };

/**
 * Altura (m) a la que se apoya lo que se construye en el lote. La losa de la garita, a la del punto más alto que tapa: si no, con la banquina en subida
 * el ripio la cubre y los que esperan quedan sin pies.
 */
export function alturaLote(s, height) {
  let y = height(s.x, s.z);
  if (s.costado === "parada") for (const u of [-2.3, 0, 2.3]) for (const v of [-1.4, 1.2]) y = Math.max(y, height(...s.point(u, v)) + 0.02);
  return y;
}

export class Costado extends Forecourt {
  /** tipo: de TIPOS. (x, z): centro del lote; angle: con el eje z del lote hacia la ruta (como el taller). */
  constructor(tipo, x, z, angle, extra = {}) {
    const { w, d } = TIPOS[tipo];
    super({ id: "costado", brand: "", costado: tipo, w, d, angle, ...extra }, x, z);
    this.aw = w / 2;
    this.ad = d / 2;
    this.camiones ??= [];
  }
  islands() {
    return [];
  }
  /** Como `edge`, pero llega hasta el asfalto: en la entrada tampoco van arbustos, cercos ni carteles. */
  yardEdge(x, z) {
    const [a, b] = this.local(x, z);
    return Math.max(Math.abs(a) - this.aw, -b - this.ad, b - this.ad - this.gap);
  }
  /** Contorno que se nivela sin cuneta (relieve.js), del fondo del lote al asfalto. */
  ring() {
    const a = this.aw + 6,
      b = this.ad;
    return [[-a, -b - 2], [a, -b - 2], [a, b + this.gap + 1], [-a, b + this.gap + 1]].map(([u, v]) => this.point(u, v));
  }
  /** Las cápsulas del lote ([ax, az, bx, bz, r], collide.js), armadas una sola vez. */
  capsules() {
    if (this.caps) return this.caps;
    const out = [];
    for (const [k, a, b, c, d, r] of SOLIDOS[this.costado])
      if (k === "caja") box(out, ...this.point(a, b), this.c, this.s, c, d);
      else if (k === "palo") out.push([...this.point(a, b), ...this.point(a, b), c]);
      else out.push([...this.point(a, b), ...this.point(c, d), r]);
    for (const { plaza } of this.camiones) out.push([...this.point(PLAZAS[plaza], CAMION.z - CAMION.half), ...this.point(PLAZAS[plaza], CAMION.z + CAMION.half), CAMION.r]);
    return (this.caps = out);
  }
  obstacles(x, z, R, out) {
    if (this.edge(x, z) > R + 1) return;
    for (const c of this.capsules()) if (closest(x, z, c).d < R + c[4]) out.push(c);
  }
  hit(x, z) {
    return this.edge(x, z) < 1.5 && this.capsules().some((c) => closest(x, z, c).d < 1.1 + c[4]);
  }
}

// Azar fijo por tesela (el de taller-lote.js con otra sal: no salen en los mismos lugares).
function random(i, j, salt) {
  let a = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const inRing = (ring, x, z) => {
  let odd = false;
  for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
    const [a, b] = ring[k],
      [c, d] = ring[l];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) odd = !odd;
  }
  return odd;
};
const bounds = (ring) => {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const [x, z] of ring) {
    if (x < a) a = x;
    if (x > c) c = x;
    if (z < b) b = z;
    if (z > d) d = z;
  }
  return { ring, a, b, c, d };
};
// Zona urbana del mapa base: adentro no va nada de esto. El resto de los usos con borde propio tampoco se pisa.
const PUEBLO = new Set(["residential", "suburb", "quarter", "neighbourhood", "commercial", "retail", "industrial"]);

/** Lo que placeCostados necesita, de las capas del mapa base. each: el de World.load; widths: carriageway.js WIDTHS. */
export function gather(each, widths) {
  const out = { roads: [], buildings: [], blocked: [], towns: [], stops: [] };
  each("transportation", (p, r, type) => {
    if (type !== 2 || p.brunnel === "tunnel" || !(widths[p.class] || p.class === "rail")) return;
    const ok = !p.brunnel && !p.ramp && !p.layer && p.surface !== "unpaved";
    for (const path of r) out.roads.push({ path, w: widths[p.class] || 8, kind: p.class, ok, oneway: p.oneway || 0 });
  });
  each("building", (p, r, type) => type === 3 && out.buildings.push(r[0]));
  // La capa "park" son las áreas protegidas (los Valles Calchaquíes enteros): por adentro la ruta es una ruta más.
  for (const name of ["water", "landuse"])
    each(name, (p, r, type) => {
      if (type !== 3) return;
      (PUEBLO.has(p.class) ? out.towns : out.blocked).push(...(PUEBLO.has(p.class) ? r : [r[0]]));
    });
  each("poi", (p, r) => p.subclass === "bus_stop" && out.stops.push(r[0][0]));
  return out;
}

/**
 * Los lotes de la tesela (i, j): [Costado]. roads: [{ path, w, kind, ok, oneway }] (ok: asfaltada, a nivel y no rampa);
 * buildings, towns, blocked: anillos; stops: paradas ya mapeadas; sites: estaciones y talleres; avoid: lo de roadside.js
 * ([{ x, z, r }]); level(x, z): el terreno; ll(x, z) → [lat, lon]; bioma: su id; box: [x0, z0, lado] de la tesela.
 */
export function placeCostados({ i, j, roads, buildings = [], blocked = [], towns = [], stops = [], sites = [], avoid = [], level, ll, bioma, box: [X, Z, S] }) {
  const cells = new Map(),
    km = new Map(),
    C = 256,
    segs = [];
  for (const r of roads) {
    const service = r.kind === "service" || r.kind === "track" || r.kind === "rail";
    for (let k = 1; k < r.path.length; k++) {
      const [a, b] = r.path[k - 1],
        [c, d] = r.path[k],
        L = Math.hypot(c - a, d - b);
      if (L < 0.1) continue;
      segs.push({ line: [a, b, c, d], w: r.w, r, L });
      if (!service)
        for (let t = 8; t < L + 8; t += 16) {
          const x = a + ((c - a) * Math.min(t, L)) / L,
            z = b + ((d - b) * Math.min(t, L)) / L;
          if (x < X || x > X + S || z < Z || z > Z + S) continue;
          const q = Math.floor(x / C) + "," + Math.floor(z / C);
          km.set(q, (km.get(q) || 0) + Math.min(16, L - t + 8));
        }
    }
  }
  // Campo: menos de 6 km de calle por km² alrededor (la misma cuenta que city.js) y pocas casas mapeadas.
  const homes = new Map();
  for (const ring of buildings) {
    const q = Math.floor(ring[0][0] / 64) + "," + Math.floor(ring[0][1] / 64);
    homes.set(q, (homes.get(q) || 0) + 1);
  }
  const urban = towns.map(bounds),
    shut = blocked.map(bounds);
  const rural = (x, z) => {
    let sum = 0,
      n = 0;
    const a = Math.floor(x / C),
      b = Math.floor(z / C);
    for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) sum += km.get(u + "," + v) || 0;
    const w = Math.min(X + S, (a + 2) * C) - Math.max(X, (a - 1) * C),
      h = Math.min(Z + S, (b + 2) * C) - Math.max(Z, (b - 1) * C);
    if (sum / Math.max(1, w * h) >= 0.006) return false;
    const p = Math.floor(x / 64),
      q = Math.floor(z / 64);
    for (let u = p - 1; u <= p + 1; u++) for (let v = q - 1; v <= q + 1; v++) n += homes.get(u + "," + v) || 0;
    if (n > 6) return false;
    return !urban.some((t) => x > t.a - 60 && x < t.c + 60 && z > t.b - 60 && z < t.d + 60 && (inRing(t.ring, x, z) || inRing(t.ring, x + 60, z) || inRing(t.ring, x - 60, z) || inRing(t.ring, x, z + 60) || inRing(t.ring, x, z - 60)));
  };
  // Los tramos donde puede ir algo, con su largo de campo: una autovía son dos calzadas, media ruta cada una.
  const good = [];
  for (const s of segs) {
    if (!s.r.ok || !(s.r.kind in TIPOS.altar.km) || s.L < 6) continue;
    const [a, b, c, d] = s.line,
      n = Math.max(1, Math.round(s.L / 120));
    for (let k = 0; k < n; k++) {
      const t0 = k / n,
        t1 = (k + 1) / n,
        x = a + ((c - a) * (t0 + t1)) / 2,
        z = b + ((d - b) * (t0 + t1)) / 2;
      if (x < X || x > X + S || z < Z || z > Z + S || !rural(x, z)) continue;
      good.push({ s, t0, t1, m: (s.L / n) * (s.r.oneway ? 0.5 : 1) });
    }
  }
  const out = [];
  if (!good.length) return out;
  // Los tramos por celda de 64 m: recién acá, que en una tesela de ciudad no hace falta.
  for (const s of segs) {
    const [a, b, c, d] = s.line;
    for (let u = Math.floor((Math.min(a, c) - 16) / 64); u <= Math.floor((Math.max(a, c) + 16) / 64); u++)
      for (let v = Math.floor((Math.min(b, d) - 16) / 64); v <= Math.floor((Math.max(b, d) + 16) / 64); v++) {
        const q = u + "," + v;
        if (!cells.has(q)) cells.set(q, []);
        cells.get(q).push(s);
      }
  }
  const [lat, lon] = ll(X + S / 2, Z + S / 2);
  let salt = 0;
  for (const [tipo, T] of Object.entries(TIPOS)) {
    const rnd = random(i, j, ++salt);
    // Los de esta clase, pesados por cuántos por km le tocan.
    let want = 0;
    const list = [];
    for (const g of good) {
      const k = T.km[g.s.r.kind] || 0;
      if (k) list.push({ ...g, at: (want += (g.m * k) / 1000) });
    }
    // `want` es la cuenta esperada en la tesela; el tope recorta poco (una tesela rara vez pasa de 5 km de ruta).
    let n = Math.min(T.max, Math.floor(want + rnd()));
    for (let tries = 0; n > 0 && tries < 60; tries++) {
      const pick = rnd() * want,
        g = list.find((q) => q.at >= pick) || list.at(-1),
        [a, b, c, d] = g.s.line,
        t = g.t0 + rnd() * (g.t1 - g.t0),
        ux = (c - a) / g.s.L,
        uz = (d - b) / g.s.L,
        coin = rnd() < 0.5 ? 1 : -1,
        // En las de mano única, a la derecha del que pasa (del otro lado está el cantero).
        side = g.s.r.oneway || coin,
        nx = uz * side,
        nz = -ux * side,
        off = g.s.w / 2 + T.gap + T.d / 2,
        x = a + (c - a) * t - nx * off,
        z = b + (d - b) * t - nz * off,
        edge = Math.max(T.w, T.d) / 2 + 18;
      if (x < X + edge || x > X + S - edge || z < Z + edge || z > Z + S - edge) continue;
      if (sites.some((s) => Math.hypot(s.x - x, s.z - z) < 90 + T.w / 2)) continue;
      if (out.some((s) => Math.hypot(s.x - x, s.z - z) < 220)) continue;
      if (avoid.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + T.w / 2)) continue;
      if (tipo === "parada" && stops.some((q) => Math.hypot(q[0] - x, q[1] - z) < 300)) continue;
      const lot = new Costado(tipo, x, z, Math.atan2(-nx, nz), { gap: T.gap, via: g.s.r.kind });
      const spots = [],
        nu = Math.max(1, Math.ceil(T.w / 6)),
        nv = Math.max(1, Math.ceil(T.d / 6));
      for (let p = 0; p <= nu; p++) for (let q = 0; q <= nv; q++) spots.push(lot.point((p / nu - 0.5) * T.w, (q / nv - 0.5) * T.d));
      // Ninguna calzada ni vía encima ni pegada; la propia, a la distancia justa a todo el largo (en una curva cerrada no).
      const near = new Set();
      for (const [px, pz] of spots) for (const s of cells.get(Math.floor(px / 64) + "," + Math.floor(pz / 64)) || []) near.add(s);
      let bad = false;
      for (const s of near) if ((bad = spots.some(([px, pz]) => closest(px, pz, s.line).d < s.w / 2 + 2.3))) break;
      if (bad) continue;
      const own = (px, pz) => {
        let best = Infinity;
        for (const s of cells.get(Math.floor(px / 64) + "," + Math.floor(pz / 64)) || []) if (s.r === g.s.r) best = Math.min(best, closest(px, pz, s.line).d - s.w / 2);
        return best;
      };
      if (T.w > 10 && [-0.5, 0.5].some((p) => own(...lot.point(p * T.w, T.d / 2)) > T.gap + 5)) continue;
      const r = Math.hypot(T.w, T.d) / 2;
      if (shut.some((q) => q.a < x + r && q.c > x - r && q.b < z + r && q.d > z - r && spots.some(([px, pz]) => inRing(q.ring, px, pz)))) continue;
      // Sin tirar casas.
      if (buildings.some((ring) => Math.abs(ring[0][0] - x) < r + 60 && Math.abs(ring[0][1] - z) < r + 60 && (ring.some(([px, pz]) => lot.edge(px, pz) < 4) || inRing(ring, x, z)))) continue;
      // Con la calzada de adelante, que queda casi al nivel del lote (world.js nivela hasta 20 m).
      const heights = [...spots, ...[-1, 0, 1].map((p) => lot.point(p * lot.aw, lot.ad + T.gap + g.s.w / 2))].map(([px, pz]) => level(px, pz));
      if (!(Math.max(...heights) - Math.min(...heights) <= T.drop)) continue;
      detail(lot, rnd, bioma, lat, lon);
      out.push(lot);
      n--;
    }
  }
  return out;
}

// Lo propio de cada uno: qué vende, de quién es el altar, cuántos camiones, qué cartel. `dir`: el sentido de marcha que
// tiene el lote a su derecha (rumbo del juego: adelante es (sin h, -cos h)).
function detail(lot, rnd, bioma, lat, lon) {
  lot.seed = Math.floor(rnd() * 1e6);
  lot.dir = lot.angle - Math.PI / 2;
  if (lot.costado === "puesto") lot.vende = venta(bioma, lat, lon);
  if (lot.costado === "altar") lot.santo = rnd() < gauchito(bioma, lon) ? "gauchito" : "difunta";
  if (lot.costado === "aviso") lot.especie = ["puna", "altosAndes"].includes(bioma) ? "llama" : bioma === "estepa" ? "oveja" : "vaca";
  if (lot.costado === "parador") {
    const plazas = [0, 1, 2, 3].filter(() => rnd() < 0.6);
    if (!plazas.length) plazas.push(Math.floor(rnd() * 4));
    lot.camiones = plazas.map((plaza) => ({ plaza, seed: Math.floor(rnd() * 1e4) }));
  }
}

/** Lo que ya puso roadside.js con datos de OpenStreetMap (roadsideData), para no amontonar ni repetir. */
export const avoided = (data) => [
  ...(data?.tolls || []).map((q) => ({ x: q.x, z: q.z, r: 450 })),
  ...(data?.shops || []).map((q) => ({ x: q.x, z: q.z, r: q.kind === 3 ? 400 : 130 })),
  ...(data?.silos || []).map((q) => ({ x: q.x, z: q.z, r: q.r + 15 })),
];
