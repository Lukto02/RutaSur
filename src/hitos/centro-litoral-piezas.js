// Piezas de la zona centro-litoral sobre hitos-kit.js: techos, cables, aberturas pegadas a una pared y sólidos por anillos.
import * as T from "three";
const RAD = Math.PI / 180;

/** Geometría suelta a partir de triángulos [[x, y, z] × 3, ...]. */
export function tris(l, lista, color, o) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(lista.flat(2), 3));
  g.computeVertexNormals();
  return l.malla(g, color, o);
}
/** Tronco de pirámide: base w0 × d0, tapa w1 × d1 corrida (dx, dz). Con w1 = 0, techo; con d1 > 0, cumbrera. */
export function tronco(l, x, y, z, w0, d0, w1, d1, h, color, { dx = 0, dz = 0, tapa = true, ...o } = {}) {
  const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    A = a.map(([p, q]) => [(p * w0) / 2, 0, (q * d0) / 2]),
    B = a.map(([p, q]) => [dx + (p * w1) / 2, h, dz + (q * d1) / 2]),
    t = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    if (w1 || d1 || i < 4) t.push([A[i], B[i], A[j]]);
    if (B[i][0] !== B[j][0] || B[i][2] !== B[j][2]) t.push([B[i], B[j], A[j]]);
  }
  if (tapa && w1 && d1) t.push([B[0], B[3], B[2]], [B[0], B[2], B[1]]);
  return tris(l, t, color, { ...o, x, y, z });
}
/** Techo a dos aguas con los tímpanos cerrados; la cumbrera corre por z. */
export const dosAguas = (l, x, y, z, w, d, h, color, o) =>
  l.malla(new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color, { ...o, x, y, z });
/** Sólido por anillos de igual cantidad de puntos [x, y, z], de abajo hacia arriba y en sentido horario visto de arriba. */
export function anillos(l, R, color, { tapa = true, suave = false, ...o } = {}) {
  const n = R[0].length,
    g = new T.BufferGeometry(),
    ix = [];
  g.setAttribute("position", new T.Float32BufferAttribute(R.flat(2), 3));
  for (let k = 0; k + 1 < R.length; k++)
    for (let i = 0; i < n; i++) {
      const a = k * n + i,
        b = k * n + ((i + 1) % n);
      ix.push(a, a + n, b, b, a + n, b + n);
    }
  if (tapa) for (let i = 1; i + 1 < n; i++) ix.push((R.length - 1) * n, (R.length - 1) * n + i + 1, (R.length - 1) * n + i);
  g.setIndex(ix);
  if (suave) {
    g.computeVertexNormals();
    return l.malla(g, color, o);
  }
  const s = g.toNonIndexed();
  s.computeVertexNormals();
  g.dispose();
  return l.malla(s, color, o);
}
/** Elipse de n puntos (semiejes a, b; girada `giro` grados) a la altura y, para `anillos`. */
export const elipse = (a, b, y, n, giro = 0, x = 0, z = 0) =>
  Array.from({ length: n }, (_, i) => {
    const t = (i / n) * 2 * Math.PI,
      p = a * Math.cos(t),
      q = b * Math.sin(t),
      c = Math.cos(giro * RAD),
      s = Math.sin(giro * RAD);
    return [x + p * c - q * s, y, z + p * s + q * c];
  });
/** Barra o cable de `p` a `q` con radio r (3 lados: 6 triángulos; tapas: cierra las puntas). */
export function cable(l, p, q, r, color, { lados = 3, tapas = false, ...o } = {}) {
  const a = new T.Vector3(...p),
    v = new T.Vector3(...q).sub(a),
    g = new T.CylinderGeometry(r, r, v.length(), lados, 1, !tapas).translate(0, v.length() / 2, 0);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.clone().normalize())).translate(a.x, a.y, a.z);
  return l.malla(g, color, o);
}
/** Planta corrida `d` metros hacia adentro (contorno en sentido horario visto de arriba: x a la derecha, z hacia abajo). */
export function encoger(P, d) {
  const n = P.length;
  return P.map((p, i) => {
    const a = P[(i + n - 1) % n],
      b = P[(i + 1) % n],
      u = [p[0] - a[0], p[1] - a[1]],
      v = [b[0] - p[0], b[1] - p[1]],
      U = Math.hypot(...u),
      V = Math.hypot(...v),
      // Normales hacia adentro de los dos lados y su bisectriz, con tope para las puntas filosas.
      m = [-u[1] / U - v[1] / V, u[0] / U + v[0] / V],
      k = Math.max(0.5, (m[0] * m[0] + m[1] * m[1]) / 2);
    return [p[0] + (m[0] * d) / k, p[1] + (m[1] * d) / k];
  });
}
/** Mansarda: de la planta P a la altura y hasta la planta encogida `d`, h más arriba, con tapa plana. */
export function mansarda(l, P, y, d, h, color, plano, o) {
  const Q = encoger(P, d),
    t = [];
  P.forEach((p, i) => {
    const j = (i + 1) % P.length,
      A = [p[0], y, p[1]],
      B = [P[j][0], y, P[j][1]],
      C = [Q[i][0], y + h, Q[i][1]],
      D = [Q[j][0], y + h, Q[j][1]];
    t.push([A, C, B], [B, C, D]);
  });
  tris(l, t, color, o);
  // Tapa: un prisma bajito (three triangula la planta cóncava).
  l.prisma(Q, y + h - 0.3, 0.3, plano, o);
}
const FORMAS = {
  recto: (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]],
  medio: (w, h, n = 5) => [[-w / 2, 0], [w / 2, 0], ...Array.from({ length: n + 1 }, (_, i) => [(w / 2) * Math.cos((i / n) * Math.PI), h - w / 2 + (w / 2) * Math.sin((i / n) * Math.PI)])],
  // Ojiva equilátera: dos arcos de radio w con centro en el arranque de enfrente.
  ojiva: (w, h, n = 3) => {
    const y = h - w * 0.866,
      r = Array.from({ length: n + 1 }, (_, i) => [-w / 2 + w * Math.cos((i / n) * 60 * RAD), y + w * Math.sin((i / n) * 60 * RAD)]);
    return [[-w / 2, 0], [w / 2, 0], ...r, ...r.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
  },
  redondo: (w, h, n = 12) => Array.from({ length: n }, (_, i) => [(w / 2) * Math.cos((i / n) * 2 * Math.PI), h / 2 + (h / 2) * Math.sin((i / n) * 2 * Math.PI)]),
};
/**
 * Una pared: pasa por (x, z) y mira a `giro` (0: a -z). u corre por la pared, `o` son los metros que sale.
 *   abertura(u, y, w, h, color, { forma, marco, ancho, mat, sale, foco })   dibujo chato: 2 a 10 triángulos
 *   caja(u, y, o, w, h, d, color, o)
 */
