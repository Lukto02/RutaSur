import { clamp, closest } from "../fisica/physics.js";
import { box } from "../fisica/collide.js";
export const RN9 = 2378599336;
// Colores de cada bandera: [base, filete, letras]. Los usan el techo de la playa (fuel.js) y el
// local de la estación (suburb.js).
export const BRANDS = {
  YPF: [0x0648a7, 0x20aae9, 0xffffff],
  Shell: [0xffc112, 0xd6231e, 0xd6231e],
  Axion: [0x8c145d, 0xff4424, 0xffffff],
  Puma: [0x086143, 0xc52029, 0xffffff],
  Petrobras: [0x008250, 0xffd448, 0xffffff],
  Gulf: [0x163579, 0xef6016, 0xffffff],
};
/**
 * Que la estación mire a su calle. El ángulo de los datos es el eje del techo y no distingue frente de fondo; la que es sólo un punto del mapa venía
 * con ángulo cero. calles: [{ path, w, kind }]. Devuelve { angle, yard?, dx, dz } o null si ya está bien o no hay calle cerca.
 * La de un punto además se corre (hasta 10 m) para que el playón no pise la calzada.
 */
export function orientar(s, calles) {
  if (s.id === RN9 || s.id === 1464220352) return null;
  // delPunto: sólo vale la calle que pasa por delante, no la que termina en la esquina (se la miraba de punta: Axion de Rosario).
  const cerca = (x, z, delPunto) => {
    let m = null;
    for (const { path, w, kind } of calles) {
      if (kind === "service" || kind === "track" || kind === "rail") continue;
      for (let k = 1; k < path.length; k++) {
        const q = closest(x, z, [...path[k - 1], ...path[k]]), d = q.d - w / 2;
        if (delPunto && q.d > 1) {
          const ux = path[k][0] - path[k - 1][0], uz = path[k][1] - path[k - 1][1];
          if (Math.abs(ux * (q.x - x) + uz * (q.z - z)) > 0.45 * q.d * Math.hypot(ux, uz)) continue;
        }
        if (!m || d < m.d) m = { d, a: path[k - 1], b: path[k], w };
      }
    }
    return m;
  };
  if (s.source === "estimated" && !s.angle && !s.yard) {
    const m = cerca(s.x, s.z, true);
    if (!m || m.d > 45) return null;
    const L = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1;
    let nx = (m.b[1] - m.a[1]) / L, nz = -(m.b[0] - m.a[0]) / L;
    if ((m.a[0] - s.x) * nx + (m.a[1] - s.z) * nz < 0) (nx = -nx), (nz = -nz);
    const falta = Math.max(0, Math.min(10, s.ad + 1.5 - m.d));
    return { angle: Math.atan2(-nx, nz), dx: -nx * falta, dz: -nz * falta };
  }
  const f = cerca(...s.point(0, s.ad)), a = cerca(...s.point(0, -s.ad));
  if (!f || a.d > 40 || a.d + 4 > f.d) return null;
  return { angle: s.angle + Math.PI, yard: s.yard?.map(([x, z]) => [-x, -z]), dx: 0, dz: 0 };
}
export class Forecourt {
  constructor(data, x, z) {
    Object.assign(this, data, { x, z });
    this.c = Math.cos(this.angle);
    this.s = Math.sin(this.angle);
    this.width = Math.max(12, this.w);
    this.depth = Math.max(7, this.d);
    this.cols = 2 * clamp(Math.round(this.width / 17), 1, 4);
    this.spacing = this.width / this.cols;
    this.rows = this.depth > 24 ? 2 : 1;
    this.aw = this.width / 2 + 3.6;
    this.ad = this.depth / 2 + 6;
    this.boundary = (data.yard ?? []).map(([x, z], i) => [
      x,
      z,
      ...data.yard[(i + 1) % data.yard.length],
    ]);
    this.px = this.aw - 1.8;
    this.pz = this.ad - 1.65;
    if (this.id === RN9) {
      this.px = 6.5;
      this.pz = -12.4;
      // Lateral drives, central aisle and the footprint abutting the southeast edge.
      this.aw = 28;
      this.ad = 15.8;
      this.shop = { x: -12.8, z: 10.2, w: 9.6, d: 5.8 };
    }
    if (this.id === 1464220352) {
      this.px = 15;
      this.pz = -25;
    }
  }
  local(x, z) {
    const a = x - this.x,
      b = z - this.z;
    return [a * this.c + b * this.s, b * this.c - a * this.s];
  }
  point(x, z) {
    return [this.x + x * this.c - z * this.s, this.z + z * this.c + x * this.s];
  }
  arrival() {
    if (this.id === RN9) {
      const [x, z] = this.point(-9.6, -31.8);
      return { x, z, h: this.angle + Math.PI };
    }
    const flip = this.id === 1464220352;
    const [x, z] = this.point(0, flip ? -28 : this.ad - 1.5);
    return { x, z, h: this.angle + (flip ? Math.PI : 0) };
  }
  yardEdge(x, z) {
    const edge = this.edge(x, z);
    if (!this.boundary.length || edge <= 0 || edge > 115) return edge;
    const [u, v] = this.local(x, z);
    let dist = edge,
      inside = false;
    for (const line of this.boundary) {
      const [a, b, c, d] = line;
      if (b > v !== d > v && u < a + ((c - a) * (v - b)) / (d - b))
        inside = !inside;
      dist = Math.min(dist, closest(u, v, line).d);
    }
    return inside ? -dist : dist;
  }
  edge(x, z) {
    const [a, b] = this.local(x, z);
    return Math.max(Math.abs(a) - this.aw, Math.abs(b) - this.ad);
  }
  islands() {
    return this.sin ? this.todas().filter((_, i) => !this.sin.has(i)) : this.todas();
  }
  /** Lo que ni corriendo la estación sale de la calle: esas islas no van (queda una por lo menos) y el cartel cambia de punta. */
  recortar(pisa) {
    const toca = (a, b, hu, hv) => [-1, 1].some((u) => [-1, 0, 1].some((v) => pisa(...this.point(a + u * hu, b + v * hv))));
    const todas = this.todas(),
      mal = todas.map(([i, j], n) => (toca(i, j, 0.68, 2.53) ? n : -1)).filter((n) => n >= 0);
    if (mal.length) this.sin = new Set(mal.length < todas.length ? mal : mal.slice(1));
    if (!toca(this.px, this.pz, 1.03, 0.45)) return;
    const { px, pz } = this;
    for (const [a, b] of [[-px, pz], [px, -pz], [-px, -pz], [px * 0.6, pz], [-px * 0.6, pz], [px, 0], [-px, 0]])
      if (!toca(a, b, 1.03, 0.45)) return void ((this.px = a), (this.pz = b));
  }
  todas() {
    if (this.id === RN9)
      return [-20, -13.5, -5, 4, 12, 21.8].map((x) => [x, 2.65]);
    const result = [];
    for (let i = 0; i < this.cols; i++)
      for (let j = 0; j < this.rows; j++)
        result.push([
          (i + 0.5 - this.cols / 2) * this.spacing,
          ((j + 0.5 - this.rows / 2) * this.depth) / this.rows,
        ]);
    return result;
  }
  /** Esquinas de lo que no puede quedar sobre una calle: islas de surtidores, cartel y local, en el mundo. */
  piezas() {
    const out = [],
      caja = (a, b, hu, hv) => {
        for (const u of [-hu, hu]) for (const v of [-hv, hv]) out.push(this.point(a + u, b + v));
      };
    for (const [i, j] of this.islands()) caja(i, j, 0.68, 2.53);
    caja(this.px, this.pz, 1.03, 0.45);
    if (this.shop) caja(this.shop.x, this.shop.z, this.shop.w / 2, this.shop.d / 2);
    return out;
  }
  // Local, cartel del precio e islas de surtidores como cajas (collide.js).
  obstacles(x, z, R, out) {
    if (this.yardEdge(x, z) > R + 1) return;
    const ux = this.c,
      uz = this.s;
    const at = (a, b, hu, hv) => {
      const [X, Z] = this.point(a, b);
      box(out, X, Z, ux, uz, hu, hv);
    };
    if (this.shop) at(this.shop.x, this.shop.z, this.shop.w / 2, this.shop.d / 2);
    at(this.px, this.pz, 1.03, 0.45);
    for (const [i, j] of this.islands()) at(i, j, 0.68, 2.53);
  }
  hit(x, z) {
    if (this.yardEdge(x, z) > 1.5) return false;
    const [a, b] = this.local(x, z);
    if (
      this.shop &&
      Math.abs(a - this.shop.x) < this.shop.w / 2 + 1.1 &&
      Math.abs(b - this.shop.z) < this.shop.d / 2 + 1.1
    )
      return true;
    if (Math.abs(a - this.px) < 1.98 && Math.abs(b - this.pz) < 1.4)
      return true;
    return this.islands().some(
      ([i, j]) => Math.abs(a - i) < 1.63 && Math.abs(b - j) < 3.48,
    );
  }
}
