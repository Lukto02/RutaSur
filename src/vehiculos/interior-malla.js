// El armador de lo de adentro del auto (interior.js, tableros.js, manos.js): junta en una sola malla piezas de cantos redondos, tubos, sábanas, tornos y
// placas. Cada vértice lleva, además del color, de qué está hecho (`MAT`), si se prende y su lugar en la lámina de instrumentos (lamina.js).
// Ejes del auto propio: metros, trompa a -z, la derecha +x, el piso en y = 0.
import * as T from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

export const V = (x, y, z) => new T.Vector3(x, y, z),
  suave = (a, b, v) => ((v = Math.min(1, Math.max(0, (v - a) / (b - a)))), v * v * (3 - 2 * v));
/** De qué es cada cosa: lo lee el sombreador (interior-material.js). */
export const MAT = { plastico: 0, satinado: 1, tela: 2, cuerina: 3, metal: 4, goma: 5, alfombra: 6, piel: 7, madera: 8, lamina: 9, ropa: 10, espejo: 11, techo: 12, laca: 13, cuero: 14, digito: 15 };
/** Un color con su material: donde va un color, va esto. Sin material es plástico graneado. */
export const de = (m, c) => c + m * 0x1000000;
const RGB = new T.Color();

export class Malla {
  p = [];
  n = [];
  c = [];
  h = [];
  luz = [];
  m = [];
  uv = [];
  M = new T.Matrix4();
  hueso = 0;
  /** Desde qué vértice es detalle fino: lo que se arma con `fino` en true va al final y de lejos no se dibuja. */
  fino = false;
  finos = [];
  /** color: hexa (con su material, `de`) o función (centro de la cara, normal) → lo mismo. Cada cara con el suyo: las costuras y los vivos quedan netos.
   * rect: [u0, v0, u1, v1] de la lámina, para lo que trae uv de 0 a 1; digito: cuál de los uniforms lo corre. */
  pone(g, color, luz = 0, rect = null, digito = 0) {
    g = g.index ? g.toNonIndexed() : g;
    const P = g.attributes.position,
      N = g.attributes.normal,
      Q = rect && g.attributes.uv,
      v = V(0, 0, 0),
      m = V(0, 0, 0),
      w = V(0, 0, 0),
      R = new T.Matrix3().getNormalMatrix(this.M),
      a = this.h.length;
    for (let i = 0; i < P.count; i += 3) {
      // De a dos triángulos (el cuadrado entero): por separado, el borde entre dos colores salía dentado.
      const q = i - (i % 6),
        e = Math.min(6, P.count - q);
      let k = color;
      if (typeof color === "function") {
        m.set(0, 0, 0);
        w.set(0, 0, 0);
        for (let j = 0; j < e; j++) m.add(v.fromBufferAttribute(P, q + j)), w.add(v.fromBufferAttribute(N, q + j));
        k = color(m.divideScalar(e), w.normalize());
      }
      const mat = Math.floor(k / 0x1000000);
      RGB.setHex(k % 0x1000000);
      for (let j = 0; j < 3; j++) {
        v.fromBufferAttribute(P, i + j).applyMatrix4(this.M);
        this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i + j).applyMatrix3(R).normalize();
        this.n.push(v.x, v.y, v.z);
        this.c.push(RGB.r, RGB.g, RGB.b);
        this.h.push(this.hueso);
        this.luz.push(luz);
        this.m.push(mat + digito * 0.05);
        if (Q) this.uv.push(rect[0] + (rect[2] - rect[0]) * Q.getX(i + j), rect[1] + (rect[3] - rect[1]) * Q.getY(i + j));
        else this.uv.push(0, 0);
      }
    }
    if (this.fino) this.finos.push([a, this.h.length]);
    return this;
  }
  en(x, y, z, rx = 0, ry = 0, rz = 0) {
    this.M.makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z);
    return this;
  }
  /** Un lugar relativo a otro: `base` es la Matrix4 de una pieza y lo demás, en sus ejes. */
  de(base, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    this.en(x, y, z, rx, ry, rz);
    this.M.premultiply(base);
    return this;
  }
  /** Caja de cantos redondos; deforma(v) la termina de moldear antes de sacar las normales. */
  caja(w, h, d, r, color, { n = [2, 2, 2], deforma, luz } = {}) {
    const g = new T.BoxGeometry(w, h, d, ...n.map((k) => k + 2)),
      P = g.attributes.position,
      v = V(0, 0, 0),
      q = V(0, 0, 0),
      m = [w, h, d].map((s) => s / 2);
    r = Math.min(r, 0.49 * Math.min(w, h, d));
    // Las dos filas de afuera quedan en el canto.
    const canto = (x, s, k) => {
      const u = Math.round((x / (2 * s) + 0.5) * (k + 2));
      return u === 0 ? -s : u === k + 2 ? s : -s + r + ((u - 1) / k) * 2 * (s - r);
    };
    for (let i = 0; i < P.count; i++) {
      v.set(canto(P.getX(i), m[0], n[0]), canto(P.getY(i), m[1], n[1]), canto(P.getZ(i), m[2], n[2]));
      q.set(...["x", "y", "z"].map((e, k) => Math.max(r - m[k], Math.min(m[k] - r, v[e]))));
      v.sub(q);
      if (v.lengthSq() > 1e-12) v.setLength(r);
      v.add(q);
      deforma?.(v);
      P.setXYZ(i, v.x, v.y, v.z);
    }
    this.pone(soldada(g), color, luz);
    return this;
  }
  /** Tubo por anillos [x, y, z, rx, rz] (elipses que miran a lo largo del camino). */
  tubo(A, n, color, { tapas = true } = {}) {
    const pos = [],
      idx = [],
      t = V(0, 0, 0),
      u = V(0, 0, 0),
      w = V(0, 0, 0);
    A.forEach(([x, y, z, rx, rz], r) => {
      const a = A[Math.max(0, r - 1)],
        b = A[Math.min(A.length - 1, r + 1)];
      t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      u.set(1, 0, 0).addScaledVector(t, -t.x);
      if (u.lengthSq() < 0.05) u.set(0, 1, 0).addScaledVector(t, -t.y);
      u.normalize();
      w.crossVectors(u, t);
      for (let k = 0; k < n; k++) {
        const g = (k / n) * 2 * Math.PI,
          c = rx * Math.cos(g),
          s = rz * Math.sin(g);
        pos.push(x + u.x * c + w.x * s, y + u.y * c + w.y * s, z + u.z * c + w.z * s);
      }
    });
    for (let r = 0; r + 1 < A.length; r++)
      for (let k = 0; k < n; k++) {
        const a = r * n + k,
          b = r * n + ((k + 1) % n);
        idx.push(a, a + n, b, b, a + n, b + n);
      }
    if (tapas)
      for (const r of [0, A.length - 1]) {
        const c = pos.length / 3;
        pos.push(...A[r].slice(0, 3));
        for (let k = 0; k < n; k++) r ? idx.push(c, r * n + ((k + 1) % n), r * n + k) : idx.push(c, k, (k + 1) % n);
      }
    this.pone(malla(pos, idx), color);
    return this;
  }
  /** Una sábana f(u, v) → [x, y, z], con las dos en 0 a 1. */
  sabana(nu, nv, f, color, luz = 0, rect = null) {
    const pos = [],
      uv = [],
      idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv)), uv.push(i / nu, j / nv);
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    const g = malla(pos, idx);
    if (rect) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    this.pone(g, color, luz, rect);
    return this;
  }
  /** Un torno alrededor de z: perfil [[radio, z]…] de atrás para adelante. */
  torno(P, color, { seg = 24, luz = 0 } = {}) {
    const g = new T.LatheGeometry(P.map(([r, z]) => new T.Vector2(Math.max(r, 1e-5), z)), seg).rotateX(Math.PI / 2);
    this.pone(toCreasedNormals(g, 0.7), color, luz);
    return this;
  }
  /** Una placa de contorno `C` ([[x, y]…], a favor o en contra de las agujas) y grosor `d`, con el canto de adelante (+z) redondeado. panza: cuánto sale el medio. */
  placa(C, d, bisel, color, { panza = 0, seg = 2, huecos = [], fino = 0.03 } = {}) {
    const S = new T.Shape(C.map(([x, y]) => new T.Vector2(x, y)));
    for (const H of huecos) S.holes.push(new T.Path(H.map(([x, y]) => new T.Vector2(x, y))));
    let g = new T.ExtrudeGeometry(S, { depth: Math.max(1e-4, d - bisel), bevelEnabled: bisel > 0, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: seg, curveSegments: 6 });
    if (panza) {
      let R = 0;
      for (const [x, y] of C) R = Math.max(R, Math.hypot(x, y));
      g = parte(g, fino);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + panza * Math.max(0, 1 - (Math.hypot(p.getX(i), p.getY(i)) / R) ** 2));
    }
    this.pone(toCreasedNormals(g, 0.75), color);
    return this;
  }
  /** Un rectángulo de la lámina. */
  cartel(w, h, rect, luz = 0, { color = 0xffffff, mat = MAT.lamina, digito = 0 } = {}) {
    return this.pone(new T.PlaneGeometry(w, h), de(mat, color), luz, rect, digito);
  }
  /** La geometría final, con los vértices iguales juntos (mergeVertices, de a textos, era la mitad del tiempo de armar un interior). Lo fino va al final
   * del índice: `base` es hasta dónde se dibuja de lejos. Es un generador: se reparte en cuadros. */
  *geometria() {
    const n = this.h.length, fino = new Uint8Array(n);
    for (const [a, b] of this.finos) fino.fill(1, a, b);
    const { p, n: N, c, h, luz, m, uv } = this, L = 2 ** Math.ceil(Math.log2(n * 1.6)), tabla = new Int32Array(L).fill(-1), de_ = new Uint32Array(n), I = new Uint32Array(n), quien = [];
    const q = (v) => Math.round(v * 1e4);
    for (let i = 0; i < n; i++) {
      if (i % 5000 === 4999) yield;
      const a = q(p[3 * i]), b = q(p[3 * i + 1]), d = q(p[3 * i + 2]), e = Math.round(N[3 * i] * 500), f = Math.round(N[3 * i + 1] * 500), g = Math.round(N[3 * i + 2] * 500);
      let k = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(d, 83492791) ^ Math.imul(e + 1000 * f, 2654435761) ^ Math.imul(g, 40503) ^ Math.imul(h[i], 97);
      k = (k ^ (k >>> 15)) & (L - 1);
      for (;; k = (k + 1) & (L - 1)) {
        const j = tabla[k];
        if (j < 0) { tabla[k] = i; de_[i] = quien.length; quien.push(i); break; }
        if (q(p[3 * j]) === a && q(p[3 * j + 1]) === b && q(p[3 * j + 2]) === d && Math.round(N[3 * j] * 500) === e && Math.round(N[3 * j + 1] * 500) === f && Math.round(N[3 * j + 2] * 500) === g && h[j] === h[i] && m[j] === m[i] && luz[j] === luz[i] && c[3 * j] === c[3 * i] && c[3 * j + 1] === c[3 * i + 1] && c[3 * j + 2] === c[3 * i + 2] && uv[2 * j] === uv[2 * i] && uv[2 * j + 1] === uv[2 * i + 1]) { de_[i] = de_[j]; break; }
      }
    }
    yield;
    let k = 0;
    for (let i = 0; i < n; i++) if (!fino[i]) I[k++] = de_[i];
    const base = k, V = quien.length;
    for (let i = 0; i < n; i++) if (fino[i]) I[k++] = de_[i];
    const toma = (o, s) => { const out = new Float32Array(s * V); for (let i = 0; i < V; i++) for (let j = 0; j < s; j++) out[s * i + j] = o[s * quien[i] + j]; return new T.BufferAttribute(out, s); },
      // (los huesos, en coma flotante: con enteros sin normalizar Direct3D arma otra versión del sombreador en el primer dibujo, y se clavaba ese cuadro)
      g = new T.BufferGeometry(), hueso = new Float32Array(4 * V), peso = new Float32Array(4 * V), dato = new Float32Array(4 * V);
    for (let i = 0; i < V; i++) (hueso[4 * i] = h[quien[i]]), (peso[4 * i] = 1), (dato[4 * i] = luz[quien[i]]), (dato[4 * i + 1] = m[quien[i]]), (dato[4 * i + 2] = 0.25);
    yield;
    g.setAttribute("position", toma(p, 3));
    yield;
    g.setAttribute("normal", toma(N, 3));
    yield;
    g.setAttribute("color", toma(c, 3));
    g.setAttribute("lam", toma(uv, 2));
    g.setAttribute("dato", new T.BufferAttribute(dato, 4));
    g.setAttribute("skinIndex", new T.BufferAttribute(hueso, 4));
    g.setAttribute("skinWeight", new T.BufferAttribute(peso, 4));
    g.setIndex(new T.BufferAttribute(I, 1));
    return { g, base };
  }
}
function malla(pos, idx) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Normales soldadas por lugar. */
function soldada(g) {
  const P = g.attributes.position,
    s = new Map(),
    I = g.index.array,
    a = V(0, 0, 0),
    b = V(0, 0, 0),
    c = V(0, 0, 0),
    L = Array.from({ length: P.count }, (_, i) => (Math.round(P.getX(i) * 2e4) * 65536 + Math.round(P.getY(i) * 2e4)) * 65536 + Math.round(P.getZ(i) * 2e4));
  for (let t = 0; t < I.length; t += 3) {
    a.fromBufferAttribute(P, I[t]);
    b.fromBufferAttribute(P, I[t + 1]).sub(a);
    c.fromBufferAttribute(P, I[t + 2]).sub(a);
    b.cross(c);
    for (let j = 0; j < 3; j++) {
      const l = L[I[t + j]], q = s.get(l);
      if (q) q.add(b);
      else s.set(l, b.clone());
    }
  }
  for (let i = 0; i < P.count; i++) {
    const q = s.get(L[i]);
    if (q.lengthSq() > 1e-20) c.copy(q).normalize(), g.attributes.normal.setXYZ(i, c.x, c.y, c.z);
  }
  return g;
}
/** Parte los triángulos de más de `l` metros, para poder abombar una cara plana. */
function parte(g, l) {
  g = g.index ? g.toNonIndexed() : g;
  let p = Array.from(g.attributes.position.array);
  for (let v = 0; v < 5; v++) {
    const q = [];
    let hubo = false;
    for (let t = 0; t < p.length; t += 9) {
      const A = [0, 3, 6].map((k) => p.slice(t + k, t + k + 3)),
        L = [0, 1, 2].map((k) => Math.hypot(A[k][0] - A[(k + 1) % 3][0], A[k][1] - A[(k + 1) % 3][1])),
        k = L.indexOf(Math.max(...L));
      if (L[k] < l) { q.push(...p.slice(t, t + 9)); continue; }
      hubo = true;
      const a = A[k], b = A[(k + 1) % 3], c = A[(k + 2) % 3], m = a.map((x, i) => (x + b[i]) / 2);
      q.push(...a, ...m, ...c, ...m, ...b, ...c);
    }
    p = q;
    if (!hubo) break;
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  return out;
}
/** Contorno redondeado: puntos [x, y, radio] unidos con cuartos de curva. */
export function contorno(P, seg = 5) {
  const out = [];
  P.forEach(([x, y, r = 0], i) => {
    const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length],
      la = Math.hypot(a[0] - x, a[1] - y), lb = Math.hypot(b[0] - x, b[1] - y), q = Math.min(r, 0.48 * la, 0.48 * lb);
    if (q < 1e-5) return out.push([x, y]);
    const p0 = [x + ((a[0] - x) * q) / la, y + ((a[1] - y) * q) / la], p1 = [x + ((b[0] - x) * q) / lb, y + ((b[1] - y) * q) / lb];
    for (let k = 0; k <= seg; k++) {
      const t = k / seg, u = 1 - t;
      out.push([u * u * p0[0] + 2 * u * t * x + t * t * p1[0], u * u * p0[1] + 2 * u * t * y + t * t * p1[1]]);
    }
  });
  return out;
}
/** Un rectángulo redondeado con centro en (x, y). */
export const marco4 = (w, h, r, x = 0, y = 0, seg = 4) => contorno([[x - w / 2, y - h / 2, r], [x + w / 2, y - h / 2, r], [x + w / 2, y + h / 2, r], [x - w / 2, y + h / 2, r]], seg);