export function pared(l, x, z, giro = 0) {
  const c = Math.cos(giro * RAD),
    s = Math.sin(giro * RAD),
    en = (u, o) => [x + u * c + o * s, z + u * s - o * c],
    chapa = (P, u, y, sale, color, o) => {
      const [X, Z] = en(u, sale);
      l.malla(new T.ShapeGeometry(new T.Shape(P.map(([a, b]) => new T.Vector2(a, b)))), color, { ...o, x: X, y, z: Z, giro: giro + 180 });
    };
  return {
    en,
    abertura(u, y, w, h, color, { forma = "recto", marco = null, ancho = 0.25, sale = 0.06, foco = 0, mat = "vidrio" } = {}) {
      if (marco !== null) chapa(FORMAS[forma](w + ancho * 2, h + ancho), u, y, sale, marco, { foco });
      chapa(FORMAS[forma](w, h), u, y, sale + (marco !== null ? 0.06 : 0), color, { mat });
      return this;
    },
    chapa,
    caja(u, y, o, w, h, d, color, q) {
      const [X, Z] = en(u, o);
      l.caja(X, y, Z, w, h, d, color, { ...q, giro });
      return this;
    },
  };
}
/** Recorre los lados de una planta: f(pared con u = 0 en el medio del lado, largo, índice). */
export function lados(l, P, f) {
  P.forEach((p, i) => {
    const q = P[(i + 1) % P.length],
      dx = q[0] - p[0],
      dz = q[1] - p[1];
    // En sentido horario visto de arriba, afuera queda a la izquierda del que camina.
    f(pared(l, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.atan2(dz, dx) / RAD), Math.hypot(dx, dz), i);
  });
}
/** Almenas en ronda sobre un círculo. */
export function almenas(l, x, y, z, r, n, w, h, d, color, o) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 360;
    l.caja(x + r * Math.sin(a * RAD), y, z - r * Math.cos(a * RAD), w, h, d, color, { ...o, giro: a });
  }
}
/** Figura humana de bulto (estatuas): alto h, ~90 triángulos. manto: con túnica; si no, piernas separadas. brazo: el derecho en alto. */
export function figura(l, x, y, z, h, color, { manto = true, brazo = false, ...o } = {}) {
  const c = (p, q, r, n = 5) => cable(l, [x + p[0] * h, y + p[1] * h, z + p[2] * h], [x + q[0] * h, y + q[1] * h, z + q[2] * h], r * h, color, { lados: n, tapas: true, ...o });
  if (manto) tronco(l, x, y, z, 0.28 * h, 0.24 * h, 0.17 * h, 0.13 * h, 0.52 * h, color, o);
  else for (const s of [-1, 1]) c([s * 0.08, 0, 0], [s * 0.05, 0.5, 0], 0.055);
  tronco(l, x, y + 0.48 * h, z, 0.17 * h, 0.13 * h, 0.27 * h, 0.15 * h, 0.27 * h, color, o);
  tronco(l, x, y + 0.75 * h, z, 0.27 * h, 0.15 * h, 0.09 * h, 0.09 * h, 0.1 * h, color, o);
  l.malla(new T.IcosahedronGeometry(0.07 * h, 0), color, { ...o, x, y: y + 0.92 * h, z });
  for (const s of [-1, 1]) {
    if (brazo && s > 0) c([0.13, 0.78, 0], [0.24, 1.05, 0], 0.035, 4);
    else c([s * 0.145, 0.79, 0], [s * 0.18, 0.58, 0], 0.04, 4), c([s * 0.18, 0.58, 0], [s * 0.06, 0.5, -0.09], 0.035, 4);
  }
}
