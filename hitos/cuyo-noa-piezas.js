// Piezas comunes de los lugares de Cuyo y el NOA: marcos girados, muros con arcos, columnas, balaustradas y figuras de bronce.
import * as T from "three";

const Y = new T.Vector3(0, 1, 0),
  RAD = Math.PI / 180;
/** Un lote visto desde otro origen: u a la derecha, y arriba, v hacia atrás (como los ejes del lugar), girado `giro` grados. */
export class Marco {
  constructor(lote, { x = 0, y = 0, z = 0, giro = 0, foco = 0 } = {}) {
    Object.assign(this, { lote, x, y, z, giro, foco, c: Math.cos(giro * RAD), s: Math.sin(giro * RAD) });
  }
  otro({ x = 0, y = 0, z = 0, giro = 0, foco = this.foco } = {}) {
    return new Marco(this.lote, { x: this.x + x * this.c - z * this.s, y: this.y + y, z: this.z + x * this.s + z * this.c, giro: this.giro + giro, foco });
  }
  malla(geo, color, { x = 0, y = 0, z = 0, giro = 0, ...o } = {}) {
    this.lote.malla(geo, color, { foco: this.foco, ...o, x: this.x + x * this.c - z * this.s, y: this.y + y, z: this.z + x * this.s + z * this.c, giro: this.giro + giro });
    return this;
  }
  caja(x, y, z, w, h, d, color, o) {
    return this.malla(new T.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  cil(x, y, z, r0, r1, h, color, { lados = 8, vuelta = 0, ...o } = {}) {
    return this.malla(new T.CylinderGeometry(r1, r0, h, lados, 1).rotateY(vuelta).translate(0, h / 2, 0), color, { ...o, x, y, z });
  }
  /** Perfil [r, y] de abajo hacia arriba. Con lados: 4 y vuelta: PI/4 da techos y molduras cuadradas (r es media diagonal). */
  torno(x, y, z, perfil, color, { lados = 12, vuelta = 0, ...o } = {}) {
    let g = new T.LatheGeometry(perfil.map(([r, h]) => new T.Vector2(r, h)), lados).rotateY(vuelta);
    if (lados < 7) (g = g.toNonIndexed()), g.computeVertexNormals();
    return this.malla(g, color, { ...o, x, y, z });
  }
  /** Lo mismo, cuadrado: [medio lado, y]. */
  cuadrado(x, y, z, perfil, color, o) {
    return this.torno(x, y, z, perfil.map(([r, h]) => [r * Math.SQRT2, h]), color, { ...o, lados: 4, vuelta: Math.PI / 4 });
  }
  bola(x, y, z, r, color, { ex = 1, ey = 1, ez = 1, lados = 8, ...o } = {}) {
    return this.malla(new T.SphereGeometry(r, lados, Math.max(4, lados >> 1)).scale(ex, ey, ez), color, { ...o, x, y, z });
  }
  /** Palo que se afina entre dos puntos: brazos, patas, astas. */
  palo(a, b, r0, r1, color, { lados = 6, ...o } = {}) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      n = d.length(),
      g = new T.CylinderGeometry(r1, r0, n, lados).translate(0, n / 2, 0).applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, d.normalize()));
    return this.malla(g.translate(...a), color, o);
  }
  /** Contorno [x, y] en el plano del frente con `d` de espesor hacia atrás desde z. */
  recorte(puntos, z, d, color, o) {
    return this.malla(new T.ExtrudeGeometry(new T.Shape(puntos.map((p) => new T.Vector2(...p))), { depth: d, bevelEnabled: false }), color, { ...o, z });
  }
  /** Muro de w × h centrado en x con huecos { x, w, h, y (0), arco } (x desde el centro del muro). h llega hasta la clave. */
  muro(x, y, z, w, h, d, color, huecos = [], { curva = 6, ...o } = {}) {
    const s = new T.Shape(),
      abre = (p, q, y0) => {
        const r = q.w / 2,
          alto = q.arco === false ? q.h : q.h - r;
        p.lineTo(q.x - r, y0 + alto);
        if (q.arco !== false) p.absarc(q.x, y0 + alto, r, Math.PI, 0, true);
        p.lineTo(q.x + r, y0 + (q.arco === false ? q.h : alto));
      };
    s.moveTo(-w / 2, 0);
    for (const q of huecos.filter((q) => !q.y).sort((a, b) => a.x - b.x)) {
      s.lineTo(q.x - q.w / 2, 0);
      abre(s, q, 0);
      s.lineTo(q.x + q.w / 2, 0);
    }
    s.lineTo(w / 2, 0).lineTo(w / 2, h).lineTo(-w / 2, h);
    for (const q of huecos.filter((q) => q.y)) {
      const p = new T.Path().moveTo(q.x - q.w / 2, q.y);
      abre(p, q, q.y);
      p.lineTo(q.x + q.w / 2, q.y);
      s.holes.push(p);
    }
    return this.malla(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: curva }), color, { ...o, x, y, z });
  }
  /** Vano ciego en arco (vidrio, puerta u hornacina), apenas salido del muro. */
  vano(x, y, z, w, h, color, { arco = true, d = 0.12, curva = 5, ...o } = {}) {
    if (!arco) return this.caja(x, y, z, w, h, d, color, o);
    const s = new T.Shape();
    s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, h - w / 2);
    s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
    return this.malla(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: curva }), color, { ...o, x, y, z: z - d / 2 });
  }
  /** Moldura en arco alrededor de un vano de ancho w: y es donde nace. */
  arco(x, y, z, w, g, d, color, { curva = 8, ...o } = {}) {
    const s = new T.Shape(),
      r = w / 2;
    s.absarc(0, 0, r + g, 0, Math.PI, false);
    s.absarc(0, 0, r, Math.PI, 0, true);
    return this.malla(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: curva }), color, { ...o, x, y, z });
  }
  columna(x, y, z, r, h, color, { cap = color, lados = 8, ...o } = {}) {
    this.caja(x, y, z, r * 2.7, r * 1.1, r * 2.7, cap, o);
    this.cil(x, y + r * 1.1, z, r, r * 0.84, h - r * 3, color, { lados, ...o });
    this.cil(x, y + h - r * 1.9, z, r * 0.9, r * 1.35, r * 1.3, cap, { lados, ...o });
    return this.caja(x, y + h - r * 0.6, z, r * 2.8, r * 0.6, r * 2.8, cap, o);
  }
  /** Baranda de balaustres entre dos x. */
  baranda(x0, x1, y, z, h, color, { paso = 0.55, d = 0.28, ...o } = {}) {
    const w = x1 - x0,
      m = (x0 + x1) / 2,
      n = Math.max(1, Math.round(w / paso));
    this.caja(m, y, z, w, h * 0.16, d, color, o).caja(m, y + h * 0.84, z, w, h * 0.16, d, color, o);
    for (let i = 0; i < n; i++) this.caja(x0 + ((i + 0.5) * w) / n, y + h * 0.16, z, 0.17, h * 0.68, 0.17, color, o);
    return this;
  }
  /** Copón o pináculo de remate. */
  pinaculo(x, y, z, h, color, o) {
    return this.torno(x, y, z, [[0.2 * h, 0], [0.2 * h, 0.12 * h], [0.07 * h, 0.2 * h], [0.17 * h, 0.42 * h], [0.12 * h, 0.58 * h], [0.05 * h, 0.66 * h], [0.07 * h, 0.78 * h], [0, h]], color, { lados: 6, ...o });
  }
  cruz(x, y, z, h, color, o) {
    return this.caja(x, y, z, h * 0.09, h, h * 0.09, color, o).caja(x, y + h * 0.6, z, h * 0.55, h * 0.09, h * 0.09, color, o);
  }
  frontis(x, y, z, w, h, d, color, o) {
    return this.recorte([[x - w / 2, y], [x + w / 2, y], [x, y + h]], z, d, color, o);
  }
  /** Techo a dos aguas con la cumbrera a lo largo de x (o de z con giro: 90). */
  dosAguas(x, y, z, w, h, d, color, { giro = 0, ...o } = {}) {
    const g = new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-d / 2, 0), new T.Vector2(d / 2, 0), new T.Vector2(0, h)]), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2);
    return this.malla(g, color, { ...o, x, y, z, giro });
  }
  /** Bandera argentina en un asta inclinada (mirando a -z). */
  bandera(x, y, z, l = 2.2, o = {}) {
    this.palo([x, y, z], [x, y + l, z - l * 0.75], 0.035, 0.03, 0x3a3530);
    const b = this.otro({ x, y: y + l * 0.42, z: z - l * 0.52 });
    for (const [i, c] of [0x6fb3dd, 0xf6f4ee, 0x6fb3dd].entries()) b.caja(0, 0, (i - 1) * 0.27, 0.05, l * 0.62, 0.27, c, o);
    return this;
  }
  /** Persona de alto h mirando a -z. brazos: [mano izquierda, mano derecha] en fracción de h desde los pies. */
  persona(x, y, z, h, color, { giro = 0, brazos = [[-0.2, 0.42, 0], [0.2, 0.42, 0]], paso = 0.1, falda = false, ...o } = {}) {
    const m = this.otro({ x, y, z, giro }),
      p = (a) => a.map((v) => v * h);
    if (falda) m.torno(0, 0, 0, [[0.2 * h, 0], [0.13 * h, 0.3 * h], [0.085 * h, 0.55 * h], [0.11 * h, 0.72 * h], [0.05 * h, 0.83 * h]], color, { lados: 8, ...o });
    else {
      for (const s of [-1, 1]) m.palo(p([s * 0.07, 0, s * paso]), p([s * 0.055, 0.27, s * paso * 0.4]), 0.03 * h, 0.042 * h, color, o).palo(p([s * 0.055, 0.27, s * paso * 0.4]), p([s * 0.045, 0.52, 0]), 0.043 * h, 0.062 * h, color, o);
      m.palo(p([0, 0.48, 0]), p([0, 0.66, 0]), 0.085 * h, 0.1 * h, color, { lados: 8, ...o }).palo(p([0, 0.66, 0]), p([0, 0.83, 0]), 0.1 * h, 0.085 * h, color, { lados: 8, ...o });
    }
    m.palo(p([0, 0.78, 0]), p([0, 0.91, 0]), 0.055 * h, 0.034 * h, color, o).bola(0, 0.94 * h, 0, 0.056 * h, color, { ey: 1.3, lados: h > 2.6 ? 12 : 7, ...o });
    for (const [i, q] of brazos.entries()) {
      const s = i ? 1 : -1,
        a = [s * 0.11, 0.8, 0],
        c = [(a[0] + q[0]) / 2 + s * 0.05, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2];
      if (h > 2.6) m.bola(...p(a), 0.045 * h, color, { lados: 7, ...o }).bola(...p(c), 0.031 * h, color, { lados: 6, ...o }).bola(...p(q), 0.027 * h, color, { lados: 5, ...o });
      m.palo(p(a), p(c), 0.036 * h, 0.03 * h, color, o).palo(p(c), p(q), 0.03 * h, 0.022 * h, color, o);
    }
    return this;
  }
  /** Caballo de alzada a (m) mirando a -z; con jinete; galope: patas estiradas. */
  caballo(x, y, z, a, color, { giro = 0, jinete = true, galope = false, ...o } = {}) {
    const m = this.otro({ x, y, z, giro }),
      p = (q) => q.map((v) => v * a);
    m.bola(0, 0.8 * a, 0, 0.24 * a, color, { ex: 0.85, ez: 2.1, ...o });
    m.palo(p([0, 0.88, -0.38]), p([0, 1.28, -0.66]), 0.16 * a, 0.085 * a, color, o).palo(p([0, 1.32, -0.58]), p([0, 1.1, -0.95]), 0.095 * a, 0.055 * a, color, o);
    m.palo(p([0, 0.9, 0.45]), p([0, 0.45, 0.62]), 0.05 * a, 0.07 * a, color, o);
    for (const [s, zz, e] of [[-1, -0.36, -0.3], [1, -0.36, -0.12], [-1, 0.38, 0.3], [1, 0.38, 0.1]]) {
      const g = galope ? e * 1.4 : e * 0.25;
      m.palo(p([s * 0.12, 0.72, zz]), p([s * 0.12, 0.38, zz + g * 0.6]), 0.075 * a, 0.045 * a, color, o).palo(p([s * 0.12, 0.38, zz + g * 0.6]), p([s * 0.12, galope ? 0.12 : 0, zz + g * (galope ? 1.4 : 0.4)]), 0.04 * a, 0.035 * a, color, o);
    }
    if (jinete) {
      m.palo(p([0, 0.95, 0]), p([0, 1.5, -0.04]), 0.13 * a, 0.12 * a, color, { lados: 8, ...o }).bola(0, 1.66 * a, -0.04 * a, 0.085 * a, color, { ey: 1.2, ...o }).caja(0, 1.72 * a, -0.04 * a, 0.2 * a, 0.07 * a, 0.1 * a, color, o);
      for (const s of [-1, 1]) m.palo(p([s * 0.12, 1.02, 0]), p([s * 0.26, 0.6, -0.1]), 0.07 * a, 0.05 * a, color, o).palo(p([s * 0.13, 1.42, 0]), p([s * 0.12, 1.12, -0.28]), 0.05 * a, 0.035 * a, color, o);
    }
    return this;
  }
}
/** Azar repetible. */
export function azar(n) {
  let s = n >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
/** Peñasco facetado de medios lados rx, ry, rz: apoya en y y sube 2 ry. chato: cuánto se aplana arriba (0 a 1). */
export function roca(rx, ry, rz, semilla, { detalle = 1, rugoso = 0.16 } = {}) {
  const g = new T.IcosahedronGeometry(1, detalle),
    P = g.attributes.position,
    r = azar(semilla),
    fijo = new Map(),
    v = new T.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = v.toArray().map((q) => q.toFixed(3)).join();
    if (!fijo.has(k)) fijo.set(k, 1 - rugoso + r() * rugoso * 2);
    // Del cubo a la esfera: queda más cuadrado que redondo, como piedra cortada.
    const m = (0.55 / Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) + 0.5) * fijo.get(k);
    P.setXYZ(i, v.x * m * rx, (v.y * m + 1) * ry, v.z * m * rz);
  }
  g.computeVertexNormals();
  return g;
}
/** Paño suelto en el plano x-y (alas, hojas de hierro) visto de los dos lados. */
export const chapa = (puntos, d = 0.05) => new T.ExtrudeGeometry(new T.Shape(puntos.map((p) => new T.Vector2(...p))), { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
/** Peñón de paredes quebradas: anillos [rx, rz, y] de abajo hacia arriba, con tapa. La grieta es la misma en todo el alto. */
export function penasco(anillos, semilla, { lados = 16, rugoso = 0.12 } = {}) {
  const r = azar(semilla),
    veta = Array.from({ length: lados }, () => r() * 2 - 1),
    pos = [],
    P = anillos.map(([rx, rz, y], i) =>
      veta.map((v, j) => {
        const a = ((j + (r() - 0.5) * 0.5) / lados) * Math.PI * 2,
          k = 1 + rugoso * (v + (r() - 0.5) * 0.9);
        return [Math.sin(a) * rx * k, y + (i ? (r() - 0.5) * rugoso * 3 : 0), Math.cos(a) * rz * k];
      }),
    ),
    alto = anillos.at(-1)[2],
    tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i + 1 < P.length; i++)
    for (let j = 0; j < lados; j++) {
      const q = (j + 1) % lados;
      tri(P[i][j], P[i][q], P[i + 1][q]);
      tri(P[i][j], P[i + 1][q], P[i + 1][j]);
    }
  for (let j = 0; j < lados; j++) tri(P.at(-1)[j], P.at(-1)[(j + 1) % lados], [0, alto, 0]);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
