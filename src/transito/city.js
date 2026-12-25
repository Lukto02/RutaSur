// Tránsito por las calles reales alrededor del jugador: autos que salen de los tramos de calle de
// las teselas cargadas (world.js: `t.roads`, [x, z, u, v, w, clase, …] con oneway, lanes,
// laneCount, bridge, ramp, dirt), van por su mano (por la derecha; en las de mano única, en su
// sentido), frenan detrás de otros (modelo IDM), en los semáforos (signals.js) y en las esquinas
// (prioridad de la avenida y, entre iguales, del que viene por la derecha), esquivan los autos
// estacionados corriéndose en el carril y, si los chocan, patinan, se paran un rato y vuelven a su
// carril. En las avenidas de varios carriles pasan al lento por la izquierda y vuelven; al doblar a
// la izquierda esperan a los que vienen de frente; los colectivos paran en las paradas. Ponen la
// luz de giro al doblar, al cambiar de carril y en la parada.
// En las rutas de doble mano con un carril por mano se adelantan por la mano contraria si se ve la
// ruta libre bastante lejos; desde las colectoras y los accesos (`ramp`) se meten detrás de los que
// vienen por la autopista. Camiones: semis y camiones con acoplado con el remolque articulado
// (trucks.js trailerFollow), arrancan despacio, van a 80 y doblan más abiertos; muchos en las rutas y
// pocos en el centro. Motos (110 de reparto): salen rápido y entre dos filas paradas avanzan por la
// línea entre los carriles, con cuidado.
//
// Lo visual no está acá: City recibe un `view` (fleet.js) con add / set / remove / flush, para poder
// cambiar los modelos sin tocar el comportamiento.
import { pieMeta } from "../vehiculos/moto-pie.js";
import { Ritmo } from "./ritmo.js";
import { FUERZAS, MOVILES } from "../policia/moviles.js";
import { ladoMixto, noPasar } from "../rutas/rutas-detalle-plan.js";
import { crash, flat, pair, resolve } from "../fisica/collide.js";
import { entero } from "../fisica/sano.js";
import { clamp } from "../fisica/physics.js";
import { CYCLE, signalState } from "../calles/signals.js";
import { apurar, cantar, dobleFila, pasaEnAmarillo, sinGuiño } from "./criollo.js";
import { deckAt } from "../calles/bridges.js";
import { trailerFollow } from "../vehiculos/trucks.js";
import { KINDS, pickKind, pickColor } from "../vehiculos/vehicles.js";
import { caravana } from "./caravana.js";
import { mirar, correr, frenar, playasDe, enZona } from "./peaje-transito.js";
import { Giros, izquierdaVedada, salidas, seguir } from "../calles/giros.js";
import { dejarlo, parada } from "./colectivos.js";
import { encarar, medidas, mira, volante } from "./largos.js";
import { cuantos, libreaDe } from "./taxis.js";

// Clases de calle por donde anda el tránsito, su prioridad, su velocidad (km/h: la máxima argentina
// de cada tipo; si el tramo trae `maxspeed` de OSM, ésa) y cuánto tránsito llevan (peso para elegir
// dónde aparece un auto). Los accesos (`ramp`) tienen un poco menos de prioridad que la calle a la que
// se meten.
const RANK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, minor: 1 };
const LIMIT = { motorway: 130, trunk: 110, primary: 60, secondary: 60, tertiary: 40, minor: 40 };
// En el campo la ruta provincial no es una avenida (60): 100 y 90 km/h.
const RURAL = { primary: 100, secondary: 90, tertiary: 60 };
// Vehículos andando por km y por carril a media tarde, en la ciudad y en el campo. Antes, uno cada 70 m de calle con
// tope en 28, igual en la Panamericana que en las Altas Cumbres y a cualquier hora. Son órdenes de magnitud: una
// autopista urbana cargada (1.200 por hora y carril a 100 km/h) da 12; una ruta de 4.000 por día, 1,5.
const FLOW = {
  city: { motorway: 13, trunk: 11, primary: 10, secondary: 7, tertiary: 5, minor: 1.2 },
  rural: { motorway: 5, trunk: 2.5, primary: 1.6, secondary: 0.8, tertiary: 0.3, minor: 0.1 },
};
// Parte de ese tránsito según la hora (de 0 a 23): picos de 8 y de 18, casi nada de madrugada.
const DAY = [0.2, 0.12, 0.08, 0.07, 0.1, 0.25, 0.6, 1, 1.2, 1, 0.95, 1, 1.05, 1, 1, 1, 1.05, 1.2, 1.25, 1.1, 0.85, 0.6, 0.45, 0.3];
export function hourly(h) {
  const a = Math.floor(h) % 24,
    k = h - Math.floor(h);
  return DAY[a] * (1 - k) + DAY[(a + 1) % 24] * k;
}
// La calle de barrio de una mano es casi siempre del centro o cerca (3 por km y carril, a 25 km/h unos 75 por hora).
// Para repartir el cupo: rutas y autopistas, avenidas, calles.
const group = (e) => (e.rank >= 4.5 && RANK[e.kind] >= 5 ? 2 : e.rank >= 2.5 ? 1 : 0);
export const flow = (e) => (!e.rural && e.kind === "minor" && e.oneway ? 3 : FLOW[e.rural ? "rural" : "city"][e.kind]) * e.lanes * (e.oneway ? 1 : 2) * (e.ramp ? 0.5 : 1);
// Masa por tipo de vehículo (kg; los camiones, con carga media).
const MASS = { hatch: 1050, sedan: 1250, suv: 1600, pickup: 1950, van: 1750, old: 1100, bus: 12000, truck: 8000, semi: 28000, acoplado: 30000, moto: 190 };
// IDM: aceleración cómoda, frenada cómoda, separación mínima (m) y tiempo de seguimiento (s).
const IDM = { a: 1.7, b: 2.4, s0: 2.2, T: 1.3 };
// Los que manejan distinto: camiones (arrancan despacio, frenan antes, dejan más lugar, 80 km/h como
// manda la ley; turn: cuánto más despacio doblan; late: metros que estiran la esquina para doblar más
// abierto; minRank: no se meten en calles más chicas que ésa) y motos (salen rápido, siguen más
// cerca; una 110 no pasa de ~85).
const DRIVE = {
  // Colectivo: con los parámetros del auto doblaba cerrado y se metía en la mano del que esperaba en la esquina.
  bus: { a: 1.1, b: 2.0, s0: 2.6, T: 1.5, vmax: 90 / 3.6, turn: 0.75, late: 2.5, minRank: 0 },
  truck: { a: 0.8, b: 2.0, s0: 3, T: 1.7, vmax: 80 / 3.6, turn: 0.8, late: 1.5, minRank: 1 },
  semi: { a: 0.5, b: 1.8, s0: 3.5, T: 1.9, vmax: 80 / 3.6, turn: 0.7, late: 4, minRank: 3 },
  acoplado: { a: 0.5, b: 1.8, s0: 3.5, T: 1.9, vmax: 80 / 3.6, turn: 0.7, late: 4, minRank: 3 },
  moto: { a: 2.8, b: 3.0, s0: 1.6, T: 1.0, vmax: 85 / 3.6, turn: 1.1, late: 0, minRank: 0 },
};
// Medidas sin modelo (tests, o si fleet no las da), y el enganche de los articulados (los de
// trucks.js: semi tolva y camión con acoplado) para arrastrar el remolque sin la vista.
const SIZE = { truck: { L: 8.8, W: 2.5 }, semi: { L: 17.4, W: 2.6 }, acoplado: { L: 20.1, W: 2.6 }, moto: { L: 1.95, W: 0.8 } };
const ART = {
  semi: { L: 17.38, hitch: { z: -1.67 }, tractor: { L: 6.22 }, trailer: { L: 13.86, kingpin: { z: 5.67 }, axleZ: -4.18 } },
  acoplado: { L: 20.09, hitch: { z: -5.08 }, tractor: { L: 10.26 }, trailer: { L: 10.03, kingpin: { z: 4.86 }, axleZ: -3.39 } },
};
/**
 * Aceleración para seguir al de adelante (ACC de Kesting, Treiber y Helbing, 2010): el IDM mejorado, pero si pide frenar
 * más de lo que hace falta sabiendo cuánto acelera el otro (`al`), se queda cerca de eso. El IDM solo no mira `al`: ante
 * un auto que se mete a 10 m yendo parejo clavaba los frenos, y ante uno que frena reaccionaba tarde.
 * gap: de paragolpe a paragolpe; vl: velocidad del otro (0: una línea de frenado).
 */
export function follow(v, v0, gap, vl, al, P) {
  v0 = Math.max(v0, 0.1);
  const s = Math.max(gap, 0.2),
    free = v <= v0 ? P.a * (1 - (v / v0) ** 4) : -P.b * (1 - (v0 / v) ** ((4 * P.a) / P.b));
  if (gap === Infinity) return free;
  const z = Math.max(0, P.s0 + v * P.T + (v * (v - vl)) / (2 * Math.sqrt(P.a * P.b))) / s,
    idm = v <= v0 ? (z >= 1 || free < 1e-3 ? Math.min(free, P.a * (1 - z * z)) : free * (1 - z ** ((2 * P.a) / free))) : z >= 1 ? free + P.a * (1 - z * z) : free;
  // Lo que alcanza si el otro sigue como va (si frena, hasta que pare).
  // Contando desde la separación mínima: contra el paragolpes paraba a medio metro.
  const a1 = Math.min(al, P.a),
    dv = Math.max(0, v - vl),
    d = Math.max(0.2, gap - 0.7 * P.s0),
    cah = a1 < 0 && vl * (v - vl) <= -2 * d * a1 ? (v * v * a1) / (vl * vl - 2 * d * a1) : a1 - (dv * dv) / (2 * d);
  return idm >= cah ? idm : 0.01 * idm + 0.99 * (cah + 0.6 * P.b * Math.tanh((idm - cah) / (0.6 * P.b)));
}
const STEP = 3; // m entre muestras del carril (para esquivar estacionados)
// Colores de las líneas de colectivos porteñas (la franja de abajo del O 405 toma el de la
// instancia): rojo, azul, verde, amarillo, bordó, celeste, naranja, negro, verde claro, violeta, azul noche.
const LINES = [0xc62828, 0x1f4fa8, 0x23864a, 0xf2b705, 0x7b1f2b, 0x4fa3d8, 0xe0651c, 0x1c1e22, 0x7fae2e, 0x5b2f86, 0x123a5e];

const cell = (x, z) => Math.floor(x / 64) + "," + Math.floor(z / 64);
const NODE = 0.7; // puntas a menos de esto son el mismo nudo
const DECK = 2.5; // m de altura entre dos calzadas que se cruzan sin tocarse (un puente)

/**
 * Grafo de calles: un nudo por cada punta o cruce y un arco por pedazo de calle entre dos nudos.
 *
 * El mapa base simplifica las calles: en La Plata más de la mitad de las esquinas son dos tramos largos que se
 * cruzan (o uno que termina a mitad del otro) sin un vértice en común. Sin nudo ahí, los autos pasaban la esquina a
 * 40 sin mirar ni doblar y el que llegaba a una T se quedaba parado para siempre. `cutTile` parte cada tramo en
 * esos cruces. Y cada tesela trae las calles de la vecina hasta ~31 m pasado el borde: eran dos copias de la misma
 * calle, cada una con sus autos encima y sus propias esquinas. Se recorta cada tramo al cuadrado de su tesela y las
 * dos mitades se unen en el borde.
 *
 * Los arcos de una tesela se arman una sola vez (`arcs`), repartidos en pasos cortos entre cuadros, y las teselas se
 * suman y se sacan sin rehacer las demás.
 */
export class Graph {
  edges = new Map(); // tramo → su primer arco; los otros pedazos, con el propio arco de clave
  nodes = new Map(); // celda de 2 m → nudos
  cells = new Map();
  tiles = new Map(); // tesela → sus arcos
  jobs = new Map(); // tesela → armado a medio hacer
  giros = new Giros(this); // giros prohibidos, flechas y carteles de OSM (giros.js), que llegan después que las calles
  /** Pone al día las teselas. budget: ms por llamada para armar las nuevas. Devuelve true si algo cambió. */
  sync(world, budget = 2) {
    let changed = false;
    this.giros.paso(1);
    const now = new Set(world.tiles.values());
    for (const t of this.tiles.keys())
      if (!now.has(t)) {
        this.drop(t);
        this.giros.sale(t, world.size);
        changed = true;
      }
    for (const t of this.jobs.keys()) if (!now.has(t)) this.jobs.delete(t);
    // La primera tesela, entera (al aparecer tiene que haber autos); las demás, de a poco.
    const until = this.tiles.size ? performance.now() + budget : Infinity;
    for (const [key, t] of world.tiles) {
      if (this.tiles.has(t)) continue;
      if (!this.jobs.has(t)) this.jobs.set(t, cutTile(t, world.size, this.skip));
      const job = this.jobs.get(t);
      for (;;) {
        const r = job.next();
        if (r.done) {
          this.jobs.delete(t);
          this.add(t, r.value);
          this.giros.entra(t, key, world.size);
          changed = true;
          break;
        }
        if (performance.now() > until) return changed;
      }
      if (performance.now() > until) break;
    }
    return changed;
  }
  /** Rehace todo de una vez con estas teselas. */
  build(tiles, size) {
    for (const t of [...this.tiles.keys()]) this.drop(t);
    for (const t of tiles) {
      const job = cutTile(t, size, this.skip);
      let r;
      do r = job.next();
      while (!r.done);
      this.add(t, r.value);
    }
  }
  drop(t) {
    for (const e of this.tiles.get(t)) {
      e.dead = true;
      this.edges.delete(e.id);
      for (const n of new Set([e.a, e.b])) {
        n.edges = n.edges.filter((o) => o !== e);
        if (!n.edges.length) {
          const l = this.nodes.get(n.k).filter((o) => o !== n);
          if (l.length) this.nodes.set(n.k, l);
          else this.nodes.delete(n.k);
        } else measure(n);
      }
      for (const k of e.cells) {
        const l = this.cells.get(k).filter((o) => o !== e);
        if (l.length) this.cells.set(k, l);
        else this.cells.delete(k);
      }
    }
    this.tiles.delete(t);
  }
  add(t, arcs) {
    this.tiles.set(t, arcs);
    const bySeg = new Map();
    for (const e of arcs) {
      e.tile = t;
      e.id = this.edges.has(e.seg) ? e : e.seg;
      this.edges.set(e.id, e);
      if (!bySeg.has(e.seg)) bySeg.set(e.seg, []);
      bySeg.get(e.seg).push(e);
      e.a = this.node(e.ax, e.az, e.ha, e.cutA);
      e.b = this.node(e.bx, e.bz, e.hb, e.cutB);
      e.a.edges.push(e);
      e.b.edges.push(e);
      e.cells = [];
      for (let i = Math.floor((Math.min(e.ax, e.bx) - 2) / 64); i <= Math.floor((Math.max(e.ax, e.bx) + 2) / 64); i++)
        for (let j = Math.floor((Math.min(e.az, e.bz) - 2) / 64); j <= Math.floor((Math.max(e.az, e.bz) + 2) / 64); j++) {
          const k = i + "," + j;
          e.cells.push(k);
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(e);
        }
    }
    for (const e of arcs) {
      measure(e.a);
      measure(e.b);
    }
    // Semáforos: cada llegada (signals.js) va al arco y sentido con que se llega a la esquina.
    for (const sig of t.signals || [])
      for (const ap of sig.approaches)
        for (const e of bySeg.get(ap.road) || []) {
          const dir = Math.hypot(e.bx - ap.ex, e.bz - ap.ez) < 1.5 && !(ap.ex === ap.road[0] && ap.ez === ap.road[1]) ? 1 : Math.hypot(e.ax - ap.ex, e.az - ap.ez) < 1.5 && !(ap.ex === ap.road[2] && ap.ez === ap.road[3]) ? -1 : 0;
          if (dir) (e.lights ||= {})[dir] = { sig, group: ap.group, back: ap.back };
        }
    // Una ruta o autopista con semáforos pasa por adentro de un pueblo o de la ciudad: 70 km/h (si
    // OSM no dice otra cosa).
    for (const list of bySeg.values()) if (list.some((e) => e.lights)) for (const e of list) if (!e.posted && e.speed > 70 / 3.6) e.speed = 70 / 3.6;
    // Paradas de colectivo: las del mapa base (`t.busStops` de world.js), en el tramo de avenida o
    // calle grande más cercano (a menos de 14 m del eje), para el sentido que la tiene a su derecha.
    // En las teselas sin ninguna (fuera de lo relevado), una en el medio de algunos tramos de avenida:
    // una cada ~300 m.
    for (const e of arcs) e.stops = [];
    for (const [x, z] of t.busStops || []) {
      let best = null,
        bd = 14;
      for (const e of this.near(x, z, 14)) {
        if (e.tile !== t || e.rank < 2) continue;
        const along = (x - e.ax) * e.ux + (z - e.az) * e.uz,
          side = -(x - e.ax) * e.uz + (z - e.az) * e.ux;
        if (along < 8 || along > e.len - 8 || Math.abs(side) >= bd) continue;
        // Del lado derecho yendo de a a b: el corrimiento a la derecha es (-uz, ux), side > 0.
        const dir = e.oneway || (side > 0 ? 1 : -1);
        bd = Math.abs(side);
        best = { e, dir, t: dir > 0 ? along : e.len - along };
      }
      if (best) best.e.stops.push({ t: best.t, dir: best.dir });
    }
    if (!t.busStops?.length)
      for (const e of arcs) {
        if (e.rank < 3 || e.len < 40) continue;
        if (Math.abs(Math.round(e.ax * 0.37 + e.az * 0.61)) % Math.max(1, Math.round(300 / e.len))) continue;
        for (const dir of [1, -1]) if (allowed(e, dir)) e.stops.push({ t: e.len / 2, dir });
      }
  }
  // El nudo en (x, z) a la altura h: uno a menos de NODE (1,3 m en el borde de la tesela, donde cada una
  // redondea por su lado) o uno nuevo. Con las claves redondeadas de antes dos puntas a 1 cm caían a veces en
  // nudos distintos; y un vértice de un puente se pegaba con el de la calle de abajo.
  node(x, z, h = 0, border = false) {
    const i = Math.floor(x / 2),
      j = Math.floor(z / 2);
    let best = null,
      bd = border ? 2.6 : NODE; // con 1,3 la 40 quedaba cortada al sur de Epuyén: las dos teselas la dejan a 2,1 m
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const n of this.nodes.get(a + "," + b) || []) {
          const d = Math.hypot(n.x - x, n.z - z);
          if (d < bd && Math.abs(n.h - h) < DECK) [best, bd] = [n, d];
        }
    if (best) {
      if (border) best.border = true;
      return best;
    }
    const k = i + "," + j,
      n = { x, z, h, k, border, edges: [] };
    if (!this.nodes.has(k)) this.nodes.set(k, []);
    this.nodes.get(k).push(n);
    return n;
  }
  // Arcos que pasan a menos de r de (x, z).
  near(x, z, r) {
    const out = new Set();
    for (let i = Math.floor((x - r) / 64); i <= Math.floor((x + r) / 64); i++)
      for (let j = Math.floor((z - r) / 64); j <= Math.floor((z + r) / 64); j++)
        for (const e of this.cells.get(i + "," + j) || []) out.add(e);
    return out;
  }
}
// Ancho de la calle que se cruza en un nudo (para la línea de frenado).
function measure(n) {
  n.cross = 0;
  for (const e of n.edges) n.cross = Math.max(n.cross, e.w / 2);
}

// Arcos de una tesela: sus tramos recortados a su cuadrado (si se sabe) y partidos en los cruces sin vértice.
// Generador: cede cada tanto para repartirlo entre cuadros.
/**
 * s => ¿el tramo está en el campo? Menos de 6 km de calle por km² en los 770 m de alrededor (un barrio tiene 15 a 25; una
 * ruta sola, 1 a 2). Se mide sólo la parte de adentro de la tesela: al borde de una ciudad daba campo.
 */
