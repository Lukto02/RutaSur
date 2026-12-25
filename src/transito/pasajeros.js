// Los que suben y bajan del colectivo (colectivos.js): los que esperaban en la vereda hacen fila en la puerta de adelante y suben de a uno; por la
// del medio se bajan algunos y siguen caminando. Mientras tanto los mueve este archivo, con el paso de agentes.js; después vuelven a gente.js.
// Si el auto propio se les viene encima, se los devuelve enseguida: gente.js los salva, como a todos.
import { andar } from "../policia/agentes.js";
import { POSE } from "../gente/gente.js";
import { puertaEn } from "./colectivos.js";

const { sin, cos, hypot, min, max } = Math;
const CERCA = 60, // m: más lejos no se ve
  FILA = 11; // m a los que está el que espera

export class Pasajeros {
  constructor(random = Math.random) {
    this.gente = []; // para el dibujo
    this.random = random;
  }
  reset() {
    this.gente.length = 0;
  }
  tick(dt, { p, city, gente }) {
    if (!(dt > 0)) return;
    for (const c of city.cars) if (c.kind === "bus" && c.puertas > 0.7 && c.dwell > 0 && c.parada && !c.parada.subio && hypot(c.x - p.x, c.z - p.z) < CERCA) this.abrio(c, gente);
    if (!this.gente.length) return;
    const V = hypot(p.vx || 0, p.vz || 0),
      y = (x, z) => gente.piso(x, z),
      fila = new Map();
    let k = 0;
    for (const a of this.gente) if (city.cars.includes(a.bus) && !this.mueve(a, dt, p, V, gente, y, fila)) this.gente[k++] = a;
    this.gente.length = k;
  }
  abrio(c, gente) {
    const G = c.parada,
      puerta = puertaEn(c, 0.4),
      s = sin(c.h),
      k = cos(c.h);
    G.subio = true;
    const suben = gente.list
      .filter((a) => a.e === "parado" && a.tipo === "parada" && !a.oculto && hypot(a.x - puerta.x, a.z - puerta.z) < FILA && (a.x - c.x) * k + (a.z - c.z) * s > c.wid)
      .sort((a, b) => hypot(a.x - puerta.x, a.z - puerta.z) - hypot(b.x - puerta.x, b.z - puerta.z))
      .slice(0, 5);
    let lejos = 0;
    for (const a of suben) {
      gente.list.splice(gente.list.indexOf(a), 1);
      Object.assign(a, { e: "sube", bus: c, t: 0, va: 0, pose: POSE.nada });
      lejos = max(lejos, hypot(a.x - puerta.x, a.z - puerta.z));
      this.gente.push(a);
    }
    // Los que bajan, por la del medio; sólo si hay vereda de ese lado.
    const e = c.route?.[0]?.e,
      lado = e && !c.route[0].e.metro ? c.route[0].dir : 0, // la derecha de su mano
      n = lado ? min(3, Math.floor(this.random() * 4)) : 0;
    for (let i = 0; i < n && gente.list.length < gente.max; i++) {
      const q = puertaEn(c, -0.35, true),
        a = gente.nuevo(q.x, q.z, c.h + Math.PI / 2);
      gente.list.splice(gente.list.indexOf(a), 1);
      Object.assign(a, { e: "baja", bus: c, t: -0.4 - 1.1 * i, va: 0, alto: 0.4, lado: gente.lado(e, lado), dir: this.random() < 0.5 ? 1 : -1, carril: 1, quiere: 2 });
      this.gente.push(a);
    }
    // El chofer espera a que suban todos, sin exagerar.
    G.gente = min(10, max(0, suben.length * 1.4 + lejos / 1.4 - 4));
  }
  /** Un paso; true: ya no es de acá. */
  mueve(a, dt, p, V, gente, y, fila) {
    const c = a.bus;
    a.t += dt;
    if (a.e === "sube2") {
      // Del cordón al escalón y adentro.
      const u = min(1, a.t / 0.7),
        q = puertaEn(c, -0.6);
      a.x += (q.x - a.x) * min(1, dt * 4);
      a.z += (q.z - a.z) * min(1, dt * 4);
      a.alto = 0.45 * u;
      return u >= 1;
    }
    const viene = V > 3 && hypot(a.x - p.x, a.z - p.z) < 5 + V * 1.1 && (p.x - a.x) * p.vx + (p.z - a.z) * p.vz < 0,
      cerro = c.state !== "drive" || !(c.puertas > 0.6);
    if (viene || (cerro && !(a.e === "baja" && a.t > 0)) || a.t > 16) return this.suelta(a, gente);
    if (a.e === "baja") {
      if (a.t < 0) return false;
      const q = puertaEn(c, 1.6, true),
        u = min(1, a.t / 0.7);
      a.alto = 0.4 * (1 - u);
      return andar(a, q.x, q.z, dt, { vel: 1.3, y }) < 0.25 || a.t > 5 ? this.suelta(a, gente) : false;
    }
    // La fila, a lo largo del colectivo, para el lado de la cola.
    const i = fila.get(c) || 0,
      q = puertaEn(c, i ? 0.75 : 0.35),
      x = q.x - sin(c.h) * 0.65 * i,
      z = q.z + cos(c.h) * 0.65 * i;
    fila.set(c, i + 1);
    const falta = andar(a, x, z, dt, { vel: 1.7, hq: i ? c.h : c.h - Math.PI / 2, y });
    if (!i && falta < 0.3) (a.e = "sube2"), (a.t = 0), (a.v = 1), (a.va = 1), (a.h = c.h - Math.PI / 2);
    return false;
  }
  suelta(a, gente) {
    a.alto = 0;
    a.bus = null;
    a.camino ||= [];
    a.camino.length = 0;
    if (a.ring || a.lado) {
      Object.assign(a, { e: "vuelve", hasta: gente.reloj + 12, meta2: null, tipo: null });
      gente.list.push(a);
    }
    return true;
  }
}
