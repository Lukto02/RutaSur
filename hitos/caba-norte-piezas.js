// Piezas de los lugares del norte: un lote visto desde otro origen, superficies por fórmula, lancetas góticas y figuras de bulto.
import * as T from "three";

const RAD = Math.PI / 180,
  Y = new T.Vector3(0, 1, 0);
/** Un lote desde otro origen y giro: u a la derecha, y arriba, -v hacia el frente. */
export class Vista {
  constructor(lote, { x = 0, y = 0, z = 0, giro = 0, foco = 0 } = {}) {
    Object.assign(this, { lote, x, y, z, giro, foco, c: Math.cos(giro * RAD), s: Math.sin(giro * RAD) });
  }
  otra({ x = 0, y = 0, z = 0, giro = 0, foco = this.foco } = {}) {
    return new Vista(this.lote, { x: this.x + x * this.c - z * this.s, y: this.y + y, z: this.z + x * this.s + z * this.c, giro: this.giro + giro, foco });
  }
  malla(g, color, { x = 0, y = 0, z = 0, giro = 0, ...o } = {}) {
    this.lote.malla(g, color, { foco: this.foco, ...o, x: this.x + x * this.c - z * this.s, y: this.y + y, z: this.z + x * this.s + z * this.c, giro: this.giro + giro });
    return this;
  }
  caja(x, y, z, w, h, d, color, o) {
    return this.malla(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  cil(x, y, z, r0, r1, h, color, { lados = 10, abierto = false, ...o } = {}) {
    return this.malla(new T.CylinderGeometry(r1, r0, h, lados, 1, abierto).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  bola(x, y, z, r, color, { ex = 1, ey = 1, ez = 1, lados = 6, ...o } = {}) {
    return this.malla(new T.SphereGeometry(r, lados, Math.max(3, lados >> 1)).scale(ex, ey, ez), color, { ...o, x, y, z });
  }
  /** Perfil [r, y] de abajo hacia arriba. Con pocos lados va facetado; vuelta (rad) corre las aristas. */
  torno(x, y, z, perfil, color, { lados = 16, vuelta = 0, ...o } = {}) {
    let g = new T.LatheGeometry(perfil.map(([r, h]) => new T.Vector2(r, h)), lados).rotateY(vuelta);
    if (lados < 13) (g = g.toNonIndexed()), g.computeVertexNormals();
    return this.malla(g, color, { ...o, x, y, z });
  }
  /** Lo mismo con planta cuadrada: [medio lado, y]. */
  cuad(x, y, z, perfil, color, o) {
    return this.torno(x, y, z, perfil.map(([r, h]) => [r * Math.SQRT2, h]), color, { ...o, lados: 4, vuelta: Math.PI / 4 });
  }
  /** Plano que mira a -v (la base en y). */
  panel(x, y, z, w, h, color, o) {
    return this.malla(new T.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  /** Caras de cuatro puntos, en contra del reloj vistas de afuera. cielo: 0 a 1, cuánto se vuelcan las normales hacia
   * arriba (chapa pulida: refleja el cielo aunque mire para abajo). */
  caras(lista, color, { cielo = 0, ...o } = {}) {
    const p = [];
    for (const [a, b, c, d] of lista) p.push(...a, ...b, ...c, ...(d ? [...a, ...c, ...d] : []));
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    if (cielo) {
      const N = g.attributes.normal,
        w = new T.Vector3();
      for (let i = 0; i < N.count; i++) w.fromBufferAttribute(N, i).multiplyScalar(1 - cielo).addScaledVector(Y, cielo).normalize(), N.setXYZ(i, w.x, w.y, w.z);
    }
    return this.malla(g, color, o);
  }
  /** Superficie f(i, j) → [x, y, z] de n × m celdas; pinta(i, j) da el color de cada una (null: hueco). cruz: del revés. */
  tela(f, n, m, pinta, { cruz = false, ...o } = {}) {
    const por = new Map();
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const c = typeof pinta === "function" ? pinta(i, j) : pinta;
        if (c == null) continue;
        const q = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)];
        if (!por.has(c)) por.set(c, []);
        por.get(c).push(cruz ? q.reverse() : q);
      }
    for (const [c, l] of por) this.caras(l, c, o);
    return this;
  }
  /** Palo que se afina entre dos puntos. */
  palo(a, b, r0, r1, color, { lados = 5, ...o } = {}) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      n = d.length();
    return this.malla(new T.CylinderGeometry(r1, r0, n, lados, 1).translate(0, n / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.normalize())).translate(...a), color, o);
  }
  /** Muro de w × h con espesor d, centrado en x; huecos: [{ x, y, w, h, ojiva }] recortados. */
  muro(x, y, z, w, h, d, color, huecos = [], o) {
    const s = new T.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((p) => new T.Vector2(...p)));
    for (const q of huecos) s.holes.push(new T.Path(arco(q.w, q.h, q.ojiva, 4).map(([a, b]) => new T.Vector2(a + (q.x || 0), b + (q.y || 0.01)))));
    return this.malla(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), color, { ...o, x, y, z });
  }
  /** Ventana o puerta en arco, plana, mirando a -v. */
  vano(x, y, z, w, h, color, { ojiva = true, giro = 0, ...o } = {}) {
    const g = new T.ShapeGeometry(new T.Shape(arco(w, h, ojiva, 3).map((p) => new T.Vector2(...p)))).rotateY(Math.PI);
    return this.malla(g, color, { mat: "vidrio", ...o, x, y, z, giro });
  }
  /** Pináculo: fuste y aguja cuadrados. */
  pinaculo(x, y, z, a, h, color, o) {
    return this.cuad(x, y, z, [[a, 0], [a, h * 0.4], [a * 1.3, h * 0.42], [a * 0.75, h * 0.5], [0.02, h]], color, o);
  }
}
/** Contorno de un hueco: con ojiva termina en punta; si no, medio punto. */
export function arco(w, h, ojiva = true, n = 4) {
  const r = w / 2,
    p = [[-r, 0], [r, 0]];
  if (ojiva) {
    const f = Math.min(h * 0.6, w * 0.866);
    for (let i = 0; i <= n; i++) p.push([w * Math.cos((i / n) * (Math.PI / 3)) - r, h - f + (f / 0.866) * Math.sin((i / n) * (Math.PI / 3))]);
    for (let i = n - 1; i >= 0; i--) p.push([r - w * Math.cos((i / n) * (Math.PI / 3)), h - f + (f / 0.866) * Math.sin((i / n) * (Math.PI / 3))]);
  } else for (let i = 0; i <= 2 * n; i++) p.push([r * Math.cos((i / n / 2) * Math.PI), h - r + r * Math.sin((i / n / 2) * Math.PI)]);
  return p;
}
/** Figura humana de bulto, h de alto: túnica, cabeza y brazos ([dx, dy, dz] de cada mano, en alturas). */
export function figura(v, x, y, z, h, color, { giro = 0, manos = [[0.3, 0.62, -0.12], [-0.26, 0.45, -0.16]], lados = 6, ancho = 1, ...o } = {}) {
  const w = v.otra({ x, y, z, giro });
  w.torno(0, 0, 0, [[0.19, 0], [0.15, 0.22], [0.105, 0.5], [0.13, 0.68], [0.12, 0.79], [0.035, 0.85]].map(([r, q]) => [r * h * ancho, q * h]), color, { lados, ...o });
  w.bola(0, 0.925 * h, 0, 0.068 * h, color, { ey: 1.2, lados: 5, ...o });
  manos.forEach(([a, b, c], i) => w.palo([(i ? -0.1 : 0.1) * h, 0.77 * h, 0], [a * h, b * h, c * h], 0.042 * h, 0.028 * h, color, { lados: 4, ...o }));
  return w;
}
/** Azar repetible. */
export const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
