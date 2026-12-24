// La cámara del garaje gira alrededor del auto. En la calle siempre hay otro estacionado al lado: si se le cruza, da la vuelta antes de
// llegar, y si arranca tapada se corre rápido al ángulo libre más cercano. Girarla a mano sigue pudiendo ir a cualquier lado.
import { segments } from "../fisica/collide.js";

const PASOS = 72,
  VUELTA = 2 * Math.PI,
  LENTO = 0.22, // rad/s
  RAPIDO = 2.4;

/** Los autos cercanos como segmentos [ax, az, bx, bz, radio]: los estacionados (los sólidos con auto) y los del tránsito. */
export function autosCerca(p, solidos, transito, R) {
  const l = solidos.filter((o) => o[5]);
  for (const c of transito) {
    if (Math.hypot(c.x - p.x, c.z - p.z) > R + c.half) continue;
    const largo = Math.max(0, c.half - c.wid),
      s = Math.sin(c.h) * largo,
      k = -Math.cos(c.h) * largo;
    l.push([c.x - s, c.z - k, c.x + s, c.z + k, c.wid]);
  }
  return l;
}
/** Desde qué ángulos (PASOS por vuelta) se ve el auto entero, con la cámara a `back` metros. */
export function libres(p, autos, back) {
  return Array.from({ length: PASOS }, (_, i) => {
    const a = (i / PASOS) * VUELTA,
      s = Math.sin(a),
      c = Math.cos(a);
    // Desde afuera del auto propio (el de al lado puede estar a 40 cm) hasta la cámara.
    return !autos.some((o) => segments(p.x - s * 2, p.z + c * 2, p.x - s * back, p.z + c * back, o[0], o[1], o[2], o[3]).d < o[4] + 0.5);
  });
}
export class Vitrina {
  sentido = 1;
  ve = null;
  soltar() {
    this.ve = null;
  }
  /** El ángulo siguiente. `ver()` da los libres: se piden al abrir (en pausa nada se mueve). */
  gira(theta, dt, ver) {
    const ve = (this.ve ||= ver()),
      en = (a) => ve[((Math.round((a / VUELTA) * PASOS) % PASOS) + PASOS) % PASOS];
    if (!ve.includes(true) || !ve.includes(false)) return theta + this.sentido * LENTO * dt;
    if (!en(theta)) {
      let k = 1;
      const paso = VUELTA / PASOS;
      while (!en(theta + k * paso) && !en(theta - k * paso)) k++;
      this.sentido = en(theta + k * paso) ? 1 : -1;
      return theta + this.sentido * RAPIDO * dt;
    }
    if (!en(theta + this.sentido * 0.12)) this.sentido *= -1;
    // Un hueco angosto: se queda quieta.
    return en(theta + this.sentido * 0.12) ? theta + this.sentido * LENTO * dt : theta;
  }
}
