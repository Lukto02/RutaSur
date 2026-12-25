// Picadas del modo libre: un rival preparado se te pone al lado en el semáforo (o en la ruta), se lo acepta acelerando en
// vacío o con la bocina, y se larga con el verde. Quiénes son, el respeto que se juega y el historial, en ambiente.js; acá,
// además de la picada, los tiempos y tu mejor marca por auto.
//
// El rival es un auto más de city.js y lo sigue manejando city.js: por eso frena atrás de otro, ve los semáforos y no
// atropella a nadie. Acá sólo se le cambia cuánto puede acelerar en cada instante (lo que da su ficha de tune.js: motor,
// caja, agarre), por dónde sigue (derecho) y cuándo larga. Nada depende del navegador ni de three.js (picadas.test.js).
//
// En main.js: tick() una vez por cuadro después de city.tick; pedales() antes de los pasos del auto propio y enVacio()
// después; `estampidos` son los petardeos del rival, para la llamarada y el sonido.
import { SEDAN, clamp, closest, specFor, torque } from "../fisica/physics.js";
import { CYCLE, signalState } from "../calles/signals.js";
import { tuned } from "../taller/tune.js";
import { Exhaust } from "../sonido/escape.js";
import { deckAt } from "../calles/rasante.js";
import { Ambiente, RIVALES } from "./ambiente.js";
import { suma } from "../vehiculos/garaje.js";

const G = 9.81,
  KMH100 = 100 / 3.6;
export const META = 400, // lo que se corre si la calle da (m)
  CORTA = 100, // menos que esto no es una picada
  LANZADA = 800, // en la ruta, ya andando
  FRENADA = 6; // con cuánto se cuenta para frenar después de la meta (m/s²)

const NOMBRES = { gol: "Gol", p208: "208", ka: "Ka", corolla: "Corolla", r12: "Renault 12", p504: "504", hilux: "Hilux", furgon: "furgón" };
suma(NOMBRES, "corto");
const DE_TIPO = { hatch: "gol", sedan: "corolla", old: "r12" };
// Los armados de los rivales, del más tranquilo al más bravo. Todos tienen escape abierto.
export const ARMADOS = [
  { motor: 1, escape: 2, altura: -30 },
  { motor: 1, escape: 2, gomas: 1, peso: 1, altura: -40, caja: 0.2 },
  { motor: 2, escape: 2, altura: -30 },
  { motor: 2, escape: 2, gomas: 1, peso: 1, tc: 1, altura: -40 },
  { motor: 2, escape: 2, gomas: 2, peso: 2, tc: 1, altura: -40, caja: 0.2 },
  { motor: 3, escape: 2, gomas: 1, peso: 1, altura: -40 },
  { motor: 3, escape: 2, gomas: 2, peso: 2, tc: 1, altura: -30 },
  { motor: 3, escape: 2, gomas: 2, peso: 3, traccion: 3, tc: 1, altura: -20, caja: 0.3 },
];

export const nombreDe = (modelo) => NOMBRES[modelo] || "auto";
const mayus = (s) => s[0].toUpperCase() + s.slice(1),
  al = (nombre) => ("a " + nombre).replace(/^a el /, "al "),
  lista = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l.at(-1) : l[0] || "");
const segundos = (t, d = 2) => t.toFixed(d).replace(".", ",") + " s";
const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));

// ---------- El auto en línea recta ----------
/**
 * Un paso en línea recta de la ficha C (physics.js, tune.js) a fondo: devuelve la aceleración (m/s²) y deja en
 * st = { gear, shift, rpm } la marcha, lo que falta del cambio y las vueltas. Lo mismo que rigid.js sin las curvas:
 * embrague que patina al salir, cambios de 0,28 s, agarre con el peso que se va atrás, lo que gira y el aire.
 * gas: 0 a 1; agarre: 1 en seco.
 */
export function empuje(C, st, v, dt, gas = 1, agarre = 1) {
  const L = C.a + C.b,
    ratio = C.gears[st.gear - 1] * C.final,
    rueda = (v / C.r) * ratio * (30 / Math.PI),
    sale = st.gear === 1 && rueda < C.launch - 1000;
  st.rpm = sale ? Math.max(rueda, C.idle + gas * (C.launch - C.idle)) : Math.max(rueda, C.idle);
  let par = st.rpm > C.cut ? 0 : gas * torque(st.rpm, C);
  if (st.shift > 0) {
    st.shift -= dt;
    par = 0;
  } else if (st.gear < C.gears.length && rueda > C.up) {
    st.gear++;
    st.shift = 0.28 + (st.tarde || 0);
    st.tarde = 0;
  } else if (st.gear > 1 && rueda < C.down && (rueda * C.gears[st.gear - 2]) / C.gears[st.gear - 1] < C.up - 300) st.gear--;
  let F = (par * ratio * C.eff) / C.r;
  // Cada eje hasta lo que agarra, con la carga que se pasa atrás al acelerar.
  const mu = C.mu * agarre * 0.97,
    pasa = (C.m * (st.a || 0) * C.hcg) / L,
    delante = mu * Math.max(0, (C.m * G * C.b) / L - pasa),
    atras = mu * ((C.m * G * C.a) / L + pasa);
  // Diferencial y ruedas que patinan: a fondo sin control de tracción se pierde un poco más.
  const cuida = C.tc ? 0.95 : 0.9;
  F = Math.min(F * C.front, delante * cuida) + Math.min(F * (1 - C.front), atras * cuida);
  const gira = sale || st.shift > 0 ? 0 : C.ie * (ratio / C.r) ** 2 * C.eff,
    a = (F - 0.6 * C.cda * v * v - C.crr * C.m * G) / (C.m + (4 * C.iw) / (C.r * C.r) + gira);
  // El peso tarda un momento en irse atrás.
  st.a = (st.a || 0) + (a - (st.a || 0)) * Math.min(1, dt * 10);
  return a;
}

const tablas = new WeakMap(),
  ARMADAS = new Map(); // modelo → sus fichas, una por armado: con sus tiempos ya sacados (corrida)
/** Los tiempos de una ficha desde v0 (m/s): t[d] y v[d] al recorrer d metros, y cuánto tarda a 100 (null si no llega). */
export function corrida(C, v0 = 0, agarre = 1, D = 1100) {
  const clave = Math.round(v0) + ":" + agarre.toFixed(2) + ":" + D;
  let de = tablas.get(C);
  if (!de) tablas.set(C, (de = new Map()));
  if (de.has(clave)) return de.get(clave);
  const st = { gear: 1, shift: 0, rpm: C.idle },
    t = [0],
    vel = [v0],
    h = 1 / 60;
  while (st.gear < C.gears.length && (v0 / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI) > C.up * 0.95) st.gear++;
  let v = v0,
    x = 0,
    s = 0,
    t100 = v0 > 1 ? null : undefined;
  while (t.length <= D && s < 90) {
    v = Math.max(0.05, v + empuje(C, st, v, h, 1, agarre) * h);
    x += v * h;
    s += h;
    if (t100 === undefined && v >= KMH100) t100 = s;
    while (x >= t.length && t.length <= D) {
      t.push(s - (x - t.length) / v);
      vel.push(v);
    }
  }
  while (t.length <= D) {
    t.push(t.at(-1) + 1 / v);
    vel.push(v);
  }
  const r = { t, v: vel, t100: t100 ?? null, t400: t[400] ?? null };
  de.set(clave, r);
  return r;
}

// ---------- La calle ----------
const puede = (e, dir) => !e.oneway || e.oneway === dir;
const punta = (e, dir) => (dir > 0 ? e.b : e.a);
// Del eje al centro del carril (0: el de la derecha), como city.js.
const corrido = (e, carril) => e.w / 2 - (carril + 0.5) * (e.oneway ? e.w : e.w / 2) / e.lanes;
const punto = (e, dir, t, off) => {
  const fx = e.ux * dir,
    fz = e.uz * dir;
  return { x: (dir > 0 ? e.ax : e.bx) + fx * t - fz * off, z: (dir > 0 ? e.az : e.bz) + fz * t + fx * off, fx, fz };
};

