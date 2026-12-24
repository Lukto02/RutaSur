// El viaje entre dos lugares visto desde el satélite, en un solo movimiento: la cámara sube desde el auto, cruza el
// mapa y baja sin pausas ni escalones; si la carga tarda, la bajada se estira. Al llegar, el satélite se funde con el
// juego visto desde arriba, a la misma escala y con el mismo centro (`landing` y `heightAt` valen para los dos).
// Acá sólo las cuentas (se prueban en node); lo dibujan swoop.worker.js y main.js (`plunge`).
export const FADE = [16.9, 18.3]; // zooms entre los que se funden el satélite y el juego
const START = 17, // donde el satélite sigue lo que subió la cámara del juego
  HOLD = 15.4, // hasta donde baja mientras se carga
  FAR = 14.2, // lo mismo, si todavía no está la foto de cerca
  NEAR = 14.8, // desde donde se puede empezar a llegar
  FALL = 1.35, // zooms por segundo al llegar
  EASE = 0.6;
export const EARTH = 40075016.686;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Grados → cuadrado de Mercator de 0 a 1. */
export const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2];
export const metres = (y) => EARTH / Math.cosh(Math.PI * (1 - 2 * y)); // metros que mide el cuadrado entero a esa altura
/** Altura de una cámara mirando para abajo que muestra lo mismo que el mapa a ese zoom. y: Mercator; H: alto en px. */
export const heightAt = (zoom, y, H, fov = 60) => (H * metres(y)) / (256 * 2 ** zoom * 2 * Math.tan((fov * Math.PI) / 360));

/** La subida desde el auto: zoom a los t segundos. */
export const RISE = 2.4;
export const rising = (t) => 20.8 - RISE * (t - 0.4 * (1 - Math.exp(-t / 0.4)));
/** La llegada: zoom a los t segundos (l.z, l.v: zoom y velocidad cuando empezó). Sigue bajando en la cámara del juego. */
export const landing = (l, t) => l.z + FALL * t + (l.v - FALL) * EASE * (1 - Math.exp(-t / EASE));
/** Segundos en que `zoomAt` (landing o rising) cruza un zoom. */
export function when(zoomAt, zoom, max = 12) {
  let a = 0,
    b = max;
  const up = zoomAt(max) > zoomAt(0);
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (zoomAt(m) < zoom === up) a = m;
    else b = m;
  }
  return b;
}

/**
 * from, to: { lat, lon, zoom? } (zoom: desde dónde arranca; sin él, desde el auto). width: ancho en px.
 * load: hay que cargar el destino (sube más, aunque quede cerca). El camino es el de van Wijk y Nuij (2003), el que
 * menos marea entre dos puntos de un mapa: `at(s)` da centro y zoom para s de 0 a S.
 */
export function plan(from, to, width = 1400, load = true) {
  const a = from.x === undefined ? merc(from.lat, from.lon) : [from.x, from.y],
    b = merc(to.lat, to.lon),
    d = Math.hypot(a[0] - b[0], a[1] - b[1]),
    start = from.zoom ?? START,
    w0 = width / (256 * 2 ** start),
    w1 = width / (256 * 2 ** START);
  let rho = 1.4,
    p;
  do {
    p = { a, b, start, d, w0, w1, rho };
    if (d < 1e-7) {
      // El mismo lugar: si hay que cargarlo, sube unos cuatro zooms y vuelve a bajar.
      const T = load && start > 14.8 ? 3.4 : 0;
      Object.assign(p, T ? { r0: -T, S: (T + Math.acosh(Math.cosh(T) * (w0 / w1))) / rho, top: T / rho } : { S: Math.abs(Math.log(w1 / w0)) / rho || 1e-6, top: 0 });
    }
    else {
      const r2 = rho * rho,
        m = w1 * w1 - w0 * w0,
        q = r2 * r2 * d * d,
        r = (k) => Math.log(Math.sqrt(k * k + 1) - k),
        r0 = r((m + q) / (2 * w0 * r2 * d)),
        r1 = r((m - q) / (2 * w1 * r2 * d));
      Object.assign(p, { r0, S: (r1 - r0) / rho, top: clamp(-r0 / rho, 0, (r1 - r0) / rho) });
    }
    rho *= 1.2;
  } while (load && d >= 1e-7 && rho < 7 && at(p, p.top, width).z > 13.8 && start > 13.8);
  p.width = width;
  return p;
}
export function at(p, s, width = p.width) {
  s = clamp(s, 0, p.S);
  let w,
    u = 0;
  if (p.d < 1e-7 && p.r0) w = (p.w0 * Math.cosh(p.r0)) / Math.cosh(p.rho * s + p.r0);
  else if (p.d < 1e-7) {
    w = p.w0 * (p.w1 / p.w0) ** (s / p.S);
    u = s / p.S;
  } else {
    const c = Math.cosh(p.r0);
    w = (p.w0 * c) / Math.cosh(p.rho * s + p.r0);
    u = (p.w0 / (p.rho ** 2 * p.d)) * (c * Math.tanh(p.rho * s + p.r0) - Math.sinh(p.r0));
  }
  return { x: p.a[0] + (p.b[0] - p.a[0]) * u, y: p.a[1] + (p.b[1] - p.a[1]) * u, z: Math.log2(width / (256 * w)) };
}

