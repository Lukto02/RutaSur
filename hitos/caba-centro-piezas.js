// Piezas de fachada para los lugares de caba-centro. Cada modelo se arma dos veces con el mismo código: `fino` (de cerca) y no
// (de lejos: menos lados, las ventanas son un rectángulo oscuro y se saltea lo chico), así la silueta es la misma.
// Una `cara` es un plano de fachada: u a lo largo, y arriba, d hacia afuera. giro 0 mira a -z (el frente), 90 mira a +x.
import * as T from "three";

const RAD = Math.PI / 180;
export class Obra {
  constructor(lote, fino) {
    this.l = lote;
    this.fino = fino;
    if (fino) return;
    // De lejos va todo en un solo dibujo.
    const malla = lote.malla;
    lote.malla = (g, color, q) => malla.call(lote, g, color, { ...q, mat: "mate" });
  }
  lados(n) {
    return this.fino ? n : Math.max(4, Math.ceil(n / 2.4));
  }
  cara(x, z, giro = 0) {
    return new Cara(this, x, z, giro);
  }
  /** Caras de una planta: fn(cara, largo, i), con u de 0 a largo. Acomoda el sentido sola. */
  caras(planta, fn) {
    let A = 0;
    const n = planta.length;
    for (let i = 0; i < n; i++) A += planta[i][0] * planta[(i + 1) % n][1] - planta[(i + 1) % n][0] * planta[i][1];
    const p = A > 0 ? planta : [...planta].reverse();
    for (let i = 0; i < n; i++) {
      const [a, b] = p[i],
        [c, d] = p[(i + 1) % n];
      fn(this.cara(a, b, Math.atan2(d - b, c - a) / RAD), Math.hypot(c - a, d - b), i);
    }
  }
  caja(...a) {
    this.l.caja(...a);
  }
  /** Lo que sólo se ve de cerca. */
  det(fn) {
    if (this.fino) fn();
  }
  /** Columna con basa y capitel; sin tapas en el fuste. */
  columna(x, y, z, r, h, color, { lados = 10, foco = 0, capitel = true } = {}) {
    this.l.malla(new T.CylinderGeometry(r * 0.86, r, h, this.fino ? lados : 4, 1, true).translate(0, h / 2, 0), color, { x, y, z, foco });
    if (!this.fino || !capitel) return;
    this.l.caja(x, y, z, r * 2.5, r * 0.7, r * 2.5, color, { foco });
    this.l.cilindro(x, y + h - r * 1.7, z, r * 0.9, r * 1.35, r * 1.1, color, { lados: 6, foco });
    this.l.caja(x, y + h - r * 0.6, z, r * 2.6, r * 0.6, r * 2.6, color, { foco });
  }
  torno(x, y, z, perfil, color, lados = 16, o = {}) {
    this.l.torno(x, y, z, perfil, color, { ...o, lados: this.lados(lados) });
  }
  /** Barra de sección cuadrada entre dos puntos (celosías), sin tapas. */
  barra(a, b, g, color, o) {
    const v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      h = v.length(),
      geo = new T.CylinderGeometry(g * 0.707, g * 0.707, h, this.fino ? 4 : 3, 1, true).rotateY(Math.PI / 4).toNonIndexed();
    geo.computeVertexNormals();
    geo.translate(0, h / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()));
    this.l.malla(geo, color, { ...o, x: a[0], y: a[1], z: a[2] });
  }
  /** Figura humana de piedra o bronce, de `h` metros. */
  figura(x, y, z, h, color, o = {}) {
    if (!this.fino) return this.barra([x, y, z], [x, y + h, z], h * 0.28, color, o);
    this.l.torno(x, y, z, [[0.2, 0], [0.17, 0.25], [0.11, 0.55], [0.17, 0.76], [0.06, 0.84], [0.075, 0.9], [0.06, 0.97], [0, 1]].map(([a, b]) => [a * h, b * h]), color, { lados: 7, ...o });
  }
  /** Techo a dos aguas sobre un rectángulo; `largo` va en z si no hay giro. */
  dosAguas(x, y, z, ancho, h, largo, color, giro = 0) {
    this.cara(x, z, giro).perfil([[-ancho / 2, y], [ancho / 2, y], [0, y + h]], -largo / 2, largo, color);
  }
  /** Techo de cuatro aguas (o mansarda si arriba queda ancho): dos rectángulos unidos. */
  tronco(x, y, z, w, d, w1, d1, h, color, o = {}) {
    const a = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([p, q]) => [p / 2, 0, q / 2]),
      b = [[-w1, -d1], [w1, -d1], [w1, d1], [-w1, d1]].map(([p, q]) => [p / 2, h, q / 2]),
      p = [],
      tri = (...v) => v.forEach((q) => p.push(...q));
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      tri(a[i], b[i], b[j]);
      tri(a[i], b[j], a[j]);
    }
    tri(b[0], b[2], b[1]);
    tri(b[0], b[3], b[2]);
    this.l.malla(puntos(p), color, { ...o, x, y, z });
  }
  bandera(x, y, z, alto, w = 3.2) {
    this.l.malla(new T.CylinderGeometry(0.06, 0.12, alto, this.fino ? 6 : 3, 1, true).translate(0, alto / 2, 0), 0xe8e8e8, { x, y, z });
    const h = w * 0.62,
      N = 1;
    // De cerca, con el viento (panos.js); de lejos, tres franjas quietas.
    if (this.fino) return void (this.l.panos ||= []).push({ p: [x, y + alto - 0.05, z], w, h, u: [1, 0] });
    for (let f = 0; f < 3; f++)
      for (let i = 0; i < N; i++) {
        const c = (k) => Math.sin(k * 1.9) * 0.64 * k,
          a = [(i * w) / N, c(i)],
          b = [((i + 1) * w) / N, c(i + 1)],
          y0 = alto - h + (f * h) / 3,
          y1 = y0 + h / 3,
          q = [a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]];
        const color = f === 1 ? 0xffffff : 0x7db4e2;
        this.l.malla(puntos(q), color, { x, y, z });
        this.l.malla(puntos(invertido(q)), color, { x, y, z });
      }
  }
}
export function puntos(p) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  return g;
}
export function invertido(q) {
  const o = [];
  for (let i = 0; i < q.length; i += 9) o.push(...q.slice(i, i + 3), ...q.slice(i + 6, i + 9), ...q.slice(i + 3, i + 6));
  return o;
}
export const esfera = (r) => new T.IcosahedronGeometry(r, 1);
export const anillo = (r, g) => new T.TorusGeometry(r, g, 4, 12);
/** Contorno de un vano con arco de medio punto: base en (u, y), ancho w y alto total h. n: tramos del arco. */
export function vano(u, y, w, h, n = 8) {
  const r = w / 2,
    p = [[u - r, y], [u + r, y]];
  for (let i = 0; i <= n; i++) p.push([u + r * Math.cos((i / n) * Math.PI), y + h - r + r * Math.sin((i / n) * Math.PI)]);
  return p;
}