/** En qué calle, sentido y carril está algo que mira a h: { e, dir, t, side (a la derecha del eje), carril } o null. */
export function ubicar(graph, x, z, h, lift = 0) {
  const fx = Math.sin(h),
    fz = -Math.cos(h);
  let mejor = null;
  for (const e of graph.near(x, z, 14)) {
    if (e.dead || e.narrow || (lift > 2.5 && !e.high)) continue;
    // La que pasa por arriba o por abajo no es.
    if (e.high && e.seg?.lengthM && Math.abs((deckAt(e.seg, x, z) || 0) - lift) > 2.5) continue;
    const cos = fx * e.ux + fz * e.uz;
    if (Math.abs(cos) < 0.85) continue;
    const dir = cos > 0 ? 1 : -1,
      a = (x - e.ax) * e.ux + (z - e.az) * e.uz,
      side = (-(x - e.ax) * e.uz + (z - e.az) * e.ux) * dir;
    if (a < -1 || a > e.len + 1 || Math.abs(side) > e.w / 2 + 1) continue;
    // Las dos calzadas de una avenida: la que va para donde uno mira.
    const d = Math.abs(side) + (puede(e, dir) ? 0 : 20);
    if (!mejor || d < mejor.d) mejor = { e, dir, t: dir > 0 ? a : e.len - a, side, d };
  }
  if (!mejor) return null;
  const { e, side } = mejor;
  mejor.carril = clamp(Math.floor((e.w / 2 - side) / ((e.oneway ? e.w : e.w / 2) / e.lanes)), 0, e.lanes - 1);
  mejor.contramano = !puede(e, mejor.dir) || (!e.oneway && side < 0);
  return mejor;
}

function sigue(e, dir, atras = false) {
  const n = punta(e, atras ? -dir : dir);
  let mejor = null,
    cos = 0.9;
  for (const o of n.edges) {
    if (o === e || o.dead || o.narrow) continue;
    const d = (o.a === n ? 1 : -1) * (atras ? -1 : 1),
      c = (o.ux * e.ux + o.uz * e.uz) * d * dir;
    if (c > cos && puede(o, d)) [cos, mejor] = [c, { e: o, dir: d }];
  }
  return mejor;
}

/**
 * La calle derecho desde el comienzo de (e, dir): { tramos: [{ e, dir, s }], largo, trabas }. Las trabas son lo que
 * obliga a levantar, con su distancia: semáforos (luz), cruces donde se cede, lomos, curvas (k: 1/radio), donde queda un
 * solo carril y el final (o el borde de lo cargado).
 */
export function recta(e, dir, largo, { world = null, carriles = 2 } = {}) {
  const tramos = [],
    trabas = [],
    vistos = new Set();
  let s = 0,
    q = { e, dir };
  for (;;) {
    ({ e, dir } = q);
    tramos.push({ e, dir, s });
    vistos.add(e);
    const n = punta(e, dir),
      fin = s + e.len;
    if (world?.bump)
      for (let t = 2; t < e.len; t += 4) {
        const m = punto(e, dir, t, e.oneway ? 0 : e.w / 4);
        if (world.bump(m.x, m.z)?.frena) trabas.push({ s: s + t - 3, tipo: "lomo" });
      }
    const luz = e.lights?.[dir];
    if (luz) trabas.push({ s: fin - luz.back, tipo: "luz", luz });
    // La misma regla de city.js: sin semáforo, ante una calle igual o más grande que cruza se baja a 30.
    else if (n.edges.length >= 3 && !e.ring && n.edges.some((o) => o !== e && o.rank >= e.rank && Math.abs(o.ux * e.ux + o.uz * e.uz) < 0.8 && puede(o, o.a === n ? -1 : 1))) trabas.push({ s: fin - n.cross - 1.2, tipo: "cruce" });
    s = fin;
    if (s >= largo) break;
    const o = sigue(e, dir);
    if (!o || vistos.has(o.e)) {
      trabas.push({ s: s - 4, tipo: "fin" });
      break;
    }
    if (o.e.lanes < carriles) {
      trabas.push({ s: s - 4, tipo: "angosta" });
      break;
    }
    q = o;
  }
  // Curvas: cuánto cambia el rumbo en 40 m (de punta a punta de un tramo el dibujo tiene quiebres de un grado).
  const rumbo = (d) => {
    const r = tramos.findLast((r) => r.s <= d) || tramos[0];
    return Math.atan2(r.e.ux * r.dir, -r.e.uz * r.dir);
  };
  for (let d = 20; d < s - 20; d += 10) {
    const k = Math.abs(wrap(rumbo(d + 20) - rumbo(d - 20))) / 40;
    if (k > 0.002) trabas.push({ s: d - 15, tipo: "curva", k });
  }
  trabas.sort((a, b) => a.s - b.s);
  return { tramos, largo: s, trabas };
}

/** Dónde va (x, z) a lo largo de la recta: { s, side (a la derecha del eje), e } o null si no está cerca. */
export function sobre(via, x, z) {
  let mejor = null;
  for (const r of via.tramos) {
    const fx = r.e.ux * r.dir,
      fz = r.e.uz * r.dir,
      dx = x - (r.dir > 0 ? r.e.ax : r.e.bx),
      dz = z - (r.dir > 0 ? r.e.az : r.e.bz),
      a = dx * fx + dz * fz,
      t = clamp(a, r === via.tramos[0] ? -60 : 0, r === via.tramos.at(-1) ? r.e.len + 60 : r.e.len),
      side = -dx * fz + dz * fx,
      d = Math.hypot(a - t, side);
    if (!mejor || d < mejor.d) mejor = { s: r.s + t, side, d, e: r.e, dir: r.dir };
  }
  return mejor;
}

/**
 * Hasta dónde se corre: { D, corta (la traba que manda, o null si alcanza para `max`) }. Los semáforos son fijos (36 s,
 * signals.js), así que al largar ya se sabe cuáles van a estar en verde cuando lleguen: el primero que no, corta la
 * picada antes, con lugar para frenar. a, b: las tablas (corrida) de los dos; linea: dónde largan; verde: el reloj
 * de los semáforos al largar.
 */
export function alcance(via, a, b, linea, verde, max = META) {
  let D = max,
    corta = null;
  const N = a.t.length - 1,
    en = (tabla, d) => tabla[clamp(Math.round(d), 0, N)];
  for (const q of via.trabas) {
    const d = q.s - linea;
    // Lo de la propia esquina no cuenta, salvo que la calle se termine ahí.
    if (d < 3 && q.tipo !== "fin" && q.tipo !== "angosta") continue;
    const rapido = Math.max(en(a.v, Math.min(d, D)), en(b.v, Math.min(d, D)));
    if (d > D + rapido * 0.8 + rapido ** 2 / (2 * FRENADA) + 8) continue;
    if (q.tipo === "luz") {
      const antes = Math.min(en(a.t, d), en(b.t, d)) - 0.3,
        despues = Math.max(en(a.t, d), en(b.t, d)) + 1.6;
      let abierto = true;
      for (let t = antes; abierto && t <= despues + 0.5; t += 0.5) abierto = signalState(verde + Math.min(t, despues), q.luz.sig.offset, q.luz.group) === 0;
      if (abierto) continue;
    }
    // Una curva deja pasar a la velocidad que aguanta (0,6 g).
    if (q.tipo === "curva" && Math.sqrt(6 / q.k) > rapido) continue;
    // Lo más lejos que se puede cortar y frenar antes, con 0,8 s para reaccionar.
    let m = Math.floor(Math.min(d, D));
    while (m > 0) {
      const v = Math.max(en(a.v, m), en(b.v, m));
      if (m + v * 0.8 + v ** 2 / (2 * FRENADA) + 5 <= d) break;
      m--;
    }
    if (m < D) [D, corta] = [m, q];
  }
  return { D: Math.floor(D / 10) * 10, corta };
}

// Cuánto falta para el verde de una luz (s; 0 si ya está).
export function faltaVerde(clock, luz) {
  if (signalState(clock, luz.sig.offset, luz.group) === 0) return 0;
  const p = (((clock + luz.sig.offset + luz.group * (CYCLE / 2)) % CYCLE) + CYCLE) % CYCLE;
  return CYCLE - p;
}

/** Qué tan picante está la calle: 1 de noche, 0,25 de día. */
export function noche(h = 14) {
  if (h >= 22 || h < 5) return 1;
  if (h >= 19) return 0.25 + (0.75 * (h - 19)) / 3;
  if (h < 6) return 1 - 0.75 * (h - 5);
  return 0.25;
}

