// Policía del modo libre. Los patrulleros andan como un auto más del tránsito (city.js) hasta que ven algo: ir muy por
// encima de la máxima o chocar a alguien delante de ellos. Acá está lo que saben y lo que deciden: cuándo te ven, el nivel,
// a quién mandan y por dónde, quién ataca y cuándo aflojan, los cortes, la búsqueda y la captura. Cómo maneja cada uno,
// en patrulla.js; lo que dicen por radio, en radio-policia.js.
//
// La idea: que siempre parezca que te podés escapar y que siempre parezca que te agarran. Aprietan unos segundos y aflojan
// otros (`fase`), y cada vez un poco más (`presion`, que afloja si los perdés), ataca uno solo por vez, el que se rompe o se pierde tarda en tener reemplazo, y nadie corre más de lo que
// da su auto ni aparece donde se lo pueda ver.
//
// Se los pierde de vista de verdad: si ninguno te ve, buscan adentro de una zona que se va achicando (`zona`) y se vuelven.
// Nada de esto depende del navegador (police.test.js, survey/persecuciones.mjs); las luces y la sirena, en fleet.js y sound.js.
import { clear, manejar, nearestEdge, partida, route } from "./patrulla.js";
import { Caza } from "./caza.js";
import { fuerza, movil } from "./moviles.js";
import { frase } from "./radio-policia.js";
import { paralela, suave, valeCortar } from "./reparto.js";
export { clear, nearestEdge, route, smooth } from "./patrulla.js";

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Cuánto por encima de la máxima llama la atención: 35 % y 20 km/h más.
export const OVER = { k: 1.35, plus: 20 / 3.6 };
// Por nivel (1 a 3): cuántos te siguen, cuánto tardan en darse por vencidos sin verte (s), cuánto dura cada apretada y cada
// respiro (s, de - a) y cuánto tarda en llegar el reemplazo del que quedó afuera (s).
export const LEVELS = [
  null,
  { cars: 1, search: 10, ataque: [7, 11], aire: [10, 15], relevo: 12 },
  { cars: 2, search: 15, ataque: [8, 12], aire: [9, 14], relevo: 9 },
  { cars: 3, search: 22, ataque: [10, 14], aire: [8, 12], relevo: 7 },
];
const SUMA = 0.17; // presión con la que se suma el segundo: medio minuto a la vista
const largoDe = (p) => p.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
// Un camino de tierra angosto: el tránsito no lo usa, la policía sí.
const pasan = (e) => !e.narrow || (!!e.seg?.dirt && e.w >= 4.4);
const SEE = 95, // de frente, patrullando (m)
  BACK = 32, // por el espejo
  SEE_CHASE = 115;

