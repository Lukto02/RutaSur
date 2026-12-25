// Todo el sonido de Ruta Sur se arma acá, en un solo AudioWorklet (un nodo). Los motores salen de
// grabaciones leídas ciclo por ciclo (motores.js y motores.bin, que se carga después); hasta que llega
// el archivo, o si no carga, el motor sintetizado de abajo (`Motor`). El resto se sintetiza: cubiertas, viento, golpes, choques, bocinas, el tránsito cercano y el
// ambiente (ciudad, barrio, campo). main.js no toca nada de esto: sound.js le manda al worklet el
// estado del auto unas 60 veces por segundo (`estado`) y los golpes sueltos (`eventos`), y el
// worklet suaviza todo muestra por muestra (sin escalones ni clicks).
//
// La clase `Sintetizador` no depende de WebAudio: sound.test.js la importa en node, la hace sonar
// unos segundos y mira el espectro (que el motor siga las rpm), el nivel (sin clipping) y los saltos
// entre muestras (sin clicks). Abajo de todo se registra el procesador si existe registerProcessor.
import { Bancos, MotorReal, Cano, Estampido, Petardos, deAuto, AUTOS } from "./motores.js";
import { Calle } from "./calle.js";
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// Azar con semilla (xorshift32): el mismo sonido en cada prueba.
export class Azar {
  constructor(seed = 1) {
    this.s = seed >>> 0 || 1;
  }
  // Uniforme en [0, 1).
  u() {
    let x = this.s;
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    this.s = x;
    return x / 4294967296;
  }
  // Uniforme en [-1, 1).
  n() {
    return this.u() * 2 - 1;
  }
}

// Filtro de dos polos (fórmulas de Robert Bristow-Johnson). tipo: "lp" pasabajos, "hp" pasaaltos,
// "bp" pasabanda con ganancia 1 en el centro, "pk" campana de g dB. Los coeficientes se cambian una
// vez por bloque de 128 muestras (2,7 ms): con cambios suaves no se oye el escalón.
export class Filtro {
  constructor(sr, tipo, f, q, g) {
    this.sr = sr;
    this.z1 = this.z2 = 0;
    this.set(tipo, f, q, g);
  }
  set(tipo, f, q = 0.7071, g = 0) {
    f = clamp(f, 10, this.sr * 0.45);
    const w = (TAU * f) / this.sr,
      cw = Math.cos(w),
      al = Math.sin(w) / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (tipo === "lp") {
      b1 = 1 - cw;
      b0 = b2 = b1 / 2;
    } else if (tipo === "hp") {
      b1 = -(1 + cw);
      b0 = b2 = (1 + cw) / 2;
    } else if (tipo === "bp") {
      b0 = al;
      b1 = 0;
      b2 = -al;
    }
    if (tipo === "pk") {
      const A = 10 ** (g / 40);
      b0 = 1 + al * A;
      b1 = -2 * cw;
      b2 = 1 - al * A;
      a0 = 1 + al / A;
      a1 = -2 * cw;
      a2 = 1 - al / A;
    } else {
      a0 = 1 + al;
      a1 = -2 * cw;
      a2 = 1 - al;
    }
    this.b0 = b0 / a0;
    this.b1 = b1 / a0;
    this.b2 = b2 / a0;
    this.a1 = a1 / a0;
    this.a2 = a2 / a0;
    return this;
  }
  run(x) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }
}

// Pasabajos de un polo (también sirve para suavizar parámetros).
class Polo {
  constructor(sr, f, y = 0) {
    this.sr = sr;
    this.y = y;
    this.f(f);
  }
  f(f) {
    this.a = 1 - Math.exp((-TAU * f) / this.sr);
    return this;
  }
  run(x) {
    return (this.y += this.a * (x - this.y));
  }
}

// Vaivén al azar: ruido pasado por un polo y normalizado a desvío ~1 (para ráfagas, temblores y
// modulaciones). Sin normalizar, un polo de 0,3 Hz deja el ruido en milésimas.
class Vaiven {
  constructor(sr, f, az) {
    this.p = new Polo(sr, f);
    this.k = Math.sqrt(6 / this.p.a);
    this.az = az;
    this.y = 0;
  }
  run() {
    return (this.y = this.p.run(this.az.n()) * this.k);
  }
}

// Paneo de potencia constante: pan -1 (izquierda) a 1 (derecha).
const izq = (pan) => Math.cos(((clamp(pan, -1, 1) + 1) * Math.PI) / 4);
const der = (pan) => Math.sin(((clamp(pan, -1, 1) + 1) * Math.PI) / 4);

/**
 * Motor de explosión por pulsos. Cada encendido es un pulso de presión en el escape con forma
 * g(t) = (b·t)² e^(-b·t) (t en intervalos entre encendidos, así el pulso ocupa siempre los mismos
 * grados de cigüeñal: a más rpm, más corto). Un 4 cilindros de 4 tiempos enciende dos veces por
 * vuelta: la fundamental es rpm/30 Hz (el "segundo orden"); como cada cilindro empuja un poco
 * distinto aparecen también los medios órdenes (rpm/120), que le dan el ronroneo. b sube con la
 * carga: el pulso es más filoso y suena más ronco. En ralentí el intervalo y la fuerza de cada
 * encendido tiemblan. El diésel (colectivos, 6 cilindros) tiene pulsos muy filosos y un golpeteo.
 */
export class Motor {
  constructor(sr, az, { cil = 4, diesel = false } = {}) {
    this.sr = sr;
    this.az = az;
    this.cil = cil;
    this.diesel = diesel;
    this.fase = 0;
    this.ritmo = 1;
    this.k = 0;
    // Pulsos vivos: u = b·t (t desde su encendido, en intervalos), e = e^(-u) y fuerza. Con b ≥ 7 un
    // pulso es despreciable a los dos intervalos: alcanzan tres. e^(-u) se lleva multiplicando por
    // e^(-du) en cada muestra (con du chico, la serie de Taylor): una exponencial por encendido y no
    // tres por muestra.
    this.u = [99, 99, 99];
    this.e = [0, 0, 0];
    this.a = [0, 0, 0];
    this.j = 0;
    this.desparejo = Array.from({ length: cil }, () => 1 + 0.07 * az.n());
    this.chispa = 0;
    this.ruido = 0;
  }
  /**
   * Una muestra (sin filtrar, con continua: después va un pasaaltos). rpm; carga 0..1 (lo que empuja);
   * temblor 0..1 (ralentí); corte: probabilidad de saltear un encendido (corte de inyección).
   */
  muestra(rpm, carga, temblor, corte = 0) {
    const az = this.az;
    const paso = ((rpm / 60) * (this.cil / 2) * this.ritmo) / this.sr;
    this.fase += paso;
    if (this.fase >= 1) {
      this.fase -= 1;
      this.k = (this.k + 1) % this.cil;
      // Temblor de cada intervalo y de cada encendido: más en ralentí y sin carga (en retención
      // la combustión es despareja).
      this.ritmo = 1 + az.n() * (0.006 + 0.03 * temblor);
      const flojo = 0.08 + 0.18 * temblor + (1 - carga) * 0.12;
      let a = (0.28 + 0.72 * carga) * this.desparejo[this.k] * (1 + az.n() * flojo);
      if (corte > 0 && az.u() < corte) a = 0;
      const j = (this.j = (this.j + 1) % 3);
      const b0 = this.diesel ? 26 : 7 + 13 * carga;
      this.u[j] = b0 * this.fase;
      this.e[j] = Math.exp(-this.u[j]);
      this.a[j] = a;
      this.chispa = a;
    }
    const b = this.diesel ? 26 : 7 + 13 * carga;
    const du = b * paso,
      dec = 1 - du + du * du * 0.5 - du * du * du * 0.16666667;
    let x = 0;
    for (let i = 0; i < 3; i++) {
      const u = this.u[i];
      if (u < 18) {
        const v = (this.u[i] = u + du),
          e = (this.e[i] *= dec);
        x += this.a[i] * v * v * e;
      }
    }
    // Ruido de la combustión (válvulas, golpeteo del diésel): ruido que se apaga en el intervalo.
    const dc = paso * (this.diesel ? 9 : 14);
    this.chispa *= 1 - dc + dc * dc * 0.5;
    const n = az.n() * this.chispa;
    this.ruido = n;
    // 0,54 es el pico de u²e^(-u): el pulso queda en 0..1.
    return x * 1.85;
  }
}