// ---------- Las marcas ----------
/** Mide 0-100 y 400 m desde parado y a fondo, en una picada o solo, y guarda la mejor de cada modelo. */
export class Cronometro {
  constructor(storage) {
    this.storage = storage;
    this.listo = false;
    this.corre = null;
  }
  marcas(modelo) {
    try {
      const m = JSON.parse(this.storage?.getItem("picadas:" + modelo)) || {};
      return { c100: Number.isFinite(m.c100) ? m.c100 : null, m400: Number.isFinite(m.m400) ? m.m400 : null, v400: Number.isFinite(m.v400) ? m.v400 : null };
    } catch {
      return { c100: null, m400: null, v400: null };
    }
  }
  cortar() {
    this.listo = false;
    this.corre = null;
  }
  /** Devuelve lo que se completó en este cuadro: [{ que: "c100" | "m400", t, v, mejor }]. */
  tick(dt, p) {
    const v = Math.hypot(p.vx, p.vz),
      hechas = [];
    // El manejo de derrape no es el auto de verdad: no marca.
    if (p.drift || p.gear < 0) return this.cortar(), hechas;
    if (v < 0.3) {
      this.listo = true;
      this.corre = null;
      return hechas;
    }
    if (!this.corre) {
      if (!this.listo) return hechas;
      this.listo = false;
      this.corre = { t: 0, d: 0, v: 0, modelo: p.spec?.name || "auto" };
    }
    const c = this.corre;
    c.t += dt;
    c.d += ((v + c.v) / 2) * dt;
    if (c.t > 1 && ((p.throttle ?? 1) < 0.8 || (p.brake || 0) > 0.1)) return this.cortar(), hechas;
    const anota = (que, t, final) => {
      const m = this.marcas(c.modelo),
        mejor = m[que] === null || t < m[que] - 0.005;
      if (mejor) {
        m[que] = +t.toFixed(3);
        if (que === "m400") m.v400 = Math.round(final * 3.6);
        try {
          this.storage?.setItem("picadas:" + c.modelo, JSON.stringify(m));
        } catch {}
      }
      hechas.push({ que, t, v: final, mejor });
    };
    if (c.v < KMH100 && v >= KMH100) anota("c100", c.t - (dt * (v - KMH100)) / (v - c.v), v);
    c.v = v;
    if (c.d >= 400) {
      anota("m400", c.t - (c.d - 400) / v, v);
      this.corre = null;
    }
    return hechas;
  }
}

// ---------- El juego ----------
export class Picadas {
  constructor({ random = Math.random, storage = null } = {}) {
    this.r = random;
    this.crono = new Cronometro(storage);
    this.ambiente = new Ambiente(storage);
    this.escape = new Exhaust(random);
    this.estampidos = [];
    this.on = true;
    this.reset();
  }
  reset() {
    // nada → reto → acordada → carrera → fin; en la ruta, andando: nada → reto → cuenta → carrera → fin.
    this.fase = "nada";
    this.rival = null; // el auto de city.js, con `picada`: { spec, modelo, st, ... }
    this.via = null;
    this.t = 0;
    this.miro = 0;
    this.parada = "";
    this.rev = null; // vueltas del motor propio en vacío
    this.gas = 0;
    this.vacio = false;
    this.ids = null;
    this.antes = null;
    this.ruta = 0;
    this.visto = 0;
    this.panel = null;
  }
  get hud() {
    return this.panel;
  }
  marcas(modelo) {
    return this.crono.marcas(modelo);
  }

  /** Un cuadro, después de city.tick. ctx: { p, keys, world, city, police, hour, limit, say }; mojado: 0 a 1 (rain.js). */
  tick(dt, ctx) {
    if (!(dt > 0) || !ctx?.p || !ctx.city) return;
    const { p, city } = ctx;
    this.ctx = ctx;
    this.reloj = ctx.world?.clock ?? city.clock;
    this.agarre = 1 - 0.32 * clamp(ctx.mojado || 0, 0, 1);
    // Reapareció, viajó o cambió de auto.
    const a = this.antes;
    if (a && (a.p !== p || a.spec !== p.spec || Math.hypot(p.x - a.x, p.z - a.z) > 12 + 90 * dt)) {
      this.cortar();
      this.crono.cortar();
      this.ids = null;
    }
    this.antes = { p, spec: p.spec, x: p.x, z: p.z };
    this.motor(dt, ctx);
    this.marcar(this.crono.tick(dt, p), ctx);
    if (!this.on) {
      if (this.fase !== "nada" || this.rival) this.cortar();
      return;
    }
    if (this.rival && (!city.cars.includes(this.rival) || (this.fase === "nada" && Math.hypot(this.rival.x - p.x, this.rival.z - p.z) > (city.reach || 260) + 65))) this.perdido(ctx);
    this.t += dt;
    this[this.fase](dt, ctx);
    this.manejar(dt, ctx);
  }

  // Termina lo que haya sin decir nada: el rival vuelve a ser uno más.
  cortar() {
    if (this.rival) this.soltar(this.rival);
    this.fase = "nada";
    this.rival = this.via = this.panel = null;
    this.t = 0;
    this.visto = 0;
  }
  perdido(ctx) {
    if (this.fase === "carrera" || this.fase === "acordada" || this.fase === "cuenta") return this.termina("nula", "Se fue", "La picada no vale", ctx);
    // Con el resultado en pantalla, queda el cartel.
    if (this.fase === "fin") {
      this.soltar(this.rival);
      this.rival = null;
    } else this.cortar();
  }
  ir(fase) {
    this.fase = fase;
    this.t = 0;
  }

  // ---------- Acelerar en vacío ----------
  /** Con el rival al lado y parado: freno (Espacio o S) más W acelera sin que el auto se mueva. */
  quiere(p, k) {
    return this.vacio && !!k.KeyW && !!(k.Space || k.KeyS) && Math.hypot(p.vx, p.vz) < 0.8;
  }
  motor(dt, { p, keys = {} }) {
    const C = p.spec || SEDAN,
      c = this.rival;
    this.vacio = !!c && ["reto", "acordada"].includes(this.fase) && !this.lanzada;
    if (!this.vacio) return void (this.rev = null);
    this.rev ??= C.idle;
    this.gas = this.quiere(p, keys) ? (keys.gas ?? 1) || 1 : 0;
    this.rev += this.gas ? this.gas * (C.cut * 2.4 - this.rev) * dt * 1.5 : (C.idle - this.rev) * (1 - Math.exp(-dt / 0.42));
    // El corte: cae un poco y vuelve a subir.
    if (this.rev > C.cut) this.rev = C.cut - 150 - 250 * this.r();
  }
  /** Las teclas para la física. En vacío, el auto queda frenado; al soltar el freno sale con el motor ya arriba. */
  pedales(p, k) {
    // Con caja manual se acelera en vacío de verdad, con el embrague: acá no hay nada que simular.
    if (p.caja === "manual") return (this.pisado = false), k;
    if (this.quiere(p, k)) {
      this.pisado = true;
      p.throttle = 0;
      p.gear = 1;
      return { ...k, KeyW: false, KeyS: false, Space: true };
    }
    if (this.pisado) {
      this.pisado = false;
      if (k.KeyW) {
        p.gear = 1;
        p.throttle = 0.8;
      }
    }
    return k;
  }
  /** Después de los pasos del auto: las vueltas en vacío, para la aguja, el sonido y el escape. */
  enVacio(p) {
    if (this.rev === null || this.rev === undefined || (!this.pisado && this.rev < p.rpm + 100) || Math.hypot(p.vx, p.vz) > 0.8) return;
    p.rpm = this.rev;
    p.throttle = this.pisado ? this.gas : 0;
  }

