// Animales sueltos en la ruta: una tropa pastando en la banquina y, a veces, cruzando. Lógica pura (sin three.js ni DOM):
// se prueba en node (rutas-vida.test.js); los modelos, en rutas-vida.js (Tropilla).
//
// Siempre se salvan. Son tres defensas, de la que se nota menos a la que se nota más:
//  1. ven venir los autos (el propio y los del tránsito) unos segundos antes y salen corriendo de su camino, para el lado
//     que tienen libre; la bocina los espanta antes;
//  2. si no llegan, apuran más de lo que da el animal;
//  3. y si aun así el auto los tocaría, se los corre de costado ese mismo paso: nunca hay contacto, a ninguna velocidad.
// Aparecen de a una tropa, cada unos 8 km de ruta de campo, a medio kilómetro: demasiado lejos para verlos salir de la nada.
import { contact } from "../fisica/collide.js";
import { FENCE } from "./roadside-plan.js";
import { biome, biomeOf } from "../vegetacion/biomes.js";

/**
 * L, W: largo y ancho (m); paso y corrida (m/s); tropa: de a cuántos; cruza: probabilidad de que crucen; arisco: a cuántos
 * metros de un auto ya se alejan aunque no les pase cerca; pelos: colores (sRGB) que elige cada uno; H: alto de la cadera; mantos: parte de careta
 * (1: cara y panza blancas) y de manchados (2); echa: cuántos descansan echados.
 */
export const ESPECIES = {
  vaca: { L: 2.2, W: 0.72, paso: 1.1, corre: 7.5, H: 0.92, mantos: [0.35, 0.15], echa: 0.25, tropa: [3, 7], cruza: 0.4, arisco: 0, pelos: [0x1d1b1a, 0x1d1b1a, 0x6a3a28, 0x6a3a28, 0x80583c, 0xcfc4b0] },
  caballo: { L: 2.1, W: 0.55, paso: 1.4, corre: 11, H: 1.05, mantos: [0, 0.15], echa: 0, tropa: [2, 5], cruza: 0.35, arisco: 14, pelos: [0x6b3a20, 0x4a2a1a, 0x8c5a34, 0x2a211d, 0xb9ab98] },
  oveja: { L: 1.2, W: 0.5, paso: 1.1, corre: 7, H: 0.52, mantos: [0, 0], echa: 0.25, tropa: [6, 12], cruza: 0.5, arisco: 16, pelos: [0xd9d0bd, 0xcfc5b0, 0xe2dccb] },
  llama: { L: 1.45, W: 0.46, paso: 1.2, corre: 8.5, H: 0.82, mantos: [0, 0.2], echa: 0.25, tropa: [4, 8], cruza: 0.45, arisco: 10, pelos: [0xe6ddcb, 0x8a5c3a, 0x5a3d2b, 0xb9925f, 0xd8cbb5] },
  guanaco: { L: 1.5, W: 0.42, H: 0.87, mantos: [0, 0], echa: 0.1, paso: 1.3, corre: 13, tropa: [4, 9], cruza: 0.35, arisco: 35, pelos: [0x9a7455, 0x8f6a4c, 0xa88662] },
  // La vicuña: el mismo cuerpo, más chica, más fina y canela.
  vicuna: { L: 1.2, W: 0.33, H: 0.87, cuerpo: "guanaco", escala: 0.79, mantos: [0, 0], echa: 0.1, paso: 1.3, corre: 12.5, tropa: [4, 10], cruza: 0.35, arisco: 40, pelos: [0xae8a62, 0xa57f58, 0xb99a74] },
  cabra: { L: 1.1, W: 0.36, paso: 1.2, corre: 7.5, H: 0.55, mantos: [0.2, 0.3], echa: 0.15, tropa: [5, 10], cruza: 0.45, arisco: 12, pelos: [0xe8e4da, 0x4a3527, 0x8a6844, 0x24201d] },
  nandu: { L: 1.05, W: 0.44, paso: 1.3, corre: 13, H: 0.9, mantos: [0, 0], echa: 0, tropa: [2, 6], cruza: 0.3, arisco: 45, pelos: [0x8d8578, 0x7d766b, 0x9a9184] },
  perro: { L: 0.9, W: 0.26, paso: 1.3, corre: 9, H: 0.45, baja: -0.33, mantos: [0.3, 0.12], echa: 0, tropa: [1, 2], cruza: 0.4, arisco: 0, pelos: [0x9a6a3c, 0x2a2522, 0xd9c8a8, 0x6b4a30] },
};
// Las patas: cuánto se abren (rad) a la velocidad v, y cuánta fase por segundo para que la pezuña apoyada no patine: en el medio ciclo de apoyo el pie
// retrocede 2·H·sen(A), y eso es lo que tiene que avanzar el cuerpo.
export const abre = (v, corre) => (v > 0.05 ? Math.min(0.78, 0.26 + 0.55 * Math.min(1, v / corre)) * Math.min(1, v / 0.4) : 0);
export const cadencia = (especie, v, talla = 1) => {
  const E = ESPECIES[especie],
    A = abre(v, E.corre);
  return A > 0.01 ? (Math.PI * v) / (2 * E.H * talla * Math.sin(A)) : 0;
};
const NOMBRES = { vaca: "Vacas sueltas", caballo: "Caballos sueltos", oveja: "Ovejas sueltas", llama: "Llamas sueltas", guanaco: "Guanacos sueltos", vicuna: "Vicuñas sueltas", cabra: "Cabras sueltas", nandu: "Ñandúes sueltos", perro: "Perros sueltos" };
/** El texto del aviso en pantalla. */
export const aviso = (e) => NOMBRES[e] + " adelante · Bajá la velocidad";