function countryside(list, box) {
  if (!box) return () => false;
  const C = 256,
    km = new Map();
  for (const s of list)
    for (let t = s.t0 + 8; t < s.t1 + 8; t += 16) {
      const k = Math.floor((s.seg[0] + s.ux * t) / C) + "," + Math.floor((s.seg[1] + s.uz * t) / C);
      km.set(k, (km.get(k) || 0) + Math.min(16, s.t1 - t + 8));
    }
  return (s) => {
    const m = (s.t0 + s.t1) / 2,
      a = Math.floor((s.seg[0] + s.ux * m) / C),
      b = Math.floor((s.seg[1] + s.uz * m) / C);
    let sum = 0;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) sum += km.get(a + u + "," + (b + v)) || 0;
    const w = Math.min(box[2], (a + 2) * C) - Math.max(box[0], (a - 1) * C),
      h = Math.min(box[3], (b + 2) * C) - Math.max(box[1], (b - 1) * C);
    return sum / Math.max(1, w * h) < 0.006;
  };
}
function* cutTile(t, size, skip) {
  const box = size && t.X !== undefined ? [t.X, t.Z, t.X + size, t.Z + size] : null,
    list = [];
  for (const seg of t.roads || []) {
    if (!RANK[seg[5]]) continue;
    const len = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
    if (len < 0.5) continue;
    // Pasillos de los barrios populares (villa.js, cuando los marque: `pasillo`) y lo que no
    // llega a 3,2 m de ancho: por ahí no anda ningún vehículo del tránsito.
    if (seg.pasillo || seg[4] < 3.2) continue;
    // Lo que tiene su propio tránsito (la 9 de Julio relevada a mano, traffic.js) se saltea.
    if (skip?.(t, (seg[0] + seg[2]) / 2, (seg[1] + seg[3]) / 2)) continue;
    // Lo que queda adentro de la tesela, en metros desde el comienzo.
    let t0 = 0,
      t1 = len;
    const ux = (seg[2] - seg[0]) / len,
      uz = (seg[3] - seg[1]) / len;
    if (box)
      for (const [p, d, lo, hi] of [
        [seg[0], ux, box[0], box[2]],
        [seg[1], uz, box[1], box[3]],
      ])
        if (Math.abs(d) < 1e-9) {
          if (p < lo || p > hi) t1 = -1;
        } else {
          const a = (lo - p) / d,
            b = (hi - p) / d;
          t0 = Math.max(t0, Math.min(a, b));
          t1 = Math.min(t1, Math.max(a, b));
        }
    if (t1 - t0 < 0.5) continue;
    list.push({ seg, len, ux, uz, t0, t1, clipA: t0 > 0, clipB: t1 < len, cuts: [], high: !!(seg.start || seg.end || seg.bridge) });
  }
  const campo = countryside(list, box);
  yield;
  // Cruces en X y en T sin vértice, por celdas de 64 m.
  const cells = new Map();
  list.forEach((s, n) => {
    const x0 = s.seg[0] + s.ux * s.t0,
      z0 = s.seg[1] + s.uz * s.t0,
      x1 = s.seg[0] + s.ux * s.t1,
      z1 = s.seg[1] + s.uz * s.t1;
    s.box = [Math.min(x0, x1) - 1, Math.max(x0, x1) + 1, Math.min(z0, z1) - 1, Math.max(z0, z1) + 1];
    for (let i = Math.floor(s.box[0] / 64); i <= Math.floor(s.box[1] / 64); i++)
      for (let j = Math.floor(s.box[2] / 64); j <= Math.floor(s.box[3] / 64); j++) {
        const k = i + "," + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(n);
      }
  });
  yield;
  const seen = new Set();
  for (const c of cells.values()) {
    for (let i = 0; i < c.length; i++)
      for (let j = i + 1; j < c.length; j++) {
        const a = list[c[i]],
          b = list[c[j]];
        if (a.box[1] < b.box[0] || b.box[1] < a.box[0] || a.box[3] < b.box[2] || b.box[3] < a.box[2]) continue;
        const id = c[i] * 65536 + c[j];
        if (seen.has(id)) continue;
        seen.add(id);
        const den = a.ux * b.uz - a.uz * b.ux;
        if (Math.abs(den) < 0.1) continue;
        const wx = b.seg[0] - a.seg[0],
          wz = b.seg[1] - a.seg[1],
          ta = (wx * b.uz - wz * b.ux) / den,
          tb = (wx * a.uz - wz * a.ux) / den;
        if (ta < a.t0 - 1 || ta > a.t1 + 1 || tb < b.t0 - 1 || tb > b.t1 + 1) continue;
        // En las dos puntas: ya comparten el nudo.
        const enA = ta < 1 || ta > a.len - 1,
          enB = tb < 1 || tb > b.len - 1;
        if (enA && enB) continue;
        // Cruzarse sin vértice con una autopista es pasar por arriba o por abajo, aunque falte el puente en OSM; una
        // rama sí puede terminar en ella (T). Con puente de un lado solo, tampoco se tocan en X.
        if (!enA && !enB && (motorway(a.seg) || motorway(b.seg) || !a.seg.bridge !== !b.seg.bridge)) continue;
        const x = a.seg[0] + a.ux * ta,
          z = a.seg[1] + a.uz * ta;
        if ((a.high || b.high) && Math.abs(deckAt(a.seg, x, z) - deckAt(b.seg, x, z)) > DECK) continue;
        if (!enA) a.cuts.push(ta);
        if (!enB) b.cuts.push(tb);
      }
    yield;
  }
  const out = [];
  for (const s of list) {
    // Cortes a menos de 1,5 m entre sí o de una punta: uno solo.
    const at = [s.t0];
    for (const c of s.cuts.sort((p, q) => p - q)) if (c - at.at(-1) > 1.5 && s.t1 - c > 1.5) at.push(c);
    at.push(s.t1);
    for (let k = 0; k + 1 < at.length; k++) {
      const e = edge(s.seg, s.ux, s.uz, at[k], at[k + 1], campo(s));
      e.high = s.high;
      e.ha = s.high ? deckAt(s.seg, e.ax, e.az) : 0;
      e.hb = s.high ? deckAt(s.seg, e.bx, e.bz) : 0;
      e.cutA = k === 0 && s.clipA;
      e.cutB = k + 2 === at.length && s.clipB;
      out.push(e);
    }
    if (out.length % 64 === 0) yield;
  }
  return out;
}
const motorway = (seg) => seg[5] === "motorway" && !seg.ramp;

function edge(seg, ux, uz, t0, t1, rural = false) {
  const kind = seg[5],
    len = t1 - t0,
    full = Math.hypot(seg[2] - seg[0], seg[3] - seg[1]);
  const w = seg[4],
    oneway = seg.oneway || 0;
  // Carriles por sentido: los de OSM; si no hay, por el ancho.
  const n = seg.laneCount || seg.lanes || 0;
  const lanes = oneway ? n || Math.max(1, Math.round((w - 1) / 3.4)) : n ? Math.max(1, Math.floor(n / 2)) : w >= 13 ? 2 : 1;
  // Velocidad: la de OSM (maxspeed, si vino un número razonable) o la de la clase. Los accesos de
  // autopista y ruta a 70 (para meterse sin frenar a los de la mano), los demás a 50; tierra a 25.
  const posted = parseFloat(seg.maxspeed);
  let speed = (posted >= 10 && posted <= 140 ? posted : (rural && RURAL[kind]) || LIMIT[kind]) / 3.6;
  if (seg.ramp) speed = Math.min(speed, (RANK[kind] >= 5 ? 70 : 50) / 3.6);
  if (seg.dirt) speed = Math.min(speed, 25 / 3.6);
  // Tierra angosta (las calles de los barrios populares): sólo motos.
  const narrow = !!seg.narrow || (!!seg.dirt && w < 5.5);
  const rank = RANK[kind] - (seg.ramp ? 0.5 : 0);
  // Las puntas enteras, con los números del tramo (los semáforos y las pruebas las comparan).
  const [ax, az] = t0 > 0 ? [seg[0] + ux * t0, seg[1] + uz * t0] : seg,
    [bx, bz] = t1 < full ? [seg[0] + ux * t1, seg[1] + uz * t1] : [seg[2], seg[3]];
  return { rural, seg, kind, rank, len, ux, uz, w, oneway, lanes, speed, posted: posted >= 10 && posted <= 140, ramp: !!seg.ramp, ring: !!seg.ring, narrow, ax, az, bx, bz, prof: new Map(), noCabe: null };
}

// Sentido permitido: dir 1 es de a hacia b (el del dibujo, como oneway 1).
// shut: camino cerrado por un tramo de rally (`City.closed`).
const allowed = (e, dir) => !e.shut && (!e.oneway || e.oneway === dir);
// Rutas de doble mano con un carril por mano (de 80 km/h o más) donde se adelanta por la otra mano;
// no sobre la doble línea amarilla (`noPassing` u OSM overtaking=no, si algún día vienen en el tramo).
const passRoad = (e) => !e.oneway && e.lanes === 1 && !e.ramp && e.speed > 79 / 3.6 && !e.seg.noPassing && e.seg.overtaking !== "no";
// Segundos de amarillo que le quedan a un semáforo que está en amarillo (signalState: termina a los 18 de cada vuelta).
const rojoEn = (t, { sig, group }) => 18 - ((((t + sig.offset + group * (CYCLE / 2)) % CYCLE) + CYCLE) % CYCLE);
// Corrimiento del centro de la mano propia al de la otra.
const passWidth = (e) => e.w / 2;
// Punta de llegada y de salida de un arco recorrido en `dir`.
const head = (e, dir) => (dir > 0 ? e.b : e.a);
// Corrimiento nominal del carril (a la derecha del eje del tramo, mirando hacia donde se va).
// Carril 0: el de más a la derecha.
export function nominal(e, lane) {
  if (e.oneway) {
    const lw = e.w / e.lanes;
    return e.w / 2 - (lane + 0.5) * lw;
  }
  const lw = e.w / 2 / e.lanes;
  return e.w / 2 - (lane + 0.5) * lw;
}

/**
 * Corrimiento del carril a lo largo del tramo, esquivando lo sólido (autos estacionados, sobre
 * todo): cada 3 m se prueba el auto (cápsula de 4,6 m con 0,95 de radio; 1,3 los anchos como el
 * colectivo, `wide`) en el carril y, si toca
 * algo, más hacia el medio (en doble mano, hasta pasar 0,6 m la línea del medio). Después se suaviza
 * para que el corrimiento sea gradual. Una muestra sin lugar queda marcada (el auto para antes).
 */
function profile(e, dir, lane, world, wide = false) {
  // wide: medio largo del eje de la cápsula (un colectivo, 4,5 m; con los 2,3 del auto la cola rozaba el estacionado que ya había pasado).
  const k = dir * 16 + lane + (wide ? 100 * Math.max(2, Math.round(wide === true ? 2 : wide)) : 0),
    half = wide ? 1.3 : 0.95,
    eje = wide > 2.3 ? wide : 2.3;
  let p = e.prof.get(k);
  if (p) return p;
  const n = Math.max(2, Math.ceil(e.len / STEP) + 1),
    off = new Float32Array(n),
    blocked = new Uint8Array(n);
  const c0 = nominal(e, lane),
    cmin = e.oneway ? -e.w / 2 + half + 0.1 : -0.6,
    derMax = Math.min(e.w / 2 - half - 0.1, c0 + e.w / e.lanes);
  let der = null; // lo que se corre a la derecha
  const fx = e.ux * dir,
    fz = e.uz * dir,
    sx = dir > 0 ? e.ax : e.bx,
    sz = dir > 0 ? e.az : e.bz;
  let solids = [],
    at = -Infinity;
  for (let i = 0; i < n; i++) {
    const t = Math.min(e.len, i * STEP),
      cx = sx + fx * t,
      cz = sz + fz * t;
    if (world && t - at > 6) {
      at = t;
      // Las islas de un peaje no: por ahí cada auto va a su vía (peaje-transito.js).
      solids = world.obstacles(sx + fx * (t + 3), sz + fz * (t + 3), e.w / 2 + 4.7 + eje).filter((o) => !o.peaje);
    }
    off[i] = c0;
    // Arriba de un puente los postes y las paredes son de la calle de abajo.
    if (!solids.length || (e.high && deckAt(e.seg, cx, cz) > 1.5)) continue;
    let ok = false;
    // El largo entero; si así no hay por dónde, como un auto (dos estacionados enfrentados en diagonal no cierran la calle).
    for (const l of eje > 2.3 ? [eje, 2.3] : [2.3]) {
      for (let c = c0; c >= cmin - 1e-6 && !ok; c -= 0.25) {
        const px = cx - fz * c,
          pz = cz + fx * c;
        if (solids.every((o) => segDist(px - fx * l, pz - fz * l, px + fx * l, pz + fz * l, o) > o[4] + half)) (off[i] = c), (ok = true);
      }
      if (ok) break;
    }
    // En mano única, el estacionado sobre el cordón izquierdo: se le pasa por la derecha, hasta una fila más allá. Buscando sólo hacia la izquierda
    // el carril quedaba cerrado y el auto se plantaba ahí (Mendoza, Rivadavia).
    if (!ok && e.oneway && lane > 0)
      for (let c = c0 + 0.25; c <= derMax + 1e-6 && !ok; c += 0.25) {
        const px = cx - fz * c,
          pz = cz + fx * c;
        if (solids.every((o) => segDist(px - fx * 2.3, pz - fz * 2.3, px + fx * 2.3, pz + fz * 2.3, o) > o[4] + half)) ((der ||= new Float32Array(n))[i] = c - c0), (ok = true);
      }
    if (!ok) blocked[i] = 1;
  }
  // El auto sigue un punto 5-16 m adelante y corta camino: vuelve a su carril antes de terminar de
  // pasar. Se mantiene el corrimiento 6 m antes y después de lo que lo pide.
  const raw = Float32Array.from(off);
  for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) off[i] = Math.min(off[i], raw[j]);
  // Entre dos estacionados un largo no se arrima al cordón para volver a salir: sigue derecho si el hueco es de menos de 27 m.
  if (eje > 2.3) {
    const antes = Float32Array.from(off);
    for (let i = 0; i < n; i++) {
      let a = Infinity,
        b = Infinity;
      for (let j = Math.max(0, i - 4); j <= i; j++) a = Math.min(a, antes[j]);
      for (let j = i; j <= Math.min(n - 1, i + 4); j++) b = Math.min(b, antes[j]);
      off[i] = Math.min(off[i], Math.max(a, b));
    }
  }
  // Suave: como mucho 0,12 m de corrimiento por metro, adelantándose al obstáculo.
  const d = 0.12 * STEP;
  for (let i = n - 2; i >= 0; i--) off[i] = Math.min(off[i], off[i + 1] + d);
  for (let i = 1; i < n; i++) off[i] = Math.min(off[i], off[i - 1] + d);
  if (der) {
    const crudo = Float32Array.from(der);
    for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) der[i] = Math.max(der[i], crudo[j]);
    for (let i = n - 2; i >= 0; i--) der[i] = Math.max(der[i], der[i + 1] - d);
    for (let i = 1; i < n; i++) der[i] = Math.max(der[i], der[i - 1] - d);
    for (let i = 0; i < n; i++) off[i] += der[i];
  }
  p = { off, blocked };
  e.prof.set(k, p);
  return p;
}
function segDist(ax, az, bx, bz, o) {
  // Distancia entre el segmento AB y el de la cápsula o (sin su radio).
  const ux = bx - ax,
    uz = bz - az,
    vx = o[2] - o[0],
    vz = o[3] - o[1],
    wx = ax - o[0],
    wz = az - o[1];
  const a = ux * ux + uz * uz,
    b = ux * vx + uz * vz,
    c = vx * vx + vz * vz,
    d = ux * wx + uz * wz,
    f = vx * wx + vz * wz;
  let s = 0,
    t = 0;
  const den = a * c - b * b;
  if (a < 1e-9) t = c < 1e-9 ? 0 : clamp(f / c, 0, 1);
  else if (c < 1e-9) s = clamp(-d / a, 0, 1);
  else {
    s = den > 1e-9 ? clamp((b * f - c * d) / den, 0, 1) : 0;
    t = (b * s + f) / c;
    if (t < 0) {
      t = 0;
      s = clamp(-d / a, 0, 1);
    } else if (t > 1) {
      t = 1;
      s = clamp((b - d) / a, 0, 1);
    }
  }
  return Math.hypot(wx + ux * s - vx * t, wz + uz * s - vz * t);
}

// Punto del carril del elemento de recorrido r a la distancia t de su comienzo.
// Con un cambio de carril (r.from: carril de antes, desde r.ts durante r.tl metros) pasa de uno al
// otro en una S suave.
function offAt(p, t) {
  const f = clamp(t / STEP, 0, p.off.length - 1),
    i = Math.min(p.off.length - 2, Math.floor(f));
  return p.off[i] + (p.off[i + 1] - p.off[i]) * (f - i);
}
const suave = (k) => ((k = clamp(k, 0, 1)), k * k * (3 - 2 * k));
/**
 * Dos tramos que siguen (una curva es una fila de tramos de 5 a 15 m): el corrimiento por un estacionado se calcula en cada uno por separado, y en el
 * vértice el carril pegaba el salto entero. Un ancho no llegaba a correrse y rozaba al de la salida de la curva (La Plata, calle 14). Acá se reparte
 * para atrás en los tramos que hagan falta (`une`), o para adelante si el estacionado ya pasó (`trae`), al mismo 0,12 por metro.
 */
export function coser(ruta, nx, world) {
  const r = ruta.at(-1);
  if (!world || !r || r.e.metro || nx.e.metro || (nx.turn || 0) > 0.6) return;
  const sale = offAt(profile(r.e, r.dir, r.lane, world, r.wide), r.e.len) - nominal(r.e, r.lane),
    entra = offAt(profile(nx.e, nx.dir, nx.lane, world, nx.wide), Math.max(0, nx.t0)) - nominal(nx.e, nx.lane);
  let D = entra - sale,
    L = Math.abs(D) / 0.12;
  if (Math.abs(D) < 0.15) return;
  if (Math.abs(entra) < Math.abs(sale)) return void (nx.trae = { d: -D, L: Math.min(L, nx.e.len) });
  for (let i = ruta.length - 1; i >= 0 && L > 0.5; i--) {
    const q = ruta[i];
    if (!q.une || Math.abs(D) > Math.abs(q.une.d)) q.une = { d: D, L };
    if ((q.turn || 0) > 0.6) break;
    D *= Math.max(0, 1 - q.e.len / L);
    L -= q.e.len;
  }
}
export function lanePoint(r, t, world, out) {
  const e = r.e,
    p = profile(e, r.dir, r.lane, world, r.wide);
  let off = offAt(p, t);
  if (r.from != null && t < r.ts + r.tl) {
    const before = offAt(profile(e, r.dir, r.from, world, r.wide), t),
      k = clamp((t - r.ts) / r.tl, 0, 1);
    off = before + (off - before) * k * k * (3 - 2 * k);
  }
  if (r.va && t > e.len - r.va.L) off += r.va.d * Math.min(1, 1 - (e.len - t) / r.va.L);
  if (r.une && t > e.len - r.une.L) off += r.une.d * Math.min(1, 1 - (e.len - t) / r.une.L);
  if (r.trae && t < r.trae.L) off += r.trae.d * Math.min(1, 1 - t / r.trae.L);
  // Un largo que se abre antes de la esquina y entra ancho a la calle nueva (largos.js).
  if (r.abre) off += r.abre.d * suave((t - r.abre.a) / (r.abre.b - r.abre.a));
  if (r.cierra) off += r.cierra.d * (1 - suave((t - r.cierra.a) / (r.cierra.b - r.cierra.a)));
  const fx = e.ux * r.dir,
    fz = e.uz * r.dir,
    sx = r.dir > 0 ? e.ax : e.bx,
    sz = r.dir > 0 ? e.az : e.bz;
  out.x = sx + fx * t - fz * off;
  out.z = sz + fz * t + fx * off;
  out.fx = fx;
  out.fz = fz;
  return out;
}

// ¿Por este arco, en este sentido, se termina en una calle sin salida (en `depth` cuadras o menos)? El borde de lo
// cargado no cuenta: la calle sigue en la tesela que falta.
function deadEnd(e, dir, veh, depth = 2) {
  const n = head(e, dir);
  if (n.border && n.edges.length < 2) return false;
  for (const e2 of n.edges) {
    if (e2 === e || e2.dead) continue;
    const d2 = e2.a === n ? 1 : -1;
    if (!allowed(e2, d2) || (e2.narrow && !veh?.narrow)) continue;
    if ((e.ux * e2.ux + e.uz * e2.uz) * dir * d2 < -0.6) continue;
    if (!depth || !deadEnd(e2, d2, veh, depth - 1)) return false;
  }
  return true;
}