/** Lo que reciben de los reflectores marcos y barandas. */
const REFLEJO = { foco: 0.6 };
class Cara {
  constructor(obra, x, z, giro) {
    Object.assign(this, { obra, l: obra.l, fino: obra.fino, x, z, giro, c: Math.cos(giro * RAD), s: Math.sin(giro * RAD) });
  }
  /** Punto de la planta: u a lo largo, d hacia afuera. */
  p(u, d = 0) {
    return [this.x + u * this.c + d * this.s, this.z + u * this.s - d * this.c];
  }
  geo(g, color, o) {
    this.l.malla(g, color, { ...o, x: this.x, z: this.z, giro: this.giro });
  }
  /** Caja centrada en u, apoyada en y, de d a d + e. */
  caja(u, y, w, h, d, e, color, o) {
    if (!this.fino && e <= 0.5) return this.placa(u, y, w, h, d + e, color, o);
    this.geo(new T.BoxGeometry(w, h, e).translate(u, y + h / 2, -d - e / 2), color, o);
  }
  /** Chapa plana (2 triángulos). */
  placa(u, y, w, h, d, color, o) {
    this.geo(new T.PlaneGeometry(w, h).rotateY(Math.PI).translate(u, y + h / 2, -d), color, o);
  }
  /** Contorno plano [[u, y], ...] que mira hacia afuera. */
  chapa(pts, d, color, o) {
    this.geo(new T.ShapeGeometry(new T.Shape(pts.map(([u, y]) => new T.Vector2(-u, y)))).rotateY(Math.PI).translate(0, 0, -d), color, o);
  }
  /** Contorno [[u, y], ...] con espesor, de d a d + e; agujeros: contornos calados. */
  perfil(pts, d, e, color, o, agujeros = []) {
    const s = new T.Shape(pts.map(([a, b]) => new T.Vector2(a, b)));
    s.holes = agujeros.map((q) => new T.Path(q.map(([a, b]) => new T.Vector2(a, b))));
    this.geo(new T.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }).translate(0, 0, -d - e), color, o);
  }
  /** Ventana: marco, vidrio y (con dintel) una cornisita. De lejos, sólo el hueco. prende: 0 a 1, cuánto de noche. */
  ventana(u, y, w, h, { arco = false, marco = null, vidrio = 0x44505a, d = 0, dintel = 0, alfeizar = 0, prende = 0.5, hoja = null } = {}) {
    if (!this.fino) return this.placa(u, y, w, h, d + 0.12, 0x4a4a4c);
    const n = 6,
      luz = { mat: "vidrio", foco: prende };
    if (marco != null) arco ? this.chapa(vano(u, y - 0.05, w + 0.5, h + 0.3, n), d + 0.05, marco, REFLEJO) : this.placa(u, y - 0.12, w + 0.44, h + 0.34, d + 0.05, marco, REFLEJO);
    if (arco) this.chapa(vano(u, y, w, h, n), d + 0.1, vidrio, luz);
    else this.placa(u, y, w, h, d + 0.1, vidrio, luz);
    if (hoja != null) {
      this.placa(u, y, 0.09, h * 0.98, d + 0.14, hoja);
      this.placa(u, y + h * 0.66, w, 0.09, d + 0.14, hoja);
    }
    if (dintel) this.caja(u, y + h + 0.25, w + 0.8, dintel, d, 0.35, marco ?? 0xcccccc, REFLEJO);
    if (alfeizar) this.caja(u, y - 0.3, w + 0.6, alfeizar, d, 0.3, marco ?? 0xcccccc, REFLEJO);
  }
  /** Una fila de n cosas repartidas entre u0 y u1: fn(u, i). */
  fila(u0, u1, n, fn) {
    for (let i = 0; i < n; i++) fn(u0 + ((i + 0.5) * (u1 - u0)) / n, i);
  }
  /** Cornisa corrida de u0 a u1, en escalones. */
  cornisa(u0, u1, y, color, { alto = 0.8, sale = 0.7, o } = {}) {
    const u = (u0 + u1) / 2,
      w = u1 - u0,
      v = Math.min(sale, 0.7); // lo que asoma por las puntas
    if (!this.fino) return alto < 0.8 ? undefined : this.caja(u, y, w + v * 2, alto, 0, sale, color, o);
    this.caja(u, y, w + v, alto * 0.45, -0.1, sale - v * 0.55 + 0.1, color, o);
    this.caja(u, y + alto * 0.45, w + v * 2, alto * 0.55, -0.1, sale + 0.1, color, o);
  }
  /** Baranda de balaustres: pasamanos, zócalo y pilares; entre medio, balaustres. */
  balaustrada(u0, u1, y, color, { alto = 1.1, d = 0, paso = 3.2, tupida = 0.75 } = {}) {
    const w = u1 - u0,
      u = (u0 + u1) / 2;
    if (!this.fino) return this.caja(u, y, w, alto, d - 0.15, 0.3, color, REFLEJO);
    this.caja(u, y, w, alto * 0.18, d - 0.15, 0.3, color, REFLEJO);
    this.caja(u, y + alto * 0.84, w, alto * 0.16, d - 0.18, 0.36, color, REFLEJO);
    const n = Math.max(1, Math.round(w / paso));
    for (let i = 0; i <= n; i++) this.caja(u0 + (i * w) / n, y, 0.42, alto * 1.05, d - 0.21, 0.42, color, REFLEJO);
    if (!tupida) return;
    const m = Math.floor(w / tupida);
    for (let i = 0; i < m; i++) this.geo(new T.CylinderGeometry(0.09, 0.13, alto * 0.68, 3, 1, true).translate(u0 + ((i + 0.5) * w) / m, alto * 0.5 + y, -d), color, REFLEJO);
  }
  /** Pared calada con arcos entre u0 y u1: n arcos de ancho w y alto h, con fondo oscuro. */
  arcada(u0, u1, y, alto, n, w, h, color, { d = 0, e = 0.7, fondo = 0x3a3532, pie = 0, tramos = 8, marco = null, o } = {}) {
    const arcos = [];
    this.fila(u0, u1, n, (u) => arcos.push(vano(u, y + pie + 0.001, w, h, this.fino ? tramos : 3)));
    if (!this.fino) {
      this.caja((u0 + u1) / 2, y, u1 - u0, alto, d, e, color, o);
      for (const a of arcos) this.chapa(a, d + e + 0.12, 0x4a4543);
      return;
    }
    this.perfil([[u0, y], [u1, y], [u1, y + alto], [u0, y + alto]], d, e, color, o, arcos);
    if (fondo != null) this.placa((u0 + u1) / 2, y, u1 - u0, alto, d + 0.03, fondo);
    if (marco != null)
      this.fila(u0, u1, n, (u) => {
        const yb = y + pie + h - w / 2;
        for (const q of [-1, 1]) this.caja(u + q * (w / 2 + 0.17), yb - 0.2, 0.5, 0.3, d + e, 0.16, marco, o);
        this.perfil([...vano(u, yb, w + 0.7, w / 2 + 0.35, tramos).slice(2), ...vano(u, yb, w, w / 2, tramos).slice(2).reverse()], d + e, 0.14, marco, o);
      });
  }
  /** Frontón triangular con tímpano hundido. */
  fronton(u, y, w, h, d, e, color, { timpano = color, borde = 0.7, o } = {}) {
    const a = w / 2;
    if (!this.fino) return this.perfil([[u - a, y], [u + a, y], [u, y + h]], d, e, color, o);
    this.perfil([[u - a + borde, y], [u + a - borde, y], [u, y + h - borde * 0.7]], d, e - 0.5, timpano, o);
    this.perfil([[u - a, y], [u - a + borde * 1.6, y], [u, y + h - borde], [u + a - borde * 1.6, y], [u + a, y], [u, y + h]], d, e, color, o);
    this.caja(u, y - borde * 0.6, w, borde * 0.6, d, e, color, o);
  }
}