export class Police {
  constructor(city, { random = Math.random, on = true } = {}) {
    this.city = city;
    city.police = this;
    this.random = random;
    this.on = on;
    this.events = [];
    this.lugar = null; // { lat, lon } por donde andás: qué fuerza patrulla (moviles.js)
    this.mojado = 0; // 0 a 1, para el agarre de los patrulleros (main.js)
    this.reset();
  }
  reset() {
    this.level = 0; // 0: nadie te busca
    this.seen = false;
    this.lost = 0; // segundos sin que nadie te vea
    this.last = null; // dónde te vieron por última vez
    this.zona = null; // dónde te buscan: { x, z, r, r0, fuera }
    this.time = 0; // lo que va de persecución
    this.arrest = 0; // 0 a 2,5
    this.encerrado = false;
    this.held = 0; // segundos que quedás detenido
    this.notice = 0;
    this.trail = [];
    this.lookAt = 0;
    this.sendAt = 0;
    this.blockAt = 0;
    this.why = "";
    this.fase = "ataque"; // o "aire": aflojan
    this.faseT = 9;
    this.aire = 12; // a cuántos metros te siguen
    this.tacticaAt = 0;
    this.corte = null; // { x, z, ux, uz, w, lado, conos, pinches }
    this.golpeado = 0;
    this.presion = 0; // 0 a 1: sube de a poco mientras te siguen y baja mientras no te ven
    this.revisado = []; // [x, z] de las cuadras que ya miraron buscándote
    this.avisoAt = 0;
    this.quieto = 0; // s que llevás parado
    this.radioAt = 0;
    this.radioT = 0;
    this.caza = null; // tras el rival de la picada (caza.js)
  }
  /** Qué móvil sale en la calle `e`, y de qué fuerza (moviles.js). Con dos ya en la persecución, que no sean todos iguales. */
  queMovil(e) {
    // Repartidos parejo (razón áurea): con el azar podían salir cuatro iguales seguidos.
    const quien = fuerza(this.lugar, e),
      azar = () => (this.salen = ((this.salen ?? 0.1) + 0.618) % 1);
    let m = movil(e, azar(), quien);
    const van = this.active;
    if (van.length > 1 && !e.seg?.dirt && van.every((c) => c.movil === m)) m = movil(e, azar(), quien);
    return [m, quien];
  }
  get cops() {
    return this.city.cars.filter((c) => c.cop && !c.remove);
  }
  // Los que te están persiguiendo.
  get active() {
    return this.cops.filter((c) => c.hunt && !c.presa);
  }
  /**
   * Cortaron una picada: alguno se le va atrás al otro (`rival`, un auto del tránsito). De los que ya salieron, el que lo tiene más cerca, si queda otro
   * para vos o si a vos te tiene bastante más lejos; si no, llega uno de afuera (caza.js).
   */
  tras(rival) {
    if (!this.on || !rival) return;
    this.caza?.termina();
    this.caza = new Caza(this, rival);
    const me = this.yo,
      a = (c, o) => (o ? Math.hypot(c.x - o.x, c.z - o.z) : 0),
      van = this.active.filter((c) => !c.blocking).sort((p, q) => a(p, rival) - a(p, me) - a(q, rival) + a(q, me)),
      c = van[0];
    if (!c || (van.length < 2 && a(c, rival) + 25 > a(c, me))) return;
    this.caza.toma(c);
    this.radio("reparten", c, true);
  }
  say(type, data = {}) {
    this.events.push({ type, ...data });
  }
  /** Una frase por radio, si no hablaron recién. ya: interrumpe. */
  radio(id, c = null, ya = false) {
    if (this.time < this.radioAt && !ya) return;
    this.radioAt = this.time + 5.5;
    this.radioT = this.time;
    const me = this.yo;
    if (this.calleAt !== this.time) {
      this.calleAt = this.time;
      const q = me && nearestEdge(this.city.graph, this.last?.x ?? me.x, this.last?.z ?? me.z, 25, me.lift || 0);
      this.calle = q?.e.seg?.name || "";
    }
    this.say("radio", { id, texto: frase(id, { azar: this.random(), auto: me?.spec?.name, calle: this.calle, h: me?.h || 0, movil: 1 + ((c?.id || 3) * 7) % 38 }) });
  }
  /** ¿Este patrullero ve al auto propio? */
  sees(c, me) {
    const dx = me.x - c.x,
      dz = me.z - c.z,
      d = Math.hypot(dx, dz),
      ahead = d < 1 || (dx * Math.sin(c.h) - dz * Math.cos(c.h)) / d > 0.2;
    // Uno arriba del puente y otro abajo: de cerca tapa el tablero.
    if (Math.abs((me.lift || 0) - (c.lift || 0)) > 3 && d < 45) return false;
    // Hace rato que no te ven: si andás tranquilo sos uno más, y parado entre los estacionados te tienen que pasar al lado.
    if (this.level && this.lost > 5 && d > (this.quieto > 2 ? 22 : this.tranqui ? 55 : 1e9)) return false;
    // De noche y con las luces apagadas se vería menos; con niebla cerrada, menos (this.murk, 0 a 1). Y por un camino de
    // tierra, la polvareda que levantás te tapa del que viene atrás.
    const far = (this.level ? SEE_CHASE : SEE) * (1 - 0.6 * (this.murk || 0)) * (this.level && c.piso === "tierra" && !this.mojado && me.vx * me.vx + me.vz * me.vz > 150 ? 0.72 : 1);
    if (d > (ahead ? far : this.level ? 45 : BACK) || c.state === "crash" || c.wrecked) return false;
    return d < 12 || clear(this.city.world, c.x, c.z, me.x, me.z);
  }
  /** Lo que llama la atención: sube el nivel (o lo pone en 1). */
  offence(why, level = 1) {
    if (!this.on || this.held > 0) return;
    const was = this.level;
    this.level = clamp(Math.max(was, level), 1, 3);
    if (!was) {
      this.presion = level > 1 ? 0.25 : 0;
      this.revisado.length = this.avisoAt = 0;
      this.time = this.arrest = this.radioAt = 0;
      this.why = why;
      this.fase = "ataque";
      this.faseT = 9;
      this.aire = 12;
      this.sendAt = 0;
      this.blockAt = 12;
    }
    this.lost = 0;
    if (was && why !== "tiempo") this.presion = Math.min(1, this.presion + (this.level > was ? 0.15 : 0.05));
    if (this.level > was) {
      this.say(was ? "sube" : "empieza", { why, level: this.level });
      this.radio(was ? (this.level > 2 ? "todos" : "sube") : "empieza", null, true);
      this.sendAt = Math.min(this.sendAt, 3);
    }
  }
  /**
   * Un cuadro, antes de city.tick. me: el auto propio; limit: máxima de donde está (m/s); hits: golpes contra
   * otros autos en este cuadro [{ v, cop }].
   */
  tick(dt, world, me, { limit = 16, hits = [], vereda = 0 } = {}) {
    if (!this.on) this.corte = null;
    if (!this.on || !world) return;
    this.city.world ??= world;
    this.yo = me;
    if (typeof world.ll === "function" && !((this.lugarT = (this.lugarT || 0) - dt) > 0)) {
      const [lat, lon] = world.ll(me.x, me.z);
      this.lugarT = 5;
      this.lugar = { lat, lon };
    }
    // El que terminó de costado o en el techo no vuelve.
    for (const c of this.city.cars) if (c.cop && c.sway?.fixed && !c.wrecked) this.wreck(c, 9);
    if (this.caza && dt > 0 && !this.caza.tick(dt)) this.caza = null;
    const v = Math.hypot(me.vx, me.vz);
    this.quieto = v < 0.8 ? this.quieto + dt : 0;
    this.tranqui = v < limit * 1.12;
    this.held = Math.max(0, this.held - dt);
    // Un golpe tuyo (contra lo que sea): por un momento no cuenta como que te detienen.
    if (dt > 0) {
      if (this.antes && Math.hypot(me.vx - this.antes[0], me.vz - this.antes[1]) > 3.5) this.golpeado = 1.5;
      this.antes = [me.vx, me.vz];
      this.golpeado = Math.max(0, this.golpeado - dt);
    }
    // Tu recorrido, un punto cada 3 m: los que te siguen pasan por donde pasaste.
    const tail = this.trail.at(-1);
    if (!tail || Math.hypot(tail[0] - me.x, tail[1] - me.z) > 3) {
      if (tail && Math.hypot(tail[0] - me.x, tail[1] - me.z) > 40) this.trail.length = 0;
      this.trail.push([me.x, me.z]);
      if (this.trail.length > 260) this.trail.shift();
    }
    // Mirar cuesta (paredes en el medio): cinco veces por segundo.
    this.lookAt -= dt;
    if (this.lookAt <= 0) {
      const span = 0.2 - this.lookAt;
      this.lookAt = 0.2;
      const eyes = this.cops.filter((c) => this.sees(c, me)),
        was = this.seen;
      this.seen = eyes.length > 0;
      this.eyes = eyes.length;
      if (this.level && this.seen && !was && this.lost > 4) this.radio("visto", eyes[0], true);
      const fast = v > limit * OVER.k + OVER.plus;
      if (!this.level && !this.held) {
        // Medio segundo largo a la vista: pasar rápido por una esquina no alcanza.
        this.notice = this.seen && fast ? this.notice + span : Math.max(0, this.notice - span * 0.5);
        if (this.notice > 0.7) {
          this.notice = 0;
          this.offence("velocidad", v > limit * 2 + 14 ? 2 : 1);
          for (const c of eyes) this.engage(c);
        }
      }
    }
    for (const h of hits) {
      if (h.mine === false) continue; // te chocaron
      if (h.cop && h.v > 2) this.offence("patrullero", h.v > 6 ? this.level + 1 : Math.max(1, this.level));
      else if (this.level && !this.seen && h.v > 3.5) this.aviso(me);
      else if (this.seen && h.v > 3.5) this.offence("choque", this.level ? this.level + (h.v > 9 ? 1 : 0) : 1);
    }
    // Andar por la vereda a la vista (gente.js avisa después de 6 m seguidos; cruzarla para entrar a un garaje, no).
    if (vereda && dt > 0 && this.seen && !this.level && !this.held) {
      this.offence("vereda", 1);
      for (const c of this.cops) if (this.sees(c, me)) this.engage(c);
    }
    if (vereda && this.level && !this.seen && dt > 0) this.aviso(me);
    if (!this.level) return void (this.corte && this.levantar(me));
    this.time += dt;
    const L = LEVELS[this.level];
    if (this.seen) {
      this.lost = 0;
      this.zona = null;
      this.last = { x: me.x, z: me.z, vx: me.vx, vz: me.vz, h: me.h, lift: me.lift || 0 };
      this.revisado.length = 0;
      // Durar también sube, sin apuro: a los 75 s a la vista piden apoyo y a los 170 van todos. A los 45 y 110 no se llegaba a perderlos nunca.
      this.presion = Math.min(1, this.presion + dt / 180);
      const due = this.presion > 0.94 ? 3 : this.presion > 0.42 ? 2 : 1;
      if (due > this.level) this.offence("tiempo", due);
    } else this.buscar(dt, me, L);
    this.last ??= { x: me.x, z: me.z, vx: 0, vz: 0, h: me.h };
    if (this.lost > L.search) {
      this.radio("perdiste", null, true);
      this.say("perdiste", { time: this.time });
      this.standDown();
      return;
    }
    this.ritmo(dt, me, L);
    this.tacticaAt -= dt;
    if (this.tacticaAt <= 0) {
      this.tacticaAt = 0.4;
      this.tactica(me, v);
    }
    this.sendAt -= dt;
    if (this.sendAt <= 0) {
      this.sendAt = 1;
      this.mandar(me, v, L);
    }
    // Desde el nivel 2, cada tanto, un corte adelante.
    this.blockAt -= dt;
    if (this.level > 1 && this.seen && v > 12 && this.blockAt <= 0) this.blockAt = this.block(me) ? suave(75, 38, this.presion) : 3;
    if (this.corte) this.cruzar(me);
    this.detener(dt, me, v);
    if (this.time > this.radioT + 16) this.radio(this.seen ? "sigue" : "busca");
  }
  /** Nadie te ve: la zona donde te buscan se achica con el tiempo, y más rápido si ya saliste de ella. */
  buscar(dt, me, L) {
    if (this.last && this.lost < 0.8 && this.lost + dt >= 0.8) {
      const { x, z, vx, vz } = this.last,
        v = Math.hypot(vx, vz);
      // Grande si ibas rápido: podés estar en cualquier lado.
      this.zona = { x: x + vx * 1.5, z: z + vz * 1.5, r0: clamp(70 + v * 4 + 25 * this.level, 100, 280) };
    }
    const Z = this.zona;
    if (Z) {
      Z.fuera = Math.hypot(me.x - Z.x, me.z - Z.z) > Z.r;
      Z.r = Z.r0 * (1 - 0.8 * clamp(this.lost / L.search, 0, 1));
    }
    const was = this.lost;
    // Sin verte se enfrían: si te agarran de nuevo, arrancan más abajo.
    this.presion = Math.max(0, this.presion - dt / 60);
    this.lost += dt * (Z?.fuera ? 1.35 : 1);
    if (was < 1.5 && this.lost >= 1.5) this.radio("perdido", null, true);
  }
  /** Buscándote, un choque o andar por la vereda se escucha: un vecino llama y la búsqueda se corre para ahí. No cada vez, ni seguido. */
  aviso(me) {
    if (this.lost < 3 || this.time < this.avisoAt) return;
    this.avisoAt = this.time + 14;
    if (this.random() > 0.65) return;
    this.last = { x: me.x, z: me.z, vx: me.vx, vz: me.vz, h: me.h, lift: me.lift || 0 };
    this.lost = Math.max(1.6, this.lost - 5);
    this.zona = { x: me.x, z: me.z, r0: 130, r: 130, fuera: false };
    this.revisado.length = 0;
    for (const c of this.active) c.busca = c.llego = null;
    this.radio("vecino", null, true);
  }
  // Aprietan y aflojan. El respiro llega antes si te tienen pegado, y no hace falta si ya están lejos.
  ritmo(dt, me, L) {
    const cerca = this.active.some((c) => !c.blocking && c.state === "chase" && Math.hypot(c.x - me.x, c.z - me.z) < 32),
      de = ([a, b]) => a + (b - a) * this.random();
    if (this.fase === "ataque") {
      if (cerca) this.faseT -= dt;
      if (this.faseT <= 0) {
        this.fase = "aire";
        this.faseT = de(L.aire) * suave(1.3, 0.85, this.presion);
        for (const c of this.active) c.maniobra = null;
        if (Math.hypot(me.vx, me.vz) > 8) this.radio("aire");
      }
    } else {
      this.faseT -= dt;
      if (this.faseT <= 0) {
        this.fase = "ataque";
        this.faseT = de(L.ataque) * suave(0.7, 1.15, this.presion);
      }
    }
    const v = Math.hypot(me.vx, me.vz);
    // Si parás, no hay respiro que valga: se arriman.
    if (v < 5) this.faseT = this.fase === "aire" ? Math.min(this.faseT, 1.5) : Math.max(this.faseT, 2);
    // En la tierra se ve menos (tu polvareda): aflojando hasta los 85 m te perdían solos, y ahí no te agarraban nunca.
    const tierra = this.active.some((c) => c.piso === "tierra" && !c.blocking),
      quiero = this.fase === "aire" && v > 5 ? (tierra ? 28 + v * 1.1 : 45 + v * 1.8) : 10;
    this.aire += clamp(quiero - this.aire, -5 * dt, 9 * dt);
  }
  // Quién hace qué: uno ataca, los otros se escalonan atrás o cortan por otra calle.
  tactica(me, v) {
    const list = this.active.filter((c) => !c.blocking && c.state === "chase"),
      clock = this.city.clock,
      en = (c) => Math.hypot(c.x - me.x, c.z - me.z);
    list.sort((a, b) => en(a) - en(b));
    list.forEach((c, i) => (c.orden = i));
    // Encerrarte: uno adelante y otro atrás.
    const s = Math.sin(me.h),
      k = -Math.cos(me.h),
      adelante = list.filter((c) => en(c) < 30 && (c.x - me.x) * s + (c.z - me.z) * k > 2);
    const cerca = list.filter((c) => en(c) < 30);
    for (const c of list) c.puesto = "detras";
    if (adelante.length) adelante[0].puesto = "delante";
    else if (cerca.length > 1) cerca[1].puesto = "delante";
    const calle = nearestEdge(this.city.graph, me.x, me.z, 20, me.lift || 0);
    // Tomaste una salida de la autopista con ellos lanzados: a veces no llegan a doblar y siguen de largo.
    const rama = !!calle?.e.ramp;
    if (rama && this.rama === false && v > 14)
      for (const c of list)
        if (en(c) < 130 && c.v > 22 && !(c.larga > 0) && this.random() < 0.3 + 0.35 * (1 - (c.maña || 0.7))) {
          c.larga = 2.2 + this.random();
          c.maniobra = null;
          this.radio("largo", c, true);
        }
    this.rama = rama;
    // Las maniobras vencen o se cortan.
    for (const c of list)
      if (c.maniobra && (clock > c.maniobra.hasta || en(c) > 36 || !c.libre)) {
        c.maniobra = null;
        c.descanso = clock + 3 + 3 * this.random();
      }
    const atacan = list.filter((c) => c.maniobra).length;
    if (this.fase === "ataque" && atacan < (this.level > 2 ? 2 : 1) && v > 5) {
      const c = list.find((c) => !c.maniobra && !c.flanco && !(c.descanso > clock) && !(c.larga > 0) && !(c.rev > 0) && c.libre && en(c) < 26 && c.v > v - 4);
      if (c) {
        const q = calle,
          ancho = q?.e.w || 8;
        // Del lado con más calle, y sólo si entra otro auto a la par.
        const derecha = q ? (me.x - q.x) * -k + (me.z - q.z) * s : 0,
          lado = Math.abs(derecha) < 0.6 ? (c.id % 2 ? 1 : -1) : derecha > 0 ? -1 : 1,
          entra = ancho / 2 + Math.abs(derecha) > 4.1,
          azar = this.random(),
          otro = cerca.some((o) => o !== c && !o.maniobra);
        let tipo = null;
        // Ya hay uno poniéndose adelante: éste te tapa el costado, y quedás en la caja.
        const tapa = entra && list.some((o) => o !== c && o.maniobra?.tipo === "cierra");
        if (tapa) tipo = "aparea";
        else if (q && q.d < ancho / 2 + 1 && entra && (this.level === 1 ? azar < 0.5 && this.time > 12 : azar < (otro ? 0.7 : 0.35))) tipo = this.level === 1 ? "aparea" : "cierra";
        else if (this.level > 1 && this.presion > 0.35 && v > 8 && !(q?.e.seg?.dirt && v > (c.movil === "hilux" ? 25 : 20))) tipo = "empuja";
        if (tipo) {
          c.maniobra = { tipo, lado, hasta: clock + { aparea: 4.5, cierra: 7, empuja: 3 }[tipo] };
          this.radio(tipo === "cierra" || tapa ? "encierra" : tipo, c);
        } else c.descanso = clock + 2;
      }
    }
    // Uno que venga por otro lado y llegue antes que vos a una esquina de adelante, la corta.
    const way = (this.level > 1 || this.presion > SUMA) && v > 7 && this.seen ? this.straight(me, clamp(v * 11, 120, 420)) : null;
    this.flancos(list, me, v, en, way);
    for (const c of list) {
      if (c.corta && (!this.seen || !way || clock > c.corta.hasta || en(c) < 28 || (c.corta.x - me.x) * me.vx + (c.corta.z - me.z) * me.vz < 0)) c.corta = null;
      if (c.corta || !way || c.orden === 0 || en(c) < 45 || (c.huella && !c.flanco) || list.some((o) => o.corta)) continue;
      for (const [n, d] of way.nodes) {
        const suyo = (Math.abs(n.x - c.x) + Math.abs(n.z - c.z)) / (13 + 0.2 * v);
        if (d < 45 || n.edges.length < 3 || suyo > d / v + 0.5) continue;
        // De verdad por dónde iría: un río o las vías en el medio y no llega.
        const p = route(this.city.graph, c.x, c.z, n.x, n.z, 900, c.lift || 0, null, c.h);
        if (!p || largoDe(p) / (13 + 0.2 * v) > d / v + 1.5) break;
        c.flanco = null;
        c.corta = { x: n.x, z: n.z, hasta: clock + d / v + 3 };
        c.planAt = 0;
        this.radio("corta", c);
        break;
      }
    }
  }
  // El segundo y el tercero no van en fila: el que quedó más atrás (o cualquiera cuando aflojan) te acompaña por la calle de al lado, y si doblás para su lado
  // te lo encontrás de frente. A lo sumo uno por costado, y nunca el que va pegado atrás.
  flancos(list, me, v, en, way) {
    const clock = this.city.clock;
    for (const c of list) {
      const F = c.flanco;
      if (F && (!this.seen || v < 7 || c.orden === 0 || clock > F.hasta || en(c) > 260 || (en(c) < 30 && c.libre))) c.flanco = null;
    }
    if (!this.seen || v < 9 || (this.level < 2 && this.presion < SUMA)) return;
    way ??= this.straight(me, clamp(v * 9, 110, 340));
    if (!way) return;
    for (const c of list) {
      if (c.orden === 0 || c.maniobra || c.corta || c.larga > 0 || c.rev > 0 || c.sinFlanco > clock || (en(c) < 45 && this.fase === "ataque")) continue;
      if (c.flanco && clock < c.flanco.mira) continue;
      const de = c.flanco?.lado || (((c.x - me.x) * -me.vz + (c.z - me.z) * me.vx) > 0 ? 1 : -1);
      let q = null,
        lado = 0;
      for (const s of c.flanco ? [de] : [de, -de]) {
        if (list.some((o) => o !== c && o.flanco?.lado === s)) continue;
        q = paralela(way, s, v, pasan);
        if (q) {
          lado = s;
          break;
        }
      }
      if (!q) {
        c.flanco = null;
        continue;
      }
      const nuevo = !c.flanco,
        otra = nuevo || Math.hypot(q.x - c.flanco.x, q.z - c.flanco.z) > 5;
      c.flanco = { x: q.x, z: q.z, evita: q.evita, lado, mira: clock + 1.6, hasta: nuevo ? clock + 14 : c.flanco.hasta };
      if (otra) c.planAt = 0;
      if (nuevo) this.radio("paralela", c);
    }
  }
  // Refuerzos: primero los patrulleros que ya andaban cerca; si no hay, llegan de afuera de la vista.
  mandar(me, v, L) {
    // El que quedó muy atrás o trabado avisa y deja el lugar, cuando no se lo ve.
    for (const c of this.active) {
      if (c.blocking) continue;
      const d = Math.hypot(c.x - me.x, c.z - me.z);
      c.lejos = d > (v > 14 ? 130 : 170) && (c.v < v + 2 || d > 260) ? (c.lejos || 0) + 1 : 0;
      if (c.lejos > 4 && this.hidden(c, me)) this.release(c);
    }
    const n = this.active.filter((c) => !c.blocking).length;
    // Con uno solo atrás tuyo, al medio minuto se suma otro: no ataca, va por la calle de al lado (flancos).
    if (this.lost > 6 || n >= L.cars + (this.level === 1 && this.presion > SUMA ? 1 : 0)) return;
    // El reemplazo tarda: romper o perder a uno tiene premio. El primero de una persecución, no.
    if (this.time > 3 && !(this.turno > 0)) return void (this.turno = L.relevo * (0.7 + 0.6 * this.random()) * suave(1.35, 0.85, this.presion));
    if (this.turno > 0 && (this.turno -= 1) > 0) return;
    this.turno = 0;
    const en = (c) => Math.hypot(c.x - me.x, c.z - me.z),
      idle = this.cops.filter((c) => !c.hunt && !c.wrecked && !c.post && c.state === "drive").sort((a, b) => en(a) - en(b))[0];
    let c = null;
    if (idle && en(idle) < (v > 14 ? 130 : 240)) this.engage((c = idle));
    else c = (v > 14 && this.random() < 0.6 && this.cutOff(me)) || this.reinforce(me, 110, v > 22 ? 330 : 260);
    if (c) this.radio("apoyo", c);
    else this.turno = 2;
  }
  // Detenido: casi quieto con uno encima. Encerrado entre dos, 2,5 s; con uno solo, 4,5: todavía te podés ir.
  detener(dt, me, v) {
    const s = Math.sin(me.h),
      k = -Math.cos(me.h),
      cerca = this.active.filter((c) => Math.hypot(c.x - me.x, c.z - me.z) < 9 && Math.abs((c.lift || 0) - (me.lift || 0)) < 2.5 && c.v < 4 && c.state === "chase"),
      f = cerca.map((c) => (c.x - me.x) * s + (c.z - me.z) * k);
    this.encerrado = cerca.length > 1 && Math.max(...f) > 1 && Math.min(...f) < 1;
    // Forcejeando en el lugar (adelante y atrás, contra una pared) también: no salió de 7 m en 8 s.
    const A = this.ancla;
    if (!A || !cerca.length || Math.hypot(me.x - A.x, me.z - A.z) > 7) this.ancla = { x: me.x, z: me.z, t: 0 };
    else A.t += dt;
    if (cerca.length && (v < 1.6 || (this.ancla.t > 8 && v < 5)) && !this.golpeado) this.arrest += dt * (this.encerrado ? 1 : 0.56);
    else this.arrest = Math.max(0, this.arrest - dt * (cerca.length && v < 1.6 ? 0.2 : 1.5));
    if (this.arrest > 2.5) {
      this.radio("detenido", cerca[0], true);
      this.say("detenido", { why: this.why, time: this.time });
      this.standDown();
      this.held = 3.5;
    }
  }
  // Se terminó: los patrulleros vuelven a manejar como los demás.
  standDown() {
    for (const c of this.active) this.release(c);
    this.level = 0;
    this.last = this.zona = null;
    this.arrest = this.lost = this.notice = this.turno = 0;
  }
  release(c) {
    c.hunt = c.blocking = false;
    c.presa = null;
    c.path = c.maniobra = c.corta = c.flanco = c.busca = c.llego = null;
    c.larga = c.rev = 0;
    if (c.state !== "chase") return;
    const q = nearestEdge(this.city.graph, c.x, c.z, 40, c.lift || 0);
    if (!q) return void (c.gone = true);
    const dir = Math.sin(c.h) * q.e.ux - Math.cos(c.h) * q.e.uz < 0 ? -1 : 1;
    c.route = [{ e: q.e, dir, lane: 0, t0: 0, t1: q.e.len }];
    c.t = dir > 0 ? q.t * q.e.len : (1 - q.t) * q.e.len;
    c.v = Math.min(c.v, 8);
    // Si quedó de contramano o lejos de la calle, rejoin lo resuelve (o se lo saca cuando no se vea).
    this.city.rejoin(c);
  }
  /** Un patrullero estacionado en un control (vida.js): mira, y sale si te escapás. t: a lo largo de su sentido. */
  post({ x, z, h, e, dir, t }) {
    if (e.dead || this.city.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 6)) return null;
    const c = this.city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, t);
    if (!c) return null;
    Object.assign(c, { x, z, h, v: 0, vx: 0, vz: 0, yaw: 0, state: "chase", blocking: true, post: true });
    return c;
  }
  unpost(c) {
    if (c?.post) c.gone = true;
  }
  engage(c) {
    if (c.hunt || c.wrecked) return;
    if (c.post) c.post = c.blocking = false;
    c.hunt = true;
    c.path = c.maniobra = c.corta = c.flanco = c.busca = c.llego = null;
    c.planAt = c.larga = c.corre = c.lejos = 0;
    c.jam = c.rev = 0;
    c.spin = false;
    if (c.state === "drive" || (c.state === "stunned" && c.timer < Infinity)) c.state = "chase";
  }
  // ¿Se lo vería aparecer en (x, z)? Más allá de lo que city.js mantiene alrededor, un auto es un punto.
  seVe(x, z) {
    const eye = this.city.eye;
    if (!eye) return false;
    const d = Math.hypot(x - eye.x, z - eye.z) || 1;
    return d < Math.max(300, (this.city.reach || 260) * 0.92) && ((x - eye.x) * eye.fx + (z - eye.z) * eye.fz) / d > 0.3 && clear(this.city.world, eye.x, eye.z, x, z);
  }
  // Un patrullero nuevo en una calle a entre `a` y `b` metros, donde no se lo ve aparecer.
  reinforce(me, a, b) {
    const v = Math.hypot(me.vx, me.vz) || 1,
      ux = me.vx / v,
      uz = me.vz / v;
    const mia = nearestEdge(this.city.graph, me.x, me.z, 20, me.lift || 0)?.e,
      auto = !!mia && partida(mia);
    const all = [...this.city.graph.near(me.x, me.z, b)].filter((e) => e.len > 14 && pasan(e) && !e.dead);
    for (let i = 0; i < 40 && all.length; i++) {
      const e = all[Math.floor(this.random() * all.length)],
        t = 6 + this.random() * (e.len - 12),
        x = e.ax + e.ux * t,
        z = e.az + e.uz * t,
        dx = x - me.x,
        dz = z - me.z,
        d = Math.hypot(dx, dz);
      if (d < a || d > b) continue;
      let dir = dx * e.ux + dz * e.uz > 0 ? -1 : 1,
        va = Math.min(e.speed, 16);
      const cos = e.ux * ux + e.uz * uz,
        frente = (dx * ux + dz * uz) / d;
      if (partida(e)) {
        // De la otra mano de la autopista no puede cruzar: sólo la tuya, o una rama que entra a ella.
        dir = e.oneway;
        if (cos * dir < 0.3) continue;
      }
      if (v > 14) {
        // Yendo rápido: que salga al cruce, o que ya viniera atrás tuyo por la misma calle con envión.
        if (frente < -0.85 && Math.abs(cos) > 0.85 && Math.abs(dx * uz - dz * ux) < 14) {
          dir = e.oneway || Math.sign(cos);
          va = Math.min(v + 3, e.speed * 1.35, 42);
        } else if (frente < 0.6 && i < 26) continue;
        // Adelante y para el mismo lado: despacio, que lo pases y arranque.
        else if (cos * dir > 0.8) va = Math.min(va, v * 0.6);
      }
      if (this.seVe(x, z)) continue;
      if (this.city.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 14)) continue;
      // Vas por la autopista y éste sale de una calle de al lado: sólo si de verdad hay por dónde subir. Si no, terminaba contra el alambrado.
      if (auto && !partida(e)) {
        const p = route(this.city.graph, x, z, me.x, me.z, 1500, 0, me.lift || 0, Math.atan2(e.ux * dir, -e.uz * dir));
        let L = 0;
        for (let k = 1; p && k < p.length; k++) L += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
        if (!p || L > 2 * d + 120) continue;
      }
      const c = this.city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? t : e.len - t);
      if (!c) continue;
      c.v = va;
      c.vx = Math.sin(c.h) * va;
      c.vz = -Math.cos(c.h) * va;
      this.engage(c);
      return c;
    }
    return null;
  }
  // Lo que hay siguiendo derecho `left` metros por la calle por la que vas: { e, dir, left (m desde que empieza), room,
  // nodes: esquinas pasadas [nudo, a cuántos metros] } o null.
  straight(me, left) {
    let q = nearestEdge(this.city.graph, me.x, me.z, 20, me.lift || 0);
    if (!q || q.d > q.e.w / 2 + 3) return null;
    const total = left,
      nodes = [];
    let dir = me.vx * q.e.ux + me.vz * q.e.uz < 0 ? -1 : 1,
      e = q.e,
      room = (dir > 0 ? 1 - q.t : q.t) * e.len;
    // Sin salir del tramo en el que estás, se cuenta desde vos y no desde donde empieza: en los de las rutas, de medio kilómetro, el corte
    // salía al lado tuyo o atrás.
    if (room >= left) return { nodes, e, dir, left: e.len - room + left };
    for (let k = 0; k < 40 && room < left; k++) {
      left -= room;
      const n = dir > 0 ? e.b : e.a;
      nodes.push([n, total - left, e]);
      let next = null,
        turn = 0.8;
      for (const o of n.edges) {
        if (o === e) continue;
        const od = o.a === n ? 1 : -1,
          c = (o.ux * e.ux + o.uz * e.uz) * od * dir;
        if (c > turn) [turn, next] = [c, [o, od]];
      }
      if (!next) return { nodes, e: null };
      [e, dir] = next;
      room = e.len;
    }
    return { nodes, e: room < left ? null : e, dir, left };
  }
  // Uno que sale por la transversal de una esquina que tenés adelante, a unos segundos: el que se escapa derecho y
  // rápido se lo cruza; el que dobla antes, no. Aparece detrás de las casas de la esquina.
  cutOff(me) {
    const v = Math.hypot(me.vx, me.vz),
      way = this.straight(me, clamp(v * 9, 140, 260));
    if (!way) return null;
    for (const [n, d, from] of way.nodes.reverse()) {
      if (d < v * 3.5 || d < 80) continue;
      for (const e of n.edges) {
        if (e === from || !pasan(e) || e.dead || e.len < 30 || Math.abs(e.ux * from.ux + e.uz * from.uz) > 0.7) continue;
        // Tan lejos de la esquina como para llegar casi a la par (~11 m/s de promedio desde parado).
        const t = clamp((d / v) * 11 - 10, 24, Math.min(90, e.len - 5)),
          out = e.a === n,
          k = out ? t : e.len - t,
          x = e.ax + e.ux * k,
          z = e.az + e.uz * k;
        if (partida(e) && e.oneway !== (out ? -1 : 1)) continue;
        if (this.seVe(x, z)) continue;
        if (this.city.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 12)) continue;
        const c = this.city.spawnCop({ e, dir: out ? -1 : 1, lane: 0, t0: 0, t1: e.len }, e.len - t);
        if (!c) continue;
        this.engage(c);
        return c;
      }
    }
    return null;
  }
  // Un corte en la calle por la que vas, donde todavía no se ve: uno o dos patrulleros cruzados, conos y, en ruta o autopista,
  // una tira de pinches. Siempre queda un costado libre, y con tiempo para verlo.
  block(me) {
    if (this.corte) return false;
    const v = Math.hypot(me.vx, me.vz),
      lejos = this.city.reach || 260,
      lugares = [];
    for (let d = Math.max(150, v * 5.5); d < Math.min(lejos + 62, 580); d += 22) {
      const way = this.straight(me, d);
      if (!way?.e) break;
      lugares.push({ ...way, vale: valeCortar({ e: way.e, d }, way.nodes, pasan) });
    }
    // Donde menos lugar te quede para doblar antes, no el primero que aparezca (reparto.js).
    for (const { e, dir, left } of lugares.sort((a, b) => b.vale - a.vale)) {
      if (e.len < 12 || e.ramp || e.ring || e.high || !pasan(e) || (e.w < 6.5 && !e.seg?.dirt)) continue;
      const t = clamp(dir > 0 ? left : e.len - left, 5, e.len - 5),
        x = e.ax + e.ux * t,
        z = e.az + e.uz * t;
      // Lejos de las esquinas, y donde no se lo vea armarse (ni de un cordón ni del otro: el auto cruzado asoma antes que el centro).
      if (Math.min(t, e.len - t) < 6 || [-1, 0, 1].some((k) => this.seVe(x - (e.uz * k * e.w) / 2, z + (e.ux * k * e.w) / 2)) || this.city.cars.some((c) => Math.hypot(c.x - x, c.z - z) < 16)) continue;
      const ux = e.ux * dir,
        uz = e.uz * dir,
        lado = this.random() < 0.5 ? -1 : 1,
        n = e.w > 11.5 && this.level > 2 ? 2 : 1,
        // En un camino angosto se cruza con media camioneta en la banquina: queda libre el otro costado, con el pasto. En una ruta común, algo más de media calzada.
        mete = e.w < 6.5 ? 2 : e.w < 8.5 ? 3.3 : 4.2,
        at = (f, s) => [x + ux * f - uz * s * lado, z + uz * f + ux * s * lado];
      const autos = [];
      for (let i = 0; i < n; i++) {
        const c = this.city.spawnCop({ e, dir, lane: 0, t0: 0, t1: e.len }, dir > 0 ? t : e.len - t);
        if (!c) break;
        [c.x, c.z] = at(0, e.w / 2 + 2.7 - mete - i * 5);
        c.h = Math.atan2(-uz * lado, -ux * lado) + 0.25 * lado;
        c.v = c.vx = c.vz = 0;
        c.hunt = c.blocking = true;
        c.state = "chase";
        autos.push(c);
      }
      if (!autos.length) return false;
      // Lo que queda tapado, desde el borde: hasta `tapa`.
      const tapa = Math.min(e.w - (mete < 4 ? 2.8 : 3.6), mete + (autos.length - 1) * 5),
        conos = [],
        ruta = e.speed > 69 / 3.6 && !e.seg?.dirt;
      for (let i = 0; i < 7; i++) conos.push(at(-6 - i * 6, e.w / 2 - 0.4 - tapa * (1 - i / 6.5)));
      const C = (this.corte = { x, z, ux, uz, w: e.w, lado, conos, autos, pinches: null, pasado: 0, y: me.lift || 0 });
      if (ruta) {
        // La tira, unos metros antes de los autos y sólo del lado tapado.
        const [ax, az] = at(-9, e.w / 2),
          [bx, bz] = at(-9, e.w / 2 - Math.min(tapa + 0.8, e.w - 3.4));
        C.pinches = { ax, az, bx, bz };
      }
      this.say("corte", { pinches: ruta });
      this.radio(ruta ? "pinches" : "corte", autos[0], true);
      return true;
    }
    return false;
  }
  // ¿Pisaste los pinches? Y cuando el corte quedó atrás, se levanta.
  cruzar(me) {
    const C = this.corte,
      P = C.pinches,
      was = C.yo;
    C.yo = [me.x, me.z];
    if (P && was && !C.pisado) {
      const dx = P.bx - P.ax,
        dz = P.bz - P.az,
        L = Math.hypot(dx, dz),
        nx = -dz / L,
        nz = dx / L,
        a = (was[0] - P.ax) * nx + (was[1] - P.az) * nz,
        b = (me.x - P.ax) * nx + (me.z - P.az) * nz;
      if (a < 0 !== b < 0 && Math.abs(a - b) < 8) {
        const t = ((me.x - P.ax) * dx + (me.z - P.az) * dz) / L,
          c = Math.cos(me.h),
          s = Math.sin(me.h);
        // Qué rueda de adelante: la izquierda a -0,75 m y la derecha a +0,75.
        for (const [i, r] of [[0, -0.75], [1, 0.75]]) {
          const w = t + ((c * r * dx + s * r * dz) / L || 0);
          if (w < 0 || w > L) continue;
          C.pisado = true;
          this.say("pinches", { rueda: i });
          this.radio("pinchado", null, true);
          break;
        }
      }
    }
    const f = (me.x - C.x) * C.ux + (me.z - C.z) * C.uz;
    if (f > 0) C.pasado = 1;
    if ((C.pasado && f > 60) || Math.hypot(me.x - C.x, me.z - C.z) > 620 || this.time > (C.hasta ??= this.time + 45)) this.levantar(me);
  }
  levantar(me) {
    const C = this.corte;
    if (this.seVe(C.x, C.z) && Math.hypot(me.x - C.x, me.z - C.z) < 400) return;
    for (const c of C.autos) if (c.blocking && c.hunt) (c.blocking = false), this.release(c);
    this.corte = null;
  }

  /** Maneja un patrullero que persigue (city.js drive). Auto real: dobla con lo que agarra y choca (patrulla.js). */
  drive(c, dt, me) {
    if (c.presa && this.caza?.rival === c.presa) return this.caza.drive(c, dt);
    manejar(this, c, dt, me);
  }
  // ¿No se lo ve? (lejos y fuera de cámara, o con casas en el medio)
  hidden(c, me) {
    const d = Math.hypot(c.x - me.x, c.z - me.z),
      eye = this.city.eye;
    if (d < 45) return false;
    if (!eye) return true;
    const x = c.x - eye.x,
      z = c.z - eye.z;
    return (x * eye.fx + z * eye.fz) / (Math.hypot(x, z) || 1) < 0.3 || !clear(this.city.world, eye.x, eye.z, c.x, c.z);
  }
  // Trabado sin salida: vuelve al medio de la calle, apuntando hacia vos.
  unstick(c) {
    const q = nearestEdge(this.city.graph, c.x, c.z, 60, c.lift || 0);
    if (!q || this.city.cars.some((o) => o !== c && Math.hypot(o.x - q.x, o.z - q.z) < 6)) return;
    const g = this.last || q,
      dir = (g.x - q.x) * q.e.ux + (g.z - q.z) * q.e.uz < 0 ? -1 : 1;
    Object.assign(c, { x: q.x, z: q.z, h: Math.atan2(q.e.ux * dir, -q.e.uz * dir), v: 0, vx: 0, vz: 0, yaw: 0, rev: 0, stuck: 0, planAt: 0, solids: null, ahead: null });
  }
  /**
   * Un golpe del auto propio (city.js collide, con las velocidades ya cambiadas). Si quedó yendo muy de costado o girando,
   * a más de 40 km/h, las gomas ya no lo sostienen: hace un trompo y tarda en volver, o vuelca. Lo que cuenta es de dónde
   * viene el golpe: de atrás, a la misma velocidad, no pasa nada.
   */
  struck(c, v) {
    const s = Math.sin(c.h),
      co = Math.cos(c.h),
      side = c.vx * co + c.vz * s,
      speed = Math.hypot(c.vx, c.vz);
    if (c.wrecked) return;
    if (speed > 19 && Math.abs(side) > 7.5 && !c.sway?.fixed) {
      c.sway ??= { roll: 0, pitch: 0, wr: 0, wp: 0 };
      // Muerde con las cuatro de costado: pasa el punto de equilibrio.
      c.sway.wr = -Math.sign(side) * Math.max(3.4, Math.abs(c.sway.wr));
      c.sway.tumble = true;
    }
    const loose = speed > 11 && (Math.abs(c.yaw) > 1.3 || Math.abs(side) > Math.max(3, 0.28 * speed));
    if (c.sway?.tumble || loose) {
      if (!c.spin) this.say(c.sway?.tumble ? "vuelca" : "trompo");
      c.spin = true;
      // Yéndose de costado la cola pierde primero: la trompa gira para el otro lado aunque el golpe haya sido al medio.
      const spin = Math.min(2.5, Math.abs(side) * 0.3);
      if (Math.abs(c.yaw) < spin) c.yaw = -Math.sign(side) * spin;
      c.yaw = clamp(c.yaw, -4.5, 4.5);
      c.state = "crash";
      c.v = 0;
    }
    this.hurt(c, v * 0.8);
  }
  // Los golpes se suman: aguantan varios medianos o uno muy fuerte.
  hurt(c, v) {
    if (v > 5) c.beaten = (c.beaten || 0) + v - 5;
    if (c.beaten > 13) this.wreck(c, v);
  }
  // Quedó fuera de combate.
  wreck(c, v) {
    c.wrecked = true;
    c.hunt = false;
    c.maniobra = c.corta = c.flanco = null;
    c.hurt = Math.max(c.hurt || 0, v);
    c.state = "crash";
    this.say("fuera");
    if (this.level) this.radio("fuera", c, true);
  }
}