// ¿Entrar por (e, dir) con estas prohibiciones encima deja sin salida permitida? (la segunda mitad de una vuelta en U por el
// cantero: la primera no está prohibida, pero no lleva a ningún lado)
function encierra(pend, e, dir) {
  if (!pend) return false;
  let hay = false;
  for (const [o, d] of salidas(head(e, dir))) {
    if (o === e) continue;
    if (!seguir(pend, e, dir, o, d).malo) return false;
    hay = true;
  }
  return hay;
}

// Elige cómo sigue el recorrido al llegar al final de r: el arco siguiente en ese nudo (sin
// contramano ni vuelta en U, prefiriendo seguir derecho y las calles más grandes) o, en el borde de
// una tesela, el tramo de la tesela vecina que sigue en la misma dirección.
// veh: { narrow (puede ir por tierra angosta: motos), minRank (calles más chicas, sólo si no queda
// otra: camiones), late (doblar más abierto) }.
function next(r, graph, rnd, veh = null) {
  r.va = r.abre = r.une = null;
  let entran = false;
  const e = r.e,
    n = head(e, r.dir),
    fx = e.ux * r.dir,
    fz = e.uz * r.dir;
  let options = [];
  let total = 0;
  for (const e2 of n.edges) {
    if (e2 === e || e2.dead) continue;
    const d2 = e2.a === n ? 1 : -1;
    if (!allowed(e2, d2)) continue;
    if (e2.narrow && !veh?.narrow) continue;
    const gx = e2.ux * d2,
      gz = e2.uz * d2,
      cos = fx * gx + fz * gz;
    if (cos < -0.6) continue;
    const giro = seguir(r.pend, e, r.dir, e2, d2);
    // Hacia la derecha: el rumbo nuevo tiene componente sobre la derecha (-fz, fx).
    const right = -fz * gx + fx * gz;
    const w = (e2.rank + 1) * (cos > 0.8 ? 4 : 1);
    options.push({ e: e2, dir: d2, cos, right, w, pend: giro.pend, malo: giro.malo || izquierdaVedada(e, r.dir, e2, d2) || encierra(giro.pend, e2, d2) });
    total += w;
  }
  // Los giros prohibidos, sólo si no queda otra (un error de OSM no deja a nadie parado en la esquina).
  if (options.some((o) => o.malo) && options.some((o) => !o.malo)) {
    options = options.filter((o) => !o.malo);
    total = options.reduce((s, o) => s + o.w, 0);
  }
  // Los camiones grandes no se meten en las calles chicas mientras haya otra salida.
  if (veh?.minRank && options.some((o) => o.e.rank >= veh.minRank)) {
    options = options.filter((o) => o.e.rank >= veh.minRank);
    total = options.reduce((s, o) => s + o.w, 0);
  }
  // Ni doblan en la esquina donde ya se probó que un largo como éste no entra (largos.js `noEntra`).
  if (veh?.clase && e.noCabe && options.length > 1) {
    const caben = options.filter((o) => !e.noCabe.get(o.e)?.has(veh.clase + r.dir));
    if (caben.length && caben.length < options.length) {
      options = caben;
      total = options.reduce((s, o) => s + o.w, 0);
    }
  }
  // Ni en una calle sin salida: quedaban parados en la punta, cruzados delante de una casa.
  if (options.length > 1) {
    const open = options.filter((o) => !deadEnd(o.e, o.dir, veh));
    if (open.length && open.length < options.length) {
      options = open;
      total = options.reduce((s, o) => s + o.w, 0);
    }
  }
  // Donde se abre en dos, cada carril sigue para su lado: el de la izquierda no se cruza por delante de los otros para salir.
  const split = e.oneway ? options.filter((o) => o.cos > 0.7).sort((p, q) => q.right - p.right) : [];
  if (split.length > 1) {
    // Si entre las dos ramas suman más carriles que los que llegan (tres que se abren en tres y tres), uno solo puede ir para cualquiera de los
    // lados: los de su derecha van a la derecha y los de su izquierda, a la izquierda. Elegía cada uno, y el colectivo del carril derecho que
    // seguía derecho se llevaba por delante al del medio que se abría (Córdoba, Vélez Sarsfield y San Juan).
    const bad = new Set(),
      der = split[0],
      izq = split.at(-1),
      peso = (o) => (o.e.ramp ? 0 : 10) + o.e.rank,
      lo = Math.max(0, e.lanes - izq.e.lanes),
      hi = Math.min(e.lanes, der.e.lanes) - 1,
      comun = lo > hi ? null : peso(der) < peso(izq) ? lo : peso(der) > peso(izq) ? hi : Math.round((lo + hi) / 2);
    if (r.lane > (comun ?? hi)) bad.add(der);
    if (r.lane < (comun ?? lo)) bad.add(izq);
    if (bad.size && bad.size < options.length) {
      options = options.filter((o) => !bad.has(o));
      total = options.reduce((s, o) => s + o.w, 0);
    }
  }
  let pick = null;
  if (options.length) {
    let x = rnd() * total;
    for (const o of options) if ((x -= o.w) <= 0 || o === options.at(-1)) {
      pick = o;
      break;
    }
  } else {
    // Borde de tesela: un tramo de otra tesela que siga desde acá en la misma dirección.
    let best = null;
    for (const e2 of graph.near(n.x, n.z, 3)) {
      if (e2 === e || e2.dead || e2.a === n || e2.b === n) continue;
      const dot = fx * e2.ux + fz * e2.uz;
      if (Math.abs(dot) < 0.9) continue;
      const d2 = dot > 0 ? 1 : -1;
      if (!allowed(e2, d2) || (e2.narrow && !veh?.narrow)) continue;
      const along = (n.x - e2.ax) * e2.ux + (n.z - e2.az) * e2.uz,
        side = Math.abs(-(n.x - e2.ax) * e2.uz + (n.z - e2.az) * e2.ux);
      const t0 = d2 > 0 ? along : e2.len - along;
      if (side > 2.5 || t0 < -1 || t0 > e2.len - 3) continue;
      if (!best || side < best.side) best = { e: e2, dir: d2, t0: Math.max(0, t0), side, cos: 1, right: 0 };
    }
    pick = best;
  }
  if (!pick) return null;
  const lanes = pick.e.lanes;
  const turnRight = pick.right > 0.5 && pick.cos < 0.7,
    turnLeft = pick.right < -0.5 && pick.cos < 0.7;
  let lane = turnRight ? 0 : turnLeft ? lanes - 1 : Math.min(r.lane, lanes - 1);
  if (e.oneway && pick.e.oneway && options.length && !turnRight && !turnLeft) {
    const left = lanes - 1 - (e.lanes - 1 - r.lane); // contando desde la izquierda
    if (split.length > 1 && split.at(-1).e === pick.e) lane = left;
    // Donde se juntan dos: los de la derecha a los carriles de la derecha y los otros a los que quedan.
    let onRight = 0,
      onLeft = 0;
    for (const o of n.edges) {
      if (o === e || o === pick.e || !o.oneway) continue;
      const d = o.b === n ? 1 : -1,
        ox = o.ux * d,
        oz = o.uz * d;
      if (!allowed(o, d) || ox * fx + oz * fz < 0.7) continue;
      if ((fx - ox) * -fz + (fz - oz) * fx > 0) onRight += o.lanes;
      else onLeft += o.lanes;
    }
    entran = (onRight || onLeft) && onRight + onLeft + e.lanes <= lanes;
    if (onRight || onLeft) lane = onRight + onLeft + e.lanes <= lanes ? r.lane + onRight : onRight && !onLeft ? left : r.lane;
    lane = clamp(lane, 0, lanes - 1);
  }
  // side: + dobla a la derecha, - a la izquierda (luz de giro y ceder a los de frente).
  const out = { e: pick.e, dir: pick.dir, lane, t0: pick.t0 || 0, t1: pick.e.len, turn: Math.acos(clamp(pick.cos, -1, 1)), side: pick.right || 0, pend: pick.pend, va: null, abre: null, cierra: null, une: null, trae: null, wide: undefined, from: undefined, ts: undefined, tl: undefined };
  if (options.length) corner(r, out, n, veh?.late || 0);
  if (entran) empalme(r, out);
  return out;
}

/**
 * Dos calzadas que se juntan casi paralelas y siguen todas sus filas: cada una llega centrada en su propio eje, así que en los
 * últimos 60 m los dibujos se pisan y las filas se cruzaban para acomodarse después del nudo (Gral. Paz: la mitad de los toques).
 * Cada fila se va corriendo de a poco para llegar a la punta donde va a seguir. r.va: { d: cuánto (m a la derecha), L: en cuántos metros }.
 */
function empalme(r, nx) {
  const d = nominal(nx.e, nx.lane) - nominal(r.e, r.lane);
  if (Math.abs(d) < 0.3) return;
  const fx = r.e.ux * r.dir, fz = r.e.uz * r.dir, gx = nx.e.ux * nx.dir, gz = nx.e.uz * nx.dir,
    // Cuánto se corre solo hacia allá por metro, por venir en ángulo (+: la fila nueva se le acerca): ahí empieza recién donde la cruzaría.
    solo = (fx * gz - fz * gx) * Math.sign(d);
  r.va = { d, L: Math.min(r.e.len * 0.9, solo > 1 / 18 ? Math.abs(d) / solo : Math.abs(d) * 18) };
}

// Al doblar, los carriles corridos del eje no se juntan en el nudo: el de llegada termina y el de
// salida empieza donde se cruzan las dos líneas de carril (al doblar a la derecha, antes del nudo;
// a la izquierda, después). Sin esto el recorrido iba hasta el nudo y volvía para atrás al carril
// nuevo, y el auto doblaba tarde y abierto, metiéndose en la otra mano.
// late: los camiones largos siguen derecho unos metros más y entran más adentro de la calle nueva
// (doblan abiertos: si no, el remolque, que corta por adentro, se sube a la esquina).
// d1, d2: lo que va corrido (a la derecha) al llegar y al salir, cuando un largo se abre (largos.js).
export function corner(r, nx, n, late = 0, d1 = 0, d2 = 0) {
  const f1x = r.e.ux * r.dir,
    f1z = r.e.uz * r.dir,
    f2x = nx.e.ux * nx.dir,
    f2z = nx.e.uz * nx.dir;
  const det = -f1x * f2z + f1z * f2x;
  if (Math.abs(det) < 0.2) return;
  const o1 = nominal(r.e, r.lane) + d1,
    o2 = nominal(nx.e, nx.lane) + d2;
  const dx = -f2z * o2 + f1z * o1,
    dz = f2x * o2 - f1x * o1;
  const s = (dx * -f2z + dz * f2x) / det,
    u = (f1x * dz - f1z * dx) / det;
  const k = late * Math.min(1, Math.abs(det));
  r.t1 = clamp(r.e.len + s + k, r.e.len * 0.5, r.e.len + 6 + k);
  nx.t0 = clamp(u + k, -6, nx.e.len * 0.5);
}

/**
 * El tránsito. tick() una vez por cuadro (antes de los pasos del auto propio), collide() en cada
 * paso del auto propio. `view` es lo visual (fleet.js); `options.count` el máximo de autos.
 */