// Qué anda suelto en cada bioma (biomes.js), con su peso. Los silvestres salen de contar avistajes por zona en GBIF: el guanaco y el choique son de la
// Patagonia (de cada cien fichas de mamíferos de Santa Cruz, once son guanacos), en Cuyo y La Pampa quedan pocos, la vicuña es de la Puna y el ñandú
// común se ve más en la Mesopotamia y en la costa bonaerense que en el oeste.
const MEZCLA = {
  pampa: [["vaca", 45], ["caballo", 28], ["nandu", 8], ["perro", 15]],
  espinal: [["vaca", 40], ["caballo", 25], ["nandu", 20], ["cabra", 5], ["perro", 10]],
  monte: [["cabra", 44], ["caballo", 28], ["vaca", 10], ["nandu", 6], ["perro", 12]],
  // Payunia, el oeste pampeano y el este neuquino.
  monteSur: [["cabra", 30], ["caballo", 25], ["vaca", 12], ["guanaco", 20], ["nandu", 13]],
  // De Uspallata para arriba.
  monteAlto: [["cabra", 35], ["caballo", 35], ["vaca", 8], ["guanaco", 22]],
  estepa: [["guanaco", 38], ["oveja", 32], ["nandu", 20], ["caballo", 10]],
  // Del golfo San Jorge al sur: la ruta 3 de los guanacos.
  estepaSur: [["guanaco", 58], ["oveja", 17], ["nandu", 21], ["caballo", 4]],
  bosque: [["vaca", 40], ["oveja", 25], ["caballo", 30], ["perro", 5]],
  chaco: [["vaca", 35], ["cabra", 35], ["caballo", 20], ["perro", 10]],
  chacoHumedo: [["vaca", 55], ["caballo", 22], ["nandu", 13], ["perro", 10]],
  yungas: [["vaca", 45], ["caballo", 35], ["perro", 20]],
  selva: [["vaca", 50], ["caballo", 20], ["perro", 30]],
  delta: [["vaca", 50], ["caballo", 30], ["perro", 20]],
  ibera: [["vaca", 50], ["caballo", 30], ["nandu", 20]],
  puna: [["llama", 38], ["vicuna", 34], ["cabra", 12], ["oveja", 10], ["nandu", 6]],
  altosAndes: [["guanaco", 50], ["caballo", 25], ["cabra", 25]],
  altosAndesNorte: [["vicuna", 48], ["llama", 30], ["guanaco", 8], ["cabra", 14]],
  campos: [["vaca", 50], ["caballo", 25], ["nandu", 25]],
  serrano: [["cabra", 35], ["vaca", 25], ["caballo", 30], ["perro", 10]],
  pastizal: [["vaca", 35], ["caballo", 35], ["oveja", 30]],
  costa: [["vaca", 40], ["caballo", 35], ["perro", 25]],
};
/** La zona de MEZCLA: el bioma, partido donde el mismo paisaje tiene otra fauna. */
export function zona(bioma, lat = null, alto = 0) {
  if (lat === null) return bioma;
  if (bioma === "estepa") return lat < -44.5 ? "estepaSur" : bioma;
  if (bioma === "monte") return lat < -34.8 ? "monteSur" : alto > 1600 ? "monteAlto" : bioma;
  if (bioma === "altosAndes") return lat > -29.5 ? "altosAndesNorte" : bioma;
  return bioma;
}
/** Cuánto se achica la distancia entre tropas: en la estepa y en la Puna los silvestres están siempre al costado de la ruta. */
export const seguido = (z) => ({ estepaSur: 0.4, estepa: 0.6, puna: 0.6, altosAndesNorte: 0.6 })[z] || 1;
export function especie(bioma, u) {
  const list = MEZCLA[bioma] || MEZCLA.pampa;
  let x = u * list.reduce((s, [, w]) => s + w, 0);
  for (const [n, w] of list) if ((x -= w) < 0) return n;
  return list[0][0];
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const T = 3.4, // s antes de que llegue un auto en que se corren
  LEJOS = [470, 640], // m por la ruta a los que aparece la tropa
  FORMA = { A: 2.3, W: 1, rr: 0.3 };

/** ¿Puede haber animales en este arco de city.js (Graph)? Ruta de campo, a nivel, sin casas ni semáforos. */
export const suelta = (e) => !!e.rural && !e.ramp && !e.high && !e.lights && !e.narrow && !e.seg?.bridge && e.kind !== "motorway" && e.seg?.wild !== false;

/** El arco por el que va `me` y en qué sentido, o null. */
export function sobre(graph, me) {
  const fx = Math.sin(me.h),
    fz = -Math.cos(me.h);
  let best = null;
  for (const e of graph.near(me.x, me.z, 16)) {
    const t = clamp((me.x - e.ax) * e.ux + (me.z - e.az) * e.uz, 0, e.len),
      d = Math.hypot(me.x - e.ax - e.ux * t, me.z - e.az - e.uz * t) - e.w / 2,
      cos = e.ux * fx + e.uz * fz;
    if (d > 4 || Math.abs(cos) < 0.5 || (best && d >= best.d)) continue;
    best = { e, d, dir: cos > 0 ? 1 : -1, t: cos > 0 ? t : e.len - t };
  }
  return best;
}
/** El punto a `dist` m por delante siguiendo derecho la ruta: { x, z, ux, uz, e }, o null si se corta o deja de ser campo. */
export function adelante(graph, me, dist) {
  const on = sobre(graph, me);
  if (!on) return null;
  let { e, dir, t } = on,
    left = dist;
  for (let n = 0; n < 200; n++) {
    if (left <= e.len - t) {
      const q = t + left,
        ux = e.ux * dir,
        uz = e.uz * dir;
      return suelta(e) ? { x: (dir > 0 ? e.ax : e.bx) + ux * q, z: (dir > 0 ? e.az : e.bz) + uz * q, ux, uz, e } : null;
    }
    left -= e.len - t;
    t = 0;
    const node = dir > 0 ? e.b : e.a;
    let to = null,
      cos = 0.8;
    for (const o of node.edges) {
      if (o === e) continue;
      const d = o.a === node ? 1 : -1,
        k = (o.ux * e.ux + o.uz * e.uz) * d * dir;
      if (k > cos && (!o.oneway || o.oneway === d)) [to, cos] = [{ e: o, dir: d }, k];
    }
    if (!to) return null;
    ({ e, dir } = to);
  }
  return null;
}

export class Animales {
  /** view: lo que dibuja (rutas-vida.js Tropilla: `set(lista)`), o null. cada: km de ruta de campo entre tropas (promedio). */
  constructor(view = null, { seed = 1, cada = 8 } = {}) {
    this.view = view;
    this.seed = (seed >>> 0) % 2147483646 || 1;
    this.cada = cada;
    this.tropa = null;
    this.lista = []; // los animales a la vista
    this.estorbos = []; // los que están sobre la calzada (city.js frena por ellos)
    this.events = []; // { tipo: "aviso", especie, d } y { tipo: "voz", especie, x, z, susto }
    this.reloj = 0;
    this.mira = 0;
    this.cuenta = { tropas: 0, cruces: 0, corridos: 0, km: 0 };
    this.vistos = new WeakSet();
    // La primera, antes que las demás: que se conozcan temprano.
    this.falta = 2500 + 3500 * this.rnd();
  }
  rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  proxima() {
    // Entre la mitad y el doble: nunca dos seguidas, ni un viaje largo sin ver ninguna.
    const u = this.rnd();
    return this.cada * 1000 * (0.5 + 1.5 * u * u);
  }
  /** Al viajar o reaparecer: se va la tropa; la cuenta de la próxima sigue. */
  clear() {
    this.tropa = null;
    this.lista = [];
    this.estorbos = [];
    this.antes = null;
    this.view?.set(this.lista);
  }
  /**
   * Un cuadro, después de mover el auto propio `me` ({ x, z, h, vx, vz }). graph: el de city.js; cars: los del tránsito;
   * bocina: si está apretada; forma: la planta del auto ({ A, W, rr }, collide.js).
   */
  tick(dt, world, me, { graph, cars = [], bocina = false, forma = FORMA } = {}) {
    if (!(dt > 0) || !world || !me || !Number.isFinite(me.x + me.z)) return;
    this.reloj += dt;
    const from = this.antes || { x: me.x, z: me.z },
      moved = Math.hypot(me.x - from.x, me.z - from.z);
    this.antes = { x: me.x, z: me.z };
    // Un salto (viaje, reaparición) no es andar.
    if (moved > 30 + 120 * dt) return this.clear();
    if (graph && this.reloj >= this.mira) {
      this.mira = this.reloj + 0.5;
      this.rural = !!me && (sobre(graph, me)?.e.rural ?? false);
      if (this.rural && !this.tropa) this.carteles(world, me);
      if (this.tropa) this.despedir(me);
      else if (this.falta <= 0 && this.rural) this.traer(world, graph, me);
    }
    if (this.rural && (me.lift || 0) < 1) {
      this.falta -= moved;
      this.cuenta.km += moved / 1000;
    }
    const g = this.tropa;
    if (!g) return;
    const d = Math.hypot(me.x - g.x, me.z - g.z);
    if (d < 260 || this.reloj >= (g.paso ?? 0)) {
      // Lejos alcanza con diez pasos por segundo.
      const h = d < 260 ? dt : this.reloj - (g.ultimo ?? this.reloj - dt);
      g.paso = this.reloj + 0.1;
      g.ultimo = this.reloj;
      this.mover(h, world, me, from, cars, bocina, forma, d);
      this.view?.set(this.lista, me);
    }
    this.avisar(me, d);
  }

  /** Pasado un cartel de animales sueltos, la mitad de las veces hay. */
  carteles(world, me) {
    for (const t of world.tiles?.values?.() || [])
      for (const s of t.costados || []) {
        if (s.costado !== "aviso" || Math.hypot(s.x - me.x, s.z - me.z) > 45 || Math.cos(s.dir - me.h) < 0.7 || this.vistos.has(s)) continue;
        this.vistos.add(s);
        if (this.falta < this.cada * 1000 && this.rnd() < 0.5) this.falta = 0;
      }
  }
  despedir(me) {
    const g = this.tropa,
      d = Math.hypot(me.x - g.x, me.z - g.z),
      hacia = (g.x - me.x) * me.vx + (g.z - me.z) * me.vz;
    if (d > 900 || (d > 330 && hacia < 0 && g.cerca)) {
      this.clear();
      this.falta = Math.max(this.falta, this.proxima() * seguido(this.region));
    }
  }
  /** Arma una tropa a medio kilómetro por la ruta. Si ahí no va (casas, puente, tesela sin cargar), prueba más adelante. */
  traer(world, graph, me) {
    const at = adelante(graph, me, LEJOS[0] + (LEJOS[1] - LEJOS[0]) * this.rnd());
    if (!at || Math.hypot(at.x - me.x, at.z - me.z) < 380 || !world.tile(at.x, at.z)) return;
    const tile = world.tile(at.x, at.z),
      bioma = tile.biome?.id || (world.ll ? biomeOf(biome(...world.ll(at.x, at.z), world.height(at.x, at.z))).id : "pampa"),
      ll = world.ll?.(at.x, at.z),
      region = zona(bioma, ll ? ll[0] : null, world.height?.(at.x, at.z) || 0),
      tipo = especie(region, this.rnd()),
      E = ESPECIES[tipo],
      n = Math.round(E.tropa[0] + (E.tropa[1] - E.tropa[0]) * this.rnd()),
      cruza = this.rnd() < E.cruza,
      lado = this.rnd() < 0.5 ? 1 : -1, // 1: a la derecha del que va
      hw = at.e.w / 2,
      // Entre la banquina y el alambrado (roadside.js): los de la calle de tierra y las de mano única tienen menos lugar.
      hasta = Math.max(hw + 3.5, Math.min(hw + 9, (FENCE[at.e.kind] ?? 11) - 1.6)),
      nx = -at.uz,
      nz = at.ux;
    // En una autovía cruzar es meterse en el cantero: ahí sólo pastan, del lado de afuera.
    const mano = at.e.oneway ? 1 : lado;
    const solidos = world.obstacles?.(at.x, at.z, 40) || [];
    const lista = [];
    for (let k = 0; k < n; k++)
      for (let tries = 0; tries < 8; tries++) {
        const a = (this.rnd() - 0.5) * (8 + 3 * n),
          o = mano * (hw + 1.9 + (hasta - hw - 1.9) * this.rnd()),
          x = at.x + at.ux * a + nx * o,
          z = at.z + at.uz * a + nz * o;
        if (lista.some((q) => Math.hypot(q.x - x, q.z - z) < E.L + 0.5) || solidos.some((s) => dist(x, z, s) < s[4] + E.L / 2 + 0.3)) continue;
        lista.push({
          especie: tipo, x, z, y: 0, h: this.rnd() * 2 * Math.PI, vx: 0, vz: 0, v: 0,
          half: E.L / 2 - E.W / 2, wid: E.W / 2, len: E.L, state: "animal", stuck: 0, lift: 0, id: -1 - k,
          talla: (0.9 + 0.2 * this.rnd()) * (E.escala || 1), pelo: E.pelos[Math.floor(this.rnd() * E.pelos.length)], manto: this.manto(E), echa: !cruza && this.rnd() < E.echa,
          fase: this.rnd() * 6, gusto: this.rnd(), trote: 0, cabeza: 1, salto: 0, susto: 0, lado: 0,
          demora: 0.3 + 3.2 * this.rnd(), hace: 0, piso: 1, off: o,
        });
        lista.at(-1).echado = lista.at(-1).echa ? 1 : 0;
        break;
      }
    if (!lista.length) return;
    this.lista = lista;
    this.tropa = { especie: tipo, x: at.x, z: at.z, ux: at.ux, uz: at.uz, hw, hasta, mano, cruza: cruza && !at.e.oneway, empezo: 0, cerca: false, avisado: false, solidos, solidosT: this.reloj + 1.5 };
    this.cuenta.tropas++;
    this.falta = this.proxima() * seguido(region);
    this.region = region;
  }
  manto(E) {
    const u = this.rnd();
    return u < E.mantos[0] ? 1 : u < E.mantos[0] + E.mantos[1] ? 2 : 0;
  }
  /** El aviso, con lugar para frenar tranquilo: 3,5 s de reacción más una frenada a medio pedal. */
  avisar(me, d) {
    const g = this.tropa,
      v = Math.hypot(me.vx, me.vz),
      hacia = ((g.x - me.x) * me.vx + (g.z - me.z) * me.vz) / (d * v || 1);
    if (d < 60) g.cerca = true;
    if (g.avisado || v < 6 || hacia < 0.5 || d > clamp(3.5 * v + (v * v) / 8, 120, 460)) return;
    g.avisado = true;
    this.events.push({ tipo: "aviso", especie: g.especie, d });
  }

  mover(dt, world, me, from, cars, bocina, forma, d) {
    const g = this.tropa,
      E = ESPECIES[g.especie];
    // Los autos que importan: el propio y los del tránsito cerca de la tropa.
    const autos = [{ x: me.x, z: me.z, h: me.h, vx: me.vx, vz: me.vz, forma, x0: from.x, z0: from.z, propio: true }];
    for (const c of cars) {
      if (Math.abs(c.x - g.x) > 190 || Math.abs(c.z - g.z) > 190 || (c.lift || 0) > 2) continue;
      autos.push({ x: c.x, z: c.z, h: c.h, vx: c.vx, vz: c.vz, forma: c.shape || FORMA, x0: c.x - c.vx * dt, z0: c.z - c.vz * dt });
      if (c.tr) autos.push({ x: c.tr.x, z: c.tr.z, h: c.tr.h, vx: c.vx, vz: c.vz, forma: c.trShape || FORMA, x0: c.tr.x - c.vx * dt, z0: c.tr.z - c.vz * dt });
    }
    for (const a of autos) {
      a.v = Math.hypot(a.vx, a.vz);
      a.ux = a.v > 0.3 ? a.vx / a.v : Math.sin(a.h);
      a.uz = a.v > 0.3 ? a.vz / a.v : -Math.cos(a.h);
    }
    const yo = autos[0],
      ttc = d / Math.max(yo.v, 1),
      viene = (g.x - me.x) * me.vx + (g.z - me.z) * me.vz > 0;
    if (this.reloj > g.solidosT && d < 200) {
      g.solidosT = this.reloj + 1.5;
      g.solidos = world.obstacles?.(g.x, g.z, 40) || [];
    }
    // Arrancan a cruzar cuando el auto está a 5-11 s, así se los ve en el medio con lugar para frenar.
    if (g.cruza && !g.empezo && viene && (ttc < 11 || d < 110) && ttc > 5 && d > 45 && !autos.some((a) => !a.propio && a.v > 3)) {
      g.empezo = this.reloj;
      this.cuenta.cruces++;
    }
    if (bocina && d < 85 && !g.espantados) {
      g.espantados = true;
      for (const a of this.lista) a.susto = 2.2 + this.rnd();
      this.events.push({ tipo: "voz", especie: g.especie, x: g.x, z: g.z, susto: true });
    }
    if (!bocina) g.espantados = false;
    if (d < 70 && !g.voz) {
      g.voz = true;
      this.events.push({ tipo: "voz", especie: g.especie, x: g.x, z: g.z, susto: false });
    }
    // Pasos cortos: que el auto no salte por encima de un animal entre un cuadro y otro.
    let largo = 0;
    for (const a of autos) largo = Math.max(largo, Math.hypot(a.x - a.x0, a.z - a.z0));
    const n = clamp(Math.max(Math.ceil(dt * 30 - 1e-6), Math.ceil(largo / 1.2)), 1, 60),
      h = dt / n;
    for (let s = 1; s <= n; s++) {
      const k = s / n;
      for (const a of autos) {
        a.px = a.x0 + (a.x - a.x0) * k;
        a.pz = a.z0 + (a.z - a.z0) * k;
      }
      for (const a of this.lista) this.animal(a, h, g, E, autos);
    }
    this.estorbos.length = 0;
    for (const a of this.lista) {
      a.v = Math.hypot(a.vx, a.vz);
      // Sobre el asfalto van a la altura de la calle; afuera, a la del suelo que se ve (tile.drawn: la malla del relieve, que
      // en la cuneta se aparta hasta 30 cm de height) o, si no está, 16 cm debajo de height.
      if (d < 420 || !a.apoyado) {
        a.apoyado = true; // la primera vez, a cualquier distancia: quedaban enterrados (o en el aire) hasta los 420 m
        const fuera = clamp((Math.abs(a.off) - g.hw) / 1.2, 0, 1),
          y = world.height?.(a.x, a.z) || 0,
          suelo = world.tile?.(a.x, a.z)?.drawn?.(a.x, a.z);
        a.y = y + ((Number.isFinite(suelo) ? suelo : y - 0.16) - y) * fuera;
      }
      if (Math.abs(a.off) < g.hw + 0.6) this.estorbos.push(a);
    }
  }

  /** Un paso de un animal. */
  animal(a, dt, g, E, autos) {
    const nx = -g.uz,
      nz = g.ux;
    // De costado respecto del eje de la ruta (+ a la derecha) y a lo largo.
    a.off = (a.x - g.x) * nx + (a.z - g.z) * nz;
    let wx = 0,
      wz = 0,
      acc = 2.5,
      alerta = false;
    a.hace -= dt;
    a.susto = Math.max(0, a.susto - dt);
    const huida = this.huir(a, g, autos, E);
    if (huida) {
      wx = huida.x;
      wz = huida.z;
      acc = huida.apuro ? 60 : 14;
      alerta = true;
    } else if (a.susto > 0) {
      // Bocina: fuera de la ruta por el lado más cercano (el que ya va cruzando, sigue).
      const s = Math.sign(Math.abs(a.off) < 1 ? a.vx * nx + a.vz * nz || a.off : a.off) || 1;
      if (Math.abs(a.off) < g.hw + 8) [wx, wz] = [nx * s * E.corre * 0.7, nz * s * E.corre * 0.7];
      acc = 9;
      alerta = true;
    } else if (g.empezo && !a.cruzo) {
      const meta = -g.mano * (g.hw + 2.5 + (g.hasta - g.hw - 2.5) * a.gusto);
      if (this.reloj - g.empezo > a.demora) {
        // Al que todavía no pisó el asfalto y tiene un auto encima, le toca esperar.
        const auto = autos.some((q) => q.v > 2 && (g.x - q.px) * q.ux + (g.z - q.pz) * q.uz > 0 && Math.hypot(a.x - q.px, a.z - q.pz) < q.v * (T + 1.2));
        const afuera = Math.abs(a.off) > g.hw + 0.3 && Math.sign(a.off) === g.mano;
        if (Math.abs(a.off - meta) < 0.6) a.cruzo = true;
        else if (!(auto && afuera)) {
          const s = Math.sign(meta - a.off);
          // Un poco en diagonal, cada uno por su lado.
          wx = (nx * s + g.ux * 0.18 * Math.sin(a.gusto * 30)) * E.paso * 1.15;
          wz = (nz * s + g.uz * 0.18 * Math.sin(a.gusto * 30)) * E.paso * 1.15;
        }
        alerta = true;
      }
    } else if (Math.abs(a.off) < g.hw + 1.4) {
      // Quedó sobre la ruta (corrió, o cruzó a medias): sigue hasta la banquina, sin apuro.
      const s = Math.sign(a.off) || g.mano;
      wx = nx * s * E.paso * 1.2;
      wz = nz * s * E.paso * 1.2;
    } else if (a.hace < -4 - 6 * a.gusto) {
      // Pastando: cada tanto, unos pasos.
      a.hace = 1 + this.rnd() * 1.5;
      a.rumbo = this.rnd() * 2 * Math.PI;
    } else if (a.hace > 0) {
      const o = Math.sin(a.rumbo) * nx - Math.cos(a.rumbo) * nz,
        // Nunca hacia la calzada ni contra el alambrado.
        s = Math.abs(a.off) < g.hw + 3 && o * a.off < 0 ? -1 : Math.abs(a.off) > g.hasta && o * a.off > 0 ? -1 : 1;
      wx = Math.sin(a.rumbo) * E.paso * 0.5 * s;
      wz = -Math.cos(a.rumbo) * E.paso * 0.5 * s;
    }
    // Los echados se levantan en medio segundo cuando algo viene, y recién ahí corren.
    if (a.echa || a.echado) {
      if (alerta) a.echa = false;
      a.echado = clamp((a.echado || 0) + (a.echa ? dt / 1.5 : -dt / (huida ? 0.45 : 0.9)), 0, 1);
      if (a.echado > 0.4) wx = wz = 0;
    }
    const dx = wx - a.vx,
      dz = wz - a.vz,
      l = Math.hypot(dx, dz),
      f = l > acc * dt ? (acc * dt) / l : 1;
    a.vx += dx * f;
    a.vz += dz * f;
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    // Casas, árboles y postes: los rodea. El alambrado lo salta (si no, quedaba encerrado contra el auto).
    a.salto = Math.max(0, a.salto - dt);
    for (const s of g.solidos) {
      const q = dist(a.x, a.z, s, P);
      if (s[4] === 0.06) {
        if (q < 0.7 && a.vx * a.vx + a.vz * a.vz > 9 && !a.salto) a.salto = 0.5;
        continue;
      }
      const gap = s[4] + a.wid + 0.1 - q;
      if (gap > 0 && q > 1e-4) {
        a.x += ((a.x - P.x) / q) * gap;
        a.z += ((a.z - P.z) / q) * gap;
      }
    }
    // Entre ellos no se enciman.
    for (const o of this.lista) {
      if (o === a) continue;
      const ex = a.x - o.x,
        ez = a.z - o.z,
        q = Math.hypot(ex, ez),
        gap = E.L * 0.75 - q;
      if (gap > 0 && q > 1e-4) {
        const k = Math.min(gap, 1.2 * dt) / q;
        a.x += ex * k;
        a.z += ez * k;
      }
    }
    const v = Math.hypot(a.vx, a.vz);
    if (v > 0.15) {
      const to = Math.atan2(a.vx, -a.vz),
        turn = Math.atan2(Math.sin(to - a.h), Math.cos(to - a.h));
      a.h += clamp(turn, -(1.5 + v) * dt, (1.5 + v) * dt);
    }
    // Lo último y pase lo que pase: ningún auto lo toca.
    this.salvar(a, autos);
    // Para dibujarlo: el paso, cuánto trota y la cabeza (1: pastando; 0: mirando).
    a.fase += cadencia(a.especie, v, a.talla) * dt;
    a.trote += (abre(v, E.corre) - a.trote) * Math.min(1, dt * 10);
    a.reloj = this.reloj;
    const baja = alerta || v > 0.8 || autos.some((q) => Math.abs(q.px - a.x) + Math.abs(q.pz - a.z) < 70 && q.v > 4) ? 0 : 1;
    a.cabeza += (baja - a.cabeza) * Math.min(1, dt * 3);
  }

  /** Hacia dónde y a qué velocidad correr para dejar pasar a los autos: { x, z, apuro } o null si ninguno le pasa cerca. */
  huir(a, g, autos, E) {
    let primero = null,
      antes = T,
      peligro = false;
    const zonas = [];
    for (const q of autos) {
      const rx = a.x - q.px,
        rz = a.z - q.pz,
        largo = q.forma.A + E.L / 2;
      if (q.v < 0.7) {
        // Parado al lado: se aparta caminando.
        const d = Math.hypot(rx, rz);
        if (d < largo + 0.6 && d > 1e-3 && !primero) return { x: (rx / d) * E.paso, z: (rz / d) * E.paso };
        continue;
      }
      const along = rx * q.ux + rz * q.uz;
      if (along < -largo - 0.5) continue;
      const lat = -rx * q.uz + rz * q.ux,
        t = Math.max(0, along - largo) / q.v,
        // Lo que ocupa: el auto, el animal como venga cruzado y lo que puede doblar hasta llegar.
        ancho = q.forma.W + E.L / 2 + 0.7 + Math.min(1.8, 0.05 * Math.max(0, along)),
        // Por la ruta que dobla la recta del auto no pasa por el animal, pero el auto sí va a pasar.
        ruta = Math.abs(a.off) < g.hw + 0.9 && Math.hypot(rx, rz) < q.v * T && along > 0;
      if (t > T && !ruta) continue;
      zonas.push({ lat, ancho, q });
      // El arisco se aleja aunque no le pase cerca.
      if (Math.abs(lat) < ancho + (along < E.arisco * 1.5 ? 0.2 * E.arisco : 0) || ruta) peligro = true;
      else continue;
      if (!primero || t < antes) {
        [primero, antes] = [q, Math.min(t, T)];
        q.lat = lat;
      }
    }
    if (!peligro) {
      a.lado = 0;
      return null;
    }
    // De costado al que llega primero; el lugar libre más cercano a cada lado (fuera del camino de todos y de la calzada).
    const nx = -primero.uz,
      nz = primero.ux,
      paralelo = nx * -g.uz + nz * g.ux; // cuánto coincide con el costado de la ruta
    const libre = (s) => {
      let p = 0;
      for (let k = 0; k < 6; k++) {
        const was = p;
        for (const { lat, ancho, q } of zonas) {
          // Dónde queda el camino de ese auto, medido desde el animal sobre este costado.
          const c = -lat * (nx * -q.uz + nz * q.ux);
          if (Math.abs(p * s - c) < ancho - 1e-6) p = Math.max(p, s * c + ancho);
        }
        const off = a.off + p * s * paralelo;
        if (Math.abs(paralelo) > 0.6 && Math.abs(off) < g.hw + 1.2) p = Math.max(p, (g.hw + 1.2 - Math.sign(s * paralelo) * a.off) / Math.abs(paralelo));
        if (p === was) break;
      }
      return p;
    };
    const der = libre(1),
      izq = libre(-1),
      // Ya afuera de todos (el arisco), más afuera todavía; si no, al lado que queda más cerca, sin arrepentirse.
      s = Math.min(der, izq) < 0.05 ? (der < izq ? 1 : izq < der ? -1 : Math.sign(primero.lat) || 1) : der - (a.lado > 0 ? 1.5 : 0) < izq - (a.lado < 0 ? 1.5 : 0) ? 1 : -1,
      metros = s > 0 ? der : izq,
      hace = metros / Math.max(0.12, antes);
    a.lado = s;
    a.hx = nx * s;
    a.hz = nz * s;
    const v = clamp(hace * 1.5, E.corre * 0.55, E.corre * 1.5);
    return { x: nx * s * v, z: nz * s * v, apuro: hace > E.corre };
  }

  /** La garantía: si un auto lo tocaría en este paso, queda al costado, con 25 cm de aire. */
  salvar(a, autos) {
    for (let pass = 0; pass < 6; pass++) {
      let any = false;
      for (const q of autos) {
        if (Math.abs(q.px - a.x) + Math.abs(q.pz - a.z) > 18) continue;
        const sh = Math.sin(a.h) * a.half,
          ch = -Math.cos(a.h) * a.half,
          at = { x: q.px, z: q.pz, h: q.h },
          c = contact(at, [a.x - sh, a.z - ch, a.x + sh, a.z + ch, a.wid + 0.25], q.forma);
        if (!c) continue;
        any = true;
        // Hacia el costado del auto (no por delante: lo llevaría puesto), y en la segunda vuelta por donde salga.
        const rx = Math.cos(q.h),
          rz = Math.sin(q.h),
          lat = (a.x - q.px) * rx + (a.z - q.pz) * rz;
        if (pass < 3) {
          const s = Math.sign(a.lado && Math.abs(lat) < 0.8 ? a.hx * rx + a.hz * rz : lat) || 1,
            falta = q.forma.W + a.wid + a.half * Math.abs(Math.sin(a.h - q.h)) + 0.27 - s * lat;
          a.x += rx * s * falta;
          a.z += rz * s * falta;
        } else {
          a.x -= c.nx * (c.depth + 0.02);
          a.z -= c.nz * (c.depth + 0.02);
        }
        if (pass === 0) this.cuenta.corridos++;
      }
      if (!any) return;
    }
  }
}
const P = { x: 0, z: 0 };
// Distancia de (x, z) al eje de una cápsula; en `out`, el punto más cercano.
function dist(x, z, [a, b, c, d], out = P) {
  const vx = c - a,
    vz = d - b,
    t = clamp(((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz || 1), 0, 1);
  out.x = a + vx * t;
  out.z = b + vz * t;
  return Math.hypot(x - out.x, z - out.z);
}

// ---------------------------------------------------------------------------------------------
// Voces: un balido o un mugido es una nota que sube y baja con dos resonancias de la garganta. [Hz de la voz, s, cuánto
// baja al final, resonancia grave, aguda, temblor (Hz), cuántas]. Con WebAudio directo (sound.js las manda al volumen general).
export const VOCES = {
  vaca: [105, 1.5, 0.75, 420, 1050, 0, 1],
  caballo: [620, 1.1, 0.5, 950, 2300, 11, 1],
  oveja: [330, 0.75, 0.9, 800, 1900, 9, 1],
  llama: [260, 0.8, 1.15, 600, 1400, 0, 1],
  guanaco: [480, 0.5, 1.3, 1100, 2400, 14, 2], // el relincho del que avisa
  vicuna: [560, 0.45, 1.3, 1300, 2700, 15, 2],
  cabra: [410, 0.7, 0.92, 950, 2300, 12, 1],
  nandu: [85, 0.7, 0.9, 260, 600, 0, 1],
  perro: [340, 0.16, 0.6, 850, 1700, 0, 3],
};
/** Una voz en `ctx` hacia `dest`. gan: 0 a 1 según la distancia; pan: -1 a 1. */
export function vozAnimal(ctx, dest, { especie: e, gan = 0.3, pan = 0, tono = 1 }) {
  const V = VOCES[e];
  if (!V) return;
  const [f, dur, cae, g1, g2, tiembla, veces] = V;
  let t = ctx.currentTime + 0.02;
  for (let k = 0; k < veces; k++, t += dur * 2.1) {
    const o = ctx.createOscillator(),
      sal = ctx.createGain(),
      lado = ctx.createStereoPanner();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f * tono * 0.86, t);
    o.frequency.linearRampToValueAtTime(f * tono, t + dur * 0.25);
    o.frequency.linearRampToValueAtTime(f * tono * cae, t + dur);
    for (const [hz, q, nivel] of [[g1, 3, 1], [g2, 5, 0.45]]) {
      const b = ctx.createBiquadFilter(),
        n = ctx.createGain();
      b.type = "bandpass";
      b.frequency.value = hz;
      b.Q.value = q;
      n.gain.value = nivel;
      o.connect(b).connect(n).connect(sal);
    }
    sal.gain.setValueAtTime(0.0001, t);
    sal.gain.linearRampToValueAtTime(gan, t + dur * 0.15);
    sal.gain.setValueAtTime(gan, t + dur * 0.6);
    sal.gain.linearRampToValueAtTime(0.0001, t + dur);
    if (tiembla) {
      const m = ctx.createOscillator(),
        n = ctx.createGain();
      m.frequency.value = tiembla;
      n.gain.value = f * 0.09;
      m.connect(n).connect(o.frequency);
      m.start(t);
      m.stop(t + dur);
    }
    lado.pan.value = clamp(pan, -1, 1);
    sal.connect(lado).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
