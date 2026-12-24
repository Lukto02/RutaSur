// Clima del modo libre: qué tiempo hace y cómo pasa de uno a otro. No toca nada de three: main.js le
// pasa `state` a overcast (rain.js), a la lluvia que cae y al piso mojado. En "auto" cada tiempo dura
// unos minutos y el que sigue sale de los que tienen sentido (de despejado no se pasa a tormenta).
// Con `region` (clima-regional.js) el que sigue sale de lo que pasa en ese lugar, ese mes y a esa hora, y las tormentas se ven venir.
import { esZonda, pesosDe } from "./clima-regional.js";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// cloud: cielo cubierto; rain: cuánto llueve; fog: niebla; storm: relámpagos y cielo más oscuro; viento: 1 son 25 m/s; polvo: tierra en
// el aire; nieve: cuánto nieva (0 a 1).
const CALMA = { cloud: 0, rain: 0, fog: 0, storm: 0, viento: 0, polvo: 0, nieve: 0 };
export const CLIMAS = {
  despejado: { ...CALMA, name: "Despejado" },
  nublado: { ...CALMA, name: "Nublado", cloud: 0.7, fog: 0.04 },
  llovizna: { ...CALMA, name: "Llovizna", cloud: 0.9, rain: 0.35, fog: 0.1 },
  lluvia: { ...CALMA, name: "Lluvia", cloud: 1, rain: 1, viento: 0.2 },
  tormenta: { ...CALMA, name: "Tormenta", cloud: 1, rain: 1, fog: 0.08, storm: 1, viento: 0.55 },
  niebla: { ...CALMA, name: "Niebla", cloud: 0.6, fog: 1 },
  ventoso: { ...CALMA, name: "Viento fuerte", cloud: 0.12, viento: 0.62 },
  polvo: { ...CALMA, name: "Viento y polvo", cloud: 0.15, viento: 0.72, polvo: 1 },
  nevada: { ...CALMA, name: "Nieve", cloud: 0.95, fog: 0.12, viento: 0.12, nieve: 1 },
};
export const ORDEN = Object.keys(CLIMAS);
// Qué puede venir después y con qué peso.
export const SIGUE = {
  despejado: { nublado: 3, niebla: 0.6 },
  nublado: { despejado: 3, llovizna: 2, lluvia: 1, niebla: 0.4 },
  llovizna: { lluvia: 2, nublado: 2 },
  lluvia: { tormenta: 1.4, llovizna: 2 },
  tormenta: { lluvia: 2, llovizna: 1 },
  niebla: { despejado: 2, nublado: 2 },
  ventoso: { despejado: 2, nublado: 1 },
  polvo: { ventoso: 2, despejado: 1 },
  nevada: { nublado: 1 },
};
// Segundos que dura cada tiempo en automático (mínimo y máximo).
const DURA = { despejado: [150, 330], nublado: [80, 180], llovizna: [60, 130], lluvia: [80, 170], tormenta: [60, 130], niebla: [70, 150], ventoso: [90, 200], polvo: [70, 150], nevada: [90, 200] };
const KEYS = ["cloud", "rain", "fog", "storm", "viento", "polvo", "nieve"];
// La tormenta que viene: desde dónde se la ve (km) y a cuánto anda. Una de verdad va a unos 40 km/h; el reloj del juego corre 30 veces
// más rápido, así que son ~0,33 km por segundo: dos minutos desde que asoma hasta que llega.
export const FRENTE = { lejos: 40, paso: 0.33, sobre: 5 };