// Golpe corto: un tono grave que cae de frecuencia más un chasquido de ruido. Sirve para cordones,
// lomos de burro, juntas del hormigón, piedras del ripio, el cambio de marcha y los petardeos.
class Golpe {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.t = 99;
    this.fin = 0;
    this.lp = new Polo(sr, 900);
  }
  disparar(a, f0, tau, ruido, nrz = 900, pan = 0) {
    this.a = a;
    this.f0 = f0;
    this.tau = tau;
    this.r = ruido;
    this.fase = 0;
    this.t = 0;
    this.lp.f(nrz);
    this.gl = izq(pan) * Math.SQRT2;
    this.gr = der(pan) * Math.SQRT2;
    this.fin = tau * 7 + 0.03;
  }
  libre() {
    return this.t > this.fin;
  }
  muestra() {
    if (this.t > this.fin) return 0;
    const t = this.t;
    this.t += 1 / this.sr;
    this.fase += (this.f0 * (0.62 + 0.38 * Math.exp(-t / 0.04))) / this.sr;
    const tono = Math.sin(TAU * this.fase) * Math.exp(-t / this.tau);
    const chas = this.lp.run(this.az.n()) * this.r * Math.exp(-t / 0.012);
    return this.a * (tono + chas * 2.2);
  }
}

// Choque: chapa que se arruga (ruido cortado a pedazos por tres resonancias de chapa), un golpe
// grave aparte (Golpe) y, si es contra un auto y fuerte, vidrios.
class Choque {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.t = 99;
    this.fin = 0;
    this.bp = [new Filtro(sr, "bp", 400, 6), new Filtro(sr, "bp", 1200, 8), new Filtro(sr, "bp", 2600, 9)];
    this.vid = new Filtro(sr, "bp", 5000, 25);
    this.hp = new Filtro(sr, "hp", 3000, 0.7);
  }
  disparar(f, auto, pan = 0) {
    const az = this.az;
    this.a = 0.25 + 0.75 * f;
    this.tau = 0.08 + 0.32 * f;
    this.bp[0].set("bp", 260 + 380 * az.u(), 5);
    this.bp[1].set("bp", 850 + 700 * az.u(), 7);
    this.bp[2].set("bp", 2000 + 1600 * az.u(), 9);
    this.w = auto ? [0.9, 1.3, 1] : [1.4, 0.9, 0.5];
    this.vidrio = auto && f > 0.4 ? f : 0;
    this.t = 0;
    this.corte = 1;
    this.gl = izq(pan) * Math.SQRT2;
    this.gr = der(pan) * Math.SQRT2;
    this.fin = this.tau * 6 + (this.vidrio ? 0.9 : 0);
  }
  libre() {
    return this.t > this.fin;
  }
  muestra() {
    if (this.t > this.fin) return 0;
    const az = this.az,
      t = this.t;
    this.t += 1 / this.sr;
    // El metal se dobla a los tirones: cada ~3 ms cambia la fuerza.
    if (az.u() < 330 / this.sr) this.corte = az.u() < 0.55 ? 1 : 0.2;
    const n = az.n() * this.corte;
    let y = (this.bp[0].run(n) * this.w[0] + this.bp[1].run(n) * this.w[1] + this.bp[2].run(n) * this.w[2]) * Math.exp(-t / this.tau);
    if (this.vidrio) {
      // Vidrios: pedacitos que tintinean, cada uno en su nota, durante casi un segundo.
      let e = 0;
      if (az.u() < (70 * Math.exp(-t / 0.35)) / this.sr) {
        this.vid.set("bp", 3200 + 4500 * az.u(), 30);
        e = (0.5 + az.u()) * 6;
      }
      y += (this.vid.run(e) * 0.9 + this.hp.run(az.n()) * 0.05 * Math.exp(-t / 0.08)) * this.vidrio;
    }
    return y * this.a * 2.4;
  }
}

// Bocina de dos tonos (las eléctricas de los autos: ~410 y ~500 Hz, una tercera menor), saturadas
// y con la resonancia de la trompa. La propia se aprieta con Q; las del tránsito tienen un patrón
// (bocinazo corto, doble o largo), distancia (pasabajos) y paneo.
class Bocina {
  constructor(sr, az, f1 = 410, f2 = 498) {
    this.sr = sr;
    this.az = az;
    this.f1 = f1;
    this.f2 = f2;
    this.p1 = this.p2 = 0;
    this.env = 0;
    this.on = false;
    this.pk = new Filtro(sr, "pk", 2300, 1.2, 8);
    this.lp = new Filtro(sr, "lp", 6000, 0.7);
    this.patron = null;
    this.a = 1;
    this.gl = this.gr = 1;
  }
  // Patrón: duraciones [sonando, callada, sonando, ...] en segundos.
  tocar(patron, a, pan, lp, f1, f2) {
    this.patron = patron;
    this.i = 0;
    this.tp = 0;
    this.a = a;
    this.gl = izq(pan) * Math.SQRT2;
    this.gr = der(pan) * Math.SQRT2;
    this.lp.set("lp", lp, 0.7);
    if (f1) {
      this.f1 = f1;
      this.f2 = f2;
    }
  }
  libre() {
    return !this.patron && this.env < 1e-4;
  }
  muestra() {
    if (this.patron) {
      this.tp += 1 / this.sr;
      if (this.tp > this.patron[this.i]) {
        this.tp = 0;
        if (++this.i >= this.patron.length) this.patron = null;
      }
      this.on = !!this.patron && this.i % 2 === 0;
    }
    this.env += ((this.on ? 1 : 0) - this.env) * (this.on ? 0.004 : 0.0012);
    if (this.env < 1e-4 && !this.on) return 0;
    this.p1 = (this.p1 + this.f1 / this.sr) % 1;
    this.p2 = (this.p2 + this.f2 / this.sr) % 1;
    const s = Math.tanh(3 * Math.sin(TAU * this.p1)) + Math.tanh(3 * Math.sin(TAU * this.p2));
    return this.lp.run(this.pk.run(s * 0.25)) * this.env * this.a;
  }
}

// Un "¡eh!" o un "¡uy!" de alguien en la vereda (gente.js): diente de sierra de la garganta por dos formantes que se
// corren mientras dura. Con la misma cara que Bocina: libre(), muestra(), gl y gr.
class Grito {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.a1 = new Filtro(sr, "bp", 500, 4);
    this.a2 = new Filtro(sr, "bp", 1800, 8);
    this.lp = new Filtro(sr, "lp", 5000, 0.7);
    this.fase = 0;
    this.t = 9;
    this.dur = 0.3;
    this.gl = this.gr = 1;
  }
  // f: tono de la voz (Hz); uy: cuál de los dos; a: volumen; lp: pasabajos por la distancia.
  disparar(f, uy, a, pan = 0, lp = 5000) {
    Object.assign(this, { f, uy, a, t: 0, dur: uy ? 0.36 : 0.24 + 0.1 * this.az.u(), gl: izq(pan) * Math.SQRT2, gr: der(pan) * Math.SQRT2, n: 0 });
    this.lp.set("lp", lp, 0.7);
  }
  libre() {
    return this.t > this.dur + 0.12;
  }
  muestra() {
    const t = (this.t += 1 / this.sr),
      k = Math.min(1, t / this.dur);
    if (this.n++ % 64 === 0) {
      this.a1.set("bp", this.uy ? 380 - 80 * k : 520 - 60 * k, 4);
      this.a2.set("bp", this.uy ? 750 + 1450 * k * k : 1850 - 150 * k, 8);
    }
    const f = this.f * (this.uy ? 1.05 + 0.25 * Math.sin(Math.PI * k) : 1.16 - 0.3 * k);
    this.fase = (this.fase + f / this.sr) % 1;
    const s = (1 - 2 * this.fase) * 0.8 + this.az.n() * 0.12,
      env = Math.min(1, t / 0.02) * Math.min(1, Math.max(0, (this.dur + 0.1 - t) / 0.1));
    return this.lp.run(this.a1.run(s) + 0.7 * this.a2.run(s)) * env * this.a;
  }
}

// Canto de un pájaro (o un tero, un perro o una vaca): una lista de notas [f0, f1, duración, silencio,
// áspero 0..1] con la frecuencia que va de f0 a f1. Lo áspero mezcla ruido y una onda más cuadrada
// (tero, ladrido); los formantes del perro y de la vaca van en `forma`.
class Canto {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.notas = null;
    this.lp = new Polo(sr, 6000);
    this.f1 = new Filtro(sr, "bp", 1000, 2);
    this.f2 = new Filtro(sr, "bp", 2400, 3);
    this.gl = this.gr = 1;
  }
  tocar(notas, a, pan, lp, forma = null) {
    this.notas = notas;
    this.i = 0;
    this.tn = 0;
    this.fase = 0;
    this.a = a;
    this.gl = izq(pan) * Math.SQRT2;
    this.gr = der(pan) * Math.SQRT2;
    this.lp.f(lp);
    this.forma = forma;
    if (forma) {
      this.f1.set("bp", forma[0], 2);
      this.f2.set("bp", forma[1], 3);
    }
  }
  libre() {
    return !this.notas;
  }
  muestra() {
    if (!this.notas) return 0;
    const n = this.notas[this.i];
    const f0 = n[0],
      f1 = n[1],
      dur = n[2],
      gap = n[3],
      asp = n[4] || 0;
    this.tn += 1 / this.sr;
    if (this.tn > dur + gap) {
      this.tn = 0;
      if (++this.i >= this.notas.length) this.notas = null;
      return 0;
    }
    if (this.tn > dur) return this.lp.run(0);
    const u = this.tn / dur;
    // Ladrido: la nota sube y cae; pájaro: barrido exponencial de f0 a f1.
    const f = f0 * (f1 / f0) ** u;
    this.fase = (this.fase + f / this.sr) % 1;
    const env = this.forma ? (u < 0.1 ? u / 0.1 : (1 - u) ** 1.6) : 0.5 - 0.5 * Math.cos(TAU * u);
    let s = Math.sin(TAU * this.fase);
    if (asp > 0) s = s * (1 - asp) + (Math.tanh(4 * s) * 0.6 + this.az.n() * 0.45) * asp;
    if (this.forma) s = this.f1.run(s) * 1.6 + this.f2.run(s) * 1.1 + s * 0.15;
    return this.lp.run(s * env) * this.a;
  }
}

