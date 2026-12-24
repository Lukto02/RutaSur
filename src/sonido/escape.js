// El escape de un auto potenciado: cuándo petardea. Se decide acá, y no en la síntesis, para que cada estampido
// salga junto con su llamarada (effects.js). El de fábrica sigue con sus petardeos chicos de siempre (sintesis.js).
export class Exhaust {
  constructor(random = Math.random) {
    this.r = random;
    this.queue = [];
    this.load = 0; // acelerador de los últimos instantes
    this.armed = false;
    this.shifting = false;
    this.gear = 1;
  }
  /**
   * open: 0 de fábrica a 1 libre (C.escape). Devuelve los estampidos de este cuadro: [fuerza 0..1, ...].
   * Soltando con el motor arriba, una ráfaga que se apaga; en cada cambio a fondo, uno seco; en el corte, seguidos;
   * reteniendo, alguno suelto.
   */
  update(dt, { open = 0, throttle = 0, rpm = 0, cut = 6800, shift = 0, gear = 1, diesel = false }) {
    if (!open || !dt) {
      this.queue.length = 0;
      return [];
    }
    const r = this.r,
      high = Math.min(1, rpm / cut),
      k = open * (diesel ? 0.3 : 1);
    this.load += (throttle - this.load) * (1 - Math.exp(-dt / 0.25));
    if (throttle > 0.6 && high > 0.5) this.armed = true;
    if (this.armed && throttle < 0.15) {
      this.armed = false;
      if (high > 0.42) {
        // La nafta que quedó en el caño se prende con algún escape de los cilindros: caen siempre a un número entero de
        // encendidos (30/rpm s), juntos de a dos o tres y después un hueco, y no parejos como un metrónomo.
        const paso = 30 / Math.max(1500, rpm);
        let t = 0.05 + 0.06 * r();
        for (let i = 0, junto = 0, n = Math.round((2 + 8 * r() * high) * k); i < n; i++) {
          // Pocos fuertes entre varios flojos.
          const seco = r() < 0.3 ? 1 : 0.42 + 0.35 * r();
          this.queue.push([t, seco * (1 - (0.55 * i) / n)]);
          if (junto > 0) junto--;
          else if (r() < 0.45) junto = r() < 0.4 ? 2 : 1;
          t += paso * (junto > 0 ? 3 + Math.floor(4 * r()) : 10 + Math.floor(26 * r()));
        }
      }
    }
    // Subir de marcha con el pie a fondo (el rebaje no).
    const up = shift > 0 && gear > this.gear;
    if (up && this.load > 0.55 && high > 0.45 && r() < 0.35 + 0.6 * k) this.queue.push([0.03, 0.75 + 0.25 * r()]);
    if (gear !== this.gear) this.gear = gear;
    if (throttle > 0.7 && rpm > cut - 160 && r() < 11 * k * dt) this.queue.push([0, 0.4 + 0.4 * r()]);
    if (throttle < 0.05 && high > 0.48 && r() < 1.6 * k * dt) this.queue.push([0, 0.2 + 0.35 * r()]);
    const out = [];
    for (let i = this.queue.length - 1; i >= 0; i--)
      if ((this.queue[i][0] -= dt) <= 0) {
        out.push(this.queue[i][1] * (0.55 + 0.45 * open));
        this.queue.splice(i, 1);
      }
    return out;
  }
}