/** Recorre un plan. `ready`: el juego ya se puede ver. `eta`: segundos que se calcula que faltan. */
export class Swoop {
  ready = false;
  eta = 15;
  sharp = true; // la foto de cerca ya está: se puede esperar más abajo
  s = 0;
  constructor(p, v = 0) {
    this.p = p;
    this.v = v;
    Object.assign(this, at(p, 0));
    // La marcha de crucero: el camino hasta lo más alto en unos dos segundos.
    this.cruise = clamp(p.top / 1.7, p.start < NEAR ? 1.1 : 0.2, 4.5);
    // Donde espera: el último punto del camino que está a HOLD o más lejos.
    let k = p.S;
    while (k > p.top && at(p, k).z > HOLD) k -= p.S / 400;
    this.hold = Math.max(k, p.top + 0.5 * (p.S - p.top));
    this.limit = this.hold + 0.55 * (p.S - this.hold);
    k = this.hold;
    while (k > p.top && at(p, k).z > FAR) k -= p.S / 400;
    this.far = Math.max(k, p.top);
  }
  advance(dt) {
    const { p } = this,
      going = this.s < p.top * 0.92,
      hold = this.sharp ? this.hold : this.far,
      left = hold - this.s;
    let want;
    if (going) want = this.cruise;
    else if (this.ready) want = clamp((this.hold - this.s) / 0.55, (FALL * Math.LN2) / p.rho, this.cruise);
    // Se estira: llega a `hold` cuando se calcula que termina la carga, y si tarda más sigue acercándose cada vez menos.
    else want = clamp(left / Math.max(1.2, this.eta), 0.012, this.cruise);
    this.v += (want - this.v) * (1 - Math.exp(-dt / (this.ready || going ? 0.3 : 0.55)));
    const z = this.z;
    // Mientras se carga no pasa de `limit` (se acerca sin llegar nunca): queda lugar para la llegada.
    if (!this.ready && this.s > hold) this.v = Math.min(this.v, Math.max(0, (this.sharp ? this.limit : this.hold) - this.s) / (this.sharp ? 4 : 12));
    this.s = Math.min(p.S, this.s + this.v * dt);
    Object.assign(this, at(p, this.s));
    this.speed = dt > 0 ? (this.z - z) / dt : 0;
    return this;
  }
  /** Si ya puede llegar: { x, y, z, v } del momento en que empieza; si no, null. */
  get arriving() {
    const far = Math.hypot(this.x - this.p.b[0], this.y - this.p.b[1]) * 256 * 2 ** this.z;
    return this.ready && this.s >= this.p.top && this.z >= NEAR && far < 0.3 * this.p.width ? { x: this.x, y: this.y, z: this.z, px: far, v: Math.max(0, this.speed || 0) } : null;
  }
}
/** El centro durante la llegada: del que traía al del auto (`to`), listo cuando empieza a verse el juego. */
export function landingAt(l, to, t) {
  const k = clamp(t / l.in, 0, 1),
    e = k * k * (3 - 2 * k);
  return { x: l.x + (to[0] - l.x) * e, y: l.y + (to[1] - l.y) * e, z: landing(l, t) };
}
/** Los tiempos de la llegada: cuándo empieza y termina la fundida. */
export function timing(l) {
  l.in = Math.max(0.45 + (l.px || 0) / 700, when((t) => landing(l, t), FADE[0]));
  l.out = Math.max(l.in + 0.7, when((t) => landing(l, t), FADE[1]));
  return l;
}