// Una voz del tránsito: un motor (nafta de 4 o diésel de 6 para los colectivos) más el rumor de las
// cubiertas, con distancia (pasabajos y volumen), paneo y Doppler. Cuando la voz pasa a otro auto,
// primero se apaga y después cambia: sin saltos.
class Voz {
  constructor(sr, az) {
    this.sr = sr;
    this.az = az;
    this.nafta = new Motor(sr, az, { cil: 4 });
    this.diesel = new Motor(sr, az, { cil: 6, diesel: true });
    this.hp = new Filtro(sr, "hp", 40, 0.7);
    this.lp = new Filtro(sr, "lp", 2000, 0.7);
    this.rod = new Polo(sr, 600);
    this.banda = new Filtro(sr, "bp", 950, 0.7);
    this.agua = new Filtro(sr, "bp", 3600, 0.5);
    this.id = 0;
    this.g = 0;
    this.pan = 0;
    this.rpm = 800;
    this.carga = 0;
    this.v = 0;
    this.dop = 1;
    this.pend = null;
    this.obj = null;
    this.kv = this.kb = this.kw = this.mojado = 0;
    this.bancos = null;
    this.real = null;
  }
  // o: { id, rpm, carga, gan, pan, dop, diesel, v, lp } o null (callarse).
  objetivo(o) {
    if (!o || o.id === this.id) {
      this.obj = o;
      this.pend = null;
    } else if (this.g > 0.002) this.pend = o;
    else this.tomar(o);
  }
  tomar(o) {
    this.id = o.id;
    this.obj = o;
    this.pend = null;
    this.rpm = o.rpm;
    this.dop = o.dop;
    this.pan = o.pan;
    this.v = o.v;
    // Cada auto del tránsito, con el motor de alguno de los del garaje (siempre el mismo) y su propio tamaño.
    this.real = null;
    if (this.bancos?.listo) {
      const id = Math.abs(Math.round(o.id)) || 0,
        a = o.diesel ? { ...deAuto("hilux"), tono: 0.74 } : deAuto(DE_CALLE[id % DE_CALLE.length]);
      if (!o.diesel) a.tono *= 0.95 + ((id * 7) % 11) * 0.01;
      this.real = new MotorReal(this.sr, this.az, this.bancos, a, true);
    }
  }
  // Una vez por bloque.
  bloque() {
    if (this.pend && this.g <= 0.002) this.tomar(this.pend);
    const o = this.pend ? null : this.obj;
    this.gt = o ? o.gan : 0;
    this.gl = izq(this.pan) * Math.SQRT2;
    this.gr = der(this.pan) * Math.SQRT2;
    if (this.real) {
      this.real.bloque(this.rpm, this.carga);
      this.nivel = 1.35 * (0.24 + 0.76 * Math.min(1, this.rpm / (o?.diesel ? 3200 : 6000))) * (0.4 + 0.6 * this.carga);
    }
    this.kv = Math.min(1, (Math.max(0, this.v) / 22) ** 1.3) * 0.9;
    // Lo que se oye de un auto que pasa rápido no es el motor: es la goma, un soplido alrededor de los 900 Hz; mojado, el siseo.
    this.kb = Math.min(1.5, (Math.max(0, this.v) / 25) ** 1.7) * 0.62;
    this.kw = this.mojado * Math.min(1.3, (Math.max(0, this.v) / 18) ** 1.2) * 0.6;
    if (o) {
      this.banda.set("bp", Math.min(o.lp, 820 + this.v * 9), 0.7);
      this.agua.set("bp", Math.min(o.lp, 3600), 0.5);
      this.lp.set("lp", o.lp, 0.7);
      this.pan += (clamp(o.pan, -1, 1) - this.pan) * 0.25;
      this.rod.f(Math.min(o.lp, 250 + o.v * 30));
    }
  }
  muestra() {
    const o = this.obj;
    this.g += (this.gt - this.g) * 0.0015;
    if (this.g < 1e-4 && this.gt === 0) return 0;
    if (o) {
      this.rpm += (o.rpm - this.rpm) * 0.0008;
      this.carga += (o.carga - this.carga) * 0.001;
      this.dop += (o.dop - this.dop) * 0.002;
      this.v += (o.v - this.v) * 0.001;
    }
    let x;
    if (this.real) x = this.real.muestra(this.rpm * this.dop) * this.nivel * (o?.diesel ? 4.2 : 2.9);
    else {
      const m = o?.diesel ? this.diesel : this.nafta;
      x = m.muestra(this.rpm * this.dop, this.carga, 0.2) + m.ruido * (o?.diesel ? 1.2 : 0.3);
    }
    const motor = this.lp.run(this.hp.run(x));
    const n = this.az.n();
    let rod = this.rod.run(n) * this.kv;
    if (this.kb > 0.01) rod += this.banda.run(n) * this.kb;
    if (this.kw > 0.01) rod += this.agua.run(this.az.n()) * this.kw;
    return (motor * (o?.diesel ? 0.26 : 0.38) + rod) * this.g;
  }
}

const DE_CALLE = Object.keys(AUTOS).filter((n) => !AUTOS[n].diesel);

// Pisos: pesos de cada uno (cambian en ~0,15 s).
const PISOS = ["asfalto", "hormigon", "adoquin", "tierra", "ripio"];

