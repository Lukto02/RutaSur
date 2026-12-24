// Piezas chicas para los lugares de Escobar: palmera pindó, ligustrina, reloj de agujas y vereda de lajas.
import * as T from "three";
import { puntos } from "./caba-centro-piezas.js";

/** Palmera pindó: tronco gris liso y hojas arqueadas que caen. */
export function palmera(o, x, z, h = 6, semilla = 0) {
  o.l.malla(new T.CylinderGeometry(0.14, 0.2, h, o.fino ? 6 : 3, 1, true).translate(0, h / 2, 0), 0x8d8475, { x, z });
  const n = o.fino ? 13 : 5,
    p = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + (semilla % 7) / 7) / n) * 6.283,
      alza = 0.5 + ((i * 7 + semilla) % 5) * 0.22, // unas suben y otras cuelgan
      L = 2.5 + ((i * 3 + semilla) % 4) * 0.18,
      c = Math.cos(a),
      s = Math.sin(a),
      e = [0, 0.3, 0.65, 1].map((t) => [L * t * (1 - 0.18 * t), h + alza * 2.2 * t - 2.6 * t * t, 0.5 * Math.sin(Math.min(1, t + 0.12) * 2.75)]);
    for (let k = 0; k < 3; k++) {
      const [r0, y0, w0] = e[k],
        [r1, y1, w1] = e[k + 1];
      // Dos paños en V: la nervadura arriba y los folíolos caídos.
      for (const q of [-1, 1]) {
        const A = [r0 * c, y0, r0 * s],
          B = [r1 * c, y1, r1 * s],
          C = [r1 * c - q * w1 * s, y1 - w1 * 0.75, r1 * s + q * w1 * c],
          D = [r0 * c - q * w0 * s, y0 - w0 * 0.75, r0 * s + q * w0 * c];
        for (const t of [[A, B, C], [A, C, D], [A, C, B], [A, D, C]]) t.forEach((v) => p.push(...v));
      }
    }
  }
  // La luz del cielo entra entre las hojas: normales para arriba, así el revés no sale negro.
  const g = puntos(p),
    N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * 0.4, 0.85, N.getZ(i) * 0.4);
  o.l.malla(g, semilla % 2 ? 0x3f5c2c : 0x4a6631, { x, z });
}
/** Ligustrina recortada: el tope más claro que los costados. */
export function cerco(o, x, z, w, d, h = 0.6, giro = 0) {
  o.l.caja(x, 0, z, w, h, d, 0x2f4722, { giro });
  if (o.fino) o.l.caja(x, h, z, w * 0.98, 0.05, d * 0.92, 0x45602f, { giro });
}
/** Esfera de reloj con doce marcas y agujas, sobre una cara de caba-centro-piezas. */
export function reloj(cara, u, y, r, d, { marco = 0x23262a, fondo = 0xf4f1e4, foco = 0.9 } = {}) {
  const disco = (R, e, color, f) => cara.geo(new T.CircleGeometry(R, cara.fino ? 24 : 10).rotateY(Math.PI).translate(u, y, -d - e), color, { foco: f });
  disco(r * 1.14, 0, marco, 0);
  disco(r, 0.03, fondo, foco);
  if (!cara.fino) return;
  const barra = (a, r0, r1, g, e) => cara.geo(new T.PlaneGeometry(g, r1 - r0).translate(0, (r0 + r1) / 2, 0).rotateZ(-a).rotateY(Math.PI).translate(u, y, -d - e), 0x1a1a1c);
  for (let i = 0; i < 12; i++) barra((i * Math.PI) / 6, r * 0.74, r * 0.93, r * (i % 3 ? 0.06 : 0.1), 0.05);
  barra(1.75, -r * 0.12, r * 0.5, r * 0.11, 0.06);
  barra(1.05, -r * 0.16, r * 0.76, r * 0.07, 0.07);
}
/** Banco de plaza de hormigón y madera. */
export function banco(o, x, z, giro) {
  o.det(() => {
    const c = o.cara(x, z, giro);
    c.caja(0, 0, 1.7, 0.4, -0.2, 0.36, 0x9b968b);
    c.caja(0, 0.4, 1.8, 0.06, -0.24, 0.46, 0x70492c);
    c.caja(0, 0.52, 1.8, 0.36, -0.27, 0.06, 0x70492c);
  });
}
/** Farol de plaza: columna y globo. */
export function farol(o, x, z, h = 3.4, color = 0x24303a) {
  o.det(() => {
    o.l.malla(new T.CylinderGeometry(0.045, 0.075, h, 5, 1, true).translate(0, h / 2, 0), color, { x, z });
    o.l.malla(new T.IcosahedronGeometry(0.21, 1), 0xf3efe2, { x, y: h + 0.14, z, foco: 1 });
  });
}
