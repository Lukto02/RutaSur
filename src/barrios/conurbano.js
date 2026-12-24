// Vereda vivida: junta los grafitis (grafitis.js), la basura (basura.js) y las piezas de los barrios populares
// (villa-piezas.js) por celdas de 128 m, alrededor del auto. Agente "conurbano"; ver README, "Grafitis, basura y
// vereda vivida".
//
// - Cuánto hay de cada cosa sale de `nivelDe`: la ciudad (las grandes tienen firmas; los pueblos, casi nada), los
//   barrios acomodados, la cercanía a un barrio del RENABAP, los locales de la cuadra y la calle de tierra.
// - Cada celda son a lo sumo dos mallas: las calcomanías y las piezas. Se arman a menos de 175 m, de a pasos dentro
//   del tiempo que da World.cull, se apagan a 215 y se tiran a 300. Quieto no hace nada.
// - Todo sale de semillas por posición: la misma cuadra se arma igual en cualquier PC.
import { closest } from "../fisica/physics.js";
import { isCovered } from "./frontage.js";
import { FRONTS } from "./frentes.js";
import { LOCALES, pisadaEn, plantaBaja } from "./cuadra.js";
import { gatedAt } from "./plaza.js";
import { Geo, inRing as contains, trait } from "./villa.js";
import { Calcos, PLANO, cartelDe, derecha, pintarPared } from "./grafitis.js";
import * as B from "./basura.js";
import * as V from "./villa-piezas.js";
import { weathered } from "./walls.js";
import * as T from "three";
import { Paños, pintarPisos } from "../calles/veredas.js";
import { calleViva, nivelDibujo, tieneSubte } from "./calle-viva.js";

const C = 128;
// Lo que todavía nadie miró en pantalla queda apagado: se prende de a uno, se captura y se saca de acá.
// (Las zapatillas en los cables, en basura.js: VER_ZAPATILLAS.)
export const VER = { paredon: false, tapia: false, canchita: false, altar: false, pasacalle: false, auto: false, pasillo: false };
export const ARMA = 175,
  APAGA = 215,
  TIRA = 300;

// ---------------------------------------------------------------- cuánto hay en cada lugar

// [lat, lon, radio en km, cuánto]: ciudades grandes. Más allá del radio baja hasta el doble; afuera, pueblo.
const CIUDADES = [
  [-34.66, -58.5, 34, 1], [-34.92, -57.95, 8, 1], [-32.95, -60.67, 10, 0.95], [-31.41, -64.19, 11, 0.9], [-26.83, -65.22, 8, 0.8],
  [-32.89, -68.84, 9, 0.7], [-38.0, -57.57, 8, 0.75], [-31.63, -60.7, 8, 0.75], [-31.74, -60.52, 6, 0.65], [-24.79, -65.42, 7, 0.6],
  [-27.46, -58.99, 7, 0.65], [-27.47, -58.82, 7, 0.6], [-38.72, -62.27, 6, 0.6], [-38.95, -68.07, 8, 0.6], [-31.53, -68.53, 7, 0.55],
  [-27.79, -64.27, 6, 0.55], [-27.38, -55.91, 6, 0.5], [-24.19, -65.3, 5, 0.5], [-33.13, -64.35, 5, 0.5], [-45.87, -67.5, 5, 0.55],
];
// [lat, lon, radio en km]: barrios acomodados, con menos firmas y la vereda limpia. A mano: no hay un dato abierto
// del nivel de cada cuadra que venga con el mapa.
const ACOMODADOS = [
  [-34.477, -58.499, 0.9], [-34.489, -58.49, 1.1], [-34.503, -58.481, 1.1], [-34.523, -58.468, 0.8], [-34.58, -58.403, 0.7], [-34.589, -58.392, 0.8],
  [-34.564, -58.462, 1.1], [-34.612, -58.362, 0.8], [-34.405, -58.64, 3], [-34.873, -58.047, 1.6], [-34.8, -58.392, 1], [-26.812, -65.31, 2.5],
  [-31.365, -64.235, 1.5], [-32.985, -68.875, 2], [-32.92, -60.735, 1.5], [-38.014, -57.543, 0.8],
];
const km = (a, b, c, d) => Math.hypot((a - c) * 111.2, (b - d) * 111.2 * Math.cos((a * Math.PI) / 180));

/** Cuánto de ciudad grande (0,15 en un pueblo a 1) y cuánto de acomodado (0 a 1) tiene (lat, lon). */
export function lugarDe(lat, lon) {
  let ciudad = 0.15,
    rico = 0;
  for (const [a, b, r, f] of CIUDADES) ciudad = Math.max(ciudad, f * Math.min(1, Math.max(0, 2 - km(lat, lon, a, b) / r)));
  for (const [a, b, r] of ACOMODADOS) rico = Math.max(rico, Math.min(1, Math.max(0, (1.35 - km(lat, lon, a, b) / r) / 0.35)));
  return { ciudad, rico };
}

/**
 * Las proporciones de un lugar, de 0 a 1. ciudad y rico: lugarDe; tipo: "villa", "asentamiento", "conjunto" o null;
 * cerca: 0 a 1, cuánto de cerca queda un barrio popular; comercio: 0 a 1; tierra: calle de tierra.
 */