  // ---------- El rival ----------
  // Viste de rival a un auto de city.js: ficha pareja con la del jugador, color y escape.
  preparar(c, ctx, R = this.quien(ctx, c.kind)) {
    const { city, p } = ctx;
    if (city.view) {
      // Su auto y su color, siempre los mismos: se lo reconoce de lejos.
      city.view.remove(c.slot);
      c.slot = city.view.add({ kind: c.kind, modelo: R.auto, color: R.color, taxi: false, cop: false, seed: 1 });
      if (!c.slot?.g) return false;
      if (c.slot.L) c.half = c.shape.A = (c.len = c.slot.L) / 2;
      if (c.slot.W) c.wid = c.shape.W = c.slot.W / 2;
    }
    c.taxi = false;
    const visto = /^transito m:(\w+)/.exec(c.slot?.g?.mesh?.name || "")?.[1],
      modelo = NOMBRES[visto] ? visto : R.auto;
    // Parejo con el tuyo, apenas más rápido en los papeles: en la calle pierde ~0,3 s entre la reacción y el tránsito.
    const tarda = (C) => corrida(C, 0, 1, 400).t400,
      mio = tarda(p.spec || SEDAN),
      busca = mio * (0.94 + 0.07 * this.r()),
      fichas = this.fichas(modelo, R);
    const spec = fichas.reduce((a, b) => (Math.abs(tarda(b) - busca) < Math.abs(tarda(a) - busca) ? b : a));
    c.m = spec.m;
    c.iz = spec.iz;
    c.picada = { spec, modelo, visto, id: R.id, R, nombre: R.nombre, auto: nombreDe(modelo), st: { gear: 1, shift: 0, rpm: spec.idle }, modo: "normal", P: c.P, pace: c.pace, cansado: 0, gas: 0, mano: R.mano[0] + (R.mano[1] - R.mano[0]) * this.r() };
    if (this.rival && this.rival !== c) this.soltar(this.rival); // el que había vuelve a ser uno más
    this.rival = c;
    return true;
  }
  /** Las fichas que puede tener su auto: su modelo con los armados que usa. */
  fichas(modelo, R) {
    const base = specFor(modelo) === SEDAN ? "gol" : modelo;
    if (!ARMADAS.has(base)) ARMADAS.set(base, ARMADOS.map((t) => tuned(base, t)));
    return ARMADAS.get(base).slice(R.armado[0], R.armado[1] + 1);
  }
  // Quién de los del ambiente te busca: de los que quedan parejos con tu auto. tipo: que ande en ese tipo de auto (el que ya apareció), si hay.
  quien({ p }, tipo = null) {
    const mio = corrida(p.spec || SEDAN, 0, 1, 400).t400,
      parejo = (R) => {
        const d = Math.min(...this.fichas(R.auto, R).map((s) => Math.abs(corrida(s, 0, 1, 400).t400 / mio - 0.975)));
        return Math.exp(-((d / 0.045) ** 2)) * (tipo && R.tipo !== tipo ? 0.03 : 1);
      };
    return this.ambiente.elegir(this.r(), parejo);
  }
  soltar(c) {
    const q = c.picada;
    if (!q) return;
    c.P = q.P;
    c.pace = q.pace;
    c.laneAt = 0;
    c.rpm = c.gas = undefined;
    c.picada = null;
    if (c.route.length > 1) c.route.length = 1;
    c.route[0].t1 = c.route[0].e.len;
    c.end = false;
  }
  // Sigue derecho: el recorrido que le arma city.js podía doblar en la primera esquina.
  derecho(c, largo) {
    const r0 = c.route[0];
    let ultimo = r0,
      hay = r0.e.len - c.t,
      bien = 1;
    while (bien < c.route.length && c.route[bien].picada) {
      ultimo = c.route[bien++];
      hay += ultimo.e.len;
    }
    if (bien === c.route.length && hay >= largo) return;
    c.route.length = bien;
    if (bien === 1) r0.t1 = r0.e.len;
    c.end = false;
    while (hay < largo) {
      const o = sigue(ultimo.e, ultimo.dir);
      if (!o) break;
      const giro = Math.acos(clamp((o.e.ux * ultimo.e.ux + o.e.uz * ultimo.e.uz) * o.dir * ultimo.dir, -1, 1));
      ultimo = { e: o.e, dir: o.dir, lane: Math.min(ultimo.lane, o.e.lanes - 1), t0: 0, t1: o.e.len, turn: giro, side: 0, wide: r0.wide, picada: true };
      c.route.push(ultimo);
      hay += o.e.len;
    }
  }
  // Lo que hace el rival en este cuadro, según `modo`: le pone a city.js cuánto acelera y hasta cuánto.
  manejar(dt, ctx) {
    const c = this.rival,
      q = c?.picada;
    if (!q) return;
    const C = q.spec,
      st = q.st,
      cap = (v) => Math.max(0.01, v); // con 0, city.js entiende que no tiene tope
    if (q.modo === "normal") {
      c.P = q.P;
      c.pace = q.pace;
      q.gas = (c.acc || 0) > 0.3 ? 0.7 : 0;
      st.gear = 1;
      while (st.gear < C.gears.length && (c.v / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI) > 3600) st.gear++;
      st.rpm = Math.max(C.idle, (c.v / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI));
      st.shift = 0;
    } else {
      // No se cambia de carril: al lado estás vos.
      c.laneAt = this.ctx.city.clock + 1;
      c.home = null;
    }
    if (q.modo === "invita" || q.modo === "espera") {
      // Parado: acelera en vacío, a golpes; esperando el verde, lo sostiene.
      q.golpe = (q.golpe ?? 0.4) - dt;
      if (q.golpe < -0.45) q.golpe = q.modo === "espera" ? 0.25 + 0.3 * this.r() : 0.7 + 1.6 * this.r();
      q.gas = q.golpe < 0 ? 1 : 0;
      st.rpm += q.gas ? (C.cut * 1.7 - st.rpm) * dt * 1.7 : (C.idle - st.rpm) * (1 - Math.exp(-dt / 0.4));
      if (st.rpm > C.cut) st.rpm = C.cut - 300 * this.r();
      st.gear = 1;
      c.P = { ...q.P, vmax: q.modo === "espera" ? cap(0) : undefined };
    }
    if (q.modo === "empareja" || q.modo === "corre") {
      let gas = q.mano;
      if (q.modo === "corre") {
        // Se le cruzan las gomas al salir.
        if (q.patina > 0) {
          q.patina -= dt;
          gas *= 0.5;
        }
      } else gas = 0.8;
      let a = empuje(C, st, c.v, dt, gas, this.agarre);
      if (q.modo === "empareja") {
        // A la par: city.js se acerca a la velocidad pedida muy de a poco y se pasaba 10 m.
        const pide = clamp((q.tope - c.v) * 1.3, -4, a);
        if (pide < 0) c.v = Math.max(0, c.v + pide * dt);
        a = Math.max(0, pide);
        gas = a > 0.3 ? 0.8 : 0.15;
      }
      q.gas = st.shift > 0 ? 0.2 : gas;
      const tope = q.modo === "corre" ? 95 : cap(q.tope + 6);
      // El seguimiento de city.js le resta (v / 54,8)⁴ a lo que acelera: se le devuelve para que dé los tiempos de la ficha.
      c.P = { ...q.P, a: Math.max(q.modo === "corre" ? 0.15 : 0.02, a) / Math.max(0.3, 1 - (c.v / 54.8) ** 4), b: 4, T: q.modo === "corre" ? 0.7 : 1, vmax: tope };
      c.pace = 95 / c.route[0].e.speed;
      this.derecho(c, 120 + c.v * 6);
      // En los cruces sin semáforo city.js frena a todos por el auto propio, también al que va a la par. La recta ya
      // dejó afuera los cruces donde hay que ceder: por los demás pasa, mirando sólo lo que tenga adelante.
      c.committed = c.route.map((r) => (r.e.lights?.[r.dir] ? null : punta(r.e, r.dir))).find((n) => n?.edges.length >= 3) || c.committed;
    }
    if (q.modo === "frena") {
      const tope = c.route[0].e.speed * q.pace;
      c.P = { ...q.P, b: 4 };
      c.pace = q.pace;
      q.gas = 0;
      this.derecho(c, 120 + c.v * 6);
      // city.js afloja a 3,5 m/s² cuando va pasado: acá frena de verdad, a 6.
      if (c.v > tope + 1 && (c.acc || 0) > -6) {
        c.v -= 2.5 * dt;
        c.brake = true;
      }
      while (st.gear > 1 && (c.v / C.r) * C.gears[st.gear - 2] * C.final * (30 / Math.PI) < C.up * 0.8) st.gear--;
      st.rpm = Math.max(C.idle, (c.v / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI));
      if (c.v < tope + 1) q.modo = "normal";
    }
    if (q.modo === "huye") {
      // Se abre: dobla donde puede y se pierde.
      c.P = { ...q.P, a: 3.5, b: 4, T: 0.8 };
      c.pace = q.pace * 1.45;
      q.gas = 1;
      const caza = this.ctx.police?.caza;
      if (caza?.rival === c) {
        if (caza.cayo) c.P = { ...q.P, vmax: cap(0) }, (q.gas = 0);
        // Con uno atrás no espera el verde: pasa si la esquina está libre.
        else if (caza.cops.length) c.committed = this.pasa(c) || c.committed;
      }
      st.gear = 1;
      while (st.gear < C.gears.length && (c.v / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI) > C.up * 0.9) st.gear++;
      st.rpm = Math.max(C.idle, (c.v / C.r) * C.gears[st.gear - 1] * C.final * (30 / Math.PI));
    }
    // Para sound.js (voces) y la llamarada.
    c.rpm = st.rpm;
    c.gas = q.gas;
    for (const e of this.escape.update(dt, { open: C.escape, throttle: q.gas, rpm: st.rpm, cut: C.cut, shift: st.shift, gear: st.gear, diesel: C.diesel, turbo: C.turbo, name: q.modelo }))
      if (this.estampidos.length < 24) this.estampidos.push({ ...e, visto: q.visto, half: c.half, x: c.x, z: c.z, y: c.y || 0, h: c.h, vx: Math.sin(c.h) * c.v, vz: -Math.cos(c.h) * c.v });
  }

