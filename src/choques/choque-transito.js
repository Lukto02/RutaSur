// Lo que hace el tránsito con un choque: choques en cadena con masa e inercia de verdad, el que quedó mal se queda un rato en la calle con las
// balizas y el conductor se baja, mira el golpe, se agarra la cabeza y llama por teléfono. Sin three: lo que se ve está en choques.js.
// city.js lo usa con tres ganchos: `golpe` (desde dented), `toca` (desde separate) y `planta` (en slide).
//
// Los conductores salen siempre bien: se bajan cuando todo está quieto, miran lo que viene, se corren y, si no hay tiempo, saltan. No hay
// contacto posible: al final de cada cuadro se los saca de la planta de cualquier auto.
import { zancada } from "../gente/paso.js";
import { crash, segments } from "../fisica/collide.js";
import { POSE } from "../gente/gente.js";

const { hypot, sin, cos, min, max, abs, sign, atan2 } = Math;
const clamp = (v, a, b) => max(a, min(b, v)),
  gira = (d) => atan2(sin(d), cos(d));
/** Por nivel (0 muy baja … 3 alta): cuántos chocados quedan en la calle y cuántos conductores se bajan. */
export const TOPES = [
  { quedan: 2, bajan: 0 },
  { quedan: 3, bajan: 1 },
  { quedan: 5, bajan: 3 },
  { quedan: 7, bajan: 4 },
];
const CASCOS = [0x15171a, 0xecedee, 0xb3191d, 0x1d3f8a, 0x8b9096, 0xe9c21a],
  CADERA = 0.92; // m del piso a la cadera, parado
const QUEDA = 75, // s que el chocado se queda
  CADENA = 5, // autos que puede sumar un choque
  MAL = 5.5; // m/s: desde acá no sigue viaje enseguida

const cerca = (x, z, o) => segments(x, z, x, z, o[0], o[1], o[2], o[3]).d;
// La matriz del que está cayendo: girado `a` para atrás y `b` sobre su largo, alrededor de la cadera, a `cy` del piso (gente-dibujo.js).
function tumbado(p, M, o, sx, sy) {
  const s = sin(p.h),
    c = cos(p.h),
    sa = sin(p.a),
    ca = cos(p.a),
    sb = sin(p.b),
    cb = cos(p.b),
    // Los ejes de la persona: X a la derecha, Y para arriba, Z a la espalda.
    Y = [-s * sa, ca, c * sa],
    Z = [-s * ca, -sa, c * ca],
    X = [c, 0, s];
  for (let i = 0; i < 3; i++) {
    M[o + i] = (cb * X[i] - sb * Z[i]) * sx;
    M[o + 4 + i] = Y[i] * sy;
    M[o + 8 + i] = (sb * X[i] + cb * Z[i]) * sx;
    M[o + 12 + i] = [p.x, p.y + p.cy, p.z][i] - Y[i] * CADERA * sy;
  }
}