export function nivelDe({ ciudad, rico, tipo = null, cerca = 0, comercio = 0, tierra = false }) {
  if (tipo) {
    const villa = tipo === "villa";
    return { firmas: ciudad * (villa ? 0.3 : 0.16), politica: 0.12, club: 0.2, mural: villa ? 0.2 : 0.12, afiches: villa ? 0.12 : 0.03, basura: villa ? 0.55 : 0.7, rota: villa ? 0.5 : 0.8 };
  }
  const q = 1 - 0.68 * rico;
  return {
    firmas: ciudad * q * Math.min(0.85, 0.3 + 0.3 * comercio + 0.2 * cerca),
    politica: (0.12 + 0.3 * ciudad) * (1 - 0.85 * rico) * (1 + 0.5 * cerca),
    club: (0.05 + 0.06 * ciudad) * (1 - rico),
    mural: 0.05 + 0.07 * ciudad,
    afiches: ciudad * q * (0.1 + 0.4 * comercio),
    basura: (1 - 0.85 * rico) * Math.min(0.8, 0.05 + 0.17 * ciudad + 0.32 * cerca + 0.14 * comercio + (tierra ? 0.12 : 0)),
    rota: (1 - 0.8 * rico) * Math.min(0.8, 0.12 + 0.2 * ciudad + 0.25 * cerca),
  };
}

// ---------------------------------------------------------------- azar por posición

const semilla = (x, z) => (Math.imul(Math.round(x * 4) | 0, 73856093) ^ Math.imul(Math.round(z * 4) | 0, 19349663)) >>> 0;
/** Azar de 0 a 1 que arranca en una posición (mulberry32). */
export function azar(x, z, sal = 0) {
  let a = (semilla(x, z) + Math.imul(sal, 0x9e3779b9)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tramos libres de los frentes de casa (frentes.js), en fracción del módulo: entre el portón, la puerta y las ventanas.
export const LIBRES = FRONTS.map((F) => {
  const tapado = [[F.door - 10, F.door + 100], ...F.win.map(([x, , w]) => [x - 14, x + w + 14])];
  if (F.gate) tapado.push([F.gate[0] - 4, F.gate[1] + 4]);
  if (F.open) tapado.push(F.open);
  tapado.sort((a, b) => a[0] - b[0]);
  const out = [];
  let x = 6;
  for (const [a, b] of [...tapado, [984, 984]]) {
    if (a - x > 55) out.push([x / 1024, a / 1024]);
    x = Math.max(x, b);
  }
  return out;
});
// Los de las casas de villa.js (módulo de 5,5 m: puerta y dos ventanas).
const LIBRES_VILLA = [[1.52, 2.14], [3.46, 3.94], [4.66, 5.44]].map(([a, b]) => [a / 5.5, b / 5.5]);
const PERSIANAS = { 2: [24 / 512, 488 / 512], 3: [24 / 512, 324 / 512], 11: [24 / 512, 488 / 512] };

let solido = null;
const materialSolido = () => (solido ||= weathered(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })));