/** Cuánto sube el centro del piso de un auto de ancho W ladeado `a`, para que el canto más bajo apoye. */
export function tipped(a, W = 1.75, H = 1.42) {
  const s = Math.sin(a),
    c = Math.cos(a);
  return -Math.min((-W / 2) * s, (W / 2) * s, (-W / 2) * s + H * c, (W / 2) * s + H * c);
}
export class City {
  constructor(view, { count = 28, seed = 1, skip = null } = {}) {
    this.ritmo = new Ritmo();
    this.view = view;
    this.max = count;
    this.skip = skip;
    this.graph = new Graph();
    this.graph.skip = skip;
    this.cars = [];
    this.clock = 0;
    this.manageAt = 0;
    this.pool = [];
    this.poolAt = -Infinity;
    this.ids = 0;
    this.saliendo = []; // colectivos que se están metiendo desde la parada (colectivos.js)
    this.seed = seed;
  }
  rnd() {
    // LCG chico: cada partida igual, alcanza para elegir.
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  // Los del Metrobús (bus-transito.js) van aparte del cupo de la calle.
  get comunes() {
    let n = 0;
    for (const c of this.cars) if (!c.exclusivo) n++;
    return n;
  }
  clear() {
    for (const c of this.cars) this.view?.remove(c.slot);
    this.cars = [];
    this.graph = new Graph();
    this.graph.skip = this.skip;
    this.pool = [];
    this.poolAt = -Infinity;
    this.view?.flush();
  }
  /**
   * Un cuadro: world (World de world.js), me: el auto propio { x, z, h, vx, vz }, eye: desde dónde
   * se mira { x, z, fx, fz } (para que los autos aparezcan y desaparezcan fuera de la vista).
   */
  tick(dt, world, me, eye = null) {
    if (!world) return;
    const t0 = performance.now();
    this.world = world;
    this.eye = eye;
    this.yo = me;
    this.playas = playasDe(world); // peajes con cabinas (peaje-transito.js)
    this.clock += dt;
    this.pensado = 0; // ms de este cuadro que se llevaron las esquinas de los largos (largos.js)
    // Cuánto acelera o frena el auto propio a lo largo de su trompa (suavizado): los de atrás lo siguen con eso.
    if (me && dt > 0) {
      const u = (me.vx || 0) * Math.sin(me.h || 0) - (me.vz || 0) * Math.cos(me.h || 0);
      this.meAcc = (this.meAcc || 0) + (clamp((u - (this.meV ?? u)) / dt, -10, 6) - (this.meAcc || 0)) * Math.min(1, dt * 6);
      this.meV = u;
    }
    if (this.graph.sync(world)) {
      for (const c of this.cars) if (c.route.some((r) => r.e.dead)) c.gone = true;
      this.poolAt = -Infinity;
    }
    if (this.clock >= this.manageAt) {
      this.manageAt = this.clock + 0.35;
      this.manage(me, eye);
    }
    this.saliendo = this.cars.filter((c) => c.mete);
    const n = Math.max(1, Math.ceil(dt * 30 - 1e-6)),
      h = dt / n;
    for (let s = 0; s < n; s++) {
      for (const c of this.cars) this.progress(c);
      for (const c of this.cars) this.drive(c, h, me);
      this.separate();
    }
    this.draw(world);
    // Milisegundos por cuadro (promedio), para medir en survey/transito.mjs.
    this.ms = (this.ms || 0) * 0.95 + (performance.now() - t0) * 0.05;
  }

  // Aparecen autos en calles a 60-260 m (fuera de la vista si están a menos de 240 m) y se van los
  // que quedaron a más de 330 m, sin calle o atascados fuera de la vista. En las rutas y autopistas
  // (o yendo rápido) el anillo crece hasta 560 m: a 110 km/h los de enfrente se ven venir de lejos y
  // los que se pasan quedan atrás un rato.
  manage(me, eye) {
    let fast = Math.hypot(me.vx || 0, me.vz || 0);
    for (const e of this.graph.near(me.x, me.z, 25)) if (e.speed > 79 / 3.6) fast = Math.max(fast, e.speed);
    const R = (this.reach = clamp(260 + (fast - 12) * 12, 260, 560));
    const visible = (x, z) => {
      if (!eye) return false;
      const dx = x - eye.x,
        dz = z - eye.z,
        d = Math.hypot(dx, dz);
      return d < R * 0.92 && (dx * eye.fx + dz * eye.fz) / (d || 1) > 0.35;
    };
    for (const c of this.cars) {
      const d = Math.hypot(c.x - me.x, c.z - me.z);
      // Uno con la posición o la velocidad en NaN no se ve ni está lejos de nadie: no se iba más. Se avisa, que la causa está en otro lado.
      if (!entero(c) && !c.gone) (c.gone = true), console.error("Se saca un auto del tránsito con datos rotos: " + c.kind + ", " + c.state + (c.why ? ", " + c.why : ""));
      if (d > R + (c.caravana ? 260 : 70) || c.gone || ((c.lost || c.stuck > (c.end && c.why === "fin" ? 2 : 25) || c.route[0]?.e.shut) && !visible(c.x, c.z))) c.remove = true;
    }
    // En ruta o autopista y andando: que haya a quién pasar (ritmo.js).
    let pisa = null;
    for (const e of this.graph.near(me.x, me.z, 20)) {
      const d = segDist(me.x, me.z, me.x, me.z, [e.ax, e.az, e.bx, e.bz]) - e.w / 2;
      if (d < 3 && (!pisa || d < pisa.d)) pisa = { d, e };
    }
    this.onda = hourly(this.hour ?? 14.5);
    const reserva = this.ritmo.medir(this, me, pisa?.e, R, 0.35, visible);
    // Si sobran (bajó la calidad, se achicó la zona), se va el más lejano que no se ve.
    if (this.comunes > Math.min(this.max, (this.target ?? this.max) + reserva) + 2) {
      const far = this.cars.filter((c) => !c.remove && !c.cop && !c.exclusivo && !visible(c.x, c.z)).sort((a, b) => Math.hypot(b.x - me.x, b.z - me.z) - Math.hypot(a.x - me.x, a.z - me.z))[0];
      if (far) far.remove = true;
    }
    // Al que está corriendo la policía no se lo saca por estar a tus espaldas: se lo llevaban a los dos segundos de chocar (policia/caza.js).
    const presa = this.police?.caza?.rival;
    if (presa?.remove && !presa.gone && Math.hypot(presa.x - me.x, presa.z - me.z) <= R + 70) presa.remove = false;
    if (this.cars.some((c) => c.remove)) {
      for (const c of this.cars) if (c.remove) this.view?.remove(c.slot);
      this.cars = this.cars.filter((c) => !c.remove);
    }
    if (this.clock - this.poolAt > 2) {
      this.poolAt = this.clock;
      this.pool = [];
      this.poolWeight = 0;
      this.share = [0, 0, 0];
      let length = 0,
        weight = 0;
      // Por una ruta o autopista: si el tope no alcanza para todo, lo que se ve es ella y no las calles de al lado.
      let on = null;
      for (const e of this.graph.near(me.x, me.z, 20)) {
        const d = segDist(me.x, me.z, me.x, me.z, [e.ax, e.az, e.bx, e.bz]) - e.w / 2;
        if (d < 3 && (!on || d < on.d)) on = { d, g: group(e) };
      }
      for (const e of this.graph.near(me.x, me.z, R)) {
        const mx = (e.ax + e.bx) / 2 - me.x,
          mz = (e.az + e.bz) / 2 - me.z,
          d = Math.hypot(mx, mz);
        e.shut = !!this.closed?.((e.ax + e.bx) / 2, (e.az + e.bz) / 2);
        if (d > R || e.len < 8 || e.narrow || e.shut) continue;
        length += e.len;
        const f = e.len * flow(e),
          w = f * (on?.g === 2 && group(e) === 2 && !e.ramp ? 4 : 1);
        weight += f;
        this.share[group(e)] += w;
        this.pool.push({ e, w });
        this.poolWeight += w;
      }
      // Cuánto tiene de centro (los semáforos de alrededor) y de qué color es el taxi acá (taxis.js).
      this.centro = Math.min(1, this.pool.filter(({ e }) => e.lights).length / 60);
      // Del mundo y no de la policía: apagada (opciones), no sabe dónde anda y en toda la Argentina salían los taxis de Buenos Aires.
      const lugar = typeof this.world?.ll === "function" ? this.world.ll(me.x, me.z) : null; // en el banco (survey/transito-real.mjs) es un dato
      this.librea = lugar ? libreaDe(...lugar) : null;
      // Su modelo baja recién acá: hasta que esté no salen taxis, que irían con el color y sin cartel.
      const faltaba = this.sinTaxi;
      this.sinTaxi = !!this.librea?.color && this.view?.listo?.("taxi_liso", "remis") === false;
      this.llegoTaxi ||= !!faltaba && !this.sinTaxi;
      // Lo que llevan esas calles a esta hora (flow, hourly); de día, dos por lo menos si hay por dónde.
      const wave = hourly(this.hour ?? 14.5);
      this.target = Math.min(this.max, Math.max(Math.round((weight / 1000) * wave), length ? (wave > 0.4 ? 2 : 1) : 0));
      // Las caravanas (caravana.js), aparte del cupo.
      this.target = Math.min(this.max, this.target + this.cars.filter((c) => c.caravana).length);
    }
    // Cupo por clase de calle: los de la autopista salen rápido de la zona y los de las calles se quedan; sin esto, en
    // Gral. Paz a los 40 s quedaban 6 de 42 en la autopista. Si una clase tiene de más y a otra le faltan, se va uno.
    const have = [0, 0, 0];
    for (const c of this.cars) if (!c.exclusivo) have[group(c.route[0].e)]++;
    const lack = [0, 1, 2].map((g) => (this.poolWeight ? (this.target * this.share[g]) / this.poolWeight : 0) - have[g]);
    if (this.comunes >= this.target && Math.max(...lack) > 2) {
      const g = lack.indexOf(Math.min(...lack)),
        out = this.cars.filter((c) => !c.cop && !c.exclusivo && group(c.route[0].e) === g && !visible(c.x, c.z) && Math.hypot(c.x - me.x, c.z - me.z) > 80);
      if (lack[g] < -1 && out.length) out.sort((a, b) => Math.hypot(b.x - me.x, b.z - me.z) - Math.hypot(a.x - me.x, a.z - me.z))[0].remove = true;
    }
    // Llegó el modelo del taxi: los que ya andaban nacieron todos particulares, y quieto en una esquina no pasaba un taxi nunca. De los que no se ven,
    // los que habrían sido taxis se van, y los próximos que salgan lo son.
    if (this.llegoTaxi) {
      this.llegoTaxi = false;
      for (const c of this.cars)
        if ((c.kind === "sedan" || c.kind === "hatch") && !c.cop && !c.taxi && !c.exclusivo && !c.picada && !c.caravana && !visible(c.x, c.z) && Math.hypot(c.x - me.x, c.z - me.z) > 60 && this.rnd() < cuantos(!!this.world?.district?.parts?.size, this.centro)) {
          c.remove = true;
          this.taxisDebe = (this.taxisDebe || 0) + 1;
        }
    }
    const first = this.comunes === 0;
    if (reserva && !first) this.ritmo.poner(this, me, { allowed, deadEnd, lanePoint, libre: (r, t, pt) => !enZona(this.playas, pt.x, pt.z) && !profile(r.e, r.dir, r.lane, this.world, true).blocked[Math.round(t / STEP)] });
    // El reparto común, con lo que sobra: adelante ya están; esto es lo de atrás y las calles de al lado.
    const cupo = reserva ? Math.min(this.max, Math.max(4, Math.min(this.target, this.ritmo.hay[0] + this.ritmo.hay[1] + 5))) : this.target;
    for (let tries = 0; tries < (first ? 60 : 10) && this.comunes < cupo; tries++) {
      let x = this.rnd() * this.poolWeight,
        pick = null;
      for (const o of this.pool) if ((x -= o.w) <= 0) {
        pick = o.e;
        break;
      }
      if (!pick || (!first && lack[group(pick)] < 0 && Math.max(...lack) >= 1)) continue;
      const dirs = [1, -1].filter((d) => allowed(pick, d) && !deadEnd(pick, d)),
        dir = dirs[Math.floor(this.rnd() * dirs.length)];
      if (!dir) continue;
      const lane = Math.floor(this.rnd() * pick.lanes),
        t = 4 + this.rnd() * (pick.len - 8);
      const r = { e: pick, dir, lane, t0: 0, t1: pick.len },
        pt = lanePoint(r, t, this.world, {});
      const d = Math.hypot(pt.x - me.x, pt.z - me.z);
      if (d < (first ? 45 : 60) || d > R || enZona(this.playas, pt.x, pt.z)) continue;
      // Nada aparece adentro del cuadro: sólo atrás, a los costados o casi en el borde del anillo (antes, desde
      // 160 m: en una avenida derecha se los veía salir de la nada).
      if (!first && visible(pt.x, pt.z)) continue;
      // En una ruta, adelante los reparte ritmo.js: uno suelto de acá le tapaba la ruta libre entre dos tandas.
      if (reserva && this.ritmo.doble && pick.speed > 79 / 3.6 && (pt.x - me.x) * me.vx + (pt.z - me.z) * me.vz > 0) continue;
      if (this.cars.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < 12 + (c.len || 0) / 2)) continue;
      if (profile(pick, dir, lane, this.world, true).blocked[Math.round(t / STEP)]) continue;
      // La policía: uno por zona, dos donde hay mucho tránsito.
      const beat = this.police?.on ? (this.target > 14 ? 2 : 1) : 0,
        cop = d > 90 && !pick.narrow && this.cars.filter((c) => c.cop).length < beat;
      cop ? this.spawnCop(r, t) : this.spawn(r, t, pt);
    }
    if (!first) caravana(this, me, R, visible, lanePoint);
    this.view?.flush();
  }
  // Qué sale en un tramo: colectivos en las avenidas; camiones muchos en rutas y autopistas, algunos
  // de reparto en las avenidas y casi ninguno en las calles (semis en el centro, casi nunca); motos,
  // muchas en la ciudad y pocas en la ruta. El resto, la mezcla del parque (vehicles.js pickKind).
  pickFor(e) {
    const x = this.rnd(),
      downtown = this.world?.district?.parts?.size ? 0.2 : 1;
    const mix =
      e.rank >= 5
        ? [["semi", 0.16], ["acoplado", 0.05], ["truck", 0.06], ["moto", 0.03], ["bus", 0.03 * downtown]]
        : e.rank >= 3 && e.rural
          ? [["semi", 0.09], ["acoplado", 0.03], ["truck", 0.07], ["moto", 0.05], ["bus", 0.02]]
          : e.rank >= 3
          ? [["bus", 0.08], ["semi", 0.02 * downtown], ["truck", 0.05], ["moto", 0.12]]
          : [["truck", 0.02], ["moto", 0.12]];
    let s = 0;
    for (const [k, p] of mix) if (x < (s += p)) return k;
    return pickKind(this.rnd() * 1000);
  }
  // Un patrullero (police.js): anda como uno más hasta que persigue. t: a lo largo de su sentido.
  spawnCop(r, t) {
    const [movil, quien] = this.police?.queMovil?.(r.e) || ["corolla", "provincial"];
    return this.spawn(r, t, lanePoint(r, t, this.world, {}), MOVILES[movil].kind, { movil, quien });
  }
  spawn(r, t, pt, force = null, cop = null) {
    if (cop === true) cop = { movil: "corolla", quien: "provincial" };
    const kind = force || this.pickFor(r.e);
    const busy = kind === "bus";
    const K = KINDS[kind] || SIZE[kind];
    const D = DRIVE[kind];
    // Los camiones largos necesitan lugar atrás para el remolque.
    if (!force && D && this.cars.some((o) => Math.hypot(o.x - pt.x, o.z - pt.z) < 8 + (o.len || 0) / 2 + K.L)) return null;
    // El taxi, del color que le toca acá (taxis.js), más en el centro que en un barrio; donde el remís lleva color, uno de cada cinco.
    const { color: libre, remis } = this.librea || {},
      taxi = !busy && !this.sinTaxi && (kind === "sedan" || kind === "hatch") && (this.rnd() < cuantos(!!this.world?.district?.parts?.size, this.centro) || (!cop && this.taxisDebe > 0)),
      rem = taxi && remis && ((this.ids + 1) * 0.38197) % 1 < 0.2;
    const color = busy ? LINES[Math.floor(this.rnd() * LINES.length)] : taxi ? (rem ? remis : libre ?? 0x16181b) : pickColor(this.rnd() * 1000);
    if (taxi && !cop && this.taxisDebe > 0) this.taxisDebe--;
    const m = MASS[kind] || 1300;
    // Lo visual (fleet.js) elige el modelo y dice su largo y ancho: el choque es con esa planta.
    const id = this.ids + 1,
      slot = this.view?.add({ kind, color: cop ? FUERZAS[cop.quien].color : color, taxi: taxi && !cop, modelo: taxi && !cop ? (rem ? "remis" : libre ? "taxi_liso" : undefined) : undefined, cop: !!cop, movil: cop?.movil, seed: id * 7.3, ruta: busy && !force && !r.e.metro && (r.e.rural || r.e.rank >= 5) });
    // Articulados: el modelo de trucks.js (por fleet) o el enganche de referencia.
    const art = slot?.art || ART[kind] || null;
    const len = slot?.L || art?.L || K.L,
      L = art ? art.tractor.L : len,
      W = slot?.W || K.W;
    // Los anchos (colectivo, camioneta grande, camiones) esquivan con su propio corrimiento del carril.
    const largo = medidas(kind, L, W, art),
      eje = W / 2 > 1.1 && (largo ? Math.max(2.3, (art ? art.trailer.L : L) / 2 - W / 2) : 2.3);
    r.wide = eje;
    // Aparece por donde pasa un ancho: el lugar se buscó como para un auto y nacía encima de un estacionado.
    if (eje && !force) lanePoint(r, t, this.world, pt);
    const temper = (id * 0.61803) % 1; // 0 tranquilo, 1 apurado
    const c = {
      id: ++this.ids,
      kind,
      taxi: taxi && !cop,
      cop: !!cop,
      movil: cop?.movil,
      slot,
      // Cómo maneja (IDM y demás; los autos y colectivos, IDM), cada uno a su modo: el apurado sigue de cerca y sale
      // rápido; el tranquilo deja más lugar.
      temper,
      P: { ...IDM, ...D, T: (D || IDM).T * (1.3 - 0.5 * temper), a: (D || IDM).a * (0.85 + 0.35 * temper), s0: (D || IDM).s0 * (1.12 - 0.22 * temper) },
      veh: { narrow: kind === "moto" || cop?.movil === "hilux", minRank: D?.minRank || 0, late: D?.late || 0, clase: largo?.clase || null },
      half: L / 2,
      wid: W / 2,
      len,
      largo, // colectivos y camiones: dobla sobre el eje de atrás (largos.js)
      wide: eje,
      shape: { A: L / 2, W: W / 2, rr: kind === "moto" ? 0.2 : 0.3 },
      m,
      iz: (m * (len * len + W * W)) / 12,
      // Corrimiento a la izquierda del carril (adelantarse por la mano contraria, la moto entre filas).
      shift: 0,
      x: pt.x,
      z: pt.z,
      h: Math.atan2(pt.fx, -pt.fz),
      v: Math.min(r.e.speed, D?.vmax || Infinity) * (r.e.speed > 79 / 3.6 ? 0.9 : 0.7), // en la ruta aparecían a 55 y tardaban medio minuto en llegar a su marcha
      vx: 0,
      vz: 0,
      yaw: 0,
      // Cada conductor anda a su ritmo: entre 80 y 110 % de la máxima, más el apurado.
      pace: 0.8 + this.rnd() * 0.18 + 0.12 * temper,
      route: [r],
      t,
      state: "drive",
      wait: 0,
      leftWait: 0,
      dwell: 0,
      stuck: 0,
      y: 0,
      // Lo que se le va poniendo después (acá, en criollo, colectivos, largos, police, choques…), anotado desde el principio. Cada auto lo recibía
      // en otro orden: 42 autos eran 24 formas distintas para el motor de JavaScript, que tiraba y recompilaba `drive` todo el tiempo. Con una
      // sola, el tránsito cuesta la mitad y hace exactamente lo mismo (city.test.js, "una sola forma").
      joins: undefined, lift: undefined, off: undefined, lat: undefined, pegado: undefined, why: undefined, next: undefined, app: undefined, nodes: undefined,
      makeRoom: undefined, full: undefined, shiftTo: undefined, canta: undefined, blink: undefined, bumpAt: undefined, bump: undefined, hornHard: undefined,
      acc: undefined, brake: undefined, appDist: undefined, appDir: undefined, appTurn: undefined, laneAt: undefined, committed: undefined, lastTurn: undefined,
      gap: undefined, lead: undefined, nextDist: undefined, nextRank: undefined, nextRing: undefined, nextFrom: undefined, nextDir: undefined, signal: undefined,
      passAt: undefined, art: undefined, trState: undefined, trShape: undefined, tr: undefined, parada: undefined, puertas: undefined, esquina: undefined,
      home: undefined, end: undefined, doble: undefined, horn: undefined, hornAt: undefined, pass: undefined, stopFor: undefined, aire: undefined, served: undefined,
      mete: undefined, remove: undefined, dodge: undefined, sway: undefined, caja: undefined, gone: undefined, lost: undefined, timer: undefined, hunt: undefined,
      spin: undefined, ignore: undefined, ignoreT: undefined, espera: undefined, honked: undefined, hurt: undefined, aDerecha: undefined, guino: undefined, pie: undefined, pieEn: undefined,
      maniobra: undefined, flanco: undefined, blocking: undefined, picada: undefined, caravana: undefined, exclusivo: undefined, luzAt: undefined, cantaAt: undefined, presa: undefined,
    };
    c.vx = Math.sin(c.h) * c.v;
    c.vz = -Math.cos(c.h) * c.v;
    if (art) {
      // Remolque: derecho detrás del tractor al aparecer, después lo arrastra el enganche.
      c.art = art;
      c.trState = {};
      c.trShape = { A: art.trailer.L / 2, W: W / 2, rr: 0.3 };
      c.tr = trailerFollow(art, c.x, c.z, c.h, c.trState);
    }
    this.cars.push(c);
    return c;
  }

  // Avance sobre el recorrido (proyección sobre el carril del arco actual) y recorrido por delante.
  progress(c) {
    if (c.state !== "drive") return void (c.acc = 0);
    const pt = {};
    // Avance t y distancia de costado al eje de un elemento del recorrido.
    const at = (r) => {
      const e = r.e,
        fx = e.ux * r.dir,
        fz = e.uz * r.dir,
        dx = c.x - (r.dir > 0 ? e.ax : e.bx),
        dz = c.z - (r.dir > 0 ? e.az : e.bz);
      return [dx * fx + dz * fz, Math.abs(-dx * fz + dz * fx)];
    };
    for (;;) {
      const r = c.route[0];
      const [t, side] = at(r);
      c.t = t;
      if (c.route.length < 2) break;
      // Pasa al tramo siguiente al llegar al final o, al doblar (corta la esquina y la proyección
      // sobre el tramo viejo deja de avanzar), cuando ya está más cerca del tramo nuevo.
      if (t < r.t1 - 0.3) {
        const [t2, side2] = at(c.route[1]);
        if (t < r.t1 - 12 || t2 < c.route[1].t0 + 0.5 || side2 >= side) break;
      }
      c.route.shift();
      c.committed = null;
      c.lastTurn = c.route[0].turn;
      // La luz de giro sigue un poco después de doblar.
      if (c.route[0].turn > 0.5) c.signal = { side: Math.sign(c.route[0].side || 0), until: this.clock + 1.2 };
    }
    // Recorrido por delante: 60 m más lo que se anda en 5 s (la mira de `drive` llega a eso en la ruta).
    this.extend(c, 60 + c.v * 5);
    // Por dónde sigue en los próximos 70 m, para el que llega al mismo carril desde otro lado (zip).
    c.joins = [];
    for (let i = 0, d = c.route[0].t1 - c.t; i + 1 < c.route.length && d < (c.route[0].e.rank >= 4.5 ? 120 : 70); i++) {
      const r = c.route[i],
        q = c.route[i + 1];
      if ((q.turn || 0) < 0.6) c.joins.push({ n: head(r.e, r.dir), fx: q.e.ux * q.dir, fz: q.e.uz * q.dir, gx: r.e.ux * r.dir, gz: r.e.uz * r.dir, off: nominal(q.e, q.lane), pre: nominal(r.e, r.lane) + (r.va?.d || 0), va: !!r.va, from: r.e, was: r.lane, d });
      d += q.t1 - q.t0;
    }
    lanePoint(c.route[0], c.t, this.world, pt);
    mirar(c, this);
    if (c.caja) correr(c, c.route[0], pt);
    // Alto sobre el terreno (puentes y rampas): el que pasa por abajo ni lo mira ni lo choca.
    c.lift = c.route[0].e.high ? deckAt(c.route[0].e.seg, c.x, c.z) || 0 : 0;
    c.off = Math.hypot(pt.x + pt.fz * c.shift - c.x, pt.z - pt.fx * c.shift - c.z);
    // Dónde está de verdad respecto del centro de su carril (+ a la izquierda, como el corrimiento): al
    // correrse despacio (la moto casi parada) queda lejos del corrimiento pedido.
    c.lat = (c.x - pt.x) * pt.fz - (c.z - pt.z) * pt.fx;
  }
  // Arma el recorrido hasta `need` metros por delante (o hasta donde se acaba la calle).
  extend(c, need) {
    let ahead = c.route[0].t1 - c.t;
    for (let i = 1; i < c.route.length; i++) ahead += c.route[i].t1 - c.route[i].t0;
    while (ahead < need && !c.end) {
      const metro = c.route.at(-1).e.metro && this.metrobus, // Metrobús: su propio grafo; donde termina, a la calle
        nx = next(c.route.at(-1), metro ? metro.graph : this.graph, () => this.rnd(), c.veh) || (metro ? metro.sale(c) : null);
      if (!nx) {
        c.end = true;
        break;
      }
      nx.wide = c.wide;
      coser(c.route, nx, this.world);
      c.route.push(nx);
      ahead += nx.t1 - nx.t0;
    }
    return ahead;
  }

  // Camina d metros por el recorrido desde la posición del auto: punto del carril y elemento.
  walk(c, d, out) {
    let t = c.t + d;
    for (let i = 0; i < c.route.length; i++) {
      const r = c.route[i];
      if (t <= r.t1 || i === c.route.length - 1) {
        lanePoint(r, Math.min(t, r.t1), this.world, out);
        if (c.caja) correr(c, r, out);
        // Corrido a la izquierda (adelantándose o la moto entre filas).
        if (c.shift) {
          out.x += out.fz * c.shift;
          out.z -= out.fx * c.shift;
        }
        out.i = i;
        out.over = Math.max(0, t - r.t1);
        return out;
      }
      t = t - r.t1 + (c.route[i + 1].t0 || 0);
    }
    return out;
  }

