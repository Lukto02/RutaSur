// La persecución del otro: cuando la policía corta una picada, un móvil se le va atrás al rival (picadas.js) y lo agarra o lo pierde.
// Es una versión corta de police.js para un auto del tránsito: lo mismo que patrulla.js necesita saber (por dónde anduvo, si lo ven, hace cuánto que no)
// pero sin niveles, sin búsqueda ni cortes. El rival se escapa como puede (city.js lo maneja); si queda parado con un móvil encima, cae.
import { manejar } from "./patrulla.js";

const { hypot } = Math;
const PIERDE = 5.5, // s sin verlo para dejarlo ir
  CAE = 1.6, // s parado con un móvil encima
  DURA = 75, // s de persecución como mucho
  QUEDA = 30; // s que se quedan con el detenido

export class Caza {
  /** pol: la Police de siempre; rival: el auto del tránsito. */
  constructor(pol, rival) {
    Object.assign(this, { pol, rival, city: pol.city, seen: false, lost: 0, time: 0, last: null, trail: [], revisado: [], zona: null, fase: "ataque", aire: 9, level: 1, quieto: 0, tranqui: false, cayo: 0, parado: 0, vio: false, intentos: 0, manda: 1.5, mira: 0 });
  }
  get cops() {
    return this.city.cars.filter((c) => c.presa === this.rival && !c.remove);
  }
  get active() {
    return this.cops.filter((c) => c.hunt);
  }
  // Lo que patrulla.js le pide a police.js.
  get mojado() {
    return this.pol.mojado;
  }
  get murk() {
    return this.pol.murk;
  }
  get push() {
    return this.pol.push;
  }
  /** El auto propio, que para este móvil es uno más a esquivar. */
  get propio() {
    return this.pol.yo;
  }
  random() {
    return this.pol.random();
  }
  hidden(c, me) {
    return this.pol.hidden(c, me);
  }
  unstick(c) {
    this.pol.unstick.call(this, c);
  }
  hurt(c, v) {
    this.pol.hurt(c, v);
  }
  toma(c) {
    this.pol.engage(c);
    c.presa = this.rival;
    c.orden = this.active.length - 1;
  }
  drive(c, dt) {
    // Le viene de atrás por la misma calle: sigue derecho despacio y se deja pasar. Pegando la vuelta para ir a buscarlo, el otro pasaba y había que
    // darla de nuevo: perdía cien metros.
    const r = this.rival,
      s = Math.sin(c.h),
      k = -Math.cos(c.h),
      dx = r.x - c.x,
      dz = r.z - c.z,
      atras = -(dx * s + dz * k);
    if (atras > 2 && atras < 130 && Math.abs(dx * k - dz * s) < 9 && r.vx * s + r.vz * k > 7 && !(c.larga > 0.7)) c.larga = 0.7;
    manejar(this, c, dt, this.rival);
  }
  /** Un cuadro. Falso: se terminó. */
  tick(dt) {
    const { rival: r, pol } = this;
    if (!this.city.cars.includes(r)) return this.termina();
    this.time += dt;
    if (this.cayo) {
      // Los móviles se quedan con él un rato; después se lo llevan (cuando no se vea).
      r.v = r.vx = r.vz = 0;
      if (this.time < this.cayo + QUEDA) return true;
      r.gone = true;
      return this.termina();
    }
    const v = hypot(r.vx, r.vz),
      tail = this.trail.at(-1);
    if (!tail || hypot(tail[0] - r.x, tail[1] - r.z) > 3) {
      this.trail.push([r.x, r.z]);
      if (this.trail.length > 160) this.trail.shift();
    }
    if ((this.mira -= dt) <= 0) {
      this.mira = 0.25;
      this.seen = this.cops.some((c) => c.hunt && pol.sees.call(this, c, r));
    }
    // Hasta que lo tenga a la vista por primera vez va para donde le dicen; ahí recién lo puede perder.
    this.vio ||= this.seen || this.time > 18;
    this.lost = this.seen ? 0 : this.vio ? this.lost + dt : Math.min(1, this.lost + dt);
    if (this.seen || !this.last) this.last = { x: r.x, z: r.z, vx: r.vx, vz: r.vz, h: r.h, lift: r.lift || 0 };
    const van = this.active;
    // Nadie lo sigue todavía: uno que andaba por ahí, o el que llega de afuera de la vista.
    if (!van.length) {
      this.lost = Math.min(this.lost, 1);
      if ((this.manda -= dt) <= 0) {
        this.manda = 2;
        const en = (c) => hypot(c.x - r.x, c.z - r.z),
          suelto = pol.cops.filter((c) => !c.hunt && !c.wrecked && !c.post && c.state === "drive" && en(c) < 130).sort((a, b) => en(a) - en(b))[0],
          c = suelto || (++this.intentos > 6 ? null : pol.reinforce(r, 45, 170));
        if (c) {
          this.toma(c);
          pol.radio("reparten", c);
        } else if (this.intentos > 6) return this.termina();
      }
      return true;
    }
    const encima = van.some((c) => c.state === "chase" && hypot(c.x - r.x, c.z - r.z) < 11 && c.v < 5);
    this.parado = encima && v < 1.6 ? this.parado + dt : 0;
    if (this.parado > CAE) {
      this.cayo = this.time;
      this.aire = 6;
      pol.radio("otrocae", van[0], true);
      pol.say("cayo", { nombre: r.picada?.nombre || "" });
      return true;
    }
    if (this.lost > PIERDE || this.time > DURA) return this.termina();
    return true;
  }
  termina() {
    for (const c of this.cops) this.pol.release(c);
    return false;
  }
}