export class Sintetizador {
  constructor(sr = 48000, seed = 20261220) {
    this.sr = sr;
    const az = (this.az = new Azar(seed));
    this.e = {
      rpm: 850,
      carga: 0,
      cambio: false,
      marcha: 1,
      v: 0,
      piso: "asfalto",
      chirrido: 0,
      abs: 0,
      arrastre: 0,
      roce: 0,
      bocina: false,
      // Del auto propio (physics.js `specFor`, lo manda sound.js): diésel y rpm de corte.
      diesel: false,
      corte: 6800,
      interior: 0,
      cerca: 1,
      mojado: 0, // el piso, 0 a 1
      calle: null, // paredes, edificios y techo alrededor (calle.js, set)
      zona: { ciudad: 0, barrio: 0, ruta: 0 },
      voces: [],
    };
    // Parámetros suavizados por muestra.
    this.rpm = 850;
    this.carga = 0;
    this.cargaLenta = 0;
    this.v = 0;
    this.chir = 0;
    this.absS = 0;
    this.arr = 0;
    this.roceS = 0;
    this.cerca = 1;
    this.tiempo = 0;
    this.peso = { asfalto: 1, hormigon: 0, adoquin: 0, tierra: 0, ripio: 0 };
    this.zona = { ciudad: 0, barrio: 0, ruta: 0 };
    // Motor propio y su escape.
    this.motor = new Motor(sr, az, { cil: 4 });
    // El de la Hilux: 4 cilindros diésel (con su propio azar, para no correr la serie de los demás).
    this.motorDiesel = new Motor(sr, new Azar(seed + 7), { cil: 4, diesel: true });
    this.mHp = new Filtro(sr, "hp", 28, 0.7);
    this.mLp = new Filtro(sr, "lp", 900, 0.8);
    this.mPk = new Filtro(sr, "pk", 130, 0.9, 5);
    this.mChispa = new Filtro(sr, "bp", 2200, 1.2);
    this.mAire = new Filtro(sr, "lp", 900, 0.7);
    this.temblorLfo = new Vaiven(sr, 2, az);
    this.petardos = [];
    this.esc = 0;
    this.soplado = 0;
    this.silbido = 0;
    this.marcha = 1;
    this.armado = false;
    // El motor grabado (motores.js): los bancos, el del auto propio y cuánto suena de él (0: el sintetizado).
    this.bancos = null;
    this.real = null;
    this.auto = deAuto();
    this.nombre = undefined;
    this.mezcla = 0;
    this.nivel = 0;
    this.rpm1 = 850;
    this.cano = new Cano(sr, 2.8);
    this.canoLp = new Filtro(sr, "lp", 240, 0.7);
    this.rHp = new Filtro(sr, "hp", 32, 0.7);
    this.rLp = new Filtro(sr, "lp", 6000, 0.7);
    this.rPk = [0, 1, 2].map(() => new Filtro(sr, "pk", 300, 1, 0));
    this.rInt = new Filtro(sr, "pk", 95, 1.1, 0);
    this.rMec = new Filtro(sr, "bp", 3600, 0.8);
    this.silbaF = new Filtro(sr, "bp", 5000, 9);
    this.corteT = 0;
    this.corteG = 1;
    this.estampidos = Array.from({ length: 9 }, () => new Estampido(sr, az));
    this.golpesReales = null; // petardeos.bin
    this.tapa = 0; // cuánto tapa al motor el estampido que está sonando
    this.calle = new Calle(sr);
    // Cubiertas.
    this.rodLp = new Filtro(sr, "lp", 500, 0.6);
    this.rodBajo = new Filtro(sr, "lp", 160, 0.7);
    this.marron = 0;
    this.rodBanda = new Filtro(sr, "bp", 900, 0.8);
    this.rodAgua = new Filtro(sr, "bp", 3000, 0.55);
    this.mojado = 0;
    // Tres filtros que se turnan: cada piedrita suena en su nota. Con uno solo el ripio era un siseo parejo.
    this.granos = [0, 1, 2].map(() => new Filtro(sr, "bp", 2000, 1.6));
    this.turno = 0;
    this.adoq = new Filtro(sr, "bp", 420, 1.1);
    this.distAdoq = 0;
    this.distJunta = 0;
    this.chirFase = 0;
    this.chirBp = new Filtro(sr, "bp", 850, 14);
    this.chirMod = new Vaiven(sr, 7, az);
    this.arrBp = new Filtro(sr, "bp", 800, 0.8);
    this.roceBp = new Filtro(sr, "bp", 1800, 2.2);
    this.roceBp2 = new Filtro(sr, "bp", 3400, 9);
    this.roceMod = new Vaiven(sr, 25, az);
    // Viento.
    this.vL = new Filtro(sr, "bp", 300, 0.6);
    this.vR = new Filtro(sr, "bp", 300, 0.6);
    this.rafaga = new Vaiven(sr, 0.35, az);
    // Golpes, choques y bocinas.
    this.golpes = Array.from({ length: 6 }, () => new Golpe(sr, az));
    this.choques = [new Choque(sr, az), new Choque(sr, az)];
    this.bocina = new Bocina(sr, az);
    this.bocinas = [new Bocina(sr, az), new Bocina(sr, az)];
    this.gritos = [new Grito(sr, az), new Grito(sr, az)];
    // Tránsito cercano.
    this.voces = Array.from({ length: 4 }, () => new Voz(sr, az));
    // Ambiente.
    this.cantos = Array.from({ length: 4 }, () => new Canto(sr, az));
    this.rumorL = new Filtro(sr, "lp", 260, 0.7);
    this.rumorR = new Filtro(sr, "lp", 260, 0.7);
    this.rumorMod = new Vaiven(sr, 0.15, az);
    this.bL = 0;
    this.bR = 0;
    this.campoL = new Filtro(sr, "bp", 550, 0.5);
    this.campoR = new Filtro(sr, "bp", 700, 0.5);
    this.chicharra = [0, 1].map((k) => ({
      bp: new Filtro(sr, "bp", k ? 5600 : 4800, 5),
      fase: 0,
      f: k ? 172 : 151,
      nivel: 0,
      obj: 0,
      cambio: 0,
    }));
    this.colectivo = { motor: new Motor(sr, az, { cil: 6, diesel: true }), lp: new Filtro(sr, "lp", 450, 0.7), hp: new Filtro(sr, "hp", 35, 0.7), t: 99, dur: 0 };
    // El golpe de aire de un auto o un camión que se cruza de cerca (sound.js, "paso").
    this.pasos = [0, 1].map(() => ({ t: 9, dur: 1, a: 0, gl: 1, gr: 1, f: 200, bp: new Filtro(sr, "bp", 200, 0.7) }));
    this.pssh = { hp: new Filtro(sr, "hp", 2500, 0.7), t: 99, a: 0, gl: 1, gr: 1 };
    // Lluvia (el siseo en la calle y las gotas en el techo) y truenos.
    this.lluvia = 0;
    this.lluL = new Filtro(sr, "bp", 5200, 0.4);
    this.lluR = new Filtro(sr, "bp", 4700, 0.4);
    this.techo = new Filtro(sr, "bp", 950, 1.6);
    this.gota = 0;
    this.trueno = { t: 99, dur: 1, a: 0, br: 0, lp: new Filtro(sr, "lp", 120, 0.6) };
    // Sirena del patrullero más cercano: sube y baja; de muy cerca, el "yelp" rápido.
    this.sir = { g: 0, pan: 0, f: 0, t: 0, lp: new Filtro(sr, "lp", 2600, 0.7) };
    // Limitador.
    this.env = 0;
    this.gLim = 1;
    // Métricas para las pruebas.
    this.pico = 0;
    // Volumen de cada grupo (para las pruebas: escuchar uno solo).
    this.mix = { motor: 1, rod: 1, viento: 1, golpes: 1, voces: 1, amb: 1 };
  }

  set(e) {
    Object.assign(this.e, e);
  }

  /** Las grabaciones (motores.bin, un ArrayBuffer). Se descomprimen de a poco en `bloque`; `ya`, todo junto. */
  cargar(buffer, ya = false) {
    this.bancos = new Bancos(buffer);
    if (ya) this.bancos.avanzar(1e9);
  }
  /** Los estampidos grabados (petardeos.bin). */
  cargarPetardeos(buffer) {
    this.golpesReales = new Petardos(buffer);
  }

  // El motor del auto propio: cuál, sus filtros y su volumen (una vez por bloque).
  motorPropio(e, rpm, carga, dt) {
    const B = this.bancos;
    if (B && !B.listo) B.avanzar(6000);
    const otro = this.real && this.nombre !== (e.auto || "") + !!e.diesel;
    // Al cambiar de auto, primero se apaga el de antes.
    const meta = B?.listo && !otro ? 1 : 0;
    this.mezcla += clamp(meta - this.mezcla, -dt / 0.12, dt / 0.5);
    if (B?.listo && (!this.real || (otro && this.mezcla <= 0))) {
      this.nombre = (e.auto || "") + !!e.diesel;
      this.auto = deAuto(e.auto, e.diesel);
      this.real = new MotorReal(this.sr, this.az, B, this.auto);
      this.cano.largo(this.sr, this.auto.cano[0]);
      for (const v of this.voces) v.bancos = B;
    }
    if (!this.real) return;
    const a = this.auto,
      esc = this.esc,
      dentro = e.interior,
      n = clamp(rpm / (e.corte || 6800), 0, 1.1);
    this.real.bloque(rpm, carga);
    this.nivel = a.vol * (0.24 + 0.76 * n ** 1.15) * (0.36 - 0.08 * esc + (0.64 + 0.08 * esc) * carga) * (1 + 0.4 * esc);
    for (let i = 0; i < 3; i++) {
      const k = a.pk[i];
      this.rPk[i].set("pk", k ? k[0] : 400, k ? k[1] : 1, k ? k[2] : 0);
    }
    // Sin carga el motor suena más tapado; el escape libre abre los agudos. Desde adentro quedan los graves.
    // Reteniendo casi no queda nada arriba de 1500 Hz (en la grabación del petardeo, 12 dB menos que abajo): ahí se oyen los estampidos.
    const abre = (a.lp * (0.2 + 0.8 * Math.sqrt(carga)) + 900) * (1 + 0.7 * esc * carga);
    this.rLp.set("lp", dentro ? Math.min(abre, 1150 + 700 * esc) : abre, 0.7);
    this.rInt.set("pk", 95, 1.1, dentro ? 6 : 0);
    this.canoLp.set("lp", 170 + rpm * 0.03 + esc * (260 + 420 * carga), 0.7);
    this.silbaF.set("bp", 2400 + 5200 * this.soplado, 9);
  }