  // Vuelco de uno del tránsito: gira sobre el canto que apoya, con el peso en su centro (cae para el lado que
  // quede más bajo: vuelve a las ruedas, queda de costado o en el techo).
  tumble(c, w, dt) {
    const W = c.shape.W * 2 - 0.1,
      h = (a) => tipped(a, W) + 0.55 * Math.cos(a),
      n = 4;
    for (let i = 0; i < n; i++) {
      const t = (h(w.roll + 0.02) - h(w.roll - 0.02)) / 0.04;
      w.wr += ((-9.81 * t) / 0.85) * (dt / n);
      // Cada vez que apoya una cara (derecho, costado, techo) pierde casi todo el giro.
      const before = Math.floor(Math.abs(w.roll) / (Math.PI / 2));
      w.roll += w.wr * (dt / n);
      if (Math.floor(Math.abs(w.roll) / (Math.PI / 2)) !== before) w.wr *= 0.45;
    }
    w.wr *= Math.exp(-0.5 * dt);
    const side = Math.round(w.roll / (Math.PI / 2));
    if (Math.abs(w.wr) < 0.35 && Math.abs(w.roll - (side * Math.PI) / 2) < 0.12) {
      w.roll = (side * Math.PI) / 2;
      w.wr = 0;
      w.tumble = false;
      w.fixed = side % 4 !== 0;
      if (!w.fixed) w.roll = 0;
    }
  }
  drive(c, dt, me) {
    // Bamboleo de la carrocería después de un choque (dented): resorte a ~1,5 Hz.
    const w = c.sway;
    // El que quedó volcado no se levanta: se lo saca cuando no se vea (rejoin).
    if (w?.fixed) {
      c.lost = true;
      if (c.state === "stunned") c.timer = Infinity;
    } else if (w) {
      if (w.tumble) this.tumble(c, w, dt);
      else {
        w.wr -= (90 * w.roll + 5 * w.wr) * dt;
        w.roll += w.wr * dt; // tumble ya lo suma: acá para los dos, el vuelco avanzaba el doble por cuadro
      }
      w.wp -= (90 * w.pitch + 6 * w.wp) * dt;
      w.pitch += w.wp * dt;
      if (Math.abs(w.roll) + Math.abs(w.pitch) + Math.abs(w.wr) + Math.abs(w.wp) < 1e-3) c.sway = null;
    }
    if (c.state === "crash") return this.slide(c, dt);
    if (c.state === "chase") return me && this.police ? this.police.drive(c, dt, me) : void 0;
    if (c.state === "stunned") {
      c.timer -= dt;
      c.v = c.vx = c.vz = 0;
      if (c.timer <= 0) {
        if (c.hunt) {
          c.state = "chase";
          c.spin = false;
        }
        else this.rejoin(c);
      }
      return;
    }
    const v = c.v;
    // Volante: persecución pura de un punto del carril 4-16 m adelante.
    // Esquivando un choque (dodge), más corto: sale de costado en pocos metros.
    // Al doblar a la izquierda empieza antes y al salir endereza enseguida: salía hasta un metro por afuera de su carril, contra los
    // estacionados de la esquina. Los largos no: necesitan abrirse, y así se cerraban contra la esquina de adentro.
    const zurda = c.kind !== "moto" && !c.largo && !c.dodge && !c.pass,
      antes = zurda && c.route[1]?.side < -0.6 && c.route[0].t1 - c.t < 12,
      sale = zurda && !antes && c.route[0].side < -0.6 && c.t < 16,
      L = c.largo ? mira(c.largo, v) : c.pass?.mode === "filter" ? 2 + 0.3 * v : c.dodge ? clamp(3 + 0.4 * v, 3, 6) : antes ? 6.5 : sale ? 4 : clamp(4 + 0.5 * v, 5, 16),
      tg = this.walk(c, L, {});
    const s = Math.sin(c.h),
      co = Math.cos(c.h);
    const dx = tg.x - c.x,
      dz = tg.z - c.z,
      lat = dx * co + dz * s,
      d2 = dx * dx + dz * dz || 1;
    // La moto dobla más cerrado (radio de 2,2 m): se mete entre las filas.
    const kMax = c.kind === "moto" ? 0.45 : 0.2,
      k = c.largo ? volante(c.largo, c.x, c.z, c.h, tg.x, tg.z) : clamp((2 * lat) / d2, -kMax, kMax);

    // Velocidad deseada y puntos donde hay que estar parado (o despacio) más adelante.
    const r0 = c.route[0],
      P = apurar(this, c, r0, me, dt, c.route[1]?.turn > 0.3 && r0.t1 - c.t < 80);
    let v0 = Math.min(r0.e.speed * c.pace, P.vmax || Infinity);
    v0 = Math.min(v0, Math.sqrt(3 / Math.max(Math.abs(k), 1e-3)));
    // Peajes y controles (vida.js `despacio`).
    if (this.slowAt) v0 = Math.min(v0, this.slowAt(c));
    let gap = Infinity;
    // why: por qué frena (para las pruebas: survey/transito-real.mjs cuenta los trabados por motivo).
    c.why = "";
    // Cada cosa que lo frena pide lo suyo y manda la más exigente (`worst`), no la más cercana: con un auto a 10 m andando
    // parejo no miraba el semáforo que tenía a 30.
    let worst = Infinity;
    const stopAt = (d, vl = 0, why = "auto", al = 0) => {
      ask(follow(v, 99, d, vl, al, P), d, vl, why);
      gap = Math.min(gap, d);
    };
    const ask = (a, d, vl, why) => {
      if (a >= worst) return;
      worst = a;
      c.why = why;
      c.gap = d;
      c.lead = vl;
    };
    if (c.largo) {
      const q = encarar(this, c, me, dt);
      if (q) stopAt(q.d, 0, q.why);
    }
    // Esquinas, semáforos y fin del recorrido.
    let dist = r0.t1 - c.t;
    c.next = null;
    c.app = null;
    c.nodes = [];
    let cruce = null;
    let blink = 0;
    // En autopistas y ramas, el doble: el que entra tiene que decidir antes de estar a la par.
    const far = r0.e.rank >= 4.5 ? 120 : 70;
    for (let i = 0; i < c.route.length && dist < far; i++) {
      const r = c.route[i],
        nx = c.route[i + 1];
      const n = head(r.e, r.dir);
      const turn = nx && nx.turn > 0.5 ? Math.sign(nx.side || 0) : 0;
      if (turn && !blink && dist < 35) blink = turn;
      // Doblar: más despacio cuanto más cerrado (90° ≈ 18 km/h).
      if (nx && nx.turn > 0.3) {
        const vt = Math.max(3.2, Math.sqrt(3 * (11 / nx.turn))) * (P.turn || 1);
        v0 = Math.min(v0, Math.sqrt(vt * vt + 2 * P.b * Math.max(0, dist - 4)));
      }
      if (nx && r.e.speed > nx.e.speed) v0 = Math.min(v0, Math.sqrt(nx.e.speed ** 2 * c.pace ** 2 + 2 * P.b * Math.max(0, dist)));
      if (!nx && c.end) stopAt(dist + 2, 0, "fin");
      // Hasta el nudo (el carril puede terminar antes o después, ver corner).
      const toNode = dist + r.e.len - r.t1;
      // Todas las esquinas de los próximos 70 m, no sólo la primera: en una avenida con cantero hay dos a 10 m, y el de
      // la transversal recién veía al que venía cuando ya había pasado la otra. También la que ya decidió pasar
      // (`committed`): los demás lo tienen que ver llegar.
      if (n.edges.length >= 3)
        c.nodes.push({ n, dist: toNode, rank: r.e.rank, ramp: r.e.ramp, from: r.e, ring: r.e.ring, fx: r.e.ux * r.dir, fz: r.e.uz * r.dir, turn });
      if (n.edges.length >= 3 && c.committed !== n) {
        const light = r.e.lights?.[r.dir];
        // La primera esquina por delante: la miran los de enfrente que doblan a la izquierda.
        if (!c.app) {
          c.app = n;
          c.appDist = toNode;
          c.appDir = [r.e.ux * r.dir, r.e.uz * r.dir];
          c.appTurn = turn;
        }
        // Doblando a la izquierda se espera a los que vienen de frente (derecho o doblando a la
        // derecha). Después de 10 s esperando en la línea pasa igual si el cruce está libre.
        const left = c.app === n && turn < 0 && c.leftWait < 10 && this.oncoming(c, n, toNode, me);
        if (light) {
          const line = toNode - light.back;
          cruce ||= { n, toNode, line };
          const state = signalState(this.world?.clock ?? this.clock, light.sig.offset, light.group);
          if (line > -1 && (state === 2 || (state === 1 && line > (v * v) / (2 * 3.5) + c.half && !pasaEnAmarillo(this, c, line, rojoEn(this.world?.clock ?? this.clock, light))))) stopAt(line, 0, "semáforo");
          else if (left && line > -1) {
            stopAt(line, 0, "izquierda");
            if (line < 3 && v < 0.5) c.leftWait += dt;
          } else if ((line < 1 || (state === 1 && v > 3)) && c.full !== n) c.committed = n; // en amarillo y sin lugar para parar: pasa (el rojo lo agarraba a un metro de la línea)
        } else if (!c.next) {
          c.next = n;
          c.nextDist = toNode;
          c.nextRank = r.e.rank;
          c.nextRing = r.e.ring;
          c.nextFrom = r.e;
          c.nextDir = [r.e.ux * r.dir, r.e.uz * r.dir];
          const line = toNode - (n.cross + 1.2);
          // Desde un acceso a la autopista (o una colectora que se junta con la mano): no hay línea
          // de frenado, se acomoda detrás del que llega primero al punto donde se juntan.
          // Dos manos de autopista que se juntan: igual, se acomoda la más angosta.
          const merge = nx && nx.turn < 0.6 && (r.e.ramp ? !nx.e.ramp : r.e.rank >= 5 && this.joins(n, r));
          if (!merge) cruce ||= { n, toNode, line };
          if (merge) {
            if (toNode < 1) c.committed = n;
            else this.merge(c, n, toNode, nx, ask, me, r.va); // con fila propia para seguir, sólo mira al auto del jugador
          } else if (line < -0.5) c.committed = n;
          else if (toNode < Math.max(35, v * 4) && this.mustYield(c, n, toNode, me, line)) {
            stopAt(line, 0, "cede");
            if (line < 3 && v < 0.5) c.wait += dt;
          } else if (left) {
            stopAt(line, 0, "izquierda");
            if (line < 3 && v < 0.5) c.leftWait += dt;
          } else if (c.full !== n && line < Math.max(2, (v * v) / 9)) c.committed = n; // ya no frena cómodo: pasa, y el otro le cede
          // Bocacalle sin semáforo de otra calle igual o más grande: a 30 en la línea, como manda la ley. Llegaban a 40 y
          // clavaban los frenos cuando aparecía alguien por la derecha.
          else if (!merge && !r.e.ring && n.edges.some((o) => o !== r.e && o.rank >= r.e.rank && Math.abs(o.ux * r.e.ux + o.uz * r.e.uz) < 0.8 && allowed(o, o.a === n ? -1 : 1)))
            v0 = Math.min(v0, Math.sqrt(70 + 3 * Math.max(0, line)));
        }
      }
      if (nx) dist += nx.t1 - nx.t0;
    }
    if (!c.next) c.wait = 0;
    if (!c.app || c.appTurn >= 0) c.leftWait = 0;
    // Autos estacionados que no dejan lugar ni corriéndose: se para antes.
    {
      const far = Math.max(30, (v * v) / 4);
      let base = -c.t;
      for (let i = 0; i < c.route.length && base < far; i++) {
        const r = c.route[i],
          p = profile(r.e, r.dir, r.lane, this.world, r.wide),
          from = i ? Math.max(0, r.t0) + 8 : c.t; // recién doblado corta la esquina: ahí el carril no dice nada
        if (i) base -= r.t0;
        let hit = false;
        // + 0: justo antes del comienzo, Math.ceil da -0, y ese índice también hacía recompilar todo.
        for (let t = Math.ceil(from / STEP) * STEP + 0; t < Math.min(r.t1, far - base) && !hit; t += STEP)
          if (p.blocked[Math.round(t / STEP)]) {
            stopAt(base + t - c.half, 0, "tapado");
            hit = true;
          }
        if (hit) break;
        base += r.t1;
      }
    }
    // Para pasar un estacionado en doble mano se pasa la línea del medio: si viene uno de frente (el
    // auto propio o uno del tránsito) por esa parte, espera antes de correrse, como en la calle. Si
    // no, quedaban trompa contra trompa (la camioneta pegada a la cámara al aparecer en Areco).
    if (!r0.e.oneway) {
      const p = profile(r0.e, r0.dir, r0.lane, this.world, r0.wide),
        half = r0.wide ? 1.3 : 0.95,
        end = Math.min(r0.t1, c.t + 35);
      let t0 = null,
        t1 = null;
      for (let t = Math.ceil(c.t / STEP) * STEP; t < end; t += STEP)
        if (p.off[Math.round(t / STEP)] - half < 0.15) {
          t0 ??= t;
          t1 = t;
        } else if (t0 !== null) break;
      if (t0 !== null && t0 - c.t > c.half) {
        const fx = r0.e.ux * r0.dir,
          fz = r0.e.uz * r0.dir,
          w = r0.e.w;
        const comes = (x, z, vx, vz) => {
          const rel = (x - c.x) * fx + (z - c.z) * fz,
            left = (x - c.x) * fz - (z - c.z) * fx + (c.lat ?? c.shift),
            toward = -(vx * fx + vz * fz);
          return left > 0.5 && left < w && rel > t0 - c.t - 6 && rel < t1 - c.t + 8 + 4 * Math.max(0, toward);
        };
        let yes = me && comes(me.x, me.z, me.vx || 0, me.vz || 0);
        for (const q of this.cars) if (!yes && q !== c && Math.sin(q.h) * fx - Math.cos(q.h) * fz < -0.5) yes = comes(q.x, q.z, q.vx || 0, q.vz || 0);
        if (yes) stopAt(t0 - c.t - c.half - 0.5, 0, "de frente");
      }
    }
    // Alguien cruza a pie adelante (gente.js).
    const pie = this.gente ? this.gente.adelante(c) : Infinity;
    if (pie < Infinity) stopAt(pie, 0, "peatón");
    // Colectivo: la parada, las puertas y volver a meterse (colectivos.js).
    const pq = c.kind === "bus" && !(c.slot?.g?.model?.truck && !c.slot.g.model.urbano) /* el micro de larga distancia (micros.js) no para */ ? parada(this, c, r0, me, dt, stopAt, IDM.s0) : null,
      stop = pq?.stop;
    if (pq) {
      blink = pq.blink || blink;
      v0 = Math.min(v0, pq.frena);
    }
    const parado = dobleFila(this, c, r0, dt, stopAt, P.s0);
    // Lo que hay en el camino: otros autos del tránsito y el auto propio.
    // Llegando despacio a una esquina, hasta pasarla entera: hay que ver si la fila del otro lado está parada.
    // En la ruta la mira crece hasta unos 180 m a 100 km/h (lo que hace falta para parar con la frenada cómoda). Con 55 m
    // fijos, cada auto que alcanzaba a un colectivo clavaba los frenos: 523 frenazos en 3 minutos en las Altas Cumbres.
    const D = Math.max(clamp(10 + v * 3.5, 14, 55) + Math.max(0, v - 13) * 9, cruce && cruce.line > -0.5 && cruce.toNode < 25 ? cruce.toNode + cruce.n.cross + c.len + 5 : 0);
    const pts = [];
    for (let d = 2.5; d <= D; d += d < 55 ? 2.5 : 4) pts.push(this.walk(c, d, { d }));
    let ahead = null,
      aheadGap = Infinity,
      // Un choque por delante: el auto propio casi quieto o uno del tránsito chocado o aturdido.
      hazard = null;
    // o: lo que se mira (el auto o el remolque de un articulado, `owner`).
    const check = (o, half, wid, vx, vz, h, acc = 0, owner = o) => {
      if (Math.abs(o.x - c.x) > D + 12 || Math.abs(o.z - c.z) > D + 12) return;
      if (Math.abs((owner.lift || 0) - (c.lift || 0)) > DECK || (owner === c.ignore && this.clock < c.ignoreT)) return;
      const ofx = Math.sin(h),
        ofz = -Math.cos(h),
        near = (half + wid + c.wid + 0.1) ** 2;
      for (const q of pts) {
        // Lo barato primero: casi todos los puntos están lejos.
        if ((o.x - q.x) ** 2 + (o.z - q.z) ** 2 > near) continue;
        // Lejos, sólo el que va para el mismo lado o está quieto: el que cruza ya no va a estar.
        if (q.d > 55 && ofx * q.fx + ofz * q.fz < 0.7 && vx * vx + vz * vz > 1) continue;
        const d = segDist(q.x, q.z, q.x, q.z, [o.x - ofx * half, o.z - ofz * half, o.x + ofx * half, o.z + ofz * half]);
        // Toca si se acerca a menos de los dos medios anchos (más 10 cm): una moto pasa entre dos
        // autos donde no pasa otro auto.
        if (d < wid + c.wid + 0.1) {
          // Distancia de paragolpe a paragolpe: lo que hay hasta su centro a lo largo del camino,
          // menos su medio largo (proyectado según cómo está cruzado) y el propio.
          const along = q.d + (o.x - q.x) * q.fx + (o.z - q.z) * q.fz,
            cos = Math.abs(ofx * q.fx + ofz * q.fz);
          const back = half * cos + wid * Math.sqrt(Math.max(0, 1 - cos * cos));
          // Un choque: uno del tránsito chocado o aturdido, o el auto propio casi quieto si acaba de
          // chocar (main.js `wreckT`, 20 s) o quedó cruzado en la calle (no el que espera en el semáforo).
          const still =
            owner === me
              ? Math.hypot(me.vx || 0, me.vz || 0) < 1.5 && ((me.wreckT || 0) > 0 || Math.abs(Math.sin(me.h) * q.fx - Math.cos(me.h) * q.fz) < 0.85)
              : owner.state === "crash" || owner.state === "stunned" || (owner.puertas > 0 && owner.dwell > 0 && c.kind !== "bus");
          // Detrás de un choque se para 5 m más atrás: el lugar que necesita para salir de costado
          // (con la mira corta de dodge corre 2 m de costado en unos 7 m).
          stopAt(Math.max(0.1, along - back - c.half - (still && c.kind !== "moto" ? 5 : 0)), Math.max(0, vx * q.fx + vz * q.fz), "auto", acc * Math.max(0, ofx * q.fx + ofz * q.fz));
          if (still && (!hazard || along - back - c.half < hazard.gap)) hazard = { o: o, gap: along - back - c.half, q, half, wid, h };
          if (owner !== me && along - back - c.half < aheadGap) {
            aheadGap = along - back - c.half;
            ahead = owner;
          }
          return;
        }
      }
    };
    for (const o of this.cars)
      if (o !== c) {
        check(o, o.half, o.wid, o.vx, o.vz, o.h, o.acc);
        if (o.tr) check(o.tr, o.trShape.A, o.wid, o.vx, o.vz, o.tr.h, o.acc, o);
      }
    if (me) check(me, 2.2, 0.98, me.vx, me.vz, me.h, this.meAcc);
    // Animales sobre la calzada (animales.js).
    for (const a of this.estorbos || []) check(a, a.half, a.wid, a.vx, a.vz, a.h);
    // Los que van en bici (ciclistas.js).
    for (const b of this.bicis?.lista || []) if (b !== c) check(b, b.half, b.wid, b.vx, b.vz, b.h);
    this.zip(c, ask);
    if (c.caja) v0 = Math.min(v0, frenar(c, this, dt, ask, stopAt, follow));
    // Y con el cuerpo de verdad, en los próximos metros: al doblar corta la esquina, y el que esperaba al lado del carril
    // no estaba en el camino.
    if (v > 0.3) {
      const reach = Math.min(12, 1 + (v * v) / 9);
      for (const o of this.cars) {
        if (o === c || Math.abs(o.x - c.x) > reach + 9 || Math.abs(o.z - c.z) > reach + 9 || Math.abs((o.lift || 0) - (c.lift || 0)) > DECK || (o === c.ignore && this.clock < c.ignoreT)) continue;
        if ((o.x - c.x) * s - (o.z - c.z) * co < 0 || pair(c, o, c.shape, o.shape)) continue;
        const near = c.half + c.wid + o.half + o.wid + 0.5;
        if ((o.x - c.x) ** 2 + (o.z - c.z) ** 2 > (reach + near + (Math.abs(o.v) * reach) / v) ** 2) continue;
        for (let d = 0.5; d <= reach; d += Math.max(0.5, reach / 6)) {
          const t = d / v,
            at = { x: c.x + Math.sin(c.h + (k * d) / 2) * d, z: c.z - Math.cos(c.h + (k * d) / 2) * d, h: c.h + k * d };
          if ((o.x + o.vx * t - at.x) ** 2 + (o.z + o.vz * t - at.z) ** 2 > near * near) continue;
          if (!pair(at, { x: o.x + o.vx * t, z: o.z + o.vz * t, h: o.h }, c.shape, o.shape)) continue;
          const u = Math.max(0, o.vx * s - o.vz * co);
          ask(-((v - u) ** 2) / (2 * Math.max(0.25, d - 0.4)), d, u, "auto");
          if (d - 0.4 < aheadGap) [ahead, aheadGap] = [o, Math.max(0.1, d - 0.4)];
          break;
        }
      }
    }
    // Dos trabados uno contra el otro, cruzados o de costado (cada uno espera al otro): después de 4 s sale despacio el de número más
    // bajo sin mirarlo. De costado: uno quedó a medio cambiar de carril, pegado a un colectivo (Córdoba, 25 s y los de atrás también).
    c.espera = ahead && aheadGap < 4 ? ahead : null;
    if (ahead && c.stuck > 4 && ahead.stuck > 4 && c.id < ahead.id && (Math.cos(c.h - ahead.h) < 0.85 || ahead.espera === c) && aheadGap < 4) {
      c.ignore = ahead;
      c.ignoreT = this.clock + 5;
    }
    if (c.ignore && this.clock < c.ignoreT) v0 = Math.min(v0, 2.5);
    // No tapar la bocacalle: si del otro lado la fila está parada y no queda lugar para el auto entero, espera
    // antes de la esquina (en La Plata se quedaban parados en el medio y trababan a la transversal).
    c.full = null;
    if (cruce && cruce.line > -0.5 && ahead && ahead.v < 1.5 && c.kind !== "moto") {
      const cola = aheadGap + c.half;
      if (cola > cruce.toNode && cola < cruce.toNode + cruce.n.cross + c.len + 1) {
        stopAt(Math.max(0.1, cruce.line), 0, "bocacalle");
        c.full = cruce.n;
      }
    }
    // Adelantarse por la mano contraria en las rutas, o la moto entre dos filas paradas.
    if (!c.caja) v0 = this.overtake(c, r0, v0, ahead, aheadGap, me, dt);
    // Cambio de carril en las avenidas (cada medio segundo se piensa): pasa por la izquierda al de
    // adelante si va bastante más lento (o está chocado, o es un colectivo en la parada) y después
    // vuelve a su carril; el colectivo se pasa a la derecha para llegar a la parada. Nunca cerca de
    // la esquina (ahí ya eligió el carril para doblar).
    if (r0.e.lanes > 1 && !c.pass && !c.caja && !parado && this.clock >= (c.laneAt ?? 0)) {
      c.laneAt = this.clock + 0.5;
      const changing = r0.from != null && c.t < r0.ts + r0.tl;
      if (!changing && r0.t1 - c.t > 45 + v * 2.5) {
        let to = -1;
        const slow = (hazard && hazard.gap < 30) || (ahead && aheadGap < 30 && (ahead.state !== "drive" || ahead.dwell > 0 || (ahead.v > 1 && ahead.v < v0 * 0.75 && v0 - ahead.v > 2)));
        if (c.kind === "bus") {
          if ((stop || c.aDerecha) && r0.lane > 0) to = r0.lane - 1;
        } else if (c.aDerecha && r0.lane > 0) to = r0.lane - 1; // los camiones, a las vías anchas del peaje
        else if ((slow || c.makeRoom) && r0.lane + 1 < r0.e.lanes) to = r0.lane + 1;
        else if (c.home != null && r0.lane > c.home && (!ahead || aheadGap > 35)) to = r0.lane - 1;
        // Uno más rápido pegado atrás (o que toca bocina, o una sirena): lo deja pasar por la izquierda.
        else if (r0.lane > 0 && (this.clock < (c.honked || 0) || this.pushed(c, me)) && (!ahead || aheadGap > 20)) {
          to = r0.lane - 1;
          c.home = null;
        }
        if (to >= 0 && this.laneFree(c, r0, to, me)) {
          if (c.home == null && to > r0.lane) c.home = r0.lane;
          if (c.home != null && to <= c.home) c.home = null;
          r0.from = r0.lane;
          r0.lane = to;
          r0.ts = c.t + 1;
          r0.tl = clamp(v * 3, 15, 45);
          // El resto del recorrido se arma de nuevo desde el carril nuevo (las esquinas, corner).
          r0.t1 = r0.e.len;
          r0.va = r0.une = null;
          c.route.length = 1;
          c.end = false;
          c.signal = { side: to > r0.from ? -1 : 1, until: this.clock + (r0.tl + 1) / Math.max(v, 3) };
        }
      }
    }
    v0 = this.dodge(c, r0, v0, hazard, me);
    if (c.caja) c.shiftTo = 0;
    else if (pq && (c.parada.arrima || c.mete)) c.shiftTo = -(c.parada.arrima || 0);
    else if (!c.pass && !c.dodge) {
      const susto = this.susto(c, r0, me), // siempre: al que lo están pasando `courtesy` ya le contesta algo
        k = susto || (this.saliendo.length && dejarlo(this, c)) || this.courtesy(c, r0, me);
      if (k) {
        v0 = Math.min(v0, Math.max(k.v, v - 1.5)); // va soltando, no clava los frenos
        c.shiftTo = -k.right;
        if (k.blink) blink = 1;
      }
      if (this.bicis) v0 = this.bicis.pasar(this, c, r0, v0, me);
    }
    if (c.signal && this.clock < c.signal.until) blink ||= c.signal.side;
    else if (c.signal) c.signal = null;
    if (sinGuiño(this, c)) blink = 0;
    blink = cantar(this, c, r0, me, passRoad) || blink;
    if (c.dwell > 0) blink = c.doble ? 2 : 1; // en doble fila, las balizas
    c.blink = blink;
    // Lomos de burro: a 15 km/h encima (se buscan cada 0,4 s en los próximos 25 m).
    if ((c.bumpAt ?? -1) < this.clock) {
      c.bumpAt = this.clock + 0.4;
      c.bump = null;
      if (this.world?.bump)
        for (const q of pts)
          if (q.d <= 25 && this.world.bump(q.x, q.z)?.frena) {
            c.bump = { x: q.x, z: q.z };
            break;
          }
    }
    if (c.bump) {
      const d = (c.bump.x - c.x) * s - (c.bump.z - c.z) * co;
      if (d > -3) v0 = Math.min(v0, Math.sqrt(4.2 * 4.2 + 2 * IDM.b * Math.max(0, d - 1)));
      else c.bump = null;
    }
    // IDM: libre hacia v0 y frenando por el de adelante (o la línea de frenado).
    // Por una curva o una máxima más baja no se clavan los frenos: el IDM frena con la cuarta potencia.
    let a = Math.min(worst, Math.max(-3.5, P.a * (1 - (v / Math.max(v0, 0.1)) ** 4)));
    // El IDM se arrima a la distancia mínima sin llegar nunca a parar del todo (se queda a 0,1-0,2
    // m/s un buen rato): cerca de la línea, frena firme hasta parar.
    if (gap < P.s0 + 0.3) a = Math.min(a, -3);
    a = clamp(a, -8, P.a);
    // Bocina ante un choque (sound.js `bocinazos` la toca, cada auto cada 8 s como mucho): un toque
    // largo si tiene que clavar los frenos, tres cortos si quedó un rato parado detrás (y uno corto
    // al esquivarlo, en dodge).
    if (hazard && hazard.gap < 30) {
      if (v > 5 && a < -4 && !c.hornHard) {
        c.horn = [0.6];
        c.hornHard = true;
      } else if (c.stuck > 2.5 && this.clock > (c.hornAt ?? 0)) {
        c.horn = [0.16, 0.12, 0.16, 0.12, 0.3];
        c.hornAt = this.clock + 9;
      }
    } else c.hornHard = false;
    c.v = Math.max(0, v + a * dt);
    // Lo que aceleró de verdad, para el que viene atrás (una luz de freno que se prende se ve enseguida).
    // En pausa main.js llama con dt = 0: 0/0 daba NaN, y de ahí a la velocidad de todos y del auto propio.
    if (dt > 0) c.acc = (c.acc || 0) + ((c.v - v) / dt - (c.acc || 0)) * Math.min(1, dt * 8);
    c.brake = a < -0.5 || (c.v < 0.1 && gap < 8);
    c.stuck = c.v < 0.2 ? c.stuck + dt : 0;
    c.yaw = c.v * k;
    c.h += c.yaw * dt;
    c.vx = Math.sin(c.h) * c.v;
    c.vz = -Math.cos(c.h) * c.v;
    if (c.largo) {
      // No patina de costado el eje de atrás, no el medio: la trompa sale para afuera y la cola corta por adentro.
      c.vx += Math.cos(c.h) * c.yaw * c.largo.eje;
      c.vz += Math.sin(c.h) * c.yaw * c.largo.eje;
    }
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    // Hacia el corrimiento pedido, a 1,3 m/s de costado (la moto, 0,8).
    const rate = (c.kind === "moto" ? 0.8 : 1.3) * dt;
    c.shift += clamp((c.shiftTo || 0) - c.shift, -rate, rate);
    if (c.tr) c.tr = trailerFollow(c.art, c.x, c.z, c.h, c.trState);
  }