export class ChoqueTransito {
  constructor(city, { random = Math.random, gente = null } = {}) {
    this.city = city;
    this.gente = gente;
    this.random = random;
    this.nivel = 3;
    this.golpes = []; // los del cuadro, para lo que se ve: { c, v, at, n, tail, sigue, cadena }
    this.rotos = [];
    this.gentio = []; // conductores en la calle, con la forma de los de gente.js
    this.cadena = { hasta: 0, n: 0 };
    this.reloj = 0;
  }
  clear() {
    this.golpes.length = this.rotos.length = this.gentio.length = 0;
  }
  /** La planta de un auto para los choques de a `dt` s. */
  planta(c, dt) {
    return c.shape.huecos ? { ...c.shape, paso: dt } : c.shape;
  }
  /** Un golpe a un auto del tránsito (city.js dented). g: { at, n, sigue }. */
  golpe(c, g, v, tail = false) {
    this.golpes.push({ c, v, at: g.at, n: g.n, tail, sigue: !!g.sigue, cadena: !!g.cadena });
    if (v < 1.5) return;
    if (c.kind === "moto" && v > 2.2 && !c.tirada) this.tira(c, g, v);
    // Los de atrás tienen que verlo como un choque y no como uno que estacionó: gira y patina según de dónde le pegaron.
    if (v >= MAL && !c.hunt && !this.rotos.includes(c)) {
      this.rotos.push(c);
      c.choque = { t: this.reloj, at: g.at.slice(), v, listo: false };
    } else if (c.choque && v > c.choque.v) (c.choque.v = v), (c.choque.at = g.at.slice());
    // Los demás frenan un choque de verdad, no sólo los de su carril.
    if (v > 4 && this.reloj > this.cadena.hasta) this.cadena = { hasta: this.reloj + 4, n: 0 };
  }
  /**
   * Dos del tránsito se tocan (city.js separate): si uno viene patinando de un choque, es un choque de verdad. true si se encargó.
   */
  toca(a, b, c) {
    if ((a.state !== "crash" && b.state !== "crash") || a.wrecked || b.wrecked) return false;
    // n empuja a `a`: se cierran si la velocidad de a respecto de b va en contra.
    const vn = -((a.vx - b.vx) * c.nx + (a.vz - b.vz) * c.nz);
    if (vn < 0.6) return false;
    for (const q of [a, b]) if (q.hunt && q.state === "chase") return false;
    const nuevo = a.state !== "crash" ? a : b.state !== "crash" ? b : null;
    if (nuevo && vn > 1) {
      if (this.reloj < this.cadena.hasta && this.cadena.n >= CADENA) return false;
      if (this.reloj >= this.cadena.hasta) this.cadena = { hasta: this.reloj + 4, n: 0 };
      this.cadena.n++;
    }
    const antes = [a.vx, a.vz, b.vx, b.vz],
      log = [],
      v = crash(a, b, { mp: a.m, ip: a.iz, mq: b.m, iq: b.iz, carP: this.planta(a, 1 / 30), carQ: this.planta(b, 1 / 30), log });
    if (!v) return false;
    const g = log[0] || { at: [c.x, c.z], n: [c.nx, c.nz] };
    this.city.dented(a, { at: g.at, n: [-g.n[0], -g.n[1]], cadena: true, sigue: g.sigue }, v, false, a.vx - antes[0], a.vz - antes[1]);
    this.city.dented(b, { at: g.at, n: g.n, cadena: true, sigue: g.sigue }, v, false, b.vx - antes[2], b.vz - antes[3]);
    if (v > 0.8) for (const q of [a, b]) if (q.state !== "stunned" || v > 1.5) (q.state = "crash"), (q.v = 0);
    return true;
  }
  /**
   * La moto se cae y el motociclista sale despedido para el lado libre: vuela, rueda, se queda un momento en el piso, se levanta y mira cómo quedó.
   * Siempre sale bien: va para el costado, más rápido que lo que lo chocó, y `salva` tiene la última palabra.
   */
  tira(c, g, v) {
    const s = sin(c.h),
      k = cos(c.h),
      // Para el lado de donde NO vino el golpe (g.n va hacia el que chocó).
      lat = g.n[0] * k + g.n[1] * s,
      lado = abs(lat) > 0.15 ? -sign(lat) : c.id % 2 ? 1 : -1;
    c.tirada = { lado, w: 1.2 + min(3, v * 0.2) };
    c.choque ||= { t: this.reloj, at: g.at.slice(), v, listo: false };
    if (!this.rotos.includes(c)) this.rotos.push(c);
    // `fixed`: city.js la da por caída (no se endereza ni sigue viaje) y le apoya el costado en el piso; el ángulo lo lleva `caen`.
    c.sway = { roll: 0.02 * lado, pitch: 0, wr: 0, wp: 0, fixed: true };
    // Con la gente apagada no hay quien lo dibuje.
    if (!this.gente?.mundo || this.apagada) return;
    const dos = /-dos/.test(c.slot?.g?.mesh?.name || "");
    for (let i = 0; i < (dos ? 2 : 1); i++) {
      const u = 0.1 - 0.5 * i,
        p = this.gente.nuevo(c.x + s * u, c.z - k * u, c.h, "adulto"),
        adelante = 0.5 * (c.vx * s - c.vz * k),
        costado = lado * (3.1 + min(2.2, v * 0.1) + 0.9 * i);
      this.gente.list.pop();
      Object.assign(p, {
        auto: c, paso: "vuela", t: 0, y: c.y ?? p.y, lado, moto: true, alto: 0, pose: POSE.salto, gesto: 1,
        vx: s * adelante + k * costado, vz: -k * adelante + s * costado,
        cy: 1.05, vy: 2.5 + min(1.4, v * 0.09), a: 0, b: 0, wb: 0,
      });
      p.rueda = (M, o, sx, sy) => tumbado(p, M, o, sx, sy);
      const r = p.ropa;
      r.paraguas = r.bolsa = r.mochila = r.pollera = r.short = r.corta = false;
      // El casco.
      r.gorro = "casco";
      r.cartera = false;
      r.cosas = r.colorGorro = CASCOS[(c.id * 7 + i * 3) % CASCOS.length];
      this.gentio.push(p);
    }
  }
  // Las motos que se están cayendo: un péndulo dado vuelta, con un pique contra el piso.
  caen(dt) {
    for (const c of this.city.cars) {
      const q = c.tirada;
      if (!q || q.quieta || !c.sway) continue;
      let r = abs(c.sway.roll);
      q.w += 15 * sin(max(0.12, r)) * dt;
      r += q.w * dt;
      if (r > 1.36) {
        r = 1.36;
        if (q.w < 1.3) q.quieta = true;
        q.w *= -0.28;
      }
      c.sway.roll = r * q.lado;
    }
  }
  // El motociclista hasta que está parado otra vez. true: ya puede caminar.
  piloto(p, dt, piso) {
    if (p.paso === "vuela" || p.paso === "rodando") {
      const v = hypot(p.vx, p.vz),
        x = p.x + p.vx * dt,
        z = p.z + p.vz * dt;
      // Una pared lo para.
      if (this.gente.solidos(x, z).some((o) => cerca(x, z, o) < o[4] + 0.3) && !this.gente.solidos(p.x, p.z).some((o) => cerca(p.x, p.z, o) < o[4] + 0.3)) p.vx = p.vz = 0;
      else (p.x = x), (p.z = z);
      if (piso) p.y = piso(p.x, p.z);
      // De costado a lo que rueda.
      if (v > 0.5) p.h += clamp(gira(atan2(p.vx, -p.vz) + p.lado * (Math.PI / 2) - p.h), -5 * dt, 5 * dt);
      if (p.paso === "vuela") {
        p.vy -= 9.81 * dt;
        p.cy += p.vy * dt;
        p.a = min(Math.PI / 2, p.a + 2.6 * dt);
        p.b += p.lado * -3 * dt;
        if (p.cy < 0.24 && p.vy < 0) (p.cy = 0.24), (p.paso = "rodando"), (p.t = 0), (p.pose = POSE.nada);
      } else {
        const f = max(0, 1 - (6.5 * dt) / max(v, 1e-3));
        p.vx *= f;
        p.vz *= f;
        p.gesto = max(0, p.gesto - 4 * dt);
        p.a += (Math.PI / 2 - p.a) * min(1, 9 * dt);
        p.b += p.lado * -min(9, v / 0.3) * dt;
        p.cy = 0.2 + 0.1 * abs(sin(p.b)) * min(1, v);
        if (v < 0.35) (p.paso = "piso"), (p.t = 0), (p.b = gira(p.b)), (p.vx = p.vz = 0);
      }
      return false;
    }
    if (p.paso === "piso") {
      // Se acomoda boca arriba.
      p.b -= p.b * min(1, 3 * dt);
      p.cy += (0.2 - p.cy) * min(1, 6 * dt);
      if (p.t > 1.5) (p.paso = "levanta"), (p.t = 0);
      return false;
    }
    if (p.paso === "levanta") {
      const k = clamp(p.t / 1.5, 0, 1),
        u = k * k * (3 - 2 * k);
      p.b *= 1 - min(1, 5 * dt);
      p.a = (Math.PI / 2) * (1 - u);
      p.cy = 0.2 + (CADERA * p.ropa.talla - 0.2) * u;
      if (k < 1) return false;
      p.rueda = null;
      p.paso = "duele";
      p.t = 0;
    }
    if (p.paso === "duele") {
      p.pose = POSE.queja;
      p.gesto = min(1, p.gesto + 3 * dt);
      if (p.t < 2.2) return false;
      p.paso = "va";
      p.t = 0;
    }
    return true;
  }
  /** Un cuadro, después de city.tick y de los choques del auto propio. yo: { x, z, h, vx, vz, forma }. */
  tick(dt, yo = null, piso = null) {
    if (!(dt > 0)) return;
    this.reloj += dt;
    const tope = TOPES[this.nivel],
      vivos = this.city.cars;
    // Sólo los que pueden chocar ahora llevan la cuenta de lo que se hunden.
    for (const c of vivos)
      if (c.trShape && !c.trShape.bajo) {
        // Un semi o un acoplado: la caja a 1,2 m del piso, y de costado, entre las patas y las ruedas de atrás, no hay nada (collide.js `debajo`).
        // El remolque es otro objeto en cada paso: se lo reconoce por su planta.
        const A = c.trShape.A;
        c.trShape.kind = "acoplado";
        c.trShape.bajo = { alto: 1.2, lados: [-A + 4.4, A - 3.4] };
      } else if (c.kind === "truck" && !c.shape.bajo) c.shape.bajo = { alto: 1.05, lados: null };
    if (yo)
      for (const c of vivos)
        if (!c.shape.huecos && c.kind !== "moto" && abs(c.x - yo.x) < 90 && abs(c.z - yo.z) < 90) c.shape.huecos = [];
    this.rotos = this.rotos.filter((c) => vivos.includes(c) && !c.gone && !c.remove);
    while (this.rotos.length > tope.quedan) {
      const c = this.rotos.shift();
      c.lost = true;
    }
    for (const c of this.rotos) {
      const q = c.choque;
      // Al volcado (y a la moto caída) city.js se lo lleva apenas no se lo mira: que quede un rato, como los demás.
      if (c.sway?.fixed && !c.wrecked && this.reloj - q.t < QUEDA) c.lost = false;
      if (c.state !== "stunned") continue;
      if (!q.listo) {
        q.listo = true;
        q.t = this.reloj;
        if (!c.wrecked && !c.lost) c.timer = QUEDA + this.random() * 25;
        // Un auto golpeado vuelve a andar despacio.
        c.pace = min(c.pace, q.v > 12 ? 0.4 : 0.6);
      }
      const d = yo ? hypot(c.x - yo.x, c.z - yo.z) : 0;
      if (!q.bajo && tope.bajan && this.gente && this.reloj - q.t > 1.6 + (c.id % 5) * 0.5) {
        q.bajo = true;
        if (d < 70 && c.kind !== "moto" && !c.cop && !(c.lift > 1) && this.gentio.length < tope.bajan) this.baja(c, piso);
      }
      // El que ya no da más: cuando no se lo mire, se lo llevan (city.js).
      if (c.timer < 1 && q.v > 13) c.lost = true;
      // No arranca con el conductor afuera.
      if (c.timer < 3 && this.gentio.some((p) => p.auto === c)) c.timer = 3;
    }
    this.caen(dt);
    for (const p of this.gentio) this.conductor(p, dt, yo, piso);
    this.gentio = this.gentio.filter((p) => !p.fuera);
    if (yo) this.salva(yo, dt);
  }
  baja(c, piso) {
    // Con la gente apagada gente.js no tiene mundo todavía.
    if (!this.gente.mundo) (this.gente.mundo = this.city.world), (this.apagada = true);
    // Por la puerta del conductor, a la izquierda.
    const W = c.shape.W + 0.45,
      s = sin(c.h),
      k = cos(c.h),
      x = c.x - k * W + s * 0.2,
      z = c.z - s * W - k * 0.2,
      p = this.gente.nuevo(x, z, c.h - Math.PI / 2, "adulto");
    this.gente.list.pop();
    Object.assign(p, { auto: c, paso: "sale", t: 0, h: c.h - Math.PI / 2, y: piso ? piso(x, z) : p.y, lado: -1 });
    p.ropa.paraguas = p.ropa.bolsa = p.ropa.mochila = false;
    this.gentio.push(p);
  }
  // Mirar el golpe, agarrarse la cabeza, llamar; cuando el auto está por arrancar, se sube.
  conductor(p, dt, yo, piso) {
    const c = p.auto;
    p.t += dt;
    if (p.moto && !p.parado) {
      // Todavía patinando: no se le acerca.
      p.parado = this.piloto(p, dt, piso) && c.state === "stunned";
      if (!p.parado) return void (p.fuera = !!yo && hypot(p.x - yo.x, p.z - yo.z) > 100);
    }
    const vive = this.city.cars.includes(c) && c.state === "stunned";
    if (!vive || (yo && hypot(p.x - yo.x, p.z - yo.z) > 100)) return void (p.fuera = true);
    const s = sin(c.h),
      k = cos(c.h),
      dx = c.choque.at[0] - c.x,
      dz = c.choque.at[1] - c.z;
    let a = clamp(dx * s - dz * k, -c.shape.A, c.shape.A);
    // En los ejes del auto: (adelante, a la izquierda).
    const izq = c.shape.W + 0.55,
      pa = (p.x - c.x) * s - (p.z - c.z) * k,
      mira = (x, z) => atan2(x - p.x, -(z - p.z));
    let destino = null,
      cara = null;
    const pose = (n, g = 1) => {
      p.pose = n;
      p.gesto += clamp(g - p.gesto, -dt * 3, dt * 3);
    };
    if (p.paso === "sale") {
      pose(POSE.nada, 0);
      if (p.t > 0.8) (p.paso = "va"), (p.t = 0);
    } else if (p.paso === "va") {
      pose(POSE.nada, 0);
      // A la altura del golpe, un poco más allá si fue en la punta, y siempre por su costado.
      const lejos = abs(a) > c.shape.A - 0.6 ? sign(a) * (c.shape.A + 0.35) : a;
      destino = [lejos, izq];
      if (abs(pa - lejos) < 0.3 || p.t > 6) (p.paso = "mira"), (p.t = 0);
    } else if (p.paso === "mira") {
      cara = mira(c.choque.at[0], c.choque.at[1]);
      pose(POSE.queja, p.t > 0.7 && p.t < 5 ? 1 : 0);
      if (p.t > 6) (p.paso = "llama"), (p.t = 0);
    } else if (p.paso === "llama") {
      cara = yo && hypot(yo.x - p.x, yo.z - p.z) < 14 && (p.t % 9) > 6 ? mira(yo.x, yo.z) : c.h - Math.PI / 2 + 0.5 * sin(p.t * 0.3);
      pose(cara !== null && (p.t % 9) > 6 && yo && hypot(yo.x - p.x, yo.z - p.z) < 14 ? POSE.queja : POSE.celular);
      if (c.timer < 7) (p.paso = "vuelve"), (p.t = 0);
    } else {
      pose(POSE.nada, 0);
      destino = [0.2, c.shape.W + 0.4];
      if (abs(pa - 0.2) < 0.25 || p.t > 8) p.fuera = true;
    }
    let vx = 0,
      vz = 0;
    if (destino) {
      const x = c.x + s * destino[0] - k * destino[1],
        z = c.z - k * destino[0] - s * destino[1],
        d = hypot(x - p.x, z - p.z);
      if (d > 0.05) {
        const v = min(1.5, d / dt);
        vx = ((x - p.x) / d) * v;
        vz = ((z - p.z) / d) * v;
      }
    }
    // Lo que viene: se aparta con tiempo hacia su auto (lo tapa) o para afuera, lo que quede más lejos del camino.
    const susto = this.amenaza(p, yo);
    if (susto) {
      vx = susto[0] * 5.5;
      vz = susto[1] * 5.5;
      p.pose = POSE.salto;
      p.gesto = min(1, p.gesto + dt * 8);
      p.susto = 0.5;
    } else if (p.susto > 0) p.susto -= dt;
    p.x += vx * dt;
    p.z += vz * dt;
    p.v = hypot(vx, vz);
    p.va = p.v;
    p.fase = (p.fase + (2 * Math.PI * p.v * dt) / zancada(p.v)) % (2 * Math.PI);
    if (p.v > 0.2) cara = atan2(vx, -vz);
    if (cara !== null) p.h += clamp(gira(cara - p.h), -6 * dt, 6 * dt);
    if (piso && p.v > 0) p.y = piso(p.x, p.z);
  }
  amenaza(p, yo) {
    let peor = null,
      T = 1.5;
    const ve = (o, W, L) => {
      const V = hypot(o.vx, o.vz);
      if (V < 1.5) return;
      const dx = p.x - o.x,
        dz = p.z - o.z,
        ux = o.vx / V,
        uz = o.vz / V,
        along = dx * ux + dz * uz,
        lat = -dx * uz + dz * ux,
        t = (along - L) / V;
      if (along < -L || t > T || abs(lat) > W + 0.7) return;
      T = max(0, t);
      const lado = sign(lat) || 1;
      peor = [-uz * lado, ux * lado];
    };
    if (yo) ve(yo, yo.forma?.W ?? 0.9, yo.forma?.A ?? 2.3);
    for (const c of this.city.cars) if (c !== p.auto && abs(c.x - p.x) < 40 && abs(c.z - p.z) < 40) ve(c, c.shape.W, c.shape.A);
    return peor;
  }
  // La última palabra: nadie queda adentro de la planta de un auto, ni de lo que barre hasta el cuadro siguiente. Sale por el costado más
  // cercano; si ahí hay otro auto, por el otro; y si no hay lugar, ya se había metido en el suyo.
  salva(yo, dt) {
    const autos = [yo, ...this.city.cars];
    // Cuánto correrlo (x, z) para sacarlo de o, por el costado más cercano (k = 1) o el otro (-1). null si no lo toca.
    const sale = (p, o, k = 1) => {
      if (abs(o.x - p.x) > 12 || abs(o.z - p.z) > 12) return null;
      const forma = o === yo ? yo.forma : o.shape,
        A = (forma?.A ?? 2.3) + 0.32,
        W = (forma?.W ?? 0.9) + 0.32,
        s = sin(o.h),
        c = cos(o.h),
        dx = p.x - o.x,
        dz = p.z - o.z,
        va = (o.vx * s - o.vz * c) * dt * 2,
        vl = (o.vx * c + o.vz * s) * dt * 2,
        a = dx * s - dz * c,
        l = dx * c + dz * s;
      if (a <= -A + min(0, va) || a >= A + max(0, va) || l <= -W + min(0, vl) || l >= W + max(0, vl)) return null;
      const d = (l < 0 === k > 0 ? -W + min(0, vl) - 0.01 : W + max(0, vl) + 0.01) - l;
      return [c * d, s * d];
    };
    this.gentio = this.gentio.filter((p) => {
      const x = p.x,
        z = p.z;
      // Al que va por el aire o rodando, su propia moto no lo para.
      const todos = p.rueda ? autos.filter((o) => o !== p.auto) : autos;
      for (const lado of [1, -1]) {
        p.x = x;
        p.z = z;
        let otro = false;
        for (const o of todos) {
          const q = sale(p, o, lado);
          if (!q) continue;
          p.x += q[0];
          p.z += q[1];
          otro ||= o !== p.auto;
        }
        if (otro && !p.rueda) (p.pose = POSE.salto), (p.gesto = 1);
        if (!todos.some((o) => sale(p, o))) return true;
      }
      if (!p.moto) return false;
      // El motociclista no desaparece ni lo llevan por delante: afuera del camino del auto propio, para su lado, y sale rodando para ahí.
      const s = sin(yo.h),
        c = cos(yo.h),
        k = sign((x - yo.x) * c + (z - yo.z) * s) || p.lado;
      if (p.rueda && p.vx !== undefined) (p.vx = 4 * k * c), (p.vz = 4 * k * s);
      for (let r = 1; r < 7; r += 0.5)
        for (const q of [k, -k]) {
          p.x = x + r * q * c;
          p.z = z + r * q * s;
          if (!todos.some((o) => sale(p, o))) return true;
        }
      return false;
    });
  }
}