export class Weather {
  constructor({ start = "despejado", auto = true, random = Math.random } = {}) {
    this.random = random;
    this.auto = auto;
    this.aire = null; // climaEn del lugar
    this.pesos = null;
    this.frente = null; // { rumbo: de dónde viene (grados), d: km, viene }
    this.rumbo = 225; // de dónde sopla
    this.reloj = 0;
    this.racha = 1;
    this.manto = 0; // nieve en el piso
    this.zonda = false;
    this.set(start, true);
  }
  /** Cambia el tiempo: de a poco (en ~12 s si lo pidió alguien) o ya (`now`). */
  set(id, now = false, seconds = 12) {
    if (!CLIMAS[id]) return;
    this.id = id;
    this.frente = null;
    this.goal = Object.fromEntries(KEYS.map((k) => [k, CLIMAS[id][k]]));
    // El viento de fondo del lugar, también con sol.
    if (this.auto && this.aire) this.goal.viento = Math.max(this.goal.viento, Math.min(0.5, (this.aire.viento / 25) * 0.9));
    this.rate = 1 / seconds;
    const [a, b] = DURA[id];
    this.left = a + (b - a) * this.random();
    if (now) {
      this.state = { ...this.goal };
      this.wet = this.falling = this.goal.rain;
      this.manto = this.goal.nieve;
    }
  }
  /** Lo habitual del lugar (climaEn), cada tanto mientras se maneja. */
  region(aire, lat, lon) {
    this.aire = aire;
    this.pesos = aire && pesosDe(aire);
    this.zonda = !!aire && esZonda(lat, lon, aire);
  }
  /** Al llegar de un viaje: el tiempo que toque ahí, ya puesto. */
  llegar() {
    if (!this.auto || !this.pesos) return;
    this.rumbo = this.aire.rumbo;
    this.set(this.sorteo(), true);
  }
  sorteo(menos) {
    let total = 0;
    // Los pesos son partes del tiempo: lo que dura más tiene que salir menos veces.
    const lista = Object.entries(this.pesos).map(([id, w]) => [id, (w * (id === menos ? 0.35 : 1)) / (DURA[id][0] + DURA[id][1])]);
    for (const [, w] of lista) total += w;
    let r = this.random() * total;
    for (const [id, w] of lista) if ((r -= w) <= 0) return id;
    return "despejado";
  }
  next() {
    if (this.pesos) {
      const id = this.sorteo(this.id);
      // La niebla se levanta antes de que venga otra cosa, y no aparece en medio de un temporal.
      const raro = (a, b) => a === "niebla" && !["despejado", "nublado", "llovizna", "niebla"].includes(b);
      return raro(this.id, id) || raro(id, this.id) ? "nublado" : id;
    }
    const options = Object.entries(SIGUE[this.id]),
      total = options.reduce((t, [, w]) => t + w, 0);
    let r = this.random() * total;
    for (const [id, w] of options) if ((r -= w) <= 0) return id;
    return options[0][0];
  }
  /** Asoma una tormenta por donde suelen venir (oeste y suroeste) y llega sola. */
  asoma() {
    this.frente = { rumbo: 215 + 75 * this.random(), d: FRENTE.lejos, viene: true };
  }
  /** Lo que dice el reloj de arriba. */
  get nombre() {
    if (this.frente?.viene && this.auto) return "Se viene una tormenta";
    if (this.auto && this.zonda && (this.id === "polvo" || this.id === "ventoso")) return "Viento zonda";
    return CLIMAS[this.id].name;
  }
  /** El viento de ahora en el mundo, m/s: [x al este, z al sur]. */
  soplo(k = this.racha) {
    const v = 25 * this.state.viento * k,
      a = (this.rumbo * Math.PI) / 180;
    return [-Math.sin(a) * v, Math.cos(a) * v];
  }
  /** Un cuadro. Devuelve un relámpago ({ far: metros, lejos: true si es de la que se ve en el horizonte }) o null. */
  tick(dt) {
    let bolt = null;
    if (this.auto && !this.frente?.viene && (this.left -= dt) <= 0) {
      const id = this.next();
      if (id === "tormenta" && this.pesos) this.asoma();
      else if (id === this.id) this.left = DURA[id][0];
      else {
        const pasa = this.id === "tormenta" && this.pesos;
        // Sigue de largo para el otro lado.
        const rumbo = this.vino;
        this.set(id, false, 45);
        if (pasa && rumbo !== undefined) this.frente = { rumbo: (rumbo + 180) % 360, d: FRENTE.sobre, viene: false };
      }
    }
    const f = this.frente;
    if (f) {
      f.d += (f.viene ? -1 : 1) * FRENTE.paso * dt;
      if (f.viene) {
        // Primero se nubla, después el viento frío que sale de abajo, y recién ahí el agua.
        this.goal.cloud = Math.max(CLIMAS[this.id].cloud, clamp((17 - f.d) / 9, 0, 0.95));
        this.goal.viento = Math.max(CLIMAS[this.id].viento, clamp((11 - f.d) / 5, 0, 1) * 0.55);
        this.rate = 1 / 25;
        if (f.d <= FRENTE.sobre) {
          this.vino = f.rumbo;
          this.set("tormenta", false, 18);
        }
      } else if (f.d > FRENTE.lejos) this.frente = null;
      if (f.d > FRENTE.sobre + 1 && this.random() < dt * 0.22) bolt = { far: 1000 * f.d, lejos: true };
    }
    const s = this.state,
      step = this.rate * dt;
    for (const k of KEYS) s[k] += clamp(this.goal[k] - s[k], -step, step);
    // Primero se nubla y después llueve: sin nubes no cae agua.
    const abierto = clamp((s.cloud - 0.5) * 2.5, 0, 1),
      falling = Math.min(s.rain, abierto);
    this.falling = falling;
    // El piso se moja en ~20 s de lluvia fuerte y tarda ~90 s en secarse (los charcos quedan después).
    const soak = falling > 0.02 ? falling / 20 : 0;
    if (this.wet < falling) this.wet = Math.min(falling, this.wet + soak * dt);
    else this.wet = Math.max(falling, this.wet - dt / 90);
    // La nieve tapa el piso en un minuto largo y se derrite en tres.
    this.nevando = Math.min(s.nieve, abierto);
    this.manto = clamp(this.manto + (this.nevando > this.manto ? dt / 70 : this.nevando > 0.3 ? 0 : -dt / 200), 0, 1);
    // Rachas: suben y bajan sin repetirse. El rumbo gira despacio hacia el del lugar (o el de la tormenta).
    this.reloj += dt;
    const t = this.reloj;
    this.racha = 0.8 + 0.22 * Math.sin(t * 0.61) + 0.17 * Math.sin(t * 1.37 + 1.9) + 0.13 * Math.sin(t * 2.9 + 0.4) * Math.sin(t * 0.23);
    const hacia = f && f.d < 14 ? f.rumbo : this.id === "tormenta" && this.vino !== undefined ? this.vino : (this.aire?.rumbo ?? this.rumbo),
      gira = ((hacia - this.rumbo + 540) % 360) - 180;
    this.rumbo = (this.rumbo + clamp(gira, -6 * dt, 6 * dt) + 360) % 360;
    if (s.storm > 0.6 && this.random() < dt * 0.11 * s.storm) bolt = { far: 300 + 3200 * this.random() ** 1.5 };
    return bolt;
  }
}