  /** ¿Lleva pegado atrás a uno que viene más rápido o que quiere ir más rápido (o a un patrullero con la sirena)? */
  pushed(c, me) {
    const s = Math.sin(c.h),
      co = Math.cos(c.h),
      behind = (o, far) => {
        const rel = (o.x - c.x) * s - (o.z - c.z) * co;
        return rel < 0 && rel > -far && Math.abs((o.x - c.x) * co + (o.z - c.z) * s) < 2 && Math.cos((o.h || 0) - c.h) > 0.8;
      };
    if (me && behind(me, 6 + c.v * 1.2) && Math.hypot(me.vx || 0, me.vz || 0) > c.v - 1 && c.v > 3) return true;
    for (const o of this.cars) if (o !== c && Math.abs(o.x - c.x) < 70 && Math.abs(o.z - c.z) < 70 && (o.hunt ? o.v > c.v && behind(o, 70) : o.state === "drive" && o.v > c.v - 1 && c.v > 8 && o.route[0].e.speed * o.pace > c.v + 3 && behind(o, 6 + c.v * 0.9))) return true;
    return false;
  }
  /**
   * Hacer lugar: { v: hasta qué velocidad, right: cuánto se arrima a la derecha (m), blink } o null.
   * Una sirena de atrás o de frente por la misma calle, se arriman y aflojan; una que cruza cerca, esperan. Antes frenaban
   * a paso de hombre todos los que estaban a 45 m, también en la calle de al lado. En la ruta, al que lo están pasando
   * (otro o el auto propio) afloja un poco y se arrima.
   */
  courtesy(c, r0, me) {
    const e = r0.e,
      s = Math.sin(c.h),
      co = Math.cos(c.h),
      right = clamp(e.w / (e.oneway ? 1 : 2) / e.lanes / 2 - c.wid - 0.35, 0, 0.7);
    if (this.police?.level)
      for (const o of this.cars) {
        if (!o.hunt || o.blocking || o.v < 4) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z,
          d = Math.hypot(dx, dz);
        if (d > 80 || Math.abs((o.lift || 0) - (c.lift || 0)) > DECK) continue;
        const rel = dx * s - dz * co,
          side = Math.abs(dx * co + dz * s),
          cos = Math.cos(o.h - c.h);
        if (side < e.w && Math.abs(cos) > 0.7 && (cos > 0 ? rel < 2 && o.v > c.v : rel > 0 && rel < 60)) return { v: Math.max(4, e.speed * 0.4), right, blink: true };
        if (Math.abs(cos) < 0.7 && d < 45 && rel > 4 && dx * o.vx + dz * o.vz < 0) return { v: 3, right: 0 };
      }
    if (!passRoad(e) || c.v < 8) return null;
    const passing = this.cars.some((o) => o.pass?.mode === "pass" && o.pass.o === c && !o.pass.back);
    let mine = false;
    if (me) {
      const rel = (me.x - c.x) * s - (me.z - c.z) * co,
        left = (c.x - me.x) * co + (c.z - me.z) * s;
      mine = Math.cos((me.h || 0) - c.h) > 0.8 && Math.hypot(me.vx || 0, me.vz || 0) > c.v && rel < 6 && rel > -45 && left > (rel < -20 ? -1.5 : 1) && left < e.w;
    }
    return passing || mine || this.clock < (c.honked || 0) ? { v: e.speed * c.pace * 0.88, right } : null;
  }
  /**
   * El auto propio le pasa finito o se le mete adelante: se corre un poco para el otro lado, suelta el acelerador un segundo y, según
   * el carácter, toca bocina o le hace luces. Cada uno, una vez cada tanto: con todos bocinando a la vez cansaba. Devuelve lo de `courtesy`.
   */
  susto(c, r0, me) {
    if (!me) return null;
    const K = c.asustado;
    if (K) {
      if (this.clock < K.hasta) return { v: Math.max(5, K.v), right: K.right };
      if (this.clock > K.otra) c.asustado = null;
      return null;
    }
    const dx = me.x - c.x,
      dz = me.z - c.z;
    if (c.v < 9 || Math.abs(dx) > 14 || Math.abs(dz) > 14 || Math.abs((me.lift || 0) - (c.lift || 0)) > DECK) return null;
    const s = Math.sin(c.h),
      co = Math.cos(c.h),
      rel = dx * s - dz * co,
      side = dx * co + dz * s,
      u = me.vx * s - me.vz * co - c.v,
      aire = Math.abs(side) - c.wid - 0.9;
    // A la par y bastante más rápido, a menos de 70 cm; o recién cruzado delante de la trompa.
    const fino = Math.abs(rel) < c.half + 1.5 && u > 4 && aire < 0.7,
      cruzado = rel > c.half && rel < c.half + 3.5 + c.v * 0.18 && aire < 0.1 && u < 9 && Math.abs(me.vx * co + me.vz * s) > 0.7;
    if (!fino && !cruzado) return null;
    const lw = r0.e.w / (r0.e.oneway ? 1 : 2) / r0.e.lanes,
      cabe = clamp(lw / 2 - c.wid - 0.2, 0, 0.35),
      genio = (c.temper + this.rnd()) / 2;
    c.asustado = { hasta: this.clock + 0.9, otra: this.clock + 12, v: c.v - (cruzado ? 2.5 : 1), right: fino ? -Math.sign(side) * cabe : 0 };
    if (genio > 0.42 && this.clock > (c.hornAt ?? 0) && this.clock > (this.pitoAt || 0)) {
      c.horn = genio > 0.65 ? [0.14, 0.09, 0.5] : [0.32];
      c.hornAt = this.clock + 9;
      this.pitoAt = this.clock + 1.2;
    }
    if (genio > 0.3) c.guino = { desde: this.clock + (cruzado ? 0.1 : 0.45), hasta: this.clock + (cruzado ? 0.9 : 1.25) };
    this.sustos = (this.sustos || 0) + 1;
    return null;
  }
  /**
   * Alguien toca bocina en me (main.js, mientras se aprieta): el que tiene adelante en su carril le hace lugar, y si estaba
   * parado cediendo se decide antes. Los de mal carácter contestan.
   */
  honk(me) {
    const s = Math.sin(me.h),
      co = Math.cos(me.h);
    let first = null,
      fd = 40;
    for (const c of this.cars) {
      const dx = c.x - me.x,
        dz = c.z - me.z,
        rel = dx * s - dz * co;
      if (c.state === "drive" && rel > 0 && rel < fd && Math.abs(dx * co + dz * s) < 2.2 && Math.cos(c.h - me.h) > 0.6 && Math.abs((c.lift || 0) - (me.lift || 0)) < DECK) [first, fd] = [c, rel];
    }
    if (!first) return null;
    if (this.clock > (first.honked || 0)) {
      if (first.v < 0.5) first.wait += 2.5;
      if (first.temper > 0.75 && this.clock > (first.hornAt ?? 0)) {
        first.horn = [0.45];
        first.hornAt = this.clock + 9;
      }
    }
    first.honked = this.clock + 5;
    return first;
  }

  /**
   * Esquivar un choque (el auto propio parado o uno del tránsito chocado) en una calle de un carril por
   * mano: si entre el chocado y el borde izquierdo de la calle hay lugar para pasar (con 0,2 m de aire),
   * se corre lo justo, despacio (18 km/h), y vuelve al carril cuando lo dejó 3 m atrás. En doble mano
   * pasa por la mano contraria sólo si no viene nadie de frente en los próximos 60 m; si no, espera
   * detrás (lo frena el `check` de siempre). En las avenidas lo resuelve el cambio de carril.
   * Devuelve la velocidad deseada.
   */
  dodge(c, r0, v0, hazard, me) {
    const e = r0.e;
    // Ya pasado: vuelve a su carril (overtake ya dejó shiftTo en 0).
    if (c.dodge) {
      const o = c.dodge.o,
        fx = Math.sin(c.h),
        fz = -Math.cos(c.h),
        falta = (o.x - c.x) * fx + (o.z - c.z) * fz;
      // El colectivo que ya arrancó de la parada: el que no llegó a ponerse a la par vuelve atrás suyo.
      if (o.kind === "bus" && o.state === "drive" && !o.dwell && falta > c.half + o.half) c.dodge = null;
      else if (falta < -(c.half + (o.half || 2.2) + 1) || this.clock > c.dodge.until) c.dodge = null;
      else {
        c.shiftTo = c.dodge.s;
        return Math.min(v0, 5);
      }
    }
    if (!hazard || hazard.gap > 35 || c.pass || c.kind === "moto" || (e.lanes > 1 && !e.oneway)) return v0;
    const { o, q, half, wid, h } = hazard;
    // Dónde está el chocado respecto del centro del carril (+ a la izquierda) y cuánto ocupa de costado.
    const lat = (o.x - q.x) * q.fz - (o.z - q.z) * q.fx + c.shift,
      cos = Math.abs(Math.sin(h) * q.fx - Math.cos(h) * q.fz),
      ext = half * Math.sqrt(Math.max(0, 1 - cos * cos)) + wid,
      s = lat + ext + c.wid + (o.kind === "bus" ? 0.4 : 0.2),
      room = nominal(e, r0.lane) + e.w / 2 - c.wid - 0.2;
    if (s > room || s < 0.3) return v0;
    // Que por ahí no haya estacionados, postes ni árboles (el corrimiento del carril no los mira).
    if (this.world?.obstacles)
      for (const d of [3, hazard.gap / 2, hazard.gap + c.half, hazard.gap + 2 * c.half + 2 * half + 3]) {
        const w = this.walk(c, Math.max(1, d), {}),
          x = w.x + w.fz * (s - c.shift),
          z = w.z - w.fx * (s - c.shift);
        for (const ob of this.world.obstacles(x, z, 4)) if (segDist(x, z, x, z, ob) < ob[4] + c.wid + 0.1) return v0;
      }
    if (!e.oneway) {
      const fx = e.ux * r0.dir,
        fz = e.uz * r0.dir;
      // Lo que tarda en pasarlo a 18 km/h (más 2 s): en ese rato, lo que viene de frente no puede llegar.
      const span = hazard.gap + 2 * c.half + 2 * half + 3,
        time = span / 5 + 2;
      const comes = (x, z, hh, v) => {
        const rel = (x - c.x) * fx + (z - c.z) * fz,
          left = (x - c.x) * fz - (z - c.z) * fx;
        return Math.sin(hh) * fx - Math.cos(hh) * fz < -0.5 && rel > -5 && rel < span + 10 + v * time && left > 0.5 && left < e.w + 1;
      };
      if (me && o !== me && comes(me.x, me.z, me.h, Math.hypot(me.vx || 0, me.vz || 0))) return v0;
      for (const x of this.cars) if (x !== c && x !== o && comes(x.x, x.z, x.h, x.v || 0)) return v0;
    }
    c.dodge = { o, s, until: this.clock + 20 };
    // Un toque corto al salir de costado (avisa al chocado y al de enfrente), si no tocó recién.
    if (!c.hornHard && this.clock > (c.hornAt ?? 0)) {
      c.horn = [0.22];
      c.hornAt = this.clock + 9;
    }
    c.shiftTo = s;
    c.signal = { side: -1, until: this.clock + 2 };
    return Math.min(v0, 5);
  }