  // Eventos sueltos: { t: "golpe", tipo, f, pan } / { t: "choque", f, auto, pan } / { t: "bocinazo", pan, gan, lp, patron }.
  evento(ev) {
    if (ev.t === "golpe") {
      const f = clamp(ev.f, 0, 1),
        g = this.libre(this.golpes);
      if (!g) return;
      if (ev.tipo === "cordon") g.disparar(0.2 + 0.4 * f, 70 + 25 * this.az.u(), 0.07 + 0.05 * f, 0.6, 1400, ev.pan || 0);
      else if (ev.tipo === "lomo") g.disparar(0.18 + 0.45 * f, 52, 0.14, 0.15, 500, 0);
      else if (ev.tipo === "junta") g.disparar(0.05 + 0.1 * f, 85, 0.035, 0.5, 900, 0);
      else if (ev.tipo === "cambio") g.disparar(0.08 * (0.5 + f), 95, 0.03, 0.25, 600, 0);
      else if (ev.tipo === "piedra") g.disparar(0.07 * (0.3 + f), 1500 + 900 * this.az.u(), 0.012, 0.9, 5000, this.az.n() * 0.4);
      // Escape potenciado (escape.js): el estampido de adentro del caño y el chasquido de la llamarada.
      else if (ev.tipo === "estampido" || ev.tipo === "petardo") {
        // De fábrica (petardo) sale tapado por el silenciador. en: segundos hasta que pega; lejos: metros (el de un rival llega
        // tarde y sin agudos).
        const chico = ev.tipo === "petardo",
          lejos = ev.lejos || 0,
          x = this.libre(this.estampidos),
          sordo = Math.min(1, (chico ? 0.85 : ev.sordo || 0) + 0.3 * this.e.interior + lejos / 130);
        x?.disparar(f, chico ? 0.05 + 0.12 * f : (0.1 + 1.05 * f ** 0.8) * (ev.gan ?? 1), this.auto.cano[0], sordo, izq(ev.pan || 0) * Math.SQRT2, der(ev.pan || 0) * Math.SQRT2, (ev.en || 0) + lejos / 343, this.golpesReales);
      }
      else g.disparar(0.3 + 0.6 * f, 55, 0.2 + 0.15 * f, 0.4, 700, ev.pan || 0);
    } else if (ev.t === "choque") {
      const f = clamp(ev.f, 0, 1);
      this.evento({ t: "golpe", tipo: "choque", f, pan: ev.pan });
      const c = this.libre(this.choques) || this.choques[0];
      c.disparar(f, !!ev.auto, ev.pan || 0);
    } else if (ev.t === "paso") {
      // f: cuánto aire mueve (velocidad relativa y tamaño); grande: un camión o un colectivo, más grave y más largo.
      const q = this.pasos.find((o) => o.t > o.dur);
      if (q) Object.assign(q, { t: 0, dur: ev.grande ? 0.75 : 0.42, a: 0.55 * clamp(ev.f, 0, 1), f: ev.grande ? 150 : 260, gl: izq(ev.pan || 0) * Math.SQRT2, gr: der(ev.pan || 0) * Math.SQRT2 });
    } else if (ev.t === "trueno") {
      // lejos: metros. Cerca, seco y fuerte; lejos, grave y largo.
      const k = clamp(ev.lejos / 3500, 0, 1);
      Object.assign(this.trueno, { t: 0, dur: 2.5 + 4 * k, a: 0.9 - 0.65 * k });
      this.trueno.lp.set("lp", 420 - 330 * k, 0.6);
    } else if (ev.t === "grito") {
      this.libre(this.gritos)?.disparar(ev.tono || 170, !!ev.uy, ev.gan ?? 0.2, ev.pan || 0, ev.lp || 5000);
    } else if (ev.t === "puerta") {
      this.psst(ev.pan || 0, ev.gan ?? 0.06); // el aire de las puertas del colectivo
    } else if (ev.t === "bocinazo") {
      const b = this.libre(this.bocinas);
      if (b) b.tocar(ev.patron || [0.35], ev.gan ?? 0.3, ev.pan || 0, ev.lp || 3000, ev.f1, ev.f2);
    }
  }

  libre(lista) {
    for (const x of lista) if (x.libre()) return x;
    return null;
  }

  // Lo que se decide una vez por bloque: filtros, eventos del motor y del ambiente.
  bloque(n) {
    const e = this.e,
      az = this.az,
      dt = n / this.sr;
    // Pisos.
    const k = 1 - Math.exp(-dt / 0.15);
    for (const p of PISOS) this.peso[p] += ((e.piso === p ? 1 : 0) - this.peso[p]) * k;
    const kz = 1 - Math.exp(-dt / 2.5);
    for (const z of ["ciudad", "barrio", "ruta"]) this.zona[z] += ((e.zona?.[z] || 0) - this.zona[z]) * kz;
    const v = this.v,
      P = this.peso,
      rpm = this.rpm,
      carga = this.carga;
    // Escape: más abierto con rpm y carga; desde adentro (cámara del capó) más apagado.
    const corte = (650 + rpm * 0.22 + carga * 1400) * (1 - 0.4 * e.interior);
    // Potenciado (tune.js): caño más abierto y con menos silenciador.
    this.esc += ((e.escape || 0) - this.esc) * k;
    this.mLp.set("lp", corte * (1 + 1.1 * this.esc), 0.8);
    this.mPk.set("pk", 130 - 25 * this.esc, 0.9, 5 + 3 * this.esc);
    // Turbo: carga con vueltas y acelerador; al soltar, la válvula descarga.
    if (e.turbo || this.auto.silba) {
      const lleno = carga * clamp((rpm - 1500) / 2500, 0, 1);
      if (this.soplado > 0.5 && e.carga < 0.1) {
        if (e.turbo) this.psst(0, 0.05 + 0.09 * this.soplado, true);
        this.soplado = 0;
      }
      this.soplado += (lleno - this.soplado) * (1 - Math.exp(-dt / (lleno > this.soplado ? 0.5 : 0.15)));
    } else this.soplado = 0;
    this.motorPropio(e, rpm, carga, dt);
    this.mAire.set("lp", 500 + rpm * 0.15 + carga * 900, 0.7);
    // Cubiertas: el rumor sube de tono con la velocidad; adoquín y tierra más graves.
    this.rodLp.set("lp", (300 + v * 24) * (1 - 0.35 * P.adoquin - 0.4 * P.tierra), 0.6);
    this.rodBanda.set("bp", 780 + v * 9, 0.8);
    this.mojado += ((e.mojado || 0) - this.mojado) * k;
    if (e.calle) this.calle.set(e.calle);
    this.chirBp.set("bp", this.chirF || 850, 14);
    // Viento: el soplido sube de tono con la velocidad.
    const fv = 140 + v * 13;
    this.vL.set("bp", fv, 0.6);
    this.vR.set("bp", fv * 1.07, 0.6);
    for (const voz of this.voces) ((voz.mojado = this.mojado), voz.bloque());
    for (const q of this.pasos) if (q.t <= q.dur) q.bp.set("bp", q.f * (1.5 - 0.8 * (q.t / q.dur)), 0.7);

    // Cambio de marcha: un "clonc" chico en la caja.
    if (e.marcha !== this.marcha) {
      if (e.marcha > 0 && this.marcha > 0 && v > 1) this.evento({ t: "golpe", tipo: "cambio", f: carga });
      this.marcha = e.marcha;
    }
    // Petardeo al soltar el acelerador de golpe con el motor arriba (y alguno suelto en retención).
    if (e.carga > 0.5) this.armado = true;
    if (!(e.escape > 0) && this.armado && e.carga < 0.08 && this.cargaLenta > 0.5 && rpm > 3000) {
      this.armado = false;
      // Los de inyección cortan la nafta al soltar y casi nunca tosen; los de carburador, casi siempre.
      const cuantos = Math.floor(az.u() * 0.6 + 4.5 * this.auto.pop * az.u() * (rpm / 6000) + this.auto.pop);
      for (let i = 0, t = 0.08; i < cuantos; i++) this.petardos.push((t += 0.03 + az.u() * az.u() * 0.4));
    }
    if (!(e.escape > 0) && e.carga < 0.05 && rpm > 3000 && az.u() < 1.2 * this.auto.pop * dt) this.petardos.push(0.01);
    for (let i = this.petardos.length - 1; i >= 0; i--)
      if ((this.petardos[i] -= dt) <= 0) {
        this.petardos.splice(i, 1);
        this.evento({ t: "golpe", tipo: "petardo", f: rpm / 6800 });
      }
    // Juntas del hormigón (cada ~4,5 m, las dos ruedas de un eje) y piedras del ripio.
    if (P.hormigon > 0.5 && v > 2) {
      this.distJunta += v * dt;
      if (this.distJunta > 4.5) {
        this.distJunta -= 4.5;
        this.evento({ t: "golpe", tipo: "junta", f: Math.min(1, v / 25) });
      }
    }
    if (P.ripio > 0.5 && az.u() < v * 0.3 * dt) this.evento({ t: "golpe", tipo: "piedra", f: Math.min(1, v / 25) });

    // Ambiente: eventos al azar según la zona (tasa por segundo · dt).
    const Z = this.zona,
      amb = this.ambiente();
    const lejos = () => 1200 + 4500 * az.u();
    if (az.u() < 0.08 * Z.ciudad * dt && amb > 0) {
      const p = [[0.25], [0.12, 0.08, 0.14], [0.7], [0.1, 0.07, 0.1, 0.07, 0.1]][Math.floor(az.u() * 4)],
        f1 = 360 + 160 * az.u();
      this.evento({ t: "bocinazo", patron: p, pan: az.n() * 0.9, gan: (0.04 + 0.07 * az.u()) * amb, lp: lejos(), f1, f2: f1 * (1.18 + 0.08 * az.u()) });
    }
    const col = this.colectivo;
    if (col.t > col.dur && az.u() < 0.03 * Z.ciudad * dt && amb > 0) {
      col.t = 0;
      col.dur = 7 + 5 * az.u();
      col.lado = az.u() < 0.5 ? -1 : 1;
      col.pssh = 1.5 + az.u() * (col.dur - 3);
      col.a = (0.5 + 0.5 * az.u()) * amb;
    }
    const ps = this.pssh;
    if (ps.t > 1.2 && az.u() < 0.02 * Z.ciudad * dt && amb > 0) this.psst(az.n() * 0.8, (0.015 + 0.02 * az.u()) * amb);
    // Perros, pájaros, palomas, teros y alguna vaca.
    const can = this.libre(this.cantos);
    if (can && amb > 0) {
      const ave = 0.3 * Z.barrio + 0.12 * Z.ruta + 0.06 * Z.ciudad;
      if (az.u() < 0.06 * Z.barrio * dt) this.perro(can, amb);
      else if (az.u() < ave * dt) this.pajaro(can, amb);
      else if (az.u() < 0.035 * (Z.barrio + 0.5 * Z.ciudad) * dt) can.tocar(PALOMA, 0.05 * amb, az.n() * 0.8, 2500);
      else if (az.u() < 0.045 * Z.ruta * dt) can.tocar(tero(az), (0.03 + 0.03 * az.u()) * amb, az.n() * 0.9, 2500 + 3000 * az.u());
      else if (az.u() < 0.006 * Z.ruta * dt) can.tocar([[150, 112, 1.5, 0.1, 0.25]], (0.05 + 0.04 * az.u()) * amb, az.n() * 0.9, 900, [480, 1150]);
    }
    // Chicharras (diciembre): coros que crecen y se apagan; en el campo y algo en los barrios.
    for (const c of this.chicharra) {
      if ((c.cambio -= dt) <= 0) {
        c.cambio = 4 + 9 * az.u();
        c.obj = az.u() < 0.6 ? 0.4 + 0.6 * az.u() : 0;
      }
      const meta = c.obj * (0.9 * Z.ruta + 0.35 * Z.barrio) * amb;
      c.nivel += (meta - c.nivel) * (1 - Math.exp(-dt / 2));
    }
  }

