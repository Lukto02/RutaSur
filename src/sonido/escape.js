// El escape de un auto potenciado: cuándo petardea. Se decide acá, y no en la síntesis, para que cada estampido
// salga junto con su llamarada (effects.js). El de fábrica sigue con alguna tos tapada por el silenciador (sintesis.js).
//
// No hay ráfagas armadas: hay nafta sin quemar en el caño (al soltar, en el corte de los cambios y del limitador, reteniendo) y un
// caño más o menos caliente. Cada vez que un cilindro abre el escape puede prenderla: se lleva una parte, así que uno fuerte deja
// poco para el que sigue, y mientras hay llama adentro es más fácil que prenda el próximo. De ahí salen los racimos y los huecos.
import { suma } from "../vehiculos/garaje.js";
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Los de carburador mandan mezcla aunque se suelte el pie: tosen más que los de inyección.
export const CARBURADOR = { r12: 1, p504: 1, furgon: 0.2 };
suma(CARBURADOR, "carburador");

export class Exhaust {
  constructor(random = Math.random) {
    this.r = random;
    this.load = 0; // acelerador de los últimos instantes
    this.calor = 0.45; // el caño, 0 frío a 1 al rojo: viene de andar un rato
    this.nafta = 0; // sin quemar, en el caño
    this.prendido = 0; // queda llama adentro
    this.pulso = 0; // fase hasta el próximo escape de un cilindro
    this.armed = false;
    this.gear = 1;
    this.descarga = 0; // cuánto turbo quedó soplando al soltar
  }
  /**
   * open: 0 de fábrica a 1 libre (C.escape). Devuelve los estampidos de este cuadro, [{ f, en, azul }, ...]: f, la fuerza (0 a 1);
   * en, a cuántos segundos del comienzo del cuadro cae (a 6000 vueltas entran tres escapes en un cuadro: todos juntos eran un
   * solo golpe más fuerte); azul, 0 mezcla rica (llama naranja y humo) a 1 bien quemada (azul, corta y seca).
   */
  update(dt, { open = 0, throttle = 0, rpm = 0, cut = 6800, shift = 0, gear = 1, diesel = false, turbo = false, name = "" }) {
    const out = [];
    if (!dt) return out;
    const r = this.r,
      high = clamp(rpm / cut, 0, 1.05);
    this.load += (throttle - this.load) * (1 - Math.exp(-dt / 0.25));
    // Se calienta en unos segundos a fondo y se enfría más despacio.
    const meta = clamp(high * (0.3 + 0.85 * this.load), 0, 1);
    this.calor += (meta - this.calor) * (1 - Math.exp(-dt / (meta > this.calor ? 4 : 16)));
    const up = shift > 0 && gear > this.gear;
    this.gear = gear;
    if (!open) {
      this.nafta = this.prendido = 0;
      this.armed = false;
      return out;
    }
    const k = open * (diesel ? 0.16 : 1) * (1 + 0.35 * (CARBURADOR[name] || 0)) * (turbo ? 1.15 : 1);
    if (throttle > 0.6 && high > 0.5) this.armed = true;
    // Soltar: lo que quedó mojando el múltiple entra de golpe y no se quema.
    if (this.armed && throttle < 0.15) {
      this.armed = false;
      if (high > 0.42) this.nafta += k * (0.5 + 1.1 * r()) * (0.4 + 0.9 * (high - 0.42) / 0.58) * (0.4 + 0.6 * this.load);
    }
    // Subir de marcha con el pie a fondo (el rebaje no): se corta el encendido un instante.
    if (up && this.load > 0.55 && high > 0.45 && r() < 0.3 + 0.65 * k) ((this.nafta += k * (0.45 + 0.6 * r())), (this.prendido = Math.max(this.prendido, 0.8)));
    // Contra el corte, y reteniendo con vueltas (más cuanto más arriba).
    const corta = throttle > 0.7 && rpm > cut - 160;
    if (corta) this.nafta += 2.5 * k * dt;
    else if (throttle < 0.08 && high > 0.4) this.nafta += 0.85 * k * (high - 0.36) * dt;
    this.nafta = Math.min(1.6, this.nafta * Math.exp(-dt / 0.75));
    this.prendido *= Math.exp(-dt / 0.035);

    // Los escapes de los cilindros que caen en este cuadro (un 4 cilindros, dos por vuelta).
    const paso = 30 / Math.max(700, rpm);
    let t = this.pulso;
    for (; t < dt; t += paso) {
      if (this.nafta < 0.07 || (throttle > 0.3 && !corta && !(shift > 0))) continue;
      // Un caño frío casi no prende nada, y abajo ya no hay gas que lo lleve.
      const facil = clamp((this.calor - 0.12) / 0.5, 0.04, 1) * clamp((high - 0.24) / 0.14, 0, 1) * (0.04 + 0.26 * this.prendido + 0.03 * Math.min(1, this.nafta));
      if (r() >= facil * Math.min(1, 2.4 * this.nafta)) continue;
      // Pocos se llevan casi todo; la mayoría, un poco.
      const parte = r() < 0.24 ? 0.5 + 0.45 * r() : 0.07 + 0.36 * r() * r(),
        quema = this.nafta * parte,
        f = clamp(0.05 + 1.35 * quema ** 0.68, 0, 1);
      this.nafta -= quema;
      this.prendido = Math.min(1, this.prendido + 0.25 + 0.5 * f);
      // Mucha nafta de golpe quema rica: naranja y con hollín. Las chicas, con el caño caliente, y las del corte, azules.
      const azul = clamp(0.95 - 1.15 * f + 0.45 * (this.calor - 0.5) + (corta ? 0.3 : 0) + 0.35 * (r() - 0.5) - (turbo ? 0.12 : 0), 0, 1);
      out.push({ f: f * (0.6 + 0.4 * open), en: t, azul });
    }
    this.pulso = t - dt;
    return out;
  }
}