export class Vivo {
  celdas = new Map();
  /**
   * tile lo pone world.js al final (tile.barrio, tile.ground); casas: el Neighborhood de la tesela; propias: el que
   * hay que armar desde acá (el Barrio Mugica, donde la tesela no tiene casas); rieles y pasillos: líneas [[x, z], ...].
   */
  constructor({ group, roads, height, overlaps, casas, propias = null, popular, cerrados = [], rieles = [], pasillos = [], taken = [], owns, ll, calle = null }) {
    Object.assign(this, { calle, group, roads, height, overlaps, casas: casas || propias, propias, popular, cerrados, taken, owns, ll });
    this.vias = rieles.flatMap((p) => p.slice(1).map((b, k) => [...p[k], ...b]));
    const celda = (x, z) => {
      const i = Math.floor(x / C),
        j = Math.floor(z / C),
        k = i + "," + j;
      let c = this.celdas.get(k);
      if (!c) this.celdas.set(k, (c = { k, x: (i + 0.5) * C, z: (j + 0.5) * C, tramos: [], rieles: [], pasillos: [], choques: [] }));
      return c;
    };
    for (const r of roads) {
      if (r.bridge || r.ramp || r.start || r.end || r.private || r.wild) continue;
      const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
        dentro = popular?.at((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
      if (L < 4 || !(["minor", "tertiary", "secondary", "primary"].includes(r[5]) || (dentro && ["service", "track"].includes(r[5])))) continue;
      const n = Math.ceil(L / 110);
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        celda(r[0] + (r[2] - r[0]) * t, r[1] + (r[3] - r[1]) * t).tramos.push([r, (k * L) / n, ((k + 1) * L) / n]);
      }
    }
    if (this.casas) for (const [k, h] of this.casas.cells) h.houses.length && celda(h.x, h.z);
    // El centro porteño no tiene casas ni veredas de la tesela (district.js): ahí sólo van las bocas de subte (calle-viva.js).
    if (calle && ll && tieneSubte(...ll(roads[0]?.[0] || 0, roads[0]?.[1] || 0))) for (const r of roads) if (r.wild && !r.bridge && !r.ramp && r[5] !== "service") celda((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
    for (const [lineas, donde] of [[rieles, "rieles"], [pasillos, "pasillos"]])
      for (const p of lineas)
        for (let q = 1; q < p.length; q++) {
          const [a, b] = [p[q - 1], p[q]],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]),
            n = Math.ceil(L / 60);
          for (let k = 0; k < n; k++) {
            const A = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n],
              D = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n],
              m = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2];
            if (owns(...m) && (donde === "rieles" || popular?.at(...m))) celda(...m)[donde].push([A, D]);
          }
        }
  }
  // ---- cuadro a cuadro
  update(x, z, until = Infinity, hold) {
    this.propias?.update(x, z, 680, until, hold);
    const movido = !(Math.hypot(x - this.ux, z - this.uz) < 4);
    if (!movido && !this.pendientes) return;
    this.ux = x;
    this.uz = z;
    const cola = [];
    for (const c of this.celdas.values()) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d > TIRA) {
        if (c.mallas || c.obra) this.tirar(c);
        continue;
      }
      if (d < ARMA && (!c.mallas || c.obra || this.viejo(c))) cola.push([d, c]);
    }
    this.pendientes = cola.length > 0;
    cola.sort((a, b) => a[0] - b[0]);
    // barrio.js y suburb.js arman hasta 680 m y gastan los 4 ms del cuadro: sin un turno propio, la vereda de al lado
    // del auto esperaba a las casas de la otra punta. Cerca, al menos 1 ms.
    if (cola[0]?.[0] < 130) until = Math.max(until, performance.now() + 1);
    for (const [, c] of cola) {
      if (performance.now() > until) return;
      if (!this.lista(c)) continue;
      c.obra ||= this.armar(c);
      let paso;
      while (!(paso = c.obra.next()).done) if (performance.now() > until) return;
      c.obra = null;
      const viejas = c.mallas || [];
      c.mallas = paso.value;
      for (const m of c.mallas) {
        // World.cull decide el visible de lo que cuelga de la tesela (pisa el que se ponga acá): el corte va en far, que
        // se suma al radio de la malla.
        m.userData.far = APAGA - 90;
        m.updateMatrixWorld(true);
        m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
        this.group.add(m);
      }
      if (c.mallas.length) hold?.(...c.mallas);
      this.soltar(viejas);
    }
  }
  // Se espera a que estén armados la vereda (barrio.js) y los frentes (suburb.js) de la celda: de ahí salen la altura
  // del piso, los baldíos y qué hay en cada planta baja. Si se rearman, esto también.
  lista(c) {
    const b = this.tile?.barrio?.cells.get(c.k),
      h = this.casas?.cells.get(c.k);
    return (!b || !!b.mesh) && (!h || h.built);
  }
  viejo(c) {
    const b = this.tile?.barrio?.cells.get(c.k)?.mesh || null,
      h = this.casas?.cells.get(c.k)?.meshes || null;
    // También si cambiaron la vereda dibujada, los árboles o la calidad: de ahí salen los pisos y lo que levantan las raíces.
    return (b && b !== c.deBarrio) || (h && h !== c.deCasas) || c.deSuelo !== this.tile?.ground || c.deArboles !== this.tile?.treePosts || c.detalle !== nivelDibujo();
  }
  soltar(mallas) {
    for (const m of mallas) m.removeFromParent(), m.geometry.dispose();
  }
  tirar(c) {
    this.soltar(c.mallas || []);
    c.mallas = c.obra = null;
    c.choques = [];
  }
  obstacles(x, z, R, out) {
    this.propias?.obstacles(x, z, R, out);
    for (const c of this.celdas.values()) {
      if (!c.choques.length || Math.abs(c.x - x) > 130 || Math.abs(c.z - z) > 130) continue;
      for (const e of c.choques) if (x >= Math.min(e[0], e[2]) - R - e[4] && x <= Math.max(e[0], e[2]) + R + e[4] && z >= Math.min(e[1], e[3]) - R - e[4] && z <= Math.max(e[1], e[3]) + R + e[4]) out.push(e);
    }
  }
  hit(x, z) {
    if (this.propias?.hit(x, z)) return true;
    for (const c of this.celdas.values())
      if (c.choques.length && Math.abs(c.x - x) < 130 && Math.abs(c.z - z) < 130) for (const e of c.choques) if (closest(x, z, e).d < 0.85 + e[4]) return true;
    return false;
  }
  // ---- consultas
  casaEn(X, Z) {
    const hs = this.casas?.cells.get(Math.floor(X / C) + "," + Math.floor(Z / C))?.houses;
    return hs?.find((h) => h.vertices && Math.abs(h.x - X) < 60 && Math.abs(h.z - Z) < 60 && contains(h.vertices, X, Z));
  }
  piso(x, z) {
    const y = this.height(x, z);
    return Math.max(y, this.tile?.ground?.at?.(x, z, y) ?? -Infinity, this.tile?.barrio?.cells.get(Math.floor(x / C) + "," + Math.floor(z / C))?.ground?.at(x, z, y) ?? -Infinity);
  }
  // ¿Hay algo (auto, poste, cerco, contenedor) a menos de r de (x, z)?
  ocupado(c, x, z, r) {
    for (const lista of [this.tile?.barrio?.cells.get(c.k)?.edges, c.choques])
      for (const e of lista || []) if (Math.abs(e[0] - x) < 14 && Math.abs(e[1] - z) < 14 && closest(x, z, e).d < r + (e[4] ?? 0.1)) return true;
    return false;
  }
  // Cuánto de cerca (0 a 1) queda un barrio popular: 1 al lado, 0 a 500 m de su caja.
  cercaDe(x, z) {
    let best = 1e9;
    for (const { box: b } of this.popular?.zones || []) best = Math.min(best, Math.hypot(Math.max(b[0] - x, 0, x - b[1]), Math.max(b[2] - z, 0, z - b[3])));
    return Math.max(0, 1 - best / 500);
  }
  nivel(x, z, comercio, tierra) {
    const zona = this.popular?.at(x, z);
    if (!zona && this.cerrados.length && gatedAt(this.cerrados, x, z)) return null;
    this.lugar ||= new Map();
    const k = Math.floor(x / C) + "," + Math.floor(z / C);
    let l = this.lugar.get(k);
    if (!l) this.lugar.set(k, (l = { ...lugarDe(...this.ll(x, z)), cerca: this.cercaDe(x, z) }));
    return Object.assign(nivelDe({ ...l, tipo: zona?.kind, comercio, tierra }), { zona });
  }

  // ---- armado de una celda, en pasos
  *armar(c) {
    c.choques = [];
    c.hay = []; // [qué, x, z] de lo grande: para buscarlo desde survey/vivo-costo.mjs
    const calcos = new Calcos(),
      g = new Geo();
    const b = this.tile?.barrio?.cells.get(c.k),
      h = this.casas?.cells.get(c.k);
    c.deBarrio = b?.mesh || null;
    c.deCasas = h?.meshes || null;
    c.deSuelo = this.tile?.ground;
    c.deArboles = this.tile?.treePosts;
    c.detalle = nivelDibujo();
    c.puesto = [];
    for (const casa of h?.houses || []) {
      this.paredes(casa, calcos, g);
      yield;
    }
    for (const lote of [...(b?.baldios || []), ...(h?.baldios || [])]) {
      this.baldio(c, lote, calcos, g);
      yield;
    }
    for (const t of c.tramos) yield* this.vereda(c, t, calcos, g);
    for (const [A, D] of VER.pasillo ? c.pasillos : []) {
      V.pasillo(g, A, D, this.height);
      yield;
    }
    for (const r of VER.paredon ? c.rieles : []) {
      this.paredon(c, r, calcos, g);
      yield;
    }
    if (this.popular && this.casas) yield* this.barrio(c, calcos, g);
    const paños = new Paños();
    if (c.detalle && this.tile) {
      yield* pintarPisos();
      yield* calleViva(this, c, paños, calcos, g);
    }
    const out = [];
    const m = calcos.mesh();
    if (m) out.push(m);
    yield;
    const s = g.mesh(materialSolido(), false);
    if (s) (s.name = "vereda viva"), out.push(s);
    yield;
    const p = paños.mesh(this.calle);
    if (p) out.push(p);
    return out;
  }

  // ---- paredes
  // Un paño de pared de (ax, az) a (bx, bz) con la normal de afuera (nx, nz).
  pano(calcos, ax, az, bx, bz, nx, nz, y, alto, z, rnd, base) {
    const u = derecha(nx, nz);
    if ((bx - ax) * u[0] + (bz - az) * u[1] < 0) [ax, az, bx, bz] = [bx, bz, ax, az];
    return pintarPared(calcos, { p: [ax, az], u, y, largo: Math.hypot(bx - ax, bz - az), alto, rnd, z, base });
  }
  paredes(h, calcos, g) {
    if (!h.vertices || h.canopy || h.roof?.[3] === 4 || h.gated || h.church || h.station) return;
    if (!this.overlaps(h.x, h.z, 8 + Math.sqrt(h.area || 120))) return;
    const comercio = Math.min(1, ((h.poiNear || 0) + (h.pois || 0) * 2) / 6),
      z = this.nivel(h.x, h.z, comercio);
    if (!z) return;
    const v = h.vertices,
      n = v.length,
      y = h.villa ? this.height(h.x, h.z) : (h.base ?? this.height(h.x, h.z)),
      alto = h.villa ? 2.6 : Math.min(h.h, 4.2);
    // Frentes sobre la línea municipal: con jardín adelante la pared queda detrás de la reja.
    const enLinea = (x, w, nx, nz) => this.overlaps(x + nx * 1.6, w + nz * 1.6, 3.2);
    if (!h.villa)
      for (const f of h.frentes || []) {
        const mx = (f.a + f.c) / 2,
          mz = (f.b + f.d) / 2;
        if (f.len < 2.5 || !enLinea(mx, mz, f.ox, f.oz) || isCovered(h, ...f.key)) continue;
        const rnd = azar(mx, mz, 1),
          en = (q0, q1, lo, hi, zz) => this.pano(calcos, f.a + (f.c - f.a) * q0, f.b + (f.d - f.b) * q0, f.a + (f.c - f.a) * q1, f.b + (f.d - f.b) * q1, f.ox, f.oz, lo, hi, zz, rnd);
        const sinLetras = { ...z, politica: 0, club: 0, mural: 0 };
        if (h.box) {
          en(0, 1, y, alto, z);
          continue;
        }
        if (f.storefront) {
          const total = Math.max(1, Math.round(h.h / 3.4)),
            m = Math.max(1, Math.round(f.len / 5.5));
          if (total >= 4) continue;
          for (const [j, t] of plantaBaja(m, f.seed, total, true).entries()) {
            const p = PERSIANAS[t];
            if (!p || LOCALES[t] === undefined) continue;
            const q = f.mirror ? [1 - p[1], 1 - p[0]] : p;
            // La persiana baja es lo primero que se pinta.
            en((j + q[0]) / m, (j + q[1]) / m, pisadaEn(f.foot, (j + 0.5) / m, y), 2.25, { ...sinLetras, firmas: Math.min(1, z.firmas * 1.7), afiches: 0 });
          }
          continue;
        }
        if (total4(h)) continue;
        const m = Math.max(1, Math.round(f.len / 11));
        for (let j = 0; j < m; j++)
          for (const [p0, p1] of LIBRES[f.frontStrip] || []) {
            if (rnd() > 0.55) continue;
            const [q0, q1] = f.mirror ? [1 - p1, 1 - p0] : [p0, p1];
            en((j + q0) / m, (j + q1) / m, pisadaEn(f.foot, (j + 0.5) / m, y), 2.4, { ...sinLetras, firmas: z.firmas * 0.7, afiches: z.afiches * 0.4 });
          }
      }
    const frente = h.frentes ? new Set(h.frentes.map((f) => f.key[0] + "," + f.key[1])) : null;
    let carteles = 0;
    for (let k = 0; k < n; k++) {
      const [ax, az] = v[k],
        [bx, bz] = v[(k + 1) % n],
        len = Math.hypot(bx - ax, bz - az);
      if (len < 2.2 || (frente?.has(ax + "," + az) && !h.villa)) continue;
      const lado = Math.sign((ax - h.x) * (bz - az) - (az - h.z) * (bx - ax)),
        nx = (lado * (bz - az)) / len,
        nz = (lado * (ax - bx)) / len,
        mx = (ax + bx) / 2,
        mz = (az + bz) / 2,
        rnd = azar(mx, mz, 2);
      if (h.villa && enLinea(mx, mz, nx, nz)) {
        // Las mismas franjas que villaHouse: entre la puerta y las ventanas.
        const mirror = giro(v) > 0,
          m = Math.max(1, Math.round(len / 5.5)),
          P = (q) => [ax + (bx - ax) * q, az + (bz - az) * q];
        for (let j = 0; j < m; j++)
          for (const [p0, p1] of LIBRES_VILLA) {
            if (rnd() > 0.4) continue;
            const [q0, q1] = mirror ? [1 - p1, 1 - p0] : [p0, p1];
            this.pano(calcos, ...P((j + q0) / m), ...P((j + q1) / m), nx, nz, y, 2.2, { ...z, politica: 0, club: 0, mural: 0 }, rnd);
          }
        // El cartel: almacén y kiosco donde hay ventana de despacho; merendero, comedor y capilla, contados.
        const uso = h.villaShop ? [0, 1, 2, 3, 4][Math.floor(rnd() * 5)] : trait(semilla(h.x, h.z), 170, 60) === 0 ? 5 + Math.floor(rnd() * 3) : -1;
        if (uso >= 0 && !carteles++) {
          const u = derecha(nx, nz),
            w = Math.min(2.4, len - 0.4),
            r = cartelDe(uso),
            // Sobre el cartel pintado de la franja (villa.js), que siempre dice KIOSCO.
            c = mirror ? len - 0.6 - 1.2 : 0.6 + 1.2,
            t = h.villaShop ? c : Math.min(1.4, len / 2),
            q = [ax + ((bx - ax) * t) / len - (u[0] * w) / 2, az + ((bz - az) * t) / len - (u[1] * w) / 2];
          calcos.pared(q, u, 0, y + 2.7 - 0.24 - (w * r.h) / r.w, w, (w * r.h) / r.w, r, 1, 0.05);
          if (uso === 6) {
            // La capilla lleva la cruz en el techo.
            const Y = y + (h.floors || 1) * 2.7;
            g.bar([mx, Y, mz], [mx, Y + 1.5, mz], 0.045, 0xe8e4d8);
            g.bar([mx - u[0] * 0.42, Y + 1.05, mz - u[1] * 0.42], [mx + u[0] * 0.42, Y + 1.05, mz + u[1] * 0.42], 0.045, 0xe8e4d8);
          }
        }
        continue;
      }
      // Medianera o costado que asoma a la calle: una punta sobre la línea y nada pegado.
      let best = null;
      for (const [px, pz, s] of [[ax, az, 1], [bx, bz, -1]]) {
        if (!this.overlaps(px, pz, 4.9)) continue;
        const ux = (s * (bx - ax)) / len,
          uz = (s * (bz - az)) / len;
        let largo = 0;
        for (let t = 0.5; t < Math.min(len, 13); t += 1) {
          if (this.casaEn(px + ux * t + nx * 0.7, pz + uz * t + nz * 0.7) || this.casaEn(px + ux * t + nx * 2, pz + uz * t + nz * 2)) break;
          largo = Math.min(len, t + 0.5);
        }
        if (largo > 1.5 && (!best || largo > best.largo)) best = { px, pz, ux, uz, largo };
      }
      if (best) this.pano(calcos, best.px, best.pz, best.px + best.ux * best.largo, best.pz + best.uz * best.largo, nx, nz, y, alto, z, rnd);
    }
  }
  // Paredón del ferrocarril: placas de hormigón premoldeado entre postes, a 8 m de la vía, en tramos donde hay casas.
  paredon(c, [A, D], calcos, g) {
    const L = Math.hypot(D[0] - A[0], D[1] - A[1]);
    if (L < 6) return;
    const ux = (D[0] - A[0]) / L,
      uz = (D[1] - A[1]) / L,
      z = this.nivel((A[0] + D[0]) / 2, (A[1] + D[1]) / 2, 0);
    if (!z || z.firmas < 0.12) return;
    for (const s of [-1, 1]) {
      const nx = -uz * s,
        nz = ux * s,
        // Tramos de ~180 m con y sin paredón: la semilla no depende de cómo venga cortada la línea.
        q = azar(Math.floor(A[0] / 180) * 180, Math.floor(A[1] / 180) * 180, 30 + s);
      if (q() > 0.6) continue;
      const n = Math.floor(L / 2);
      let desde = null;
      // Con varias vías en paralelo el paredón va sólo afuera de todas.
      const vias = this.vias.filter((v) => Math.min(v[0], v[2]) < c.x + 90 && Math.max(v[0], v[2]) > c.x - 90 && Math.min(v[1], v[3]) < c.z + 90 && Math.max(v[1], v[3]) > c.z - 90);
      const P = (t) => [A[0] + ux * t + nx * 8, A[1] + uz * t + nz * 8];
      const cierra = (a, b) => {
        if (b - a < 4) return;
        const [p, w] = [P(a), P(b)],
          y = Math.min(this.height(...p), this.height(...w));
        c.choques.push([...p, ...w, 0.12]);
        c.hay.push(["paredon", (p[0] + w[0]) / 2, (p[1] + w[1]) / 2]);
        // Pintado del lado de la calle y del de la vía, con otra mano.
        const zz = { ...z, firmas: Math.min(1, z.firmas * 2.2), politica: Math.min(0.6, z.politica * 1.7) };
        for (const m of [1, -1]) this.pano(calcos, p[0] + nx * 0.09 * m, p[1] + nz * 0.09 * m, w[0] + nx * 0.09 * m, w[1] + nz * 0.09 * m, nx * m, nz * m, y, 2.15, zz, azar(...p, 40 + m));
      };
      for (let k = 0; k <= n; k++) {
        const t = k * 2,
          [x, w] = P(t + 1);
        const libre = k < n && this.owns(x, w) && !vias.some((v) => closest(x, w, v).d < 7) && ![12, 20].some((o) => vias.some((v) => closest(x + nx * o, w + nz * o, v).d < 6)) && !this.overlaps(x, w, 1.4) && !this.casaEn(x, w) && !this.casaEn(x + nx * 1.5, w + nz * 1.5) && [6, 14, 24].some((o) => this.casaEn(x + nx * o, w + nz * o) || this.overlaps(x + nx * o, w + nz * o, 2));
        if (libre) {
          desde ??= t;
          const y = this.height(x, w);
          g.box(x, w, ux, uz, 0.94, 0.045, y - 0.3, y + 2.15, k % 3 ? 0xa39e94 : 0x99958b);
          const [px, pz] = P(t);
          g.box(px, pz, ux, uz, 0.08, 0.08, y - 0.3, y + 2.3, 0x8c887f);
        } else if (desde !== null) cierra(desde, t), (desde = null);
      }
      if (desde !== null) cierra(desde, n * 2);
    }
  }
  // Baldío (barrio.js): lo pintado en la tapia y el microbasural del frente.
  baldio(c, { p: [a, d, e, f], tapia }, calcos, g) {
    const mx = (a[0] + d[0]) / 2,
      mz = (a[2] + d[2]) / 2,
      z = this.nivel(mx, mz, 0),
      rnd = azar(mx, mz, 5);
    if (!z) return;
    // Hacia la calle: del fondo del lote al frente.
    let nx = a[0] - f[0],
      nz = a[2] - f[2];
    const l = Math.hypot(nx, nz) || 1;
    (nx /= l), (nz /= l);
    if (tapia && VER.tapia) c.hay.push(["tapia", mx, mz]);
    if (tapia && VER.tapia) this.pano(calcos, a[0], a[2], d[0], d[2], nx, nz, Math.min(a[1], d[1]), 1.88, { ...z, firmas: Math.min(1, z.firmas * 1.6), politica: Math.min(0.55, z.politica * 1.6) }, rnd, 0.05);
    if (rnd() < 0.25 + z.basura) {
      const q = 0.3 + rnd() * 0.4,
        o = tapia ? -1.1 : 1.6 + rnd() * 2,
        x = a[0] + (d[0] - a[0]) * q - nx * o,
        w = a[2] + (d[2] - a[2]) * q - nz * o,
        R = 0.9 + rnd() * (0.6 + z.basura);
      calcos.piso(x, w, R * 3.2, R * 2.8, rnd() * 6, (X, Z) => this.piso(X, Z), PLANO.papeles[Math.floor(rnd() * 3)], 0.05);
      B.microbasural(g, x, this.piso(x, w), w, R, rnd, (X, Z) => this.piso(X, Z));
    }
  }

  // ---- vereda
  *vereda(c, [r, start, end], calcos, g) {
    const L = Math.hypot(r[2] - r[0], r[3] - r[1]),
      dx = (r[2] - r[0]) / L,
      dz = (r[3] - r[1]) / L,
      W = r[4] / 2,
      menor = ["minor", "tertiary", "service", "track"].includes(r[5]);
    const alto = (x, z) => this.piso(x, z);
    for (const s of [-1, 1]) {
      if (r.facing?.[s < 0 ? 0 : 1] || r.island === s) continue;
      const quinta = !!r.quinta?.[s < 0 ? 0 : 1];
      const P = (t, o) => [r[0] + t * dx - s * (W + o) * dz, r[1] + t * dz + s * (W + o) * dx];
      const libre = (x, z, pad) => this.owns(x, z) && !this.overlaps(x, z, pad, r) && !this.casaEn(x, z);
      const nx = s * dz,
        nz = -s * dx; // de la vereda hacia la calzada
      for (let t0 = start; t0 < end - 6; t0 += 11) {
        yield;
        const [mx, mz] = P(t0 + 5.5, 1.5),
          rnd = azar(mx, mz, 7 + s);
        if (!libre(mx, mz, 1)) continue;
        // Hay casas (o un barrio popular) del otro lado de la vereda: en el campo no va nada.
        let casa = null;
        for (const o of [4, 8, 13]) casa ||= this.casaEn(...P(t0 + 5.5, o)) || this.casaEn(...P(t0 + 2, o));
        const z = this.nivel(mx, mz, Math.min(1, ((casa?.poiNear || 0) + (casa?.pois || 0) * 2) / 6), r.dirt);
        if (!z || (!casa && !z.zona && rnd() < 0.7)) continue;
        const zona = z.zona,
          k = quinta ? 0.3 : 1,
          bas = z.basura * k;
        // Ancho libre de la vereda, hasta la primera pared.
        let fondo = 3;
        if (zona) for (fondo = 0.6; fondo < 4 && !this.casaEn(...P(t0 + 5.5, fondo + 0.4)); ) fondo += 0.5;
        const en = (t, o, pad = 0.4) => {
          const [x, w] = P(t, o);
          return libre(x, w, pad) && !this.ocupado(c, x, w, 0.35) ? [x, this.piso(x, w), w] : null;
        };
        const borde = Math.min(0.55, Math.max(0.3, fondo - 0.4));
        // Bolsas al pie del cordón.
        if (rnd() < bas * 0.62) {
          const t = t0 + 1 + rnd() * 9,
            n = 1 + Math.floor(rnd() * rnd() * (2 + 5 * bas));
          for (let q = 0; q < n; q++) {
            const p = en(t + (q % 3) * 0.38 + rnd() * 0.1, borde + 0.35 * Math.floor(q / 3) + rnd() * 0.12);
            if (p) B.bolsa(g, ...p, rnd);
          }
        }
        // Canasto de reja en la vereda: de las casas de barrio, casi no en la Capital ni en las villas.
        if (!zona && menor && casa && casa.h < 9 && rnd() < 0.2) {
          const p = en(t0 + 1 + rnd() * 9, 0.75);
          if (p) B.canasto(g, ...p, dx, dz, rnd), c.choques.push([p[0], p[2], p[0], p[2], 0.05]);
        }
        // Papeles y bolsitas volados contra el cordón.
        if (rnd() < bas * 0.95) {
          const [x, w] = P(t0 + rnd() * 10, rnd() < 0.5 ? -0.5 : 0.2 + rnd() * Math.max(0.3, fondo - 1)),
            R = PLANO.papeles[Math.floor(rnd() * 3)];
          if (libre(x, w, 0.2)) calcos.piso(x, w, R.m * (0.7 + rnd() * 0.5), R.m * 0.65, rnd() * 6.3, alto, R);
        }
        // Vereda rota; en la zona de tierra, el barro.
        if (rnd() < z.rota * 0.42 * k) {
          const [x, w] = P(t0 + 2 + rnd() * 7, 1 + rnd() * Math.max(0.2, Math.min(fondo, 2.4) - 1)),
            R = r.dirt || zona?.kind === "asentamiento" ? PLANO.barro[0] : PLANO.rota[Math.floor(rnd() * 3)];
          if (libre(x, w, 0.6)) calcos.piso(x, w, R.m, R.m * 0.85, Math.atan2(dz, dx), alto, R, 0.022);
        }
        // Yuyos entre el cordón y la vereda y al pie de las paredes.
        const matas = Math.floor(rnd() * (1 + 5 * z.rota * k));
        for (let q = 0; q < matas; q++) {
          const p = en(t0 + rnd() * 11, zona ? 0.2 + rnd() * fondo : rnd() < 0.5 ? 0.3 : 2.85, 0.2),
            e = 0.3 + rnd() * (zona ? 0.5 : 0.3);
          if (!p) continue;
          // Al pie de una vidriera se barre: ahí no crece nada.
          const giro = rnd() * 3,
            pared = this.casaEn(p[0] - nx * 0.9, p[2] - nz * 0.9);
          if (!(pared?.storefront ?? pared?.pois > 0)) calcos.yuyo(p[0], p[1], p[2], e * 1.5, e, giro, PLANO.yuyo[q % 2]);
        }
        // Lo grande, uno por lote como mucho.
        const s1 = rnd();
        const lugar = (o, pad = 0.9) => en(t0 + 3 + rnd() * 5, Math.min(o, Math.max(0.5, fondo - 0.6)), pad);
        let p;
        if (s1 < 0.05 * bas + (zona ? 0.05 : 0.008) && (p = lugar(1.1))) B.obra(g, ...p, dx, dz, rnd), c.choques.push([p[0], p[2], p[0], p[2], 0.5]);
        else if (s1 < 0.13 * bas + (zona ? 0.07 : 0.01) && (p = lugar(1))) B.escombro(g, ...p, rnd);
        else if (s1 < 0.2 * bas + 0.08 && bas > 0.3 && menor && (p = lugar(1.3))) {
          B.microbasural(g, ...p, 0.8 + rnd() * 0.7, rnd, alto);
          calcos.piso(p[0], p[2], 3.4, 3, rnd() * 6, alto, PLANO.papeles[Math.floor(rnd() * 3)]);
        } else if (zona && s1 < 0.3 && (p = lugar(1)) && rnd() < 0.35) B.contenedor(g, ...p, dx, dz, rnd), c.choques.push([p[0] - dx * 0.4, p[2] - dz * 0.4, p[0] + dx * 0.4, p[2] + dz * 0.4, 0.55]);
        else if (s1 < 0.24 * bas + 0.1 && bas > 0.2 && (p = en(t0 + 4, Math.max(0.5, Math.min(2.6, fondo - 0.3))))) B.mueble(g, ...p, dx, dz, rnd);
        else if (s1 > 0.95 && (casa?.poiNear > 2 || casa?.villaShop) && (p = en(t0 + 4, Math.min(2.5, fondo - 0.3)))) (rnd() < 0.5 ? B.cajones : B.cartones)(g, ...p, dx, dz, rnd);
        else if (s1 > 0.9 && s1 < 0.95 && bas > 0.3 && (p = lugar(0.6))) B.cubierta(g, ...p, rnd);
        // Perro echado y la mesa en la vereda.
        if (menor && rnd() < (zona ? 0.13 : r.dirt ? 0.05 : 0.012) && (p = en(t0 + 1 + rnd() * 9, 0.8 + rnd() * Math.max(0, fondo - 1.6)))) V.perro(g, ...p, rnd() * 6.3, rnd);
        if (zona && fondo > 1.6 && rnd() < 0.06 && (p = en(t0 + 5, fondo - 0.6))) V.mesa(g, ...p, rnd() * 6, rnd);
        // Auto abandonado contra el cordón, con lugar de sobra.
        if (menor && r[4] >= 5.5 && s === 1 && rnd() < 0.05 * bas * bas + (zona ? 0.012 : 0)) {
          const t = t0 + 5.5,
            o = r.dirt || zona ? 0.35 : -0.98,
            [x, w] = P(t, o);
          const cabe = [-2.2, 0, 2.2].every((q) => {
            const [X, Z] = P(t + q, o);
            return libre(X, Z, 1.5) && !this.ocupado(c, X, Z, 1.2) && !this.casaEn(...P(t + q, o + 1.1));
          });
          if (cabe && VER.auto) {
            const m = rnd() < 0.5 ? 1 : -1;
            c.hay.push(["auto", x, w]);
            B.autoViejo(g, x, this.height(x, w) + 0.01, w, dx * m, dz * m, rnd);
            c.choques.push([x - dx * 1.25, w - dz * 1.25, x + dx * 1.25, w + dz * 1.25, 0.8]);
            for (let q = 0; q < 4; q++) calcos.yuyo(...[P(t - 1.8 + q * 1.2, o + 0.95)].map(([X, Z]) => [X, this.piso(X, Z), Z])[0], 0.7, 0.45, q, PLANO.yuyo[q % 2]);
          }
        }
        // Pasacalle: la tela entre dos caños, cruzando la calle.
        if (VER.pasacalle && s === 1 && menor && r[4] <= 11 && z.politica > 0.12 && rnd() < 0.011) {
          const t = t0 + 5.5,
            a = P(t, 0.5),
            b = [r[0] + t * dx + (W + 0.5) * dz, r[1] + t * dz - (W + 0.5) * dx];
          if (libre(...a, 0.3) && libre(...b, 0.3) && !this.ocupado(c, ...a, 0.4) && !this.ocupado(c, ...b, 0.4)) this.pasacalle(c, a, b, [nx, nz], rnd, calcos, g);
        }
      }
    }
  }
  pasacalle(c, a, b, [nx, nz], rnd, calcos, g) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]),
      r = PLANO.pasacalle[Math.floor(rnd() * PLANO.pasacalle.length)],
      w = Math.min(r.m, L - 1.4),
      h = (w * r.h) / r.w,
      H = Math.max(this.height(...a), this.height(...b)) + 5.4;
    c.hay.push(["pasacalle", a[0], a[1]]);
    for (const p of [a, b]) {
      g.bar([p[0], this.height(...p) - 0.2, p[1]], [p[0], H + 0.15, p[1]], 0.035, 0x85898b);
      c.choques.push([p[0], p[1], p[0], p[1], 0.06]);
    }
    const E = (f, y) => [a[0] + (b[0] - a[0]) * f, y, a[1] + (b[1] - a[1]) * f],
      f0 = (1 - w / L) / 2;
    for (const y of [H, H - h]) for (const f of [0, 1]) g.bar(E(f, y + (y === H ? 0.05 : 0.1)), E(f ? 1 - f0 : f0, y), 0.008, 0xcfcac0);
    // Una cara para cada mano, separadas 2 cm: de atrás se leería al revés.
    for (const m of [1, -1]) {
      const n = [((b[1] - a[1]) / L) * m, (-(b[0] - a[0]) / L) * m],
        u = derecha(...n),
        p = E(u[0] * (b[0] - a[0]) + u[1] * (b[1] - a[1]) > 0 ? f0 : 1 - f0, 0);
      calcos.pared([p[0], p[2]], u, 0, H - h, w, h, r, 1, 0.012);
    }
  }

  // ---- lo propio del barrio popular: canchita, altar
  *barrio(c, calcos, g) {
    const rnd = azar(c.x, c.z, 11);
    const vacio = (x, z, ux, uz, L, W) => {
      for (let a = -L / 2; a <= L / 2 + 0.01; a += L / 6)
        for (let b = -W / 2; b <= W / 2 + 0.01; b += W / 4) {
          const X = x + ux * a - uz * b,
            Z = z + uz * a + ux * b;
          if (!this.owns(X, Z) || this.casaEn(X, Z) || this.overlaps(X, Z, 1.5) || this.ocupado(c, X, Z, 0.6)) return false;
          if (this.taken.some(({ ring, box }) => X >= box[0] && X <= box[1] && Z >= box[2] && Z <= box[3] && contains(ring, X, Z))) return false;
        }
      return true;
    };
    let cancha = !VER.canchita || rnd() > 0.55,
      altar = !VER.altar || rnd() > 0.13;
    for (let k = 0; k < 26 && (!cancha || !altar); k++) {
      yield;
      const x = c.x + (rnd() - 0.5) * C,
        z = c.z + (rnd() - 0.5) * C,
        zona = this.popular.at(x, z);
      if (!zona) continue;
      // Derecho con la calle más cercana.
      const r = this.overlaps(x, z, 30);
      if (!r) continue;
      const l = Math.hypot(r[2] - r[0], r[3] - r[1]),
        ux = (r[2] - r[0]) / l,
        uz = (r[3] - r[1]) / l;
      if (!cancha) {
        const [L, W] = zona.kind === "villa" ? [20, 12] : [28, 17];
        if (vacio(x, z, ux, uz, L + 2, W + 2)) {
          cancha = true;
          c.hay.push(["canchita", x, z]);
          V.canchita(g, x, z, ux, uz, L, W, this.height);
          for (const s of [-1, 1]) for (const o of [-1.6, 1.6]) {
            const X = x + ux * s * (L / 2 - 0.4) - uz * o,
              Z = z + uz * s * (L / 2 - 0.4) + ux * o;
            c.choques.push([X, Z, X, Z, 0.06]);
          }
          for (let q = 0; q < 14; q++) {
            const a = (rnd() - 0.5) * (L + 2),
              b = (W / 2 + 0.6) * (q % 2 ? 1 : -1),
              X = x + ux * a - uz * b,
              Z = z + uz * a + ux * b;
            calcos.yuyo(X, this.height(X, Z), Z, 0.9, 0.35 + rnd() * 0.3, rnd() * 3, PLANO.yuyo[q % 2]);
          }
          continue;
        }
      }
      if (!altar) {
        // A 2,2 m del borde de la calle, mirando a la calzada.
        const q = closest(x, z, r),
          cx = q.x,
          cz = q.z,
          d = Math.hypot(x - cx, z - cz) || 1,
          nx = (cx - x) / d,
          nz = (cz - z) / d,
          X = cx - nx * (r[4] / 2 + 2.4),
          Z = cz - nz * (r[4] / 2 + 2.4);
        if (this.popular.at(X, Z) && vacio(X, Z, -nz, nx, 3, 1.6)) {
          altar = true;
          c.hay.push(["altar", X, Z]);
          V.altar(g, X, this.piso(X, Z), Z, -nz, nx, nx, nz, rnd);
          c.choques.push([X - nz * -0.4, Z - nx * 0.4, X + nz * -0.4, Z + nx * 0.4, 0.6]);
        }
      }
    }
  }
}
const total4 = (h) => Math.round(h.h / 3.4) >= 4;
function giro(v) {
  let s = 0;
  for (let k = 0; k < v.length; k++) {
    const [a, b] = v[k],
      [c, d] = v[(k + 1) % v.length];
    s += a * d - b * c;
  }
  return s;
}