  // Volumen del ambiente: desde adentro del auto (cámara del capó) se oye menos.
  ambiente() {
    return 1 - 0.45 * this.e.interior;
  }

  perro(can, amb) {
    const az = this.az,
      f0 = 320 + 380 * az.u(),
      n = 1 + Math.floor(az.u() * 5),
      notas = [];
    for (let i = 0; i < n; i++) {
      const d = 0.11 + 0.08 * az.u();
      notas.push([f0 * (0.95 + 0.1 * az.u()), f0 * 0.75, d, 0.18 + 0.25 * az.u(), 0.35]);
    }
    can.tocar(notas, (0.05 + 0.07 * az.u()) * amb, az.n() * 0.9, 1800 + 3000 * az.u(), [900 + 500 * az.u(), 2300 + 600 * az.u()]);
  }

  pajaro(can, amb) {
    const az = this.az,
      cual = az.u();
    let notas;
    if (cual < 0.35) {
      // Gorrión: chips cortos que bajan.
      notas = [];
      for (let i = 0, n = 3 + Math.floor(az.u() * 5); i < n; i++) notas.push([3600 + 600 * az.u(), 2900, 0.06, 0.07 + 0.08 * az.u()]);
    } else if (cual < 0.6) notas = BENTEVEO;
    else if (cual < 0.85) notas = CHINGOLO;
    else notas = ZORZAL;
    can.tocar(notas, (0.025 + 0.035 * az.u()) * amb, az.n() * 0.9, 4000 + 5000 * az.u());
  }

  // aletea: la descarga del turbo, que tiembla ("tu-tu-tu") mientras se vacía.
  psst(pan, a, aletea = false) {
    const ps = this.pssh;
    ps.aletea = aletea;
    ps.t = 0;
    ps.a = a;
    ps.gl = izq(pan) * Math.SQRT2;
    ps.gr = der(pan) * Math.SQRT2;
  }

