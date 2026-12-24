// Piezas que comparten los lugares de la zona: paredes de piedra con cada piedra de su tono (sin textura), techos a dos aguas,
// tubos de grosor variable (patas, cuellos, tirantes) y piedras sueltas. Todo entra en la malla "mate" del Lote.
import * as T from "three";

const C = new T.Color(),
  tonos = new Map();
const lineal = (h) => {
  if (!tonos.has(h)) tonos.set(h, C.set(h).toArray());
  return tonos.get(h);
};
/** Azar con semilla: el lugar sale igual siempre. */
export const azar = (n = 1) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Ejes de una pieza: (u, v, w) → punto del lugar. giro como en el Lote. */
export const marco = (x = 0, z = 0, giro = 0, y = 0) => {
  const a = (giro * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const f = (u, v, w) => [x + u * c - w * s, y + v, z + u * s + w * c];
  return Object.assign(f, { giro });
};
const parte = (l, mat) => {
  if (!l.partes.has(mat)) l.partes.set(mat, { pos: [], nor: [], col: [], foco: [] });
  return l.partes.get(mat);
};
/** Triángulo antihorario visto de afuera. n: normales por vértice (si faltan, plano). f: aclara u oscurece. */
export function tri(l, a, b, c, color, { foco = 0, mat = "mate", f = 1, n } = {}) {
  const p = parte(l, mat),
    k = lineal(color);
  p.pos.push(...a, ...b, ...c);
  if (n) p.nor.push(...n[0], ...n[1], ...n[2]);
  else {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let N = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    const m = Math.hypot(...N);
    if (m < 1e-9) return void p.pos.splice(-9);
    N = N.map((v) => v / m);
    p.nor.push(...N, ...N, ...N);
  }
  for (let i = 0; i < 3; i++) p.col.push(k[0] * f, k[1] * f, k[2] * f), p.foco.push(foco);
}
export function quad(l, a, b, c, d, color, o) {
  tri(l, a, b, c, color, o);
  tri(l, a, c, d, color, o);
}
/** Lado de una pared que mira a -w del marco, hecho de piedras: `ancho(v)` da [u0, u1] a cada altura (los hastiales se angostan). */
export function piedra(l, P, v0, v1, w, ancho, colores, { t = 0.8, fila = t * 0.72, r = azar(7), foco = 0, junta = 0.3, relieve = 0.05 } = {}) {
  const filas = Math.max(1, Math.round((v1 - v0) / fila));
  for (let i = 0; i < filas; i++) {
    const a = v0 + ((v1 - v0) * i) / filas,
      b = v0 + ((v1 - v0) * (i + 1)) / filas,
      [a0, a1] = ancho(a),
      [b0, b1] = ancho(b),
      n = Math.max(1, Math.round((a1 - a0) / t));
    // Los cortes van corridos en cada hilada para que no se lea una grilla.
    let q = 0;
    for (let j = 0; j < n; j++) {
      const s = j === n - 1 ? 1 : (j + 1 + (r() - 0.5) * 2 * junta) / n,
        k = colores[Math.floor(r() * colores.length)],
        d = () => w - r() * relieve;
      quad(l, P(a0 + (a1 - a0) * q, a, d()), P(b0 + (b1 - b0) * q, b, d()), P(b0 + (b1 - b0) * s, b, d()), P(a0 + (a1 - a0) * s, a, d()), k, { foco, f: 0.86 + r() * 0.28 });
      q = s;
    }
  }
}
/** Techo a dos aguas con la cumbrera a lo largo de u: cubre u0..u1 × ±hw, alero en v, cumbrera en v + h. `franjas` de tono. */
export function dosAguas(l, P, u0, u1, hw, v, h, color, { e = 0.28, foco = 0, franjas = 1, borde = color, r = azar(3), w0 = 0 } = {}) {
  for (const s of [-1, 1]) {
    const Q = (u, t, y) => P(u, v + h * (1 - t) + y, w0 + s * hw * t);
    for (let i = 0; i < franjas; i++) {
      const a = i / franjas,
        b = (i + 1) / franjas,
        c = [Q(u0, a, e), Q(u1, a, e), Q(u1, b, e), Q(u0, b, e)];
      s > 0 ? quad(l, c[3], c[2], c[1], c[0], color, { foco, f: 0.9 + r() * 0.2 }) : quad(l, ...c, color, { foco, f: 0.9 + r() * 0.2 });
    }
    // Canto del alero, cantos de las puntas y el lado de abajo.
    const ab = [Q(u0, 1, 0), Q(u1, 1, 0), Q(u1, 1, e), Q(u0, 1, e)];
    s > 0 ? quad(l, ...ab.map((_, i) => ab[i]), borde, { foco }) : quad(l, ab[3], ab[2], ab[1], ab[0], borde, { foco });
    for (const [u, k] of [[u0, -1], [u1, 1]]) {
      const c = [Q(u, 0, -e * 0.4), Q(u, 1, -e * 0.4), Q(u, 1, e), Q(u, 0, e)];
      k * s > 0 ? quad(l, c[3], c[2], c[1], c[0], borde, { foco }) : quad(l, ...c, borde, { foco });
    }
    const d = [Q(u0, 0, 0), Q(u1, 0, 0), Q(u1, 1, 0), Q(u0, 1, 0)];
    s > 0 ? quad(l, ...d, borde, { foco, f: 0.7 }) : quad(l, d[3], d[2], d[1], d[0], borde, { foco, f: 0.7 });
  }
}
/** Tubo que pasa por [x, y, z, rx, ry?]: rx a los costados, ry hacia `fuera` (arriba; en los tubos parados, darle otra). Normales
 *  suaves y puntas cerradas. tono(anillo, lado, cara) → [color, brillo]; lado: 1 arriba, -1 abajo. */
export function tubo(l, puntos, color, { lados = 8, foco = 0, tono, fuera = [0, 1, 0] } = {}) {
  const n = puntos.length,
    an = [];
  const F = new T.Vector3(),
    S = new T.Vector3(),
    U = new T.Vector3(),
    O = new T.Vector3(...fuera),
    X = new T.Vector3(1, 0, 0.01);
  for (let i = 0; i < n; i++) {
    const a = puntos[Math.max(0, i - 1)],
      b = puntos[Math.min(n - 1, i + 1)],
      [x, y, z, rx, ry = rx] = puntos[i];
    F.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    S.crossVectors(F, O);
    if (S.lengthSq() < 0.02) S.crossVectors(F, X);
    S.normalize();
    U.crossVectors(S, F);
    const v = [];
    for (let j = 0; j <= lados; j++) {
      const t = (j / lados) * Math.PI * 2,
        c = Math.cos(t),
        s = Math.sin(t),
        N = new T.Vector3().addScaledVector(S, c / Math.max(rx, 1e-3)).addScaledVector(U, s / Math.max(ry, 1e-3)).normalize();
      v.push({ p: [x + S.x * c * rx + U.x * s * ry, y + S.y * c * rx + U.y * s * ry, z + S.z * c * rx + U.z * s * ry], n: N.toArray(), s });
    }
    v.c = [x, y, z];
    v.f = F.toArray();
    an.push(v);
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < lados; j++) {
      const a = an[i][j],
        b = an[i][j + 1],
        c = an[i + 1][j + 1],
        d = an[i + 1][j],
        [k, f] = tono ? tono(i, (a.s + b.s) / 2, j) : [color, 1];
      tri(l, a.p, c.p, b.p, k, { foco, f, n: [a.n, c.n, b.n] });
      tri(l, a.p, d.p, c.p, k, { foco, f, n: [a.n, d.n, c.n] });
    }
  for (let j = 0; j < lados; j++) {
    tri(l, an[0].c, an[0][j].p, an[0][j + 1].p, color, { foco });
    tri(l, an[n - 1].c, an[n - 1][j + 1].p, an[n - 1][j].p, color, { foco });
  }
}
/** Tirante o caño derecho entre dos puntos: prisma de pocos lados. */
export const cana = (l, a, b, r, color, { lados = 4, ...o } = {}) => tubo(l, [[...a, r], [...b, r]], color, { lados, ...o });
/** Piedra suelta: un icosaedro deformado (20 triángulos). */
export function roca(l, x, y, z, w, h, d, color, { r = azar(5), giro = 0, foco = 0 } = {}) {
  const g = new T.IcosahedronGeometry(0.5, 0),
    p = g.attributes.position,
    k = new Map();
  for (let i = 0; i < p.count; i++) {
    const id = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join();
    if (!k.has(id)) k.set(id, [0.85 + r() * 0.4, 0.85 + r() * 0.4, 0.85 + r() * 0.4]);
    const m = k.get(id);
    p.setXYZ(i, p.getX(i) * w * m[0], p.getY(i) * h * m[1], p.getZ(i) * d * m[2]);
  }
  g.computeVertexNormals();
  l.malla(g, color, { x, y, z, giro, foco });
}
/** Recuadro de madera con vidrio (ventana) sobre una pared que mira a -w. */
export function ventana(l, P, u, v, w, a, h, madera, { postigos = 0, vidrio = 0x1c2730, luz = true, e = 0.1 } = {}) {
  const c = (u0, u1, v0, v1, d, color, o) => quad(l, P(u0, v0, d), P(u0, v1, d), P(u1, v1, d), P(u1, v0, d), color, o);
  c(u - a / 2 - 0.12, u + a / 2 + 0.12, v - 0.12, v + h + 0.12, w - e, madera);
  c(u - a / 2, u + a / 2, v, v + h, w - e - 0.03, vidrio, luz ? { mat: "vidrio", foco: 0.4 } : undefined);
  c(u - 0.04, u + 0.04, v, v + h, w - e - 0.06, madera);
  if (postigos) for (const s of [-1, 1]) c(u + s * (a / 2 + 0.12 + postigos / 2) - postigos / 2, u + s * (a / 2 + 0.12 + postigos / 2) + postigos / 2, v - 0.05, v + h + 0.05, w - e - 0.03, madera, { f: 0.85 });
}
/** Letras de bulto con trazos rectos, centradas en u = 0, para leer mirando hacia +w. */
const TRAZOS = {
  A: "07 18 13 78 46", B: "02 28 86 60 35 57", C: "20 06 68", D: "01 15 57 76 60", E: "20 06 68 34", F: "20 06 34", H: "06 28 35", I: "17", L: "06 68", M: "60 04 42 28", N: "60 08 82", O: "02 28 86 60",
  R: "60 02 25 53 48", S: "20 03 35 58 86", T: "02 17", U: "06 68 82", W: "06 64 48 82", P: "60 02 25 53", G: "20 06 68 85 54", Z: "02 26 68", V: "07 72", Y: "04 24 47",
};
export function letras(l, P, texto, { v = 0, h = 1.6, a = h * 0.62, e = h * 0.2, w = 0, fondo = 0.3, sep = h * 0.24, color = 0xf4f4f0, foco = 0.6 } = {}) {
  const paso = a + sep,
    n = texto.length;
  // Mirando hacia +w, la derecha es -u.
  [...texto].forEach((c, i) => {
    if (c === " ") return;
    const u0 = ((n - 1) / 2 - i) * paso,
      q = (k) => [u0 - ((k % 3) - 1) * (a / 2 - e / 2), v + h - e / 2 - Math.floor(k / 3) * ((h - e) / 2)];
    const trazos = c === "A" ? "61 18 35" : TRAZOS[c];
    for (const t of trazos.split(" ")) {
      const A = q(+t[0]),
        B = q(+t[1]),
        dx = B[0] - A[0],
        dy = B[1] - A[1],
        m = Math.hypot(dx, dy),
        x = (dx / m) * (e / 2),
        y = (dy / m) * (e / 2),
        // Cuatro esquinas del trazo, antihorarias vistas desde -w.
        E = [[A[0] - x - y, A[1] - y + x], [A[0] - x + y, A[1] - y - x], [B[0] + x + y, B[1] + y - x], [B[0] + x - y, B[1] + y + x]].reverse(),
        f = E.map(([s, r]) => P(s, r, w)),
        g = E.map(([s, r]) => P(s, r, w + fondo));
      quad(l, ...f, color, { foco });
      quad(l, g[3], g[2], g[1], g[0], color, { foco });
      for (let k = 0; k < 4; k++) quad(l, g[k], g[(k + 1) % 4], f[(k + 1) % 4], f[k], color, { foco, f: 0.7 });
    }
  });
}
/** Ventana o vano en ojiva sobre una pared que mira a -w: marco de piedra clara y vidrio. */
export function ojiva(l, P, u, v, w, a, h, piedraClara, { vidrio = 0x26323c, luz = true, e = 0.12, foco = 0 } = {}) {
  const forma = (m) => {
      const s = a / 2 + m,
        b = v - m,
        q = v + h - a * 0.85,
        t = v + h + m;
      return [[-s, b], [-s, q], [-s * 0.86, q + (t - q) * 0.4], [-s * 0.5, q + (t - q) * 0.77], [0, t], [s * 0.5, q + (t - q) * 0.77], [s * 0.86, q + (t - q) * 0.4], [s, q], [s, b]];
    },
    llena = (F, d, color, o) => {
      for (let i = 1; i < F.length - 1; i++) tri(l, P(u + F[0][0], F[0][1], d), P(u + F[i][0], F[i][1], d), P(u + F[i + 1][0], F[i + 1][1], d), color, o);
    };
  llena(forma(0.22), w - e, piedraClara, { foco });
  llena(forma(0), w - e - 0.04, vidrio, luz ? { mat: "vidrio", foco: 0.35 } : undefined);
}
/** Cuerpo de edificio con techo a dos aguas: u0..u1 × w0..w1, alero en h y cumbrera en cum; `eje` de la cumbrera ("u" o "w": hastial al
 *  frente). Piedra hasta hp y de ahí para arriba tablas (o revoque, con `liso`). det: false para el de lejos (caras lisas). */
export function cuerpo(l, P, { u0, u1, w0 = 0, w1, h, cum, eje = "u", hp = h, alero = 0.7, piedras, madera, liso = null, techo, det = true, t = 0.9, tabla = 0.3, r = azar(9), foco = 0.5, franjas = 6, lados = "fail", borde = madera ?? techo, y0 = 0, zocalo = 1.5 }) {
  const lado = {
    f: [(a, v, d) => P(a, v, w0 + d), u0, u1, eje === "w"],
    a: [(a, v, d) => P(u0 + u1 - a, v, w1 - d), u0, u1, eje === "w"],
    i: [(a, v, d) => P(u0 + d, v, w0 + w1 - a), w0, w1, eje === "u"],
    l: [(a, v, d) => P(u1 - d, v, a), w0, w1, eje === "u"],
  };
  for (const k of lados) {
    const [Q, a, b, hastial] = lado[k],
      m = (a + b) / 2,
      ancho = (v) => (v <= h ? [a, b] : [a + ((m - a) * (v - h)) / (cum - h), b - ((b - m) * (v - h)) / (cum - h)]);
    const tramo = (v0, v1, mat) => {
      if (v1 - v0 < 0.05) return;
      const [p0, p1] = ancho(v0),
        [q0, q1] = ancho(v1);
      if (!det || (mat !== piedras && liso)) quad(l, Q(p0, v0, 0), Q(q0, v1, 0), Q(q1, v1, 0), Q(p1, v0, 0), mat === piedras ? piedras[0] : (liso ?? madera), { foco });
      else if (mat === piedras) piedra(l, Q, v0, v1, 0, ancho, piedras, { t, r, foco });
      else piedra(l, Q, v0, v1, 0, ancho, [madera], { t: 99, fila: tabla, r, foco, relieve: 0.02 });
    };
    // Zócalo enterrado: el terreno no queda perfectamente plano en el borde del lote.
    if (det && !y0) quad(l, Q(a, -zocalo, 0), Q(a, 0, 0), Q(b, 0, 0), Q(b, -zocalo, 0), piedras[3 % piedras.length]);
    tramo(y0, Math.min(hp, h), piedras);
    if (hp < h) tramo(hp, h, "arriba");
    if (hastial) hp > h ? tramo(h, cum - 0.02, piedras) : tramo(h, cum - 0.02, "arriba");
  }
  const semi = (eje === "u" ? w1 - w0 : u1 - u0) / 2,
    baja = ((cum - h) / semi) * alero,
    o = { franjas: det ? franjas : 1, borde, r, foco: foco * 0.4 };
  if (eje === "u") dosAguas(l, P, u0 - alero, u1 + alero, semi + alero, h - baja, cum - h + baja, techo, { ...o, w0: (w0 + w1) / 2 });
  else dosAguas(l, (a, v, d) => P((u0 + u1) / 2 - d, v, a), w0 - alero, w1 + alero, semi + alero, h - baja, cum - h + baja, techo, o);
}
/** Paño con un arco de medio punto pasante de a a b, arranque en v = y1: el frente, el fondo y la bóveda. arriba(u): borde de arriba. */
export function arcada(l, P, u0, u1, prof, a, b, y1, arriba, colores, { det = true, t = 0.8, r = azar(13), foco = 0.5 } = {}) {
  const n = det ? 14 : 6,
    m = (a + b) / 2,
    R = (b - a) / 2,
    arco = (i) => [m - R * Math.cos((i / n) * Math.PI), y1 + R * Math.sin((i / n) * Math.PI)],
    color = () => (det ? colores[Math.floor(r() * colores.length)] : colores[0]),
    luz = () => (det ? 0.88 + r() * 0.24 : 1);
  for (const Q of [P, (u, v, w) => P(u0 + u1 - u, v, prof - w)]) {
    const cara = (s0, s1, inf0, inf1) => {
      const s = [arriba(s0), arriba(s1)],
        k = det ? Math.max(1, Math.round((Math.max(...s) - Math.min(inf0, inf1)) / (t * 0.75))) : 1,
        y = (i, q, z) => z + ((s[q] - z) * i) / k;
      for (let i = 0; i < k; i++) quad(l, Q(s0, y(i, 0, inf0), 0), Q(s0, y(i + 1, 0, inf0), 0), Q(s1, y(i + 1, 1, inf1), 0), Q(s1, y(i, 1, inf1), 0), color(), { foco, f: luz() });
    };
    // El fondo es la misma pared vista del otro lado: el arco va espejado.
    const [A, B] = Q === P ? [a, b] : [u0 + u1 - b, u0 + u1 - a],
      M = (A + B) / 2 - m;
    for (const [p, q] of [[u0, A], [B, u1]]) {
      const c = det ? Math.max(1, Math.round((q - p) / t)) : 2;
      for (let i = 0; i < c; i++) cara(p + ((q - p) * i) / c, p + ((q - p) * (i + 1)) / c, 0, 0);
    }
    for (let i = 0; i < n; i++) {
      const [s0, y0] = arco(i),
        [s1, yb] = arco(i + 1);
      cara(s0 + M, s1 + M, y0, yb);
    }
  }
  const o = { f: 0.75, foco: foco * 0.6 };
  for (let i = 0; i < n; i++) {
    const [s0, y0] = arco(i),
      [s1, yb] = arco(i + 1);
    quad(l, P(s0, y0, 0), P(s1, yb, 0), P(s1, yb, prof), P(s0, y0, prof), color(), o);
  }
  quad(l, P(a, 0, 0), P(a, y1, 0), P(a, y1, prof), P(a, 0, prof), colores[1], o);
  quad(l, P(b, 0, prof), P(b, y1, prof), P(b, y1, 0), P(b, 0, 0), colores[1], o);
}