  /**
   * Adelantarse (rutas de doble mano con un carril por mano, `passRoad`): si el de adelante va
   * bastante más lento, se calcula cuánto tarda en pasarlo y cuánta ruta libre de frente hace falta
   * (lo que anda él más lo que anda en ese tiempo uno que viene a la máxima, más un margen); sólo
   * sale si la ruta se ve recta y sin lomas hasta ahí, sin cruces, sin nadie de frente ni parado en
   * la otra mano, y con lugar para volver delante del lento. Mientras pasa mira a los de frente: si
   * aparece uno cerca antes de haberlo pasado, aborta y vuelve detrás. Moto: `filter`.
   * Devuelve la velocidad deseada (más alta para pasar; más baja para volver detrás o entre filas).
   */
  overtake(c, r0, v0, ahead, aheadGap, me, dt) {
    if (c.pass?.mode === "filter" || (!c.pass && c.kind === "moto")) return this.filter(c, r0, v0, ahead, aheadGap, me);
    const e = r0.e;
    if (!c.pass) {
      c.shiftTo = 0;
      if (DRIVE[c.kind] || c.kind === "bus" || !ahead || ahead.state !== "drive" || !passRoad(e) || this.clock < (c.passAt ?? 0)) return v0;
      if (aheadGap > 45 || ahead.v > v0 - 3 || ahead.pass) return v0;
      c.passAt = this.clock + 0.5;
      // El auto propio viene de atrás más rápido (o ya lo está pasando): lo ve por el espejo y espera.
      if (me && this.espejo(c, me)) return v0;
      const want = Math.min(e.speed * c.pace * 1.08, e.speed * 1.1),
        dv = want - ahead.v;
      if (dv < 3) return v0;
      const gain = aheadGap + ahead.len + c.len + 2 * c.P.s0 + 6,
        T = gain / dv + 3;
      if (T > 16) return v0;
      const D = (ahead.v + dv) * T,
        clear = D + e.speed * 1.1 * T + 30;
      if (!this.clearAhead(c, clear, D, ahead, me)) return v0;
      c.pass = { mode: "pass", o: ahead, t0: this.clock, want };
      c.signal = { side: -1, until: this.clock + 3 };
    }
    const o = c.pass.o,
      fx = Math.sin(c.h),
      fz = -Math.cos(c.h);
    const rel = (o.x - c.x) * fx + (o.z - c.z) * fz;
    // Lo pasó: la cola de uno quedó 5 m delante de la trompa del otro (el remolque cuenta).
    const passed = rel < -(c.half + o.half + 5);
    if (!c.pass.back) {
      const meet = this.meeting(c, 400, me);
      if (passed) {
        c.pass.back = true;
        c.signal = { side: 1, until: this.clock + 2.5 };
      } else if (meet < (rel < 0 ? 3 : 6) || !passRoad(e) || o.state !== "drive" || o.remove || this.clock - c.pass.t0 > 25 || !this.clearAhead(c, 60, 0, o, me, true)) {
        // Aborta: frena para volver detrás del lento.
        c.pass.back = c.pass.abort = true;
        c.signal = { side: 1, until: this.clock + 2.5 };
      }
    }
    if (c.pass.back) {
      // Alguien a la par, del lado al que vuelve: aguanta donde está.
      c.shiftTo = c.shift > 0.6 && this.alLado(c, o, me) ? c.shift : 0;
      if (c.pass.abort && rel > -c.half) v0 = Math.min(v0, Math.max(0, o.v - 2));
      if (c.shift < 0.05) c.pass = null;
      return v0;
    }
    c.shiftTo = passWidth(e);
    return Math.max(v0, Math.min(c.pass.want, c.P.vmax || Infinity));
  }

  /**
   * ¿Se puede salir a la mano contraria? La ruta por delante (`dist` metros) tiene que ser de las de
   * adelantarse, sin esquinas ni semáforos, recta (nada a más de 2,5 m de costado de la línea de
   * ahora: si dobla, no se ve) y sin una loma que tape (la línea de vista a 1,2 m de alto por encima
   * del terreno); nadie de frente en esa distancia ni nada en la otra mano en los primeros `D` m, y
   * lugar para volver delante del lento `o`. short: sólo la otra mano cerca (mientras pasa).
   */
  clearAhead(c, dist, D, o, me, short = false) {
    const fx = Math.sin(c.h),
      fz = -Math.cos(c.h),
      e = c.route[0].e,
      w = e.w;
    if (!short) {
      if (this.extend(c, dist) < dist) return false;
      const height = this.world?.height && ((x, z) => this.world.height(x, z)); // con su `this`: World.height usa las teselas
      const h0 = (height ? height(c.x, c.z) : 0) + 1.2,
        far = this.walk(c, dist, {}),
        h1 = (height ? height(far.x, far.z) : 0) + 1.2;
      let last = 0;
      for (let d = 10; d <= dist; d += 10) {
        const q = this.walk(c, d, {});
        if (q.over > 0) return false;
        for (let i = last + 1; i <= q.i; i++) {
          const r = c.route[i],
            prev = c.route[i - 1];
          if (r.turn > 0.15 || !passRoad(r.e) || head(prev.e, prev.dir).edges.length >= 3 || prev.e.lights) return false;
        }
        last = q.i;
        // Donde lo está pasando y donde vuelve no puede haber doble amarilla (ni mixta con la amarilla de su lado).
        if (d <= D + 10 && this.amarilla(c.route[q.i], q)) return false;
        const lat = Math.abs(-(q.x - c.x) * fz + (q.z - c.z) * fx);
        if (lat > 2.5) return false;
        if (height && height(q.x, q.z) > h0 + ((h1 - h0) * d) / dist - 0.2) return false;
      }
    }
    const look = (x, z, vx, vz, len) => {
      const rel = (x - c.x) * fx + (z - c.z) * fz,
        // A la izquierda del centro de la mano propia: la otra mano.
        left = (x - c.x) * fz - (z - c.z) * fx + (c.lat ?? c.shift);
      if (rel < -len || rel > dist || left < 1.2 || left > w) return true;
      const toward = vx * fx + vz * fz < -0.5;
      return !(toward || rel < D + 20);
    };
    for (const q of this.cars) {
      if (q === c || q === o) continue;
      if (!look(q.x, q.z, q.vx, q.vz, q.len)) return false;
      // El que va delante del lento, en la misma mano: hace falta lugar para volver.
      if (!short && q.state === "drive") {
        const rel = (q.x - c.x) * fx + (q.z - c.z) * fz,
          side = Math.abs((q.x - c.x) * fz - (q.z - c.z) * fx + (c.lat ?? c.shift)),
          relO = (o.x - c.x) * fx + (o.z - c.z) * fz;
        if (side < 1.5 && rel > relO && rel < relO + o.half + q.half + q.len + c.len + 20) return false;
      }
    }
    if (me && !look(me.x, me.z, me.vx, me.vz, 4.4)) return false;
    return true;
  }

  /** ¿La línea del medio le prohíbe pasar al que va por r a la altura de (x, z)? (rutas-detalle-plan.js: lo que está pintado) */
  amarilla(r, { x, z }) {
    const { seg, ux, uz } = r.e;
    if (!seg.sinPaso && !seg.mixta) return false;
    const t = (x - seg[0]) * ux + (z - seg[1]) * uz,
      m = ladoMixto(seg, t);
    return m ? m === r.dir : noPasar(seg, t);
  }
  /** ¿El auto propio viene de atrás más rápido, a menos de unos segundos? */
  espejo(c, me) {
    const s = Math.sin(c.h),
      co = Math.cos(c.h),
      rel = (me.x - c.x) * s - (me.z - c.z) * co,
      u = (me.vx || 0) * s - (me.vz || 0) * co - c.v;
    return rel < c.half + 3 && rel > -(12 + Math.max(0, u) * 7) && u > -2 && Math.abs((me.x - c.x) * co + (me.z - c.z) * s) < 9;
  }
  /** ¿Hay alguien (menos `o`, al que pasó) entre c y su mano, a la par? */
  alLado(c, o, me) {
    const s = Math.sin(c.h),
      co = Math.cos(c.h),
      hay = (q, half) => {
        const rel = (q.x - c.x) * s - (q.z - c.z) * co,
          der = (q.x - c.x) * co + (q.z - c.z) * s,
          u = (q.vx || 0) * s - (q.vz || 0) * co - c.v;
        return der > 0.8 && der < c.shift + 2 && rel < c.half + half + 3 && rel > -(c.half + half + 3 + Math.max(0, u) * 1.6);
      };
    if (me && hay(me, 2.2)) return true;
    return this.cars.some((q) => q !== c && q !== o && Math.abs(q.x - c.x) < 40 && Math.abs(q.z - c.z) < 40 && hay(q, q.half));
  }

  /** Cuánto hay del centro del carril al borde izquierdo de la calzada. */
  margen(r) {
    return nominal(r.e, r.lane) + r.e.w / 2 - 0.2;
  }
  // Segundos hasta cruzarse con el primero que viene de frente por la otra mano (en `dist` m).
  meeting(c, dist, me) {
    const fx = Math.sin(c.h),
      fz = -Math.cos(c.h),
      w = c.route[0].e.w;
    let best = Infinity;
    const one = (x, z, vx, vz) => {
      const rel = (x - c.x) * fx + (z - c.z) * fz,
        left = (x - c.x) * fz - (z - c.z) * fx + (c.lat ?? c.shift),
        closing = c.v - (vx * fx + vz * fz);
      if (rel < 0 || rel > dist || left < 0.5 || left > w) return;
      best = Math.min(best, rel / Math.max(closing, 1));
    };
    for (const q of this.cars) if (q !== c) one(q.x, q.z, q.vx, q.vz);
    if (me) one(me.x, me.z, me.vx, me.vz);
    return best;
  }

  /**
   * Moto entre filas: en una mano de dos o más carriles, si el de adelante está parado (o casi) y
   * la moto va despacio, avanza por la línea entre su carril y el de la izquierda, a no más de 20
   * km/h ni de 3 m/s más que los de al lado, y sólo si los de los dos carriles están quietos o
   * lentos y bien metidos en su carril (le quedan 25 cm de cada lado). Cuando arrancan, vuelve a su
   * carril en cuanto tiene lugar; mientras no lo tiene, sigue al paso de ellos.
   */
  filter(c, r0, v0, ahead, aheadGap, me) {
    const e = r0.e;
    const lw = e.w / (e.oneway ? 1 : 2) / e.lanes;
    const fx = e.ux * r0.dir,
      fz = e.uz * r0.dir;
    // Los de los costados: [a lo largo, a la izquierda del centro del carril propio, velocidad, medio ancho, medio largo].
    const near = [];
    const add = (x, z, v, wid, half) => {
      const rel = (x - c.x) * fx + (z - c.z) * fz;
      if (rel < -half - 4 || rel > 30) return;
      near.push([rel, (x - c.x) * fz - (z - c.z) * fx + (c.lat ?? c.shift), v, wid, half]);
    };
    for (const q of this.cars) if (q !== c) {
      add(q.x, q.z, q.v, q.wid, q.half);
      if (q.tr) add(q.tr.x, q.tr.z, q.v, q.wid, q.trShape.A);
    }
    if (me) add(me.x, me.z, Math.hypot(me.vx, me.vz), 0.98, 2.2);
    const gapLine = lw / 2;
    // ¿Hay lugar en la línea? Los que están cerca de ella, quietos o lentos, con medio metro libre.
    const room = (span) =>
      near.every(([rel, left, v, wid, half]) => rel > span || Math.abs(left - gapLine) - wid >= c.wid + 0.25 || (rel < -half - c.half && Math.abs(left - gapLine) - wid >= c.wid)) &&
      near.every(([rel, left, v]) => rel > span || Math.abs(left - gapLine) > lw * 1.5 || v < 3);
    if (!c.pass) {
      c.shiftTo = 0;
      if (this.clock < (c.passAt ?? 0)) return v0;
      c.passAt = this.clock + 0.5;
      if (e.lanes < 2 || r0.lane >= e.lanes - 1 || !ahead || aheadGap > 12 || ahead.v > 1.5 || c.v > 4) return v0;
      if (r0.from != null && c.t < r0.ts + r0.tl) return v0;
      if (!room(25)) return v0;
      c.pass = { mode: "filter" };
    }
    // Los de al lado (en los dos carriles, a la par o un poco adelante).
    let side = Infinity;
    for (const [rel, left, v] of near) if (rel > -3 && rel < 15 && Math.abs(left - gapLine) < lw) side = Math.min(side, v);
    const moving = side < Infinity && side > 3;
    if (!c.pass.back && (moving || !room(12) || e.lanes < 2)) c.pass.back = true;
    if (c.pass.back) {
      // Vuelve a su carril si no hay nadie ahí desde atrás de su cola hasta 6 m adelante.
      const free = near.every(([rel, left, , wid, half]) => Math.abs(left) > lw / 2 + wid || rel < -(c.half + half + 1.5) || rel > c.half + half + 6);
      c.shiftTo = free ? 0 : gapLine;
      if (c.shift < 0.05 && free) {
        c.pass = null;
        return v0;
      }
      return Math.min(v0, side < Infinity ? side : v0);
    }
    c.shiftTo = gapLine;
    // Mientras no se corrió lo suficiente (casi parada se corre despacio), no se le mete al de adelante.
    let go = Math.min(v0, 20 / 3.6, (side < Infinity ? side : 0) + 3);
    for (const [rel, left, , wid, half] of near)
      if (rel > 0 && Math.abs(left - (c.lat ?? c.shift)) < wid + c.wid + 0.15) go = Math.min(go, Math.max(0.4, (rel - half - c.half - 0.6) * 0.8));
    return go;
  }

  /**
   * Meterse desde un acceso: los que vienen por la mano a la que se entra (al nudo n, o ya pasándolo
   * por el tramo de salida) y llegan antes o casi a la par son el de adelante (a la distancia que hay
   * entre los dos hasta el punto donde se juntan): se frena para quedar detrás.
   */
  /**
   * Dos carriles que terminan en el mismo (se acaba uno, se juntan dos calles o entra una rama): se pasa de a uno, en el
   * orden en que llegan, y el de atrás va haciendo lugar desde antes. `check` recién veía al otro cuando ya lo tenía al
   * costado, a 10 cm: la mitad de los frenazos de Gral. Paz.
   */
  zip(c, ask) {
    c.makeRoom = false;
    // En las vías de un peaje cada uno va por la suya: se juntan a la salida (peaje-transito.js).
    if (c.caja && c.caja.a < 32) return;
    for (const j of c.joins || [])
      for (const o of this.cars) {
        if (o === c || !o.joins?.length || (o.caja && o.caja.a < 32) || o.state !== "drive" || Math.abs(o.x - c.x) > 90 || Math.abs(o.z - c.z) > 90) continue;
        // También los que se cruzan en el nudo aunque salgan por carriles distintos: el que toma una rama (nace en el eje de la
        // calzada y cruza al carril de al lado), o dos calzadas que se juntan casi paralelas y se pisan antes de la punta.
        const q = o.joins.find((q) => q.n === j.n && (Math.abs(q.off - j.off) < c.wid + o.wid + 0.2 || (q.off - j.off) * (q.pre - j.pre) < 0) && q.fx * j.fx + q.fz * j.fz > 0.8 && (q.from !== j.from || q.was !== j.was));
        if (!q || q.d > j.d || (q.d === j.d && o.id > c.id)) continue;
        // Por la autopista sólo se le hace lugar al de la rama que llega bastante antes y con velocidad: si no, espera él
        // (merge, con el mismo segundo y medio: si no, los dos creían que pasaba el otro).
        // Si hay otro carril, se corre para dejarlo entrar.
        if (q.from.rank < j.from.rank && Math.abs(q.d / Math.max(o.v, 1) - j.d / Math.max(c.v, 1)) < 2.5) c.makeRoom = true;
        // El que ya está pisando mi carril (o le falta un segundo) no puede esperar más: ése es el de adelante, venga como venga. Se lo
        // descubría a 10 m, yendo a 100, cuando ya estaba metido.
        const metido = Math.abs((o.x - j.n.x) * j.gz - (o.z - j.n.z) * j.gx + j.pre) < c.wid + o.wid + 1.6;
        if (!metido && q.from.rank < j.from.rank && (o.v < c.v * 0.6 || q.d / Math.max(o.v, 1) + 1.5 > j.d / Math.max(c.v, 1))) continue;
        const gap = j.d - q.d - c.half - (o.len - o.half);
        ask(gap > 1 ? Math.max(-3, follow(c.v, 99, gap, o.v, o.acc || 0, c.P)) : clamp(o.v - 1.5 - c.v, -2.5, 0.5), gap, o.v, "se juntan");
      }
  }
  /** ¿Llega a n otra mano de autopista casi paralela a la de r y más ancha (o igual, con id menor)? */
  joins(n, r) {
    const fx = r.e.ux * r.dir,
      fz = r.e.uz * r.dir;
    return n.edges.some((o) => {
      if (o === r.e || o.ramp || o.rank < 5) return false;
      const d = o.b === n ? 1 : -1;
      if (!allowed(o, d) || (o.ux * fx + o.uz * fz) * d < 0.8) return false;
      return o.lanes > r.e.lanes || (o.lanes === r.e.lanes && o.ax + o.az * 1.7 < r.e.ax + r.e.az * 1.7);
    });
  }
  merge(c, n, toNode, nx, ask, me, propia = null) {
    const gx = nx.e.ux * nx.dir,
      gz = nx.e.uz * nx.dir;
    const mine = toNode / Math.max(c.v, 1);
    const one = (x, z, vx, vz, half, len) => {
      const along = vx * gx + vz * gz;
      if (along < 0.5) return;
      // Distancia hasta el nudo por la mano (negativa si ya lo pasó).
      const to = (n.x - x) * gx + (n.z - z) * gz,
        side = Math.abs(-(n.x - x) * gz + (n.z - z) * gx);
      if (side > 8 || to < -(len + 10) || to > 220) return;
      if (to / Math.max(along, 1) > mine + 1.5) return;
      // Si llega a la par o antes, la distancia proyectada no alcanza: hay que quedar detrás, no
      // seguirlo a su velocidad (con la de él el IDM ni frenaba).
      const gap = toNode - to - c.half - (len - half);
      // Y sin clavarse: falta para el empalme, alcanza con ir soltando.
      if (gap > 4) ask(Math.max(-4.5, follow(c.v, 99, gap, along, 0, c.P)), gap, along, "auto");
      else {
        // A la par: que cuando yo llegue él ya haya pasado. Los carriles se tocan antes de la punta, tanto más cuanto más
        // paralela viene la rama (a 5°, 45 m antes).
        const mySide = -(n.x - c.x) * gz + (n.z - c.z) * gx,
          lat = (-(n.x - x) * gz + (n.z - z) * gx) * (Math.sign(mySide) || 1),
          // Y por cómo vienen los dos ahora: lo que falta para que se toquen de costado.
          turn = Math.abs(Math.sin(c.h) * vz + Math.cos(c.h) * vx) / Math.hypot(vx, vz),
          apart = (Math.abs((c.x - x) * vz - (c.z - z) * vx) / Math.hypot(vx, vz) - c.wid - 1.3) / Math.max(turn, 0.04),
          D = clamp(Math.max((lat + c.wid + 1.2) / Math.max(0.05, Math.sin(nx.turn)), toNode - apart), 12, 90),
          T = Math.max(0.1, to - D + len + 8) / Math.max(along, 1);
        // Ya casi estoy ahí y a él le falta: paso yo (frenar a último momento era ponérsele adelante).
        if (to - D > 0 && Math.max(0, toNode - D) / Math.max(c.v, 1) + 2 < (to - D) / along) return;
        ask(toNode > D ? clamp(((toNode - D) / T - c.v) * 1.2, -4, 0.5) : c.v > along * 0.5 ? -3.5 : 0, gap, along, "auto");
      }
    };
    if (!propia) for (const o of this.cars) {
      if (o === c || o.state !== "drive" || o.route[0].e.ramp) continue;
      one(o.x, o.z, o.vx, o.vz, o.half, o.len);
    }
    if (me) one(me.x, me.z, me.vx, me.vz, 2.2, 4.4);
  }