  /** La próxima esquina, si nadie la está cruzando ni le falta poco. */
  pasa(c) {
    const r = c.route.find((r) => punta(r.e, r.dir)?.edges.length >= 3),
      n = r && punta(r.e, r.dir);
    if (!n || Math.hypot(n.x - c.x, n.z - c.z) > 30) return null;
    const viene = (o) => {
      const dx = n.x - o.x,
        dz = n.z - o.z,
        d = Math.hypot(dx, dz);
      return d < 8 || (d < 32 && Math.hypot(o.vx, o.vz) > 3 && (dx * o.vx + dz * o.vz) / (d * Math.hypot(o.vx, o.vz)) > 0.7 && Math.abs(Math.sin(o.h - c.h)) > 0.5);
    };
    return viene(this.ctx.p) || this.ctx.city.cars.some((o) => o !== c && !o.cop && Math.abs(o.x - n.x) < 34 && Math.abs(o.z - n.z) < 34 && viene(o)) ? null : n;
  }

  // ---------- Encontrarse ----------
  prob({ hour, p }) {
    // De fábrica te buscan la mitad de las veces.
    // Y al que tiene nombre, más.
    return Math.min(0.75, noche(hour) * 0.45 * (p.spec?.tune ? 1 : 0.5) * (1 + 0.15 * this.ambiente.rango().n));
  }
  nada(dt, ctx) {
    this.panel = null;
    this.lanzada = false;
    const { p, city, police } = ctx;
    // De vez en cuando, uno de los que aparecen (lejos y fuera de cuadro) es un preparado.
    const max = city.cars.reduce((m, c) => Math.max(m, c.id), 0);
    if (this.ids !== null && !this.rival && max > this.ids) {
      const c = city.cars.find((c) => c.id > this.ids && !c.cop && !c.taxi && DE_TIPO[c.kind] && c.state === "drive");
      if (c && this.r() < 0.12 * noche(ctx.hour) && Math.hypot(c.x - p.x, c.z - p.z) > 60) this.preparar(c, ctx);
    }
    this.ids = max;
    if ((this.miro -= dt) > 0) return;
    this.miro = 0.25;
    // Los tiempos de cada rival se sacan de a uno: los nueve juntos, cuando aparece el primero, eran 30 ms en un cuadro.
    const R = RIVALES[(this.tibio = (this.tibio ?? -1) + 1)];
    if (R) for (const s of this.fichas(R.auto, R)) corrida(s, 0, 1, 400);
    if (police?.level || police?.held > 0) return;
    const v = Math.hypot(p.vx, p.vz),
      yo = ubicar(city.graph, p.x, p.z, p.h, p.lift || 0);
    // Por la contramano sólo en la ruta, poniéndose a la par.
    if (!yo || (yo.contramano && (yo.e.oneway || v < 11))) return;
    if (v < 0.6) this.semaforo(ctx, yo);
    else if (v > 11 && v < 36) this.enRuta(ctx, yo);
  }
  // La picada que da esta esquina: { via, linea, luz, falta, D, corta } o null.
  pistaDe(ctx, yo, ficha) {
    const { p, world } = ctx,
      via = recta(yo.e, yo.dir, 640, { world });
    // La primera luz, a no más de 14 m de la trompa: el que está atrás en la fila no larga.
    const q = via.trabas[0];
    if (q?.tipo !== "luz" || yo.t < q.s - 14 || yo.t > q.s + 5) return null;
    const falta = faltaVerde(this.reloj, q.luz),
      a = corrida(p.spec || SEDAN, 0, this.agarre),
      b = ficha ? corrida(ficha, 0, this.agarre) : a;
    const { D, corta } = alcance({ ...via, trabas: via.trabas.slice(1) }, a, b, q.s, this.reloj + falta);
    return { via, linea: q.s, luz: q.luz, falta, D, corta };
  }
  semaforo(ctx, yo) {
    const { p, city, police } = ctx,
      c = this.rival;
    if (yo.e.lanes < 2) return;
    if (this.canaCerca(police, p)) return;
    if (c && this.reloj > c.picada.cansado && !c.picada.quemado && this.alLado(c, p, yo) && c.v < 0.4) {
      const via = this.pistaDe(ctx, yo, c.picada.spec);
      // Los dos primeros en la fila y con tiempo de contestar.
      if (via && via.falta > 1.2 && via.D >= CORTA && this.primero(city, yo, p, c)) {
        Object.assign(this, { via: via.via, linea: via.linea, luz: via.luz, D: via.D, corta: via.corta, lanzada: false });
        c.picada.modo = "invita";
        this.ir("reto");
        this.pedido = 0;
        return;
      }
    }
    if (c && Math.hypot(c.x - p.x, c.z - p.z) < 120) return;
    // Uno que llega de atrás y se pone al lado: se tira la suerte una vez por rojo.
    const via = this.pistaDe(ctx, yo, null);
    if (!via || via.falta < 9 || via.D < CORTA) return;
    const clave = Math.round((this.reloj + via.falta) / 2) + ":" + yo.e.ax.toFixed(0) + ":" + yo.e.az.toFixed(0);
    if (clave === this.parada) return;
    this.parada = clave;
    if (this.r() < this.prob(ctx)) this.traer(ctx, yo, via.linea);
  }
  canaCerca(police, p) {
    return !!police?.on && !!police.cops?.some((c) => !c.wrecked && Math.hypot(c.x - p.x, c.z - p.z) < 60);
  }
  alLado(c, p, yo, ds = 5, ancho = 5.6) {
    if (c.state !== "drive" || Math.cos(c.h - p.h) < 0.95) return false;
    const fx = yo.e.ux * yo.dir,
      fz = yo.e.uz * yo.dir,
      dx = c.x - p.x,
      dz = c.z - p.z,
      costado = Math.abs(-dx * fz + dz * fx);
    return Math.abs(dx * fx + dz * fz) < ds && costado > 1.7 && costado < ancho;
  }
  // Nadie adelante, en los dos carriles, hasta pasar la línea.
  primero(city, yo, p, c) {
    const fx = yo.e.ux * yo.dir,
      fz = yo.e.uz * yo.dir;
    return ![p, c].some((q) =>
      city.cars.some((o) => {
        if (o === c) return false;
        const dx = o.x - q.x,
          dz = o.z - q.z,
          a = dx * fx + dz * fz;
        return a > 1 && a < 16 && Math.abs(-dx * fz + dz * fx) < 1.6;
      }),
    );
  }
  // Un rival en el carril de al lado, 50 a 78 m atrás (más lejos city.js lo podría sacar), si nadie lo ve aparecer.
  traer(ctx, yo, linea = yo.t, v = null) {
    const { city, world, p } = ctx,
      eye = city.eye;
    for (const carril of [yo.carril + 1, yo.carril - 1]) {
      if (carril < 0 || carril >= yo.e.lanes) continue;
      for (const atras of [78, 66, 54]) {
        let q = { e: yo.e, dir: yo.dir },
          t = yo.t - atras;
        while (q && t < 6) {
          q = sigue(q.e, q.dir, true);
          if (q) t += q.e.len;
        }
        if (!q || q.e.lanes <= carril || t > q.e.len - 1) continue;
        const pt = punto(q.e, q.dir, t, corrido(q.e, carril));
        if (eye && ((pt.x - eye.x) * eye.fx + (pt.z - eye.z) * eye.fz) / (Math.hypot(pt.x - eye.x, pt.z - eye.z) || 1) > 0.3) continue;
        if (city.cars.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < 13) || !this.carrilLibre(ctx, yo, carril, atras, v === null ? linea - yo.t + 8 : 40)) continue;
        const R = this.quien(ctx),
          c = city.spawn({ e: q.e, dir: q.dir, lane: carril, t0: 0, t1: q.e.len }, t, pt, R.tipo);
        if (!c) return null;
        if (!this.preparar(c, ctx, R)) {
          c.gone = true;
          return null;
        }
        if (v !== null) {
          c.v = v;
          c.vx = pt.fx * v;
          c.vz = pt.fz * v;
        }
        c.picada.vino = true;
        return c;
      }
    }
    return null;
  }
  // El carril de al lado, de `atras` metros atrás a `delante` adelante: sin autos ni estacionados que lo tapen.
  carrilLibre({ city, world, p }, yo, carril, atras, delante) {
    const fx = yo.e.ux * yo.dir,
      fz = yo.e.uz * yo.dir,
      off = corrido(yo.e, carril) - yo.side,
      x = p.x - fz * off,
      z = p.z + fx * off;
    for (const c of city.cars) {
      const a = (c.x - x) * fx + (c.z - z) * fz;
      if (a > -atras - 6 && a < delante && Math.abs(-(c.x - x) * fz + (c.z - z) * fx) < 1.9) return false;
    }
    if (world?.obstacles)
      for (let d = -atras; d <= delante; d += 4) {
        const qx = x + fx * d,
          qz = z + fz * d;
        for (const o of world.obstacles(qx, qz, 3)) if (closest(qx, qz, o).d < o[4] + 1) return false;
      }
    return true;
  }

  // ---------- En la ruta ----------
  enRuta(ctx, yo) {
    const { p, city, world, police } = ctx,
      c = this.rival,
      v = Math.hypot(p.vx, p.vz),
      sola = yo.e.lanes < 2; // ruta de una mano y una contramano
    if (yo.e.speed < 79 / 3.6 || yo.e.ramp || this.canaCerca(police, p)) return;
    const lejos = c ? Math.hypot(c.x - p.x, c.z - p.z) : Infinity;
    // Un preparado suelto (nada) que va para otro lado o anda lejos no es rival de nadie: ocupaba el lugar y no venía otro.
    const mio = c && Math.cos(c.h - p.h) > 0.7 && (sola || c.picada.vino || lejos < 110);
    if (mio && this.reloj > c.picada.cansado && !c.picada.quemado) {
      // Al lado y a la par (en la ruta de dos carriles, vos por la contramano, como para pasarlo).
      if (this.alLado(c, p, yo, 6, sola ? 7.5 : 5.6) && Math.abs(c.v - v) < 4 && !(sola && this.deFrente(ctx, yo, 700))) {
        const via = recta(yo.e, yo.dir, 1500, { world, carriles: sola ? 1 : 2 });
        const { D, corta } = this.largo(via, yo.t, v, p, c);
        if (D >= (sola ? 250 : 300)) {
          Object.assign(this, { via, D, corta, lanzada: true, sola, luz: null });
          this.ir("reto");
          this.pedido = 0;
          return;
        }
      }
      // En la de dos carriles va despacio para que lo alcances.
      if (sola && lejos < 160) c.picada.pace = Math.min(c.picada.pace, 0.7);
      if (!sola && lejos < 110 && !this.alLado(c, p, yo, 6) && c.picada.modo === "normal") c.picada.modo = "empareja";
      if (c.picada.modo === "empareja") {
        // Se te arrima y va a tu ritmo; si en 14 s no hubo caso, sigue viaje.
        const a = (p.x - c.x) * Math.sin(c.h) - (p.z - c.z) * Math.cos(c.h);
        c.picada.tope = clamp(v + 0.35 * a, 5, 42);
        c.picada.espera = (c.picada.espera || 0) + (Math.abs(a) < 15 ? 0.25 : 0.08);
        if (c.picada.espera > 14) this.cansar(c, 90);
      }
      return;
    }
    if (mio || (c && (this.reloj <= c.picada.cansado || lejos < 110))) return;
    // Cada 20 s de ruta, la suerte.
    if ((this.ruta += 0.25) < 20) return;
    this.ruta = 0;
    if (this.r() > this.prob(ctx)) return;
    // Sin recta o sin lugar para que aparezca, de nuevo en 3 s.
    if (recta(yo.e, yo.dir, 1200, { carriles: sola ? 1 : 2 }).largo < 700 || !(sola ? this.adelante(ctx, yo) : this.traer(ctx, yo, yo.t, Math.min(v + 7, 42)))) this.ruta = 17;
  }
  // En la ruta de dos carriles va adelante, tranquilo: lo alcanzás y te ponés a la par.
  adelante(ctx, yo) {
    const { city, p } = ctx,
      R = (city.reach || 260) * 0.95,
      via = recta(yo.e, yo.dir, yo.t + R * 1.6, { carriles: 1 });
    // Donde ya no se ve: en una ruta con curvas, más metros de camino para la misma distancia.
    let s = yo.t + R,
      r,
      t,
      pt;
    for (; ; s += 15) {
      r = via.tramos.findLast((r) => r.s <= s);
      t = s - r.s;
      if (s > yo.t + R * 1.6 || t > r.e.len - 2) return null;
      pt = punto(r.e, r.dir, t, corrido(r.e, 0));
      if (Math.hypot(pt.x - p.x, pt.z - p.z) > R * 0.96) break;
    }
    if (city.cars.some((c) => Math.hypot(c.x - pt.x, c.z - pt.z) < 25)) return null;
    const quien = this.quien(ctx),
      c = city.spawn({ e: r.e, dir: r.dir, lane: 0, t0: 0, t1: r.e.len }, t, pt, quien.tipo);
    if (!c) return null;
    if (!this.preparar(c, ctx, quien)) {
      c.gone = true;
      return null;
    }
    c.pace = c.picada.pace = 0.68;
    return c;
  }
  largo(via, s, v, p, c) {
    return alcance(via, corrida(p.spec || SEDAN, v, this.agarre), corrida(c.picada.spec, v, this.agarre), s, this.reloj, LANZADA);
  }
  // ¿Viene alguien de frente por la ruta en los próximos `dist` metros? Devuelve a cuánto está (m) o 0.
  deFrente({ p, city }, yo, dist) {
    const fx = yo.e.ux * yo.dir,
      fz = yo.e.uz * yo.dir;
    let cerca = 0;
    for (const c of city.cars) {
      const dx = c.x - p.x,
        dz = c.z - p.z,
        a = dx * fx + dz * fz;
      if (a < 0 || a > dist || Math.abs(-dx * fz + dz * fx) > yo.e.w + a * 0.08 || Math.sin(c.h) * fx - Math.cos(c.h) * fz > -0.7) continue;
      if (!cerca || a < cerca) cerca = a;
    }
    return cerca;
  }

  // ---------- El reto ----------
  // Lo que se ve cuando te busca: quién es, qué dice y qué se juegan. Se fija al empezar, para que la frase no cambie en cada cuadro.
  presenta(c) {
    const q = c.picada,
      debe = this.ambiente.debe(q.id);
    q.vale = this.ambiente.enJuego(q.id);
    return (q.cartel = {
      texto: debe === "el" ? `${mayus(q.nombre)} quiere revancha` : `${mayus(q.nombre)} te busca`,
      juego: `${q.auto} preparado · se juegan ${q.vale} de respeto` + (debe === "yo" ? " · le debés una" : ""),
      frase: `«${this.ambiente.dice(q.id, debe ? "revancha" : "reto", this.r())}»`,
    });
  }
  cansar(c, s) {
    c.picada.modo = "normal";
    c.picada.cansado = this.reloj + s;
    c.picada.espera = 0;
  }
  // Aceptar: el motor arriba en vacío, o un toque de bocina.
  acepta(dt, { p, keys = {} }) {
    const C = p.spec || SEDAN;
    if (this.gas && this.rev > C.cut * 0.55) return true;
    this.pedido = keys.KeyQ ? this.pedido + dt : 0;
    return this.pedido > 0.12;
  }
  reto(dt, ctx) {
    const { p, city, police } = ctx,
      c = this.rival,
      q = c.picada,
      yo = ubicar(city.graph, p.x, p.z, p.h, p.lift || 0),
      dejar = (s = 45) => {
        this.cansar(c, s);
        this.via = this.panel = null;
        this.ir("nada");
      };
    if (!yo || c.state !== "drive" || police?.level || this.canaCerca(police, p)) return dejar();
    if (this.lanzada) {
      q.modo = "empareja";
      const a = (p.x - c.x) * Math.sin(c.h) - (p.z - c.z) * Math.cos(c.h),
        v = Math.hypot(p.vx, p.vz);
      q.tope = clamp(v + 0.35 * a, 5, 42);
      if (this.t > 9 || Math.abs(a) > 14 || v < 9 || (this.sola && this.deFrente(ctx, yo, 500))) return dejar();
      const k = q.cartel || this.presenta(c);
      this.muestra({ texto: k.texto, detalle: "Bocina (Q) para aceptar: largan al tercer bocinazo", luces: [0, 0, 0], linea: k.juego, pie: k.frase });
      if (this.acepta(dt, ctx) && Math.abs(a) < 5) {
        // Tres toques, uno por segundo (sound.js toca el patrón entero).
        c.horn = [0.18, 0.82, 0.18, 0.82, 0.6];
        q.tope = this.ritmo = v;
        this.ir("cuenta");
      }
      return;
    }
    const falta = faltaVerde(this.reloj, this.luz);
    // Se puso verde o te fuiste: no hubo caso.
    if (!falta || Math.hypot(p.vx, p.vz) > 2 || !this.alLado(c, p, yo, 9)) return dejar();
    const k = q.cartel || this.presenta(c);
    this.muestra({ texto: k.texto, detalle: "Espacio + W, acelerá en vacío para aceptar", luces: this.rojas(falta), linea: k.juego, pie: k.frase });
    if (this.acepta(dt, ctx)) {
      q.modo = "espera";
      this.sale = sobre(this.via, p.x, p.z).s;
      // Los ansiosos a veces salen antes: se tira la suerte ahora y se ve en el último segundo del rojo.
      q.apura = this.r() < q.R.falsa ? 0.35 + 0.5 * this.r() : 0;
      q.salio = null;
      q.tiron = 0;
      this.ir("acordada");
    }
  }
  // Rojo, y en el último segundo y medio rojo con amarillo, como en la Capital.
  rojas = (falta) => [1, falta < 1.5 ? 1 : 0, 0];
  hasta() {
    return this.D + " m" + (this.corta?.tipo === "luz" && this.D < META ? ", antes del semáforo en rojo" : "");
  }
  muestra(o) {
    this.panel = { fase: this.fase, texto: "", detalle: "", luces: null, linea: "", pie: "", distancia: null, ventaja: null, tiempo: null, resultado: null, tiempos: null, ...o };
  }

  acordada(dt, ctx) {
    const { p, police } = ctx,
      c = this.rival,
      falta = faltaVerde(this.reloj, this.luz),
      yo = sobre(this.via, p.x, p.z);
    if (police?.level) return this.huir(ctx);
    if (c.state !== "drive") return this.termina("nula", "Se suspendió", "Chocaron " + al(c.picada.nombre), ctx);
    if (Math.abs(yo.side) > yo.e.w / 2 + 6 || yo.s < this.sale - 8) return this.termina("nula", "Te bajaste", mayus(c.picada.nombre) + " sigue solo", ctx);
    if (falta && yo.s - this.sale > 0.8) {
      c.horn = [0.5];
      return this.termina("falsa", "Largada en falso", "Saliste " + segundos(falta) + " antes del verde", ctx);
    }
    if (falta && c.picada.apura && falta < c.picada.apura) {
      const el = sobre(this.via, c.x, c.z).s;
      c.picada.salio ??= el;
      c.picada.modo = "corre";
      // city.js lo frena en el rojo: el tirón se lo da la picada.
      c.picada.tiron = Math.min(3, (c.picada.tiron || 0) + 6 * dt);
      const d = c.picada.tiron * dt;
      c.t += d;
      c.x += Math.sin(c.h) * d;
      c.z -= Math.cos(c.h) * d;
      if (el - c.picada.salio > 0.8) return this.termina("gano", mayus(c.picada.nombre) + " largó antes", "Salió " + segundos(falta) + " antes del verde: es tuya", ctx);
    }
    if (falta) return this.muestra({ texto: "Con el verde", detalle: `${mayus(c.picada.nombre)} · ${this.hasta()}`, luces: this.rojas(falta), linea: c.picada.vale ? `Se juegan ${c.picada.vale} de respeto` : "", distancia: this.D });
    this.larga(ctx, this.linea);
    // Cómo larga cada uno (ambiente.js): a veces se duerme, le patinan las gomas o erra un cambio.
    const q = c.picada,
      R = q.R,
      x = this.r();
    q.reaccion = R.reac[0] + (R.reac[1] - R.reac[0]) * this.r();
    if (x < R.duerme) q.reaccion += 0.45;
    else if (x < R.duerme + R.patina) q.patina = 0.9;
    else if (x < R.duerme + R.patina + R.tarde) q.st.tarde = 0.5;
  }
  larga(ctx, desde) {
    const c = this.rival,
      q = c.picada;
    this.meta = desde + this.D;
    this.yo = { s0: sobre(this.via, ctx.p.x, ctx.p.z).s, t: null, reaccion: null, v: 0 };
    this.el = { s0: sobre(this.via, c.x, c.z).s, t: null, v: 0 };
    this.quieto = this.visto = 0;
    this.c100 = this.m400 = null;
    q.st.shift = 0;
    q.reaccion = 0;
    this.ir("carrera");
  }
  cuenta(dt, ctx) {
    const { p, city, police } = ctx,
      c = this.rival,
      q = c.picada,
      yo = sobre(this.via, p.x, p.z),
      el = sobre(this.via, c.x, c.z);
    if (police?.level) return this.huir(ctx);
    if (c.state !== "drive") return this.termina("nula", "Se suspendió", "Chocaron " + al(q.nombre), ctx);
    q.tope = clamp(this.ritmo + 0.3 * (yo.s - el.s), 5, 42);
    if (yo.s - el.s > 9) return this.termina("falsa", "Largada en falso", "Te adelantaste a la cuenta", ctx);
    if (yo.s - el.s < -16) return this.termina("nula", "Te quedaste", "No largaron a la par", ctx);
    const n = Math.min(3, Math.floor(this.t) + 1);
    this.muestra({ texto: n < 3 ? String(3 - n + 1) : "¡Ya!", detalle: `${mayus(q.nombre)} · ${this.D} m`, luces: [1, n > 1 ? 1 : 0, 0], distancia: this.D });
    if (this.t < 2) return;
    // El largo se vuelve a sacar desde acá: se siguió andando.
    const { D, corta } = this.largo(this.via, Math.max(yo.s, el.s), c.v, p, c);
    if (D < 200) return this.termina("nula", "Se acabó la recta", "", ctx);
    Object.assign(this, { D, corta });
    while (q.st.gear > 1 && (c.v / q.spec.r) * q.spec.gears[q.st.gear - 2] * q.spec.final * (30 / Math.PI) < q.spec.up * 0.9) q.st.gear--;
    this.larga(ctx, Math.max(yo.s, el.s));
    q.reaccion = 0.1 + 0.2 * this.r();
  }

  // ---------- Corriendo ----------
  carrera(dt, ctx) {
    const { p, police } = ctx,
      c = this.rival,
      q = c.picada,
      yo = sobre(this.via, p.x, p.z),
      el = sobre(this.via, c.x, c.z),
      v = Math.hypot(p.vx, p.vz);
    if (this.t >= q.reaccion) q.modo = "corre";
    this.yo.reaccion ??= v > 0.4 ? Math.max(0, this.t - v / 5) : null;
    if (police?.level) return this.huir(ctx);
    // Un patrullero que los ve corriendo no espera a que pases la máxima.
    if (police?.on && !(police.held > 0)) {
      this.visto = police.seen && Math.max(v, c.v) > 55 / 3.6 ? this.visto + dt : 0;
      if (this.visto > 0.6) {
        police.offence("picada", 1);
        for (const o of police.cops) if (police.sees(o, p) || police.sees(o, c)) police.engage(o);
        return this.huir(ctx);
      }
    }
    // Ya cruzaste la meta: lo que pase después (un choque frenando, la banquina) no cambia el resultado.
    const llegue = this.yo.t !== null;
    if (llegue && (c.state !== "drive" || (p.wreckT || 0) > 19.5 || v < 1.5)) return this.resultado(ctx);
    if (c.state !== "drive") return this.termina("nula", "Se terminó", mayus(q.nombre) + " chocó", ctx);
    if ((p.wreckT || 0) > 19.5) return this.termina("perdio", "Chocaste", "Sigue " + q.nombre, ctx);
    if (llegue) this.quieto = 0;
    else if (yo.d > yo.e.w / 2 + 8 || Math.cos(p.h - Math.atan2(yo.e.ux * yo.dir, -yo.e.uz * yo.dir)) < 0) return this.termina("perdio", "Abandonaste", "Sigue " + q.nombre, ctx);
    this.quieto = v < 1.5 ? this.quieto + dt : 0;
    if (this.quieto > 4) return this.termina("perdio", "Te quedaste", "Gana " + q.nombre, ctx);
    // De contramano y viene uno: afloja para que vuelvas a tu mano, y no vale.
    if (this.sola) {
      const donde = ubicar(ctx.city.graph, p.x, p.z, p.h, p.lift || 0),
        m = donde?.contramano ? this.deFrente(ctx, donde, 420) : 0;
      if (m && m < 6 * (v + 25)) return this.termina("nula", "¡Viene uno de frente!", mayus(q.nombre) + " afloja: volvé a tu mano", ctx);
    }
    for (const [quien, s, vel] of [[this.yo, yo.s, v], [this.el, el.s, c.v]])
      if (quien.t === null && s >= this.meta) {
        quien.t = this.t - Math.min(dt, (s - this.meta) / Math.max(vel, 1));
        quien.v = vel;
      }
    // El que llegó, frena.
    if (this.el.t !== null) q.modo = "frena";
    const falta = Math.max(0, this.meta - yo.s),
      ventaja = yo.s - el.s,
      primero = Math.min(this.yo.t ?? Infinity, this.el.t ?? Infinity);
    if ((this.yo.t !== null && this.el.t !== null) || this.t > primero + 5 || this.t > 75) return this.resultado(ctx);
    this.muestra({
      texto: this.yo.t !== null ? "¡Frená!" : this.t < 1.2 && !this.lanzada ? "¡Verde!" : ventaja >= 0 ? "Vas adelante" : "Va adelante " + q.nombre,
      detalle: this.yo.t !== null && this.corta?.tipo === "luz" ? "Semáforo en rojo adelante" : "",
      luces: this.t < 1.2 ? [0, 0, 1] : null,
      distancia: falta,
      ventaja,
      tiempo: this.yo.t ?? this.t,
    });
  }
  resultado(ctx) {
    const { yo, el } = this,
      q = this.rival.picada;
    if (yo.t === null && el.t === null) return this.termina("nula", "Quedó en nada", "", ctx);
    const gano = yo.t !== null && (el.t === null || yo.t < el.t),
      dif = yo.t !== null && el.t !== null ? Math.abs(yo.t - el.t) : null;
    if (!gano) this.rival.horn = [0.15, 0.12, 0.15];
    this.termina(gano ? "gano" : "perdio", (gano ? "Ganaste" : "Ganó " + q.nombre) + (dif === null ? " por lejos" : dif < 0.02 ? " por nada" : " por " + segundos(dif)), "", ctx, {
      D: this.D, yo: yo.t, el: el.t, reaccion: this.lanzada ? null : yo.reaccion, v: Math.round((yo.v || 0) * 3.6), rival: mayus(q.nombre), c100: this.c100, m400: this.m400,
    });
  }
  termina(resultado, texto, detalle, ctx, tiempos = null) {
    const c = this.rival;
    this.ir("fin");
    if (c?.picada) {
      c.picada.modo = "frena";
      // Con revancha en otro semáforo; el que quedó pagando no insiste tanto.
      c.picada.cansado = this.reloj + (resultado === "falsa" ? 8 : 15);
    }
    this.visto = 0;
    const modelo = ctx.p.spec?.name;
    this.muestra({ resultado, texto, detalle, tiempos: tiempos && { ...tiempos, marcas: modelo ? this.marcas(modelo) : null } });
    this.cobrar(c, resultado, ctx, tiempos);
    if (tiempos) this.panel.detalle = [`${tiempos.D} m` + (tiempos.yo === null ? "" : ` en ${segundos(tiempos.yo)}`), tiempos.reaccion === null ? "" : "reacción " + segundos(tiempos.reaccion), tiempos.v ? tiempos.v + " km/h" : ""].filter(Boolean).join(" · ");
  }
  // Lo que se jugaba: queda anotado, y el cartel dice cuánto respeto va y qué dice el rival. Si cayó la policía o se suspendió, nadie pierde nada.
  cobrar(c, resultado, ctx, tiempos) {
    const q = c?.picada;
    if (!q?.vale) return;
    const res = resultado === "policia" ? "nula" : resultado,
      A = this.ambiente,
      calle = this.via?.tramos[0]?.e.seg?.name || "",
      r = A.anota({ id: q.id, res, vale: q.vale, D: this.D || 0, yo: tiempos?.yo ?? null, el: tiempos?.el ?? null, donde: [calle, ctx.lugar].filter(Boolean).join(", "), auto: ctx.p.spec?.name || "" });
    q.vale = 0;
    q.cartel = null; // la próxima se presenta de nuevo: revancha
    if (res === "nula") return;
    const R = A.rango();
    this.panel.linea = `${r.pts > 0 ? "+" : r.pts < 0 ? "−" : ""}${Math.abs(r.pts)} de respeto · ${R.nombre} (${A.respeto})`;
    this.panel.pie = `«${A.dice(q.id, res === "gano" ? "pierde" : "gana", this.r())}»`;
    if (r.subio) ctx.say?.(`${R.nombre} · ${r.aparecen.length ? "Ahora también te buscan " + lista(r.aparecen.map((x) => x.nombre)) : "Ya no te queda nadie por conocer"}`, 5200);
  }
  // Cayó la policía: cada uno por su lado. A vos te persigue police.js; el rival dobla donde puede.
  huir(ctx) {
    const c = this.rival;
    this.termina("policia", "¡La policía!", "Se terminó la picada: " + c.picada.nombre + " se borra", ctx);
    c.picada.modo = "huye";
    c.picada.quemado = true;
    ctx.police?.tras?.(c); // a él también lo corren
    c.route.length = 1;
    c.route[0].t1 = c.route[0].e.len;
    c.end = false;
    c.laneAt = 0;
  }
  fin(dt, ctx) {
    if (this.t < 6) return;
    this.panel = null;
    this.via = null;
    const c = this.rival;
    if (c?.picada?.modo === "huye") {
      // Mientras lo corran sigue escapando; si cayó, los móviles se lo quedan (caza.js).
      if (this.t < 15 || this.ctx.police?.caza?.rival === c) return;
      this.soltar(c);
      this.rival = null;
    }
    this.ir("nada");
  }
  // Marcas de 0-100 y 400 m: en la picada van al resultado; andando solo se avisa cuando mejora.
  marcar(hechas, { p, say }) {
    for (const h of hechas) {
      if (h.que === "c100") this.c100 = h.t;
      else this.m400 = h.t;
      if (this.fase === "carrera") continue;
      if (this.panel?.tiempos) {
        this.panel.tiempos[h.que] = h.t;
        this.panel.tiempos.marcas = this.marcas(p.spec?.name || "auto");
      }
      if (h.mejor && p.spec) say?.(`${h.que === "c100" ? "0-100" : "400 m"} en ${segundos(h.t)}${h.que === "m400" ? ` a ${Math.round(h.v * 3.6)} km/h` : ""} · tu mejor marca con el ${nombreDe(p.spec.name)}`, 2600);
    }
  }
}