  render(L, R) {
    const n = L.length,
      e = this.e,
      az = this.az,
      sr = this.sr;
    this.bloque(n);
    for (let k = 0; k < 4; k++) this.voces[k].objetivo(e.voces?.[k] || null);
    const P = this.peso,
      Z = this.zona,
      amb = this.ambiente();
    const cargaObj = clamp(e.carga, 0, 1) * (e.cambio ? 0.12 : 1);
    const rodNivel = (v) => Math.min(1.3, (v / 25) ** 1.3);
    const pav = P.asfalto + P.hormigon + 0.5 * P.adoquin,
      suelto = P.tierra + P.ripio;
    const dtS = 1 / sr,
      dtTapa = dtS / 0.055,
      moja = this.mojado,
      calle = this.calle,
      // Cuánto del motor vuelve de la calle: bajo techo, mucho.
      mandaMotor = e.calle ? 0.14 * (e.calle.cerrado || 0) + 0.4 * (e.calle.tunel || 0) : 0;
    const ch = this.chicharra,
      col = this.colectivo,
      ps = this.pssh;
    for (let i = 0; i < n; i++) {
      this.tiempo += dtS;
      // Suavizado de lo que manda main.js (~60 veces por segundo).
      // Dos polos: con uno, los escalones de 60 por segundo se oían como un temblor del tono.
      this.rpm1 += (e.rpm - this.rpm1) * 0.0022;
      this.rpm += (this.rpm1 - this.rpm) * 0.0022;
      this.carga += (cargaObj - this.carga) * 0.0012;
      this.cargaLenta += (this.carga - this.cargaLenta) * 0.00009;
      this.v += (e.v - this.v) * 0.002;
      this.chir += (e.chirrido - this.chir) * 0.0012;
      this.absS += (e.abs - this.absS) * 0.002;
      this.arr += (e.arrastre - this.arr) * 0.0012;
      this.roceS += (e.roce - this.roceS) * 0.002;
      this.cerca += (e.cerca - this.cerca) * 0.001;
      const rpm = this.rpm,
        carga = this.carga,
        v = this.v;

      // --- Motor propio ---
      const temblor = clamp((1400 - rpm) / 500, 0, 1);
      const lfo = Math.sin(TAU * 1.7 * this.tiempo) * 0.5 + this.temblorLfo.run() * 0.5;
      const rpmT = rpm * (1 + temblor * (this.real ? 0.004 + 0.016 * this.auto.tiembla : 0.018) * lfo);
      const alCorte = rpm > (this.e.corte || 6800) - 150 && carga > 0.5,
        lim = alCorte ? 0.55 : 0;
      const mot = this.e.diesel ? this.motorDiesel : this.motor;
      const x = mot.muestra(rpmT, carga, temblor, lim);
      // Pasaaltos (saca la continua de los pulsos), saturación suave (más ronco con carga), escape.
      const esc = this.esc,
        d = (1.2 + 1.8 * carga) * (1 + 1.6 * esc);
      // Potenciado, los encendidos de los cilindros se separan más (gorgoteo) y la saturación no le quita volumen.
      const pulso0 = (this.mHp.y = this.mHp.run(x));
      let m = (Math.tanh(pulso0 * d) / d) * (1 + 1.5 * esc);
      m += this.mChispa.run(mot.ruido) * (0.08 + 0.1 * carga) * (this.e.diesel ? 1.8 : 1) * (1 + 1.6 * esc);
      m = this.mPk.run(this.mLp.run(m));
      // Admisión y escape a fondo: soplido que late con los encendidos.
      const aire = this.mAire.run(az.n()) * (0.03 + 0.2 * carga * Math.min(1, rpm / 6000));
      let motor = (m * (0.75 + 0.25 * carga) + aire * (1 + 0.5 * esc)) * 0.62;
      if (this.real) {
        const a = this.auto;
        // Corte: la inyección se va y vuelve unas 14 veces por segundo.
        if (alCorte || this.corteT > 0) {
          this.corteT += dtS * 14;
          if (this.corteT >= 1) this.corteT = alCorte ? this.corteT - 1 : 0;
        }
        this.corteG += ((this.corteT > 0.45 ? 0.2 : 1) - this.corteG) * 0.006;
        // Lo grabado, con el timbre del auto y la aspereza de la carga; el caño, por debajo.
        let y = this.real.muestra(rpmT) * this.corteG;
        y = this.rPk[0].run(y);
        if (a.pk.length > 1) y = this.rPk[1].run(y);
        if (a.pk.length > 2) y = this.rPk[2].run(y);
        const k = 3 + 3 * carga + 9 * esc * (0.4 + 0.6 * carga);
        y = (Math.tanh(y * k) / k) * (1 + 0.09 * k);
        const golpe = Math.tanh(this.cano.run(this.mHp.y * this.corteG, 0.6) * (1 + 2.5 * esc));
        const caja = this.canoLp.run(golpe) * a.cano[1] * (0.055 + 0.03 * carga + 0.13 * esc);
        const mec = this.rMec.run(mot.ruido) * a.mec * (0.035 + 0.02 * esc);
        // La admisión late con los encendidos; con escape y admisión de carrera se oye tragar.
        const soplo = aire * a.aire * (0.2 + 0.5 * esc * carga) * (0.55 + 1.3 * Math.min(1.5, Math.abs(this.mHp.y)));
        y = this.rInt.run(this.rLp.run(this.rHp.run(y + caja + mec + soplo))) * this.nivel * 1.75;
        motor += (y - motor) * this.mezcla;
      }
      if (this.soplado > 0.02) {
        // El turbo: un soplido afinado con el silbido adentro.
        this.silbido += (2400 + 5200 * this.soplado) / this.sr;
        this.silbido -= Math.floor(this.silbido);
        motor += (Math.sin(TAU * this.silbido) * 0.35 + this.silbaF.run(az.n()) * 2.2) * 0.02 * this.soplado * this.soplado * (e.turbo ? 1 : this.auto.silba || 0);
      }

      // Un estampido fuerte tapa al motor un momento, como al oído y al micrófono.
      if (this.tapa > 0.002) {
        motor *= 1 - 0.55 * this.tapa;
        this.tapa -= this.tapa * dtTapa;
      }

      // --- Cubiertas ---
      const ruido = az.n();
      this.marron = this.marron * 0.995 + ruido * 0.05;
      const rn = rodNivel(v);
      let rod = this.rodLp.run(ruido) * rn * (0.42 * (P.asfalto + P.hormigon) + 0.25 * P.adoquin + 0.08 * suelto);
      rod += this.rodBajo.run(this.marron) * Math.min(1.2, v / 14) * (0.15 * P.tierra + 0.2 * P.ripio + 0.3 * P.adoquin + 0.03);
      // Granos: crujido de la tierra (pocos) y del ripio (muchos), piedritas contra la goma.
      // La goma contra el asfalto: el soplido de la banda, que de afuera es lo que más se oye arriba de 60; mojado, el siseo del agua.
      if (v > 1 && pav > 0.01) {
        rod += this.rodBanda.run(ruido) * rn * (0.2 * P.asfalto + 0.3 * P.hormigon + 0.1 * P.adoquin) * (1 - 0.35 * moja);
        if (moja > 0.01) rod += this.rodAgua.run(az.n()) * moja * pav * Math.min(1.3, (v / 20) ** 1.25) * 0.19;
      }
      if (suelto > 0.01) {
        const tasa = v * (10 * P.tierra + 34 * P.ripio) * (1 - 0.6 * moja);
        let a = 0,
          g = -1;
        if (az.u() < tasa / sr) {
          g = this.turno = (this.turno + 1) % 3;
          const u = az.u();
          // Muchas chicas y pocas grandes: las grandes, más graves y más fuertes.
          a = (az.u() < 0.5 ? -1 : 1) * (0.3 + 2.4 * u * u * u);
          this.granos[g].set("bp", (P.ripio > P.tierra ? 1500 + 3600 * az.u() : 700 + 1100 * az.u()) * (1.25 - 0.6 * u), 1.2 + 1.8 * az.u());
        }
        const k = 0.75 * P.tierra + 1.15 * P.ripio;
        for (let j = 0; j < 3; j++) rod += this.granos[j].run(j === g ? a : 0) * k;
      }
      // Adoquín: un golpecito por piedra (cada ~13 cm) que se vuelve un "brrr" con la velocidad.
      if (P.adoquin > 0.01 && v > 0.3) {
        this.distAdoq += v / sr;
        let gol = 0;
        if (this.distAdoq > 0.13) {
          this.distAdoq -= 0.11 + 0.04 * az.u();
          gol = 0.5 + az.u();
        }
        rod += this.adoq.run(gol) * P.adoquin * Math.min(1, v / 8) * 0.9;
      }
      // Chirrido: tono que vibra (la goma se pega y se suelta) más ruido angosto; con ABS, a tirones.
      let chir = 0;
      // Con agua en el medio la goma casi no chilla.
      const cn = (this.chir + this.absS * 0.6) * pav * (1 - 0.8 * moja);
      if (cn > 0.002) {
        this.chirF = 760 + 240 * this.chir + this.chirMod.run() * 35;
        this.chirFase = (this.chirFase + this.chirF / sr) % 1;
        const tono = Math.sin(TAU * this.chirFase) + 0.35 * Math.sin(2 * TAU * this.chirFase);
        const pulso = this.absS > 0.05 ? 0.55 + 0.45 * Math.sin(TAU * 9 * this.tiempo) : 1;
        chir = (tono * 0.6 + this.chirBp.run(az.n()) * 3) * cn * pulso * 0.3;
      }
      // Arrastre en suelo suelto: "shhh" de la piedra que se corre.
      const arr = this.arr * suelto > 0.002 ? this.arrBp.run(az.n()) * this.arr * suelto * 0.36 : 0;
      // Roce contra una pared o un auto.
      let roce = 0;
      if (this.roceS > 0.002) {
        const mod = Math.min(2, Math.abs(this.roceMod.run()));
        roce = (this.roceBp.run(az.n()) * 0.8 + this.roceBp2.run(az.n()) * 0.6) * mod * this.roceS * 0.6;
      }

      // --- Viento (estéreo) ---
      this.rafaga.run();
      const vn = Math.min(1.4, (v / 40) ** 2 + 0.3 * (e.soplo || 0));
      let wl = 0,
        wr = 0;
      if (vn > 0.001) {
        const raf = Math.max(0.3, 1 + this.rafaga.y * 0.35);
        const gv = vn * 0.7 * raf * (1 - 0.35 * e.interior);
        wl = this.vL.run(az.n()) * gv;
        wr = this.vR.run(az.n()) * gv;
      }

      // Lo del auto propio (más bajo con la cámara lejos).
      const X = this.mix;
      const propio = (motor * X.motor + (rod + chir + arr + roce) * X.rod) * this.cerca;
      let l = propio + wl * this.cerca * X.viento,
        r = propio + wr * this.cerca * X.viento;
      let l0 = l,
        r0 = r,
        pl = 0,
        pr = 0,
        manda = motor * mandaMotor * this.cerca * X.motor + chir * 0.3 * this.cerca * X.rod;

      // --- Golpes, choques, bocinas ---
      for (let k = 0; k < this.golpes.length; k++) {
        const g = this.golpes[k];
        if (g.t <= g.fin) {
          const s = g.muestra() * this.cerca;
          l += s * g.gl;
          r += s * g.gr;
        }
      }
      for (let k = 0; k < this.estampidos.length; k++) {
        const g = this.estampidos[k];
        if (g.t <= g.fin) {
          const s = g.muestra() * this.cerca * (1 - 0.45 * e.interior) * X.golpes,
            a = s < 0 ? -s : s;
          pl += s * g.gl;
          pr += s * g.gr;
          if (a > this.tapa) this.tapa = a > 1 ? 1 : a;
        }
      }
      for (let k = 0; k < 2; k++) {
        const c = this.choques[k];
        if (c.t <= c.fin) {
          const s = c.muestra() * this.cerca;
          manda += s * 0.6 * X.golpes;
          l += s * c.gl;
          r += s * c.gr;
        }
      }
      this.bocina.on = !!e.bocina;
      if (!this.bocina.libre() || this.bocina.on) {
        const s = this.bocina.muestra() * 0.4 * this.cerca;
        manda += s * 0.6 * X.golpes;
        l += s;
        r += s;
      }
      for (let k = 0; k < 2; k++) {
        const b = this.bocinas[k];
        if (!b.libre()) {
          const s = b.muestra();
          l += s * b.gl;
          r += s * b.gr;
        }
      }

      for (const g of this.gritos)
        if (!g.libre()) {
          const s = g.muestra();
          l += s * g.gl;
          r += s * g.gr;
        }

      l = l0 + (l - l0) * X.golpes;
      r = r0 + (r - r0) * X.golpes;
      // Lo que devuelve la calle.
      calle.run(manda + (pl + pr) * 0.5);
      l += calle.l;
      r += calle.r;
      l0 = l;
      r0 = r;

      // --- Tránsito cercano ---
      for (let k = 0; k < 4; k++) {
        const voz = this.voces[k];
        const s = voz.muestra();
        if (s !== 0) {
          l += s * voz.gl;
          r += s * voz.gr;
        }
      }

      l = l0 + (l - l0) * X.voces;
      r = r0 + (r - r0) * X.voces;
      l0 = l;
      r0 = r;

      // --- Ambiente ---
      const urb = Z.ciudad + 0.3 * Z.barrio;
      if (urb > 0.005) {
        // Rumor del tránsito lejano: ruido marrón grave que va y viene.
        this.bL = this.bL * 0.997 + az.n() * 0.04;
        this.bR = this.bR * 0.997 + az.n() * 0.04;
        const g = urb * 0.09 * Math.max(0.3, 1 + this.rumorMod.run() * 0.3) * amb;
        l += this.rumorL.run(this.bL) * g;
        r += this.rumorR.run(this.bR) * g;
      }
      if (Z.ruta > 0.005) {
        const g = Z.ruta * 0.06 * Math.max(0.3, 1 + this.rafaga.y * 0.4) * amb;
        l += this.campoL.run(az.n()) * g;
        r += this.campoR.run(az.n()) * g;
      }
      for (let k = 0; k < 2; k++) {
        const c = ch[k];
        if (c.nivel > 0.002) {
          c.fase = (c.fase + c.f / sr) % 1;
          const pul = 0.5 + 0.5 * Math.sin(TAU * c.fase);
          const s = c.bp.run(az.n()) * pul * pul * pul * c.nivel * 0.09;
          if (k) r += s;
          else l += s;
          if (k) l += s * 0.4;
          else r += s * 0.4;
        }
      }
      for (let k = 0; k < this.cantos.length; k++) {
        const c = this.cantos[k];
        if (c.notas) {
          const s = c.muestra();
          l += s * c.gl;
          r += s * c.gr;
        }
      }
      if (col.t <= col.dur) {
        // Colectivo que pasa a lo lejos: diésel que sube, cruza de un lado al otro y se va.
        col.t += dtS;
        const u = col.t / col.dur,
          env = Math.sin(Math.PI * u) ** 2;
        const rpmC = 800 + 900 * Math.sin(Math.PI * Math.min(1, u * 1.6));
        const s = col.lp.run(col.hp.run(col.motor.muestra(rpmC, 0.6, 0.1) + col.motor.ruido)) * env * col.a * 0.09;
        const pan = col.lado * (u * 1.6 - 0.8);
        l += s * izq(pan) * Math.SQRT2;
        r += s * der(pan) * Math.SQRT2;
        if (col.pssh > 0 && col.t > col.pssh) {
          col.pssh = 0;
          this.psst(pan, 0.03 * col.a);
        }
      }
      if (this.lluvia > 0.004 || this.e.lluvia > 0.004) {
        this.lluvia += ((this.e.lluvia || 0) - this.lluvia) * dtS * 1.5;
        const k = this.lluvia,
          dentro = this.e.interior;
        const g = k * 0.075 * (1 - 0.55 * dentro);
        l += this.lluL.run(az.n()) * g;
        r += this.lluR.run(az.n()) * g;
        // Gotas en el techo: golpecitos sueltos, más desde adentro.
        this.gota = az.u() < (900 * k) / sr ? 0.5 + az.u() : this.gota * 0.985;
        const s = this.techo.run(az.n() * this.gota) * k * (0.05 + 0.16 * dentro) * this.cerca;
        l += s;
        r += s;
      }
      const tr = this.trueno;
      if (tr.t < tr.dur) {
        tr.t += dtS;
        tr.br = tr.br * 0.996 + az.n() * 0.09;
        // Varias retumbadas que se apagan.
        const u = tr.t / tr.dur,
          env = Math.min(1, tr.t / 0.03) * (1 - u) ** 2 * (0.55 + 0.45 * Math.sin(tr.t * 9 + 3 * Math.sin(tr.t * 2.3)));
        const s = tr.lp.run(tr.br) * env * tr.a;
        l += s;
        r += s;
      }
      const si = this.sir,
        sq = this.e.sirena;
      if (sq || si.g > 0.001) {
        si.g += ((sq ? sq.gan : 0) - si.g) * dtS * 5;
        si.pan += ((sq ? sq.pan : si.pan) - si.pan) * dtS * 6;
        si.t = (si.t + dtS * (sq?.cerca ? 2.6 : 0.24)) % 1;
        const w = si.t < 0.4 ? si.t / 0.4 : 1 - (si.t - 0.4) / 0.6,
          fr = (620 + 820 * w * w * (3 - 2 * w)) * (sq?.dop || 1);
        si.f = (si.f + fr / sr) % 1;
        const s = si.lp.run(Math.tanh(2.4 * Math.sin(TAU * si.f))) * si.g * 0.2 * (1 - 0.35 * this.e.interior);
        l += s * izq(si.pan) * Math.SQRT2;
        r += s * der(si.pan) * Math.SQRT2;
      }
      for (let k = 0; k < 2; k++) {
        const q = this.pasos[k];
        if (q.t > q.dur) continue;
        q.t += dtS;
        const u = q.t / q.dur,
          s = q.bp.run(az.n()) * Math.sin(Math.PI * Math.min(1, u) ** 0.6) ** 2 * q.a;
        l += s * q.gl;
        r += s * q.gr;
      }
      if (ps.t < 1.2) {
        // Frenos de aire del colectivo: "psssh".
        ps.t += dtS;
        const env = Math.min(1, ps.t / 0.02) * Math.exp(-ps.t / (ps.aletea ? 0.13 : 0.35)) * (ps.aletea ? 0.62 + 0.38 * Math.sin(TAU * (31 - 24 * ps.t) * ps.t) : 1);
        const s = ps.hp.run(az.n()) * env * ps.a;
        l += s * ps.gl;
        r += s * ps.gr;
      }

      l = l0 + (l - l0) * X.amb;
      r = r0 + (r - r0) * X.amb;

      // --- Limitador y recorte suave: nunca pasa de 1 ---
      const pk = Math.max(Math.abs(l), Math.abs(r));
      const obj = pk > 0.7 ? 0.7 / pk : 1;
      this.gLim = obj < this.gLim ? this.gLim + (obj - this.gLim) * 0.3 : this.gLim + (obj - this.gLim) * 0.00015;
      // Los estampidos van después: un limitador que los agarra baja todo un décimo de segundo y suena a bombeo.
      l = suave(l * this.gLim + pl);
      r = suave(r * this.gLim + pr);
      L[i] = l;
      R[i] = r;
      const a = Math.max(Math.abs(l), Math.abs(r));
      if (a > this.pico) this.pico = a;
    }
  }
}