  /**
   * ¿Tiene que esperar en la esquina n? Sí si hay alguien adentro del cruce, o si llega otro con
   * prioridad en los próximos segundos: el de la calle más grande, o entre iguales el que viene por
   * la derecha. El auto propio siempre tiene prioridad (nadie sabe qué va a hacer). Para no trabarse
   * los cuatro de una esquina, después de esperar unos segundos pasa si el cruce está vacío.
   */
  mustYield(c, n, dist, me, line = Infinity) {
    const box = n.cross + 2.5,
      eta = dist / Math.max(c.v, 2);
    const [fx, fz] = c.nextDir;
    // Cansado de esperar: acepta un hueco más justo y, si el otro también está parado, pasa. Pero no se le tira
    // encima a uno que viene (antes, a los 4 s pasaba igual y se cruzaban a 35 km/h).
    const tired = c.wait > 4 + (c.id % 5) * 0.8;
    // Hasta cuánto después de mí tiene que llegar el otro. Si ya no puedo parar cómodo, lo que tardo en salir del cruce y
    // un poco más: clavaba los frenos por uno que aparecía a 4 s.
    // La bici tarda en cruzar: deja pasar a todos los que llegan antes.
    const bici = c.kind === "bici",
      sure = bici ? 5 : line < (c.v * c.v) / 8 + c.half ? Math.min(3, (n.cross + c.len) / Math.max(c.v, 2) + 0.8) : 3;
    let busy = !bici && !!this.bicis?.cruza(n, box, fx, fz);
    const inBox = (x, z) => Math.hypot(x - n.x, z - n.z) < box;
    for (const o of this.cars) {
      if (o === c || Math.abs((o.lift || 0) - (c.lift || 0)) > DECK) continue;
      if (inBox(o.x, o.z) && o.state === "drive" && o.v > 0.3 && o.committed === n && !(c.nextRank >= 5 && Math.sin(o.h) * fx - Math.cos(o.h) * fz > 0.8)) return true;
      const q = o.nodes?.find((q) => q.n === n);
      // El que va adelante por la misma calle no es alguien a quien cederle: se lo sigue. En la autopista cada uno
      // frenaba "cediendo" al de adelante en cada empalme (en la ciudad no: ahí esa espera ayuda, medido); tampoco se le cede a una rama que se mete.
      if (q && c.nextRank >= 5 && (q.from === c.nextFrom || (!c.nextFrom.ramp && fx * q.fx + fz * q.fz > 0.8))) continue;
      if (!q || q.dist > Math.max(35, o.v * 4)) continue;
      // Ya entrando (cruzó su línea): se lo deja terminar.
      const entered = o.committed === n && o.v > 1;
      // De frente: no se cruzan (las vueltas a la izquierda no se miran).
      if (fx * q.fx + fz * q.fz < -0.7) continue;
      const theirs = q.dist / Math.max(o.v, 2);
      if (theirs > (tired ? Math.min(eta + 3, 3.5) : eta + sure)) continue;
      if (tired && o.v < 1) continue;
      // Viene por la derecha: está del lado derecho de la esquina, o sea, su rumbo apunta a mi izquierda.
      const fromRight = -fz * q.fx + fx * q.fz < -0.5;
      // En la rotonda manda el que ya está girando (el que entra viene por su derecha y se le metía).
      const first = !!q.ring !== !!c.nextRing ? !!q.ring : q.rank > c.nextRank || (q.rank === c.nextRank && fromRight);
      if (entered || first || bici) busy = true;
    }
    if (me && Math.abs((me.lift || 0) - n.h) < DECK) {
      const dx = n.x - me.x,
        dz = n.z - me.z,
        d = Math.hypot(dx, dz),
        toward = (me.vx * dx + me.vz * dz) / (d || 1);
      if (d < box && Math.hypot(me.vx, me.vz) > 0.5) return true;
      if (d < 40 && toward > 1 && d / toward < 4) return true;
    }
    return busy;
  }

  /**
   * ¿Está libre el carril `to` del tramo de r0 para pasarse? Nadie (ni el auto propio) desde 10 m
   * atrás (más lo que se acerca en 3 s si viene más rápido) hasta 25 m adelante, con el centro a
   * menos de un carril del centro del nuevo, ni estacionados que lo tapen en los próximos 40 m.
   */
  laneFree(c, r0, to, me) {
    const e = r0.e,
      fx = e.ux * r0.dir,
      fz = e.uz * r0.dir,
      sx = r0.dir > 0 ? e.ax : e.bx,
      sz = r0.dir > 0 ? e.az : e.bz;
    const want = nominal(e, to),
      lw = e.w / (e.oneway ? 1 : 2) / e.lanes;
    const busy = (x, z, vx, vz, half = 2.2, acc = 0, P = IDM) => {
      const dx = x - sx,
        dz = z - sz,
        along = dx * fx + dz * fz - c.t;
      if (Math.abs(-dx * fz + dz * fx - want) > lw * 0.9) return false;
      const u = vx * fx + vz * fz,
        closing = Math.max(0, u - c.v);
      if (along > -10 - closing * 3 && along < 25) return true;
      // Ni detrás de uno que me haga frenar, ni delante de uno que tenga que frenar por mí.
      return along > 0 ? along < 150 && follow(c.v, 99, along - half - c.half, u, acc, c.P) < -1.5 : follow(Math.max(0, u), 99, -along - half - (c.len - c.half), c.v, 0, P) < -2;
    };
    for (const o of this.cars) if (o !== c && Math.abs(o.x - c.x) < 150 && Math.abs(o.z - c.z) < 150 && (busy(o.x, o.z, o.vx, o.vz, o.half, o.acc, o.P) || (o.tr && busy(o.tr.x, o.tr.z, o.vx, o.vz, o.trShape.A, o.acc, o.P)))) return false;
    if (me) {
      if (busy(me.x, me.z, me.vx, me.vz)) return false;
      // Venís más rápido por esa fila: el cambio dura unos 4 s y no tenés que clavar los frenos por él.
      const dx = me.x - sx,
        dz = me.z - sz,
        along = dx * fx + dz * fz - c.t,
        closing = me.vx * fx + me.vz * fz - c.v;
      if (closing > 0 && along < 0 && along > -(14 + closing * 5) && Math.abs(-dx * fz + dz * fx - want) < lw * 0.7) return false;
    }
    const p = profile(e, r0.dir, to, this.world, r0.wide);
    for (let t = Math.ceil(c.t / STEP) * STEP; t < Math.min(r0.t1, c.t + 40); t += STEP) if (p.blocked[Math.round(t / STEP)]) return false;
    return true;
  }

  /**
   * c dobla a la izquierda en n: ¿viene alguien de frente que cruza antes de que termine de doblar?
   * Los que están adentro del cruce viniendo de frente y los que llegan de frente sin doblar a la
   * izquierda en menos de lo que tarda c más 3,5 s (los parados antes de la esquina no: esperan
   * ellos). Del auto propio no se sabe qué va a hacer: se lo espera igual.
   */
  oncoming(c, n, dist, me) {
    const [fx, fz] = c.appDir,
      eta = dist / Math.max(c.v, 2) + 3.5,
      box = n.cross + 2.5;
    for (const o of this.cars) {
      if (o === c || o.state !== "drive" || o.v < 0.5) continue;
      const ofx = Math.sin(o.h),
        ofz = -Math.cos(o.h);
      if (Math.hypot(o.x - n.x, o.z - n.z) < box && ofx * fx + ofz * fz < -0.5) return true;
      const q = o.nodes?.find((q) => q.n === n);
      if (!q || q.turn < 0 || fx * q.fx + fz * q.fz > -0.7) continue;
      if (q.dist / o.v < eta) return true;
    }
    if (me) {
      const sp = Math.hypot(me.vx, me.vz);
      if (sp < 0.5 || (me.vx * fx + me.vz * fz) / sp > -0.5) return false;
      const dx = n.x - me.x,
        dz = n.z - me.z,
        d = Math.hypot(dx, dz),
        toward = (me.vx * dx + me.vz * dz) / (d || 1);
      if (d < box || (d < 70 && toward > 1 && d / toward < eta)) return true;
    }
    return false;
  }

  // Después de un choque: patina con las cubiertas trabadas (el conductor clava los frenos).
  slide(c, dt) {
    const s = Math.sin(c.h),
      co = Math.cos(c.h);
    let u = c.vx * s - c.vz * co,
      w = c.vx * co + c.vz * s;
    u -= Math.sign(u) * Math.min(Math.abs(u), 6.5 * dt);
    w -= Math.sign(w) * Math.min(Math.abs(w), 8 * dt);
    // En un trompo (police.js struck) las gomas ya patinan: el giro se frena menos.
    c.yaw -= Math.sign(c.yaw) * Math.min(Math.abs(c.yaw), (c.spin ? 0.5 + Math.abs(c.yaw) * 0.5 : 1.2 + Math.abs(c.yaw) * 1.5) * dt);
    c.h += c.yaw * dt;
    c.vx = s * u + co * w;
    c.vz = -co * u + s * w;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    // Contra una pared, un poste o un estacionado: antes seguía patinando a través de las casas.
    if (Math.hypot(c.vx, c.vz) > 1 && (c.lift || 0) < 1 && this.world?.obstacles) {
      const near = this.world.obstacles(c.x, c.z, c.half + 1),
        log = [],
        hit = near.length ? resolve(c, near, { car: this.choques?.planta(c, dt) || c.shape, body: flat(c, c.m, c.iz), push: this.police?.push, log }) : 0;
      if (hit > 2) {
        const g = log.reduce((a, b) => (b.v > a.v ? b : a));
        this.dented(c, { at: g.at, n: [-g.n[0], -g.n[1]], sigue: g.sigue }, hit, false, g.n[0] * hit, g.n[1] * hit);
        if (c.cop && !c.wrecked) this.police?.hurt(c, hit * 1.5);
      }
    }
    if (c.tr) c.tr = trailerFollow(c.art, c.x, c.z, c.h, c.trState);
    c.v = 0;
    c.brake = true;
    if (Math.hypot(u, w) < 0.15 && Math.abs(c.yaw) < 0.05) {
      c.state = "stunned";
      // Un choque fuerte lo deja ahí un rato largo, con las balizas.
      c.timer = c.wrecked ? Infinity : c.hunt ? (c.spin ? 2 + (c.id % 3) * 0.7 : 0.5) : 2.5 + (c.id % 7) * 0.5 + (c.hurt > 8 ? 25 : c.hurt > 5 ? 8 : 0);
      c.vx = c.vz = c.yaw = 0;
    }
  }
  // Vuelve a manejar desde donde quedó: al carril de su tramo si sigue mirando para ese lado; si
  // quedó al revés en una de doble mano, por la otra mano; si no, se lo saca cuando no se vea.
  rejoin(c) {
    c.state = "drive";
    c.v = 0;
    c.end = false;
    c.pass = null;
    c.shiftTo = 0;
    const r = c.route[0];
    const fx = r.e.ux * r.dir,
      fz = r.e.uz * r.dir,
      dot = Math.sin(c.h) * fx - Math.cos(c.h) * fz;
    if (dot < -0.3) {
      if (r.e.oneway) {
        // Quedó de contramano: se queda ahí hasta que no se vea y se lo saca.
        c.lost = true;
        c.state = "stunned";
        c.timer = Infinity;
      } else c.route = [{ e: r.e, dir: -r.dir, lane: 0, t0: 0, t1: r.e.len }];
    } else c.route = [r];
    c.committed = null;
  }

  // Dos del tránsito que se tocan (no debería pasar): se separan y el de atrás frena.
  separate() {
    const list = this.cars;
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i],
          b = list[j];
        if (Math.abs(a.x - b.x) > 8 || Math.abs(a.z - b.z) > 8 || Math.abs((a.lift || 0) - (b.lift || 0)) > DECK) continue;
        const c = pair(a, b, a.shape, b.shape);
        if (!c || this.choques?.toca(a, b, c)) continue;
        a.x += c.nx * c.depth * 0.5;
        a.z += c.nz * c.depth * 0.5;
        b.x -= c.nx * c.depth * 0.5;
        b.z -= c.nz * c.depth * 0.5;
        // El que va hacia el otro se para (salvo que estén saliendo de un trabado).
        if ((a.ignore === b && this.clock < a.ignoreT) || (b.ignore === a && this.clock < b.ignoreT)) continue;
        // Yendo para el mismo lado, sólo el de atrás: parando los dos en cada paso quedaban pegados y cruzados.
        const same = Math.cos(a.h - b.h) > 0.3,
          front = (b.x - a.x) * (Math.sin(a.h) + Math.sin(b.h)) - (b.z - a.z) * (Math.cos(a.h) + Math.cos(b.h));
        if (a.vx * -c.nx + a.vz * -c.nz > 0 && !(same && front < 0)) a.v = 0;
        if (b.vx * c.nx + b.vz * c.nz > 0 && !(same && front >= 0)) b.v = 0;
      }
    // Los acoplados, que van pegados a su camión: se corre sólo el otro.
    for (const a of list) {
      if (!a.tr) continue;
      const r = a.trShape.A + 5;
      for (const b of list) {
        if (b === a || Math.abs(a.tr.x - b.x) > r || Math.abs(a.tr.z - b.z) > r || Math.abs((a.lift || 0) - (b.lift || 0)) > DECK) continue;
        const c = pair(b, a.tr, b.shape, a.trShape);
        if (!c || this.choques?.toca(b, a, c)) continue;
        b.x += c.nx * c.depth;
        b.z += c.nz * c.depth;
        if (b.vx * -c.nx + b.vz * -c.nz > 0) b.v = 0;
      }
    }
  }

  // El chocado se abolla donde le pegaron, se bambolea sobre los resortes y, si fue fuerte, no sigue viaje:
  // queda parado con las balizas y larga vapor (main.js).
  dented(c, g, v, tail, dvx, dvz) {
    const q = tail ? c.tr : c,
      fx = Math.sin(q.h),
      fz = -Math.cos(q.h),
      dx = g.at[0] - q.x,
      dz = g.at[1] - q.z;
    // La normal va hacia el auto propio: al otro lo hunde al revés. Derecha = (-fz, fx).
    // Lo que queda del choque (choque-transito.js). Mientras se siguen hundiendo no es otro golpe.
    this.choques?.golpe(c, g, v, tail);
    if (c.kind !== "moto" && !g.sigue) this.view?.dent?.(c.slot, dx * -fz + dz * fx, dx * fx + dz * fz, v, -(g.n[0] * -fz + g.n[1] * fx), -(g.n[0] * fx + g.n[1] * fz), tail);
    c.sway ??= { roll: 0, pitch: 0, wr: 0, wp: 0 };
    const cs = Math.sin(c.h),
      cc = -Math.cos(c.h);
    // Empujado hacia la derecha, las cubiertas frenan abajo y el techo sigue: se levanta el lado izquierdo.
    // Con más de ~10 m/s de costado pasa el punto de equilibrio y vuelca (tumble).
    const push = dvx * -cc + dvz * cs;
    if (!c.sway.fixed) {
      c.sway.wr = clamp(c.sway.wr - push * (Math.abs(push) > 7 ? 0.32 : 0.22), -5.5, 5.5);
      if (Math.abs(c.sway.wr) > 2.6 && !c.tr && !["moto", "bus", "truck", "semi", "acoplado"].includes(c.kind)) c.sway.tumble = true;
      else c.sway.wr = clamp(c.sway.wr, -2.2, 2.2);
    }
    c.sway.wp = clamp(c.sway.wp - (dvx * cs + dvz * cc) * 0.12, -1.2, 1.2);
    c.hurt = Math.max(c.hurt || 0, v);
  }
  /**
   * Choques del auto propio p (con x, z, h, vx, vz, yaw) contra el tránsito, en cada paso de su
   * física: impulso entre los dos (collide.js crash) según las masas; el del tránsito queda
   * patinando y después se para un rato. opts: el cuerpo y la planta del propio (collide.js crash
   * `body`, `carP`). Devuelve la velocidad del golpe más fuerte.
   */
  collide(p, mp = 1200, ip = 1750, opts = {}) {
    let hit = 0;
    for (const c of this.cars) {
      // Sin lugar en fleet.js (el InstancedMesh de su modelo lleno) no se dibuja: tampoco choca.
      if (c.slot && !c.slot.g) continue;
      // Ni el que pasa por el puente de arriba (o por la calle de abajo): era un choque invisible.
      if (Math.abs((c.lift || 0) - (p.lift || 0)) > DECK) continue;
      const r = 8 + c.len - 2 * c.half;
      if (Math.abs(c.x - p.x) > r || Math.abs(c.z - p.z) > r) continue;
      const was = opts.log?.length || 0,
        ux = c.vx,
        uz = c.vz;
      // Quién se le fue encima a quién (para la policía), con las velocidades de antes del golpe.
      const gap = Math.hypot(c.x - p.x, c.z - p.z) || 1,
        mine = (p.vx * (c.x - p.x) + p.vz * (c.z - p.z)) / gap,
        its = (ux * (p.x - c.x) + uz * (p.z - c.z)) / gap;
      let v = crash(p, c, { mp, ip, mq: c.m, iq: c.iz, carQ: c.shape, ...opts });
      let tail = false;
      if (c.tr) {
        // El remolque: un cuerpo de la masa del camión que se mueve con él (lo que le hace el golpe
        // no se le pasa al tractor; frena igual).
        const t = { x: c.tr.x, z: c.tr.z, h: c.tr.h, vx: c.vx, vz: c.vz, yaw: 0 };
        const w = crash(p, t, { mp, ip, mq: c.m, iq: c.iz, carQ: c.trShape, ...opts });
        tail = w > v;
        v = Math.max(v, w);
      }
      if (!v) continue;
      opts.hit?.({ v, cop: !!c.cop, mine: mine > its && mine > 2.5 });
      const g = opts.log?.slice(was).reduce((a, b) => (b.v > (a?.v || 0) ? b : a), null);
      if (g) this.dented(c, g, v, tail, c.vx - ux, c.vz - uz);
      hit = Math.max(hit, v);
      if (c.hunt) this.police?.struck(c, v);
      if (c.state === "chase" && v < 5) {
        // El patrullero que te empuja sigue en carrera.
        c.v = Math.max(0, c.vx * Math.sin(c.h) - c.vz * Math.cos(c.h));
      } else if (v > 0.8 || c.state !== "drive") {
        c.state = "crash";
        c.v = 0;
      } else {
        // Un toque: frena y sigue con lo que le quedó hacia adelante.
        c.v = Math.max(0, c.vx * Math.sin(c.h) - c.vz * Math.cos(c.h));
      }
    }
    return hit;
  }

  draw(world) {
    if (!this.view) return;
    for (const c of this.cars) {
      const r = c.route[0];
      const fx = Math.sin(c.h) * c.half * 0.6,
        fz = -Math.cos(c.h) * c.half * 0.6;
      // La elevación de cada punto: en un puente se mide sobre el terreno de abajo, y con la del centro el auto cabeceaba en lo liso.
      const ground = (x, z) => (world.height ? world.height(x, z) : 0) + (deckAt(r.e.seg, x, z) || 0) + (world.bump?.(x, z)?.h || 0);
      const front = ground(c.x + fx, c.z + fz),
        rear = ground(c.x - fx, c.z - fz);
      c.y = (front + rear) / 2;
      // Cabeceo por la pendiente y por frenar o acelerar; un poco de rolido en las curvas (la moto se
      // inclina hacia adentro de la curva, lo que pide la aceleración de costado).
      const pitch = Math.atan((front - rear) / (c.half * 1.2)) - (c.brake && c.v > 1 ? 0.02 : 0),
        roll = c.kind === "moto" ? clamp(-Math.atan((c.yaw * c.v) / 9.81), -0.6, 0.6) - 0.05 * (c.pie || 0) : clamp(c.yaw * c.v * 0.006, -0.05, 0.05);
      // Parada, el motociclista apoya el pie y la moto descansa un poco para ese lado (moto-pie.js).
      if (c.kind === "moto") {
        const d = Math.min(0.1, Math.max(0, this.clock - (c.pieEn ?? this.clock)));
        c.pieEn = this.clock;
        c.pie = clamp((c.pie || 0) + (pieMeta(c.v, c.pie || 0) ? d : -d) / 0.34, 0, 1);
        if (c.slot) c.slot.pie = c.pie * c.pie * (3 - 2 * c.pie);
      }
      const on = c.state === "stunned" && c.hurt > 5 ? ((this.clock * 1.4) % 1 < 0.5 ? 2 : 0) : c.blink && (this.clock * 1.4 + c.id * 0.37) % 1 < 0.5 ? c.blink : 0;
      let tr = null;
      if (c.tr) {
        // Remolque: apoyado en el perno (a la altura del tractor) y en su eje de atrás.
        const tfx = Math.sin(c.tr.h),
          tfz = -Math.cos(c.tr.h),
          a = c.trShape.A * 0.8;
        const tf = ground(c.tr.x + tfx * a, c.tr.z + tfz * a),
          tb = ground(c.tr.x - tfx * a, c.tr.z - tfz * a);
        tr = { x: c.tr.x, y: (tf + tb) / 2, z: c.tr.z, h: c.tr.h, pitch: Math.atan((tf - tb) / (2 * a)) };
      }
      const w = c.sway;
      if (c.cop) this.view.beacon?.(c, this.clock);
      // Dos guiñadas cortas al que le pasó finito.
      if (c.guino && this.clock > c.guino.desde) {
        if (this.clock > c.guino.hasta) c.guino = null;
        else if (((this.clock - c.guino.desde) * 2.6) % 1 < 0.55) this.view.guino?.(c);
      }
      this.view.set(c.slot, c.x, c.y + (w && (w.tumble || w.fixed) ? tipped(w.roll, c.shape.W * 2 - 0.1) : 0), c.z, c.h, pitch + (w?.pitch || 0), roll + (w?.roll || 0), c.brake, on, tr);
    }
    this.view.flush(this.clock);
  }
}
