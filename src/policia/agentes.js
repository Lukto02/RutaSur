// Los agentes a pie: el del control policial (vida-piezas.js, ControlModel) y el que se baja del patrullero cuando te detienen. Son las figuras de
// gente-dibujo.js con uniforme, así que caminan, giran la cabeza y hacen las señas con el mismo esqueleto que la gente. Sin three.
//
// Como todos, siempre se salvan: el control los corre cuando les van encima, y el que está en tu ventanilla se aparta apenas arrancás.
import { POSE } from "../gente/gente.js";
import { zancada } from "../gente/paso.js";

const { hypot, sin, cos, atan2, min, max, PI } = Math;
const clamp = (x, a, b) => max(a, min(b, x)),
  suave = (u) => ((u = clamp(u, 0, 1)), u * u * (3 - 2 * u)),
  giro = (d) => atan2(sin(d), cos(d));

/** Le pone a una persona de gente.js el uniforme: campera refractaria con bandas, pantalón azul, borceguíes y gorra. */
export function vestirAgente(p) {
  Object.assign(p.ropa, { arriba: 0xc6e02a, abajo: 0x1b2740, cosas: 0x1b2740, abrigo: false, corta: false, short: false, pollera: false, gorra: true, mochila: false, bolsa: false, paraguas: false, largo: false, chaleco: true, talla: 1.01, ancho: 1.06, bajo: "vestir", calzado: "bota", colorZapato: 0x141414, gorro: "gorra", colorGorro: 0x1b2740, estampa: 0, cartera: false, baston: false });
  p.agente = true;
  p.e = "agente";
  return p;
}
export function agente(gente, x, z, h) {
  const p = vestirAgente(gente.nuevo(x, z, h, "adulto"));
  gente.list.splice(gente.list.indexOf(p), 1); // lo mueve quien lo pidió
  return Object.assign(p, { h, pose: POSE.nada, va: 0 });
}
/**
 * Un paso hacia (x, z) a lo sumo a `vel` m/s; al llegar gira a `hq`. Los pies, la velocidad y el giro salen de lo que avanza de verdad.
 * Devuelve lo que falta.
 */
export function andar(p, x, z, dt, { vel = 1.5, hq = null, y = null, resto = 0 } = {}) {
  const dx = x - p.x,
    dz = z - p.z,
    d = hypot(dx, dz),
    // Toma y pierde velocidad en medio metro, no de golpe.
    // resto: lo que sigue después de este punto (una esquina que se rodea): ahí no frena.
    meta = d + resto < 0.03 ? 0 : min(vel, 0.25 + 2.6 * (d + resto));
  p.v += clamp(meta - p.v, -7 * dt, (vel > 2.5 ? 9 : 3.5) * dt);
  const a = min(d, p.v * dt);
  if (d > 1e-4) {
    p.x += (dx / d) * a;
    p.z += (dz / d) * a;
  }
  if (d + resto < 0.03) p.v = 0;
  // Un pasito corto lo da sin darse vuelta: de costado o para atrás.
  const h = d > 0.7 ? atan2(dx, -dz) : (hq ?? p.h),
    dh = giro(h - p.h);
  p.h += clamp(dh * min(1, dt * 7), -5 * dt, 5 * dt);
  p.va = p.v > 0.05 ? max(p.v, 0.3) : Math.abs(dh) > 0.25 ? 0.35 : 0;
  p.fase = (p.fase + (dt * 2 * PI * p.va) / zancada(p.va)) % (2 * PI);
  if (y) p.y = y(p.x, p.z);
  return d;
}
/** La pose, entrando y saliendo de a poco. */
export function gesto(p, pose, dt) {
  if (p.pose !== pose) {
    p.gesto = max(0, p.gesto - dt * 5);
    if (p.gesto === 0 || !p.pose) p.pose = pose;
  } else p.gesto = pose ? min(1, p.gesto + dt * 4) : max(0, p.gesto - dt * 4);
}
export const mirar = (p, x, z, dt) => {
  const q = clamp(giro(atan2(x - p.x, -(z - p.z)) - p.h), -1.2, 1.2);
  p.mira += clamp((q - p.mira) * min(1, dt * 6), -4 * dt, 4 * dt);
};
/** Al lado de una ventanilla del auto: lado 1 derecha, -1 izquierda. aire: m de más. */
export function ventanilla(c, lado, aire = 0) {
  const W = (c.spec?.track ? c.spec.track / 2 + 0.15 : (c.shape?.W ?? 0.9)) + 0.5 + aire,
    s = sin(c.h),
    k = -cos(c.h),
    a = c.spec ? -0.15 : 0.1;
  return [c.x + s * a - k * lado * W, c.z + k * a + s * lado * W];
}