// Recorte suave arriba de 0,8: llega a 1 de a poco y nunca lo pasa.
function suave(x) {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  return Math.sign(x) * (0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
}

// Cantos (frecuencias aproximadas de grabaciones: f0, f1 en Hz, duración y silencio en s, áspero).
// Benteveo: "bien-te-veo", el de todos los barrios.
const BENTEVEO = [
  [2300, 2750, 0.13, 0.05, 0.15],
  [2950, 2900, 0.06, 0.05, 0.15],
  [2850, 2150, 0.3, 0, 0.15],
];
// Chingolo: dos silbidos y un trino.
const CHINGOLO = [
  [4300, 4400, 0.22, 0.06],
  [4900, 3700, 0.26, 0.1],
  ...Array.from({ length: 7 }, () => [4100, 3400, 0.035, 0.018]),
];
// Zorzal: frases silbadas.
const ZORZAL = [
  [2200, 2650, 0.15, 0.08],
  [2650, 2000, 0.2, 0.12],
  [2900, 3200, 0.1, 0.15],
  [2400, 2300, 0.18, 0],
];
// Torcaza: "cu-cúu-cu" grave.
const PALOMA = [
  [520, 560, 0.22, 0.14],
  [560, 610, 0.36, 0.1],
  [560, 480, 0.3, 0],
];
// Tero: "teru-teru" áspero, de a muchos.
function tero(az) {
  const n = 5 + Math.floor(az.u() * 6),
    out = [];
  for (let i = 0; i < n; i++) out.push([2800 + 300 * az.u(), 2300, 0.075, 0.06 + 0.03 * az.u(), 0.8]);
  return out;
}

if (typeof registerProcessor === "function") {
  registerProcessor(
    "rutasur-sonido",
    class extends AudioWorkletProcessor {
      constructor() {
        super();
        this.s = new Sintetizador(sampleRate, (Math.random() * 4294967295) >>> 0);
        this.port.onmessage = (m) => {
          const d = m.data;
          if (d.estado) this.s.set(d.estado);
          if (d.bancos)
            try {
              this.s.cargar(d.bancos);
            } catch (e) {
              console.warn("Motores grabados:", e?.message || e);
            }
          if (d.petardeos)
            try {
              this.s.cargarPetardeos(d.petardeos);
            } catch (e) {
              console.warn("Petardeos grabados:", e?.message || e);
            }
          for (const ev of d.eventos || []) this.s.evento(ev);
        };
      }
      process(_in, outputs) {
        const o = outputs[0];
        if (!o?.[0]) return true;
        if (!this.tmp || this.tmp.length !== o[0].length) this.tmp = new Float32Array(o[0].length);
        this.s.render(o[0], o[1] || this.tmp);
        return true;
      }
    },
  );
}