/** El que se baja del patrullero mientras te tienen detenido (police.held) y se vuelve cuando te vas. */
export class Detencion {
  constructor() {
    this.gente = []; // para el dibujo
    this.f = null;
    this.puerta = null; // { c, lado, k }: la del patrullero, para puerta-patrulla.js
  }
  reset() {
    this.gente.length = 0;
    this.f = this.puerta = null;
  }
  tick(dt, { p, police, gente, y }) {
    if (!(dt > 0) || !gente) return;
    if (police.held > 0 && !this.f && !this.hubo) {
      this.hubo = true;
      const c = police.city?.cars.filter((c) => c.cop && !c.wrecked && hypot(c.x - p.x, c.z - p.z) < 26).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))[0];
      if (c) this.baja(c, p, gente, y);
    }
    if (!(police.held > 0)) this.hubo = false;
    const f = this.f;
    if (!f) return;
    const a = f.a,
      v = hypot(p.vx, p.vz);
    f.t += dt;
    if (f.e === "baja") {
      // Abre, sale por la puerta (se para y da el paso al costado) y la cierra.
      const k = clamp((f.t - 0.3) / 0.7, 0, 1);
      if (f.t > 0.2) this.gente[0] = a;
      a.alto = -0.55 * (1 - k) * (1 - k);
      if (k > 0) andar(a, ...ventanilla(f.c, f.lado, 0.1), dt, { vel: 1.4, hq: f.c.h, y });
      this.abre(suave(f.t / 0.4) * (1 - suave((f.t - 1.05) / 0.4)));
      if (f.t > 1.4) (f.e = "viene"), (f.t = 0), (a.alto = 0), (this.puerta = null);
    } else if (f.e === "sube") {
      // Al revés: abre, se sienta y cierra.
      const k = clamp((f.t - 0.35) / 0.7, 0, 1),
        q = f.de,
        s = sin(f.c.h),
        c = -cos(f.c.h);
      a.alto = -0.55 * k * k;
      a.x = q[0] + (f.c.x - c * f.lado * 0.42 + s * 0.1 - q[0]) * k;
      a.z = q[1] + (f.c.z + s * f.lado * 0.42 + c * 0.1 - q[1]) * k;
      a.v = a.va = 0;
      a.h += giro(f.c.h - a.h) * min(1, dt * 6);
      this.abre(suave(f.t / 0.4) * (1 - suave((f.t - 1.05) / 0.4)));
      if (f.t > 1.1) this.gente.length = 0;
      if (f.t > 1.5 || (f.c.v || 0) > 1.5) this.reset();
      return;
    } else if (f.e === "viene") {
      const q = ventanilla(p, f.mano),
        falta = hypot(q[0] - a.x, q[1] - a.z),
        [x, z, resto] = this.camino(a, p, f.c, q);
      andar(a, x, z, dt, { vel: falta > 2.5 ? 3.3 : 2, hq: atan2(p.x - a.x, -(p.z - a.z)), y, resto });
      gesto(a, falta < 0.3 ? POSE.ventanilla : f.t < 2 && falta > 2 ? POSE.alto : POSE.nada, dt);
      mirar(a, p.x, p.z, dt);
      if (falta < 0.3) f.llego = (f.llego || 0) + dt;
      // Se queda hasta que arrancás, o un rato si seguís parado.
      if (v > 0.8 || (f.llego > 2.5 && !(police.held > 0)) || f.t > 12) (f.e = "vuelve"), (f.t = 0);
    } else {
      // Un paso para atrás y mira cómo te vas; después se vuelve al patrullero, si sigue ahí.
      const lejos = hypot(p.x - a.x, p.z - a.z);
      gesto(a, f.t < 2.2 && f.t > 0.3 ? POSE.pase : POSE.nada, dt);
      if (f.t < 2.4 || lejos < 3.2) andar(a, ...ventanilla(p, f.mano, lejos < 3.2 ? 1.6 : 0).map((q, i) => (lejos < 3.2 ? q : [a.x, a.z][i])), dt, { vel: 3.4, hq: a.h, y }), mirar(a, p.x, p.z, dt);
      else {
        const q = ventanilla(f.c, f.lado),
          [x, z, resto] = this.camino(a, p, f.c, q),
          d = hypot(q[0] - a.x, q[1] - a.z);
        andar(a, x, z, dt, { vel: (f.c.v || 0) > 1 ? 0 : 1.7, hq: f.c.h, y, resto });
        a.mira *= 1 - min(1, dt * 4);
        if (d < 0.2 && !((f.c.v || 0) > 0.2) && lejos < 70) return void ((f.e = "sube"), (f.t = 0), (f.de = [a.x, a.z]));
        if (d < 0.2 || lejos > 70 || f.t > 30) return this.reset();
      }
      if (lejos > 90) return this.reset();
    }
    // Nunca adentro de tu auto ni del patrullero.
    this.fuera(a, p, ...planta(p));
    if (f.e !== "baja") this.fuera(a, f.c, ...planta(f.c));
  }
  abre(k) {
    const f = this.f;
    this.puerta = k > 0 ? { c: f.c, lado: f.lado, k } : null;
  }
  // Lo corre al borde más cercano de la planta de un auto.
  fuera(a, o, A, W) {
    const s = sin(o.h),
      c = -cos(o.h),
      dx = a.x - o.x,
      dz = a.z - o.z,
      al = dx * s + dz * c,
      la = -dx * c + dz * s;
    if (Math.abs(al) >= A || Math.abs(la) >= W) return;
    if (W - Math.abs(la) < A - Math.abs(al)) {
      const k = (la < 0 ? -W : W) - la;
      a.x -= c * k;
      a.z += s * k;
    } else {
      const k = (al < 0 ? -A : A) - al;
      a.x += s * k;
      a.z += c * k;
    }
  }
  baja(c, p, gente, y) {
    const s = sin(c.h),
      k = -cos(c.h),
      // Por la puerta de tu lado; si tu auto la tapa, por la otra.
      cerca = (p.x - c.x) * -k + (p.z - c.z) * s > 0 ? 1 : -1,
      lado = pisa(p, ventanilla(c, cerca, 0.1)) ? -cerca : cerca,
      a = agente(gente, c.x - k * lado * 0.45 + s * 0.1, c.z + s * lado * 0.45 + k * 0.1, c.h);
    a.y = y(a.x, a.z);
    a.alto = -0.55;
    // A la ventanilla del que maneja, salvo que haya que dar toda la vuelta o que ahí esté el patrullero.
    const izq = ventanilla(p, -1),
      der = ventanilla(p, 1),
      lejos = (q) => hypot(q[0] - a.x, q[1] - a.z) + (pisa(c, q) ? 50 : 0);
    this.f = { a, c, lado, e: "baja", t: 0, mano: lejos(izq) < lejos(der) + 1.5 ? -1 : 1 };
  }
  /**
   * El próximo punto del camino más corto hasta q sin pasar por adentro de tu auto ni del patrullero, y lo que falta después de ése: [x, z, resto].
   * Va de esquina en esquina de las dos plantas. Antes rodeaba uno y después el otro, y con los dos autos pegados y cruzados quedaba en el medio.
   */
  camino(a, p, c, q) {
    const autos = [p, c].map((o) => ({ o, s: sin(o.h), k: -cos(o.h), P: planta(o) })),
      tapa = (x0, z0, x1, z1) =>
        autos.some(({ o, s, k, P }) => {
          // El segmento en los ejes del auto, contra su rectángulo.
          let t0 = 0,
            t1 = 1;
          for (const [ux, uz, m] of [[s, k, P[0] - 0.03], [-k, s, P[1] - 0.03]]) {
            const A = (x0 - o.x) * ux + (z0 - o.z) * uz,
              d = (x1 - x0) * ux + (z1 - z0) * uz;
            if (Math.abs(d) < 1e-9) {
              if (Math.abs(A) >= m) return false;
              continue;
            }
            const u = (-m - A) / d,
              v = (m - A) / d;
            t0 = max(t0, min(u, v));
            t1 = min(t1, max(u, v));
          }
          return t1 - t0 > 1e-6;
        });
    if (!tapa(a.x, a.z, q[0], q[1])) return [q[0], q[1], 0];
    const N = [[a.x, a.z]];
    for (const { o, s, k, P } of autos)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          const A = i * (P[0] + 0.08),
            L = j * (P[1] + 0.08),
            x = o.x + s * A - k * L,
            z = o.z + k * A + s * L;
          if (hypot(x - a.x, z - a.z) > 0.04 && !tapa(x, z, x + 1e-4, z)) N.push([x, z]);
        }
    N.push(q);
    // Dijkstra a lo bruto: son diez puntos a lo sumo.
    const n = N.length,
      largo = Array(n).fill(Infinity),
      de = Array(n).fill(-1),
      listo = Array(n).fill(false);
    largo[0] = 0;
    for (;;) {
      let i = -1;
      for (let j = 0; j < n; j++) if (!listo[j] && largo[j] < (i < 0 ? Infinity : largo[i])) i = j;
      if (i < 0 || i === n - 1) break;
      listo[i] = true;
      for (let j = 1; j < n; j++) {
        const d = largo[i] + hypot(N[j][0] - N[i][0], N[j][1] - N[i][1]);
        if (d < largo[j] && !tapa(...N[i], ...N[j])) (largo[j] = d), (de[j] = i);
      }
    }
    if (!Number.isFinite(largo[n - 1])) return [q[0], q[1], 0];
    let i = n - 1;
    while (de[i] > 0) i = de[i];
    return [N[i][0], N[i][1], largo[n - 1] - largo[i]];
  }
}
// Medio largo y medio ancho de lo que un agente a pie no pisa alrededor de un auto (el propio o uno del tránsito).
const planta = (o) => (o.spec ? [(o.spec.len ?? 4.45) / 2 + 0.25, (o.spec.track ?? 1.5) / 2 + 0.4] : [(o.half ?? 2.2) + 0.2, (o.shape?.W ?? 0.9) + 0.25]);
const pisa = (o, [x, z]) => {
  const [A, W] = planta(o),
    s = sin(o.h),
    k = -cos(o.h);
  return Math.abs((x - o.x) * s + (z - o.z) * k) < A && Math.abs(-(x - o.x) * k + (z - o.z) * s) < W;
};
