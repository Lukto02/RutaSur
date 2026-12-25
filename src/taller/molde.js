// Las medidas de un auto, sacadas de su chapa, para que una pieza agregada (piezas.js) calce en cualquiera: hasta dónde llega de frente, de atrás, de
// costado y de arriba en cada centímetro. Y el armador de mallas con los mismos atributos que los modelos (models.js).
// Todo en los ejes del auto propio: metros, trompa a -z, la derecha +x, el piso en y = 0.
import * as T from "three";
import { toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";

const CELDA = 0.01;
/** Una vista de la chapa: en cada celda de (u, v), lo que más sale para el lado `s` del eje `iw`. NaN donde no hay nada. */
function vista(p, saltea, iu, iv, iw, s, u0, u1, v0, v1) {
  const N = Math.ceil((u1 - u0) / CELDA),
    M = Math.ceil((v1 - v0) / CELDA),
    out = new Float32Array(N * M).fill(NaN);
  for (let i = 0; i < p.length; i += 9) {
    if (saltea(i / 3)) continue;
    const a = (p[i + iu] - u0) / CELDA - 0.5, b = (p[i + 3 + iu] - u0) / CELDA - 0.5, c = (p[i + 6 + iu] - u0) / CELDA - 0.5,
      d = (p[i + iv] - v0) / CELDA - 0.5, e = (p[i + 3 + iv] - v0) / CELDA - 0.5, f = (p[i + 6 + iv] - v0) / CELDA - 0.5;
    const x0 = Math.max(0, Math.ceil(Math.min(a, b, c))), x1 = Math.min(N - 1, Math.floor(Math.max(a, b, c))),
      y0 = Math.max(0, Math.ceil(Math.min(d, e, f))), y1 = Math.min(M - 1, Math.floor(Math.max(d, e, f)));
    if (x0 > x1 || y0 > y1) continue;
    const D = (b - a) * (f - d) - (e - d) * (c - a);
    if (Math.abs(D) < 1e-9) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const k = ((x - a) * (f - d) - (y - d) * (c - a)) / D,
          l = ((b - a) * (y - d) - (e - d) * (x - a)) / D;
        if (k < -1e-6 || l < -1e-6 || k + l > 1.000001) continue;
        const w = p[i + iw] + k * (p[i + 3 + iw] - p[i + iw]) + l * (p[i + 6 + iw] - p[i + iw]),
          o = y * N + x;
        if (!(out[o] * s >= w * s)) out[o] = w;
      }
  }
  return { N, M, u0, v0, d: out, en: (u, v) => (u < u0 || v < v0 || u >= u1 || v >= v1 ? NaN : out[Math.min(M - 1, Math.floor((v - v0) / CELDA)) * N + Math.min(N - 1, Math.floor((u - u0) / CELDA))]) };
}
export const mediana = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : NaN);
export const entre = (x, a, b) => Math.min(b, Math.max(a, x));
export const paso = (a, b, x) => ((x = entre((x - a) / (b - a), 0, 1)), x * x * (3 - 2 * x));
/** Suaviza una lista y tapa los huecos (NaN). */
export function alisa(l, vueltas = 2) {
  let q = l.slice();
  for (let i = 0; i < q.length; i++)
    if (Number.isNaN(q[i])) {
      let a = i - 1, b = i + 1;
      while (b < l.length && Number.isNaN(l[b])) b++;
      q[i] = a >= 0 ? (b < l.length ? q[a] + (l[b] - q[a]) / (b - a) : q[a]) : (l[b] ?? 0);
    }
  for (let k = 0; k < vueltas; k++) q = q.map((v, i) => (i && i < q.length - 1 ? (q[i - 1] + 2 * v + q[i + 1]) / 4 : v));
  return q;
}

export class Molde {
  /** g: la chapa sana (car.js); ruedas: [{ x, y, z, r }] en los ejes del auto. */
  constructor(g, ruedas) {
    const p = (this.p = g.attributes.position.array),
      rm = g.attributes.rm.array;
    this.ruedas = ruedas;
    const d = ruedas.find((w) => w.z < 0 && w.x > 0) || ruedas[0],
      t = ruedas.find((w) => w.z > 0 && w.x > 0) || ruedas[1];
    (this.eje0 = d), (this.eje1 = t);
    let z0 = 9, z1 = -9, alto = 0;
    for (let i = 0; i < p.length; i += 3) (z0 = Math.min(z0, p[i + 2])), (z1 = Math.max(z1, p[i + 2])), (alto = Math.max(alto, p[i + 1]));
    Object.assign(this, { z0, z1, tope: alto });
    // Las patentes, las antenas y los limpiaparabrisas no son forma. La patente (aspereza 0,46) se mide aparte.
    const chapa = Math.fround(0.46);
    this.patentes = [];
    const de = { [-1]: [9, -9, 9, -9, 0], 1: [9, -9, 9, -9, 0] };
    for (let i = 0; i < p.length / 3; i++)
      if (rm[2 * i] === chapa) {
        const q = de[p[3 * i + 2] < 0 ? -1 : 1];
        (q[0] = Math.min(q[0], p[3 * i])), (q[1] = Math.max(q[1], p[3 * i])), (q[2] = Math.min(q[2], p[3 * i + 1])), (q[3] = Math.max(q[3], p[3 * i + 1])), (q[4] = p[3 * i + 2]);
      }
    for (const s of [-1, 1]) if (de[s][4]) this.patentes.push({ s, x: (de[s][0] + de[s][1]) / 2, y: (de[s][2] + de[s][3]) / 2, w: de[s][1] - de[s][0], h: de[s][3] - de[s][2], z: de[s][4] });
    this.saltea = (v) => rm[2 * v] === chapa;
    this.vistas = {};
  }
  v(cual) {
    return (this.vistas[cual] ||= {
      frente: () => vista(this.p, this.saltea, 0, 1, 2, -1, -1.2, 1.2, 0, 2.2),
      cola: () => vista(this.p, this.saltea, 0, 1, 2, 1, -1.2, 1.2, 0, 2.2),
      der: () => vista(this.p, this.saltea, 2, 1, 0, 1, -2.7, 2.7, 0, 2.2),
      izq: () => vista(this.p, this.saltea, 2, 1, 0, -1, -2.7, 2.7, 0, 2.2),
      arriba: () => vista(this.p, this.saltea, 0, 2, 1, 1, -1.2, 1.2, -2.7, 2.7),
      abajo: () => vista(this.p, this.saltea, 0, 2, 1, -1, -1.2, 1.2, -2.7, 2.7),
    }[cual]());
  }
  /** El |x| de la chapa en (z, y): el que más sale de los dos lados. */
  lado(z, y) {
    const a = this.v("der").en(z, y), b = -this.v("izq").en(z, y);
    return Number.isNaN(a) ? b : Number.isNaN(b) ? a : Math.max(a, b);
  }
  /** Alto de la chapa en (x, z), sin antenas: la mediana de lo de alrededor. */
  arriba(x, z, r = 0.02) {
    const V = this.v("arriba"), l = [];
    for (let a = -r; a <= r + 1e-6; a += r / 2) for (let b = -r; b <= r + 1e-6; b += r / 2) { const q = V.en(x + a, z + b); if (!Number.isNaN(q)) l.push(q); }
    return mediana(l);
  }
  /** Lo más alto de la chapa a menos de r de (x, z): en un canto que cae a pique la mediana de `arriba` salta de un lado al otro. */
  cresta(x, z, r = 0.02) {
    const V = this.v("arriba");
    let y = NaN;
    for (let a = -r; a <= r + 1e-6; a += r / 2) for (let b = -r; b <= r + 1e-6; b += r / 2) { const q = V.en(x + a, z + b); if (!(q <= y) && !Number.isNaN(q)) y = q; }
    return y;
  }
  /** Alto de la panza en (x, z): la mediana de lo de alrededor. */
  panza(x, z, r = 0.04) {
    const V = this.v("abajo"), l = [];
    for (let a = -r; a <= r + 1e-6; a += r / 2) for (let b = -r; b <= r + 1e-6; b += r / 2) { const q = V.en(x + a, z + b); if (!Number.isNaN(q)) l.push(q); }
    return mediana(l);
  }
  /**
   * El borde de abajo de la trompa (s = -1) o de la cola (1) visto de arriba: puntos { x, z, y (hasta dónde baja la chapa ahí), nx, nz (para
   * afuera) } de un extremo al otro, parejos cada `cada` m. hondo: cuánto se busca hacia adentro del borde.
   */
  borde(s, { cada = 0.05, atras = 0.62 } = {}) {
    const clave = "borde" + s + cada + atras;
    if (this.vistas[clave]) return this.vistas[clave];
    const F = this.v(s < 0 ? "frente" : "cola"),
      eje = s < 0 ? this.eje0 : this.eje1,
      punta = s < 0 ? this.z0 : this.z1,
      N = 60,
      top = this.piso(s) + 0.1,
      zc = punta - s * atras,
      Q = Array.from({ length: N + 1 }, () => []),
      MAXA = 1.62;
    const pone = (x, y, z) => {
      const a = Math.atan2(Math.abs(x), (z - zc) * s), k = Math.round((a / MAXA) * N);
      if (k < 0 || k > N) return;
      const r = Math.hypot(x, z - zc);
      Q[k].push([r, y]);
    };
    for (let x = -1; x <= 1; x += CELDA) for (let y = 0.05; y < 0.75; y += CELDA) { const z = F.en(x + 0.005, y + 0.005); if (z * s > zc * s) pone(x, y, z); }
    // De costado hasta el pasarruedas.
    const tapa = Math.abs(eje.z) + eje.r + 0.045;
    for (let z = Math.abs(zc); z < Math.abs(punta); z += CELDA) if (z > tapa) for (let y = 0.05; y < 0.75; y += CELDA) { const x = this.lado(s * z, y + 0.005); if (x > 0.4) pone(x, y, s * z); }
    // La chapa de más afuera que esté cerca del piso. Con el paragolpes un escalón más adelante que lo de abajo, según el alto que se mire agarra
    // uno en el medio y el otro a los costados (Renault 9, Fuego): se baja hasta que sea uno solo.
    const contorno = (y1) => Q.map((l) => { let r = NaN; for (const q of l) if (q[1] < y1 && !(r >= q[0])) r = q[0]; return r; }),
      salto = (R) => { let m = 0; for (let k = 1; k < 24; k++) if (R[k] && R[k - 1]) m = Math.max(m, Math.abs(R[k] - R[k - 1])); return m; },
      hay = (R) => R.filter((q) => q > 0).length;
    let R = contorno(top);
    if (salto(R) > 0.06) for (const baja of [0.03, 0.05, 0.065]) { const C = contorno(top - baja); if (salto(C) < 0.03 && hay(C) > hay(R) - 4) { R = C; break; } }
    let fin = N;
    while (fin > 8 && Number.isNaN(R[fin])) fin--;
    const r = alisa(R.slice(0, fin + 1), 3),
      bajo = alisa(Q.slice(0, fin + 1).map((l, k) => { const c = l.filter((q) => q[0] > r[k] - 0.07).map((q) => q[1]); return c.length ? Math.min(...c) : NaN; }), 4),
      medio = r.map((q, k) => ({ x: q * Math.sin((k / N) * MAXA), z: zc + s * q * Math.cos((k / N) * MAXA), y: bajo[k] })).filter((q) => s * q.z > tapa || q.x < 0.5);
    // Donde el costado se vuelve a meter ya es el pasarruedas.
    let ancho = 0;
    for (let i = 0; i < medio.length; i++) {
      if (medio[i].x > ancho) ancho = medio[i].x;
      else if (medio[i].x < ancho - 0.02) { medio.length = i; break; }
    }
    const todo = [...medio.slice(1).reverse().map((q) => ({ ...q, x: -q.x })), ...medio];
    // Parejo a lo largo.
    const L = [0];
    for (let i = 1; i < todo.length; i++) L.push(L[i - 1] + Math.hypot(todo[i].x - todo[i - 1].x, todo[i].z - todo[i - 1].z));
    const n = Math.max(6, Math.round(L.at(-1) / cada)),
      out = [];
    for (let i = 0, k = 0; i <= n; i++) {
      const q = (L.at(-1) * i) / n;
      while (k < L.length - 2 && L[k + 1] < q) k++;
      const f = entre((q - L[k]) / (L[k + 1] - L[k] || 1), 0, 1), a = todo[k], b = todo[k + 1];
      out.push({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f });
    }
    out.forEach((q, i) => {
      const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      let nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      if (nx * q.x + nz * (q.z - zc) < 0) (nx = -nx), (nz = -nz);
      (q.nx = nx), (q.nz = nz), (q.t = i / (out.length - 1));
    });
    return (this.vistas[clave] = out);
  }
  /** Hasta dónde baja la chapa en la punta (s), por el medio. */
  piso(s) {
    const F = this.v(s < 0 ? "frente" : "cola"), l = [], punta = s < 0 ? this.z0 : this.z1;
    for (let x = -0.55; x <= 0.55; x += 0.02) for (let y = 0.05; y < 0.8; y += CELDA) { const z = F.en(x, y + 0.005); if (Math.abs(z - punta) < 0.3) { l.push(y); break; } }
    return mediana(l);
  }
  /** El zócalo: { z, x, y } cada `cada` m entre los pasarruedas; y, hasta dónde baja. */
  zocalo(cada = 0.05) {
    const a = this.eje0.z + this.eje0.r + 0.06, b = this.eje1.z - this.eje1.r - 0.06, n = Math.round((b - a) / cada), X = [], Y = [];
    for (let i = 0; i <= n; i++) {
      const z = a + ((b - a) * i) / n;
      let y0 = NaN;
      for (let y = 0.08; y < 0.7; y += CELDA) if (this.lado(z, y + 0.005) > 0.55) { y0 = y; break; }
      Y.push(y0);
      const l = [];
      for (let y = y0; y < y0 + 0.09; y += CELDA) { const x = this.lado(z, y + 0.005); if (x > 0.5) l.push(x); }
      X.push(l.length ? Math.max(...l) : NaN);
    }
    const x = alisa(X, 3), y = alisa(Y, 3);
    // Cerca de las ruedas el borde del pasarruedas engaña: ahí sigue como venía.
    const yM = mediana(y.slice()), xM = mediana(x.slice());
    return x.map((q, i) => ({ z: a + ((b - a) * i) / n, x: entre(q, xM - 0.012, xM + 0.02), y: entre(y[i], yM - 0.02, yM + 0.02), t: i / n }));
  }
  /**
   * Los bordes de atrás: `techo` (donde termina el techo) y `baul` (donde termina el baúl o la caja; null si el portón cae derecho del techo).
   * Cada uno, { z, y, medio } en el medio; el resto se lee con `filo`.
   */
  bordes() {
    if (this._bordes) return this._bordes;
    const y = (z) => { const l = [-0.3, -0.15, 0.15, 0.3].map((x) => this.arriba(x, z)).filter((q) => !Number.isNaN(q)); return mediana(l); },
      P = [];
    for (let z = this.z1; z > -0.4; z -= 0.02) P.push([z, y(z)]);
    const alto = Math.max(...P.filter((q) => q[0] < 0.6 && q[0] > -0.2 && q[1]).map((q) => q[1])),
      t = P.find((q) => q[1] > alto - 0.13),
      // El baúl: un tramo casi a nivel detrás de la luneta, bien abajo del techo.
      largo = P.filter((q) => q[0] > t[0] + 0.25 && q[1] < alto - 0.25 && q[1] > 0.42 * alto),
      alturas = largo.map((q) => q[1]),
      yB = mediana(alturas.slice()),
      plano = largo.filter((q) => Math.abs(q[1] - yB) < 0.07);
    let baul = null;
    if (plano.length * 0.02 > 0.22) { const q = plano.reduce((m, r) => (r[0] > m[0] ? r : m)); baul = { z: q[0], y: q[1], desde: Math.min(...plano.map((r) => r[0])) }; }
    // Una caja: el portón de atrás, bien más alto que el piso.
    if (!baul || baul.y < 0.52 * alto) {
      baul = null;
      const V = this.v("arriba");
      let yP = 0;
      for (let z = this.z1; z > this.z1 - 0.25; z -= CELDA) for (const x of [-0.3, 0, 0.3]) yP = Math.max(yP, V.en(x, z) || 0);
      if (largo.length * 0.02 > 0.8 && yP > yB + 0.1) {
        let z = this.z1;
        while (z > this.z1 - 0.3 && !(V.en(0.3, z) > yP - 0.03)) z -= CELDA;
        baul = { z, y: yP, desde: z - 0.05, caja: true };
      }
    }
    const z = this.sube(0.15, t[0]), h = y(z);
    return (this._bordes = { techo: { z, y: Number.isNaN(h) ? t[1] : h, alto }, baul, perfil: P });
  }
  /** Si en `z` la chapa ya cae como una luneta (más de 33 grados), el z donde empezó a caer: el filo del techo de un hatch, y no el vidrio. */
  sube(x, z) {
    const y = (d) => Math.max(...[x, -x].map((q) => this.arriba(q, z - d, 0.01)).filter((q) => !Number.isNaN(q)), -9), z0 = z;
    while (z > z0 - 0.45 && y(0.04) - y(0) > 0.026) z -= CELDA;
    return z;
  }
  /** El filo de atrás de un borde: para cada x, el último z donde la chapa sigue a esa altura, y su alto. */
  filo(b, ancho, cada = 0.04) {
    const n = 2 * Math.round(ancho / cada), Z = [], Y = [];
    for (let i = 0; i <= n / 2; i++) {
      const x = (ancho * i) / (n / 2);
      let zz = NaN, yy = NaN;
      for (let z = b.z + 0.12; z > b.z - 0.45; z -= CELDA) {
        const l = [this.arriba(x, z, 0.01), this.arriba(-x, z, 0.01)].filter((q) => !Number.isNaN(q)), q = l.length ? Math.max(...l) : NaN;
        // Y sin escalones: en una cola con las ópticas envolventes (la Fuego) la punta caía de golpe hasta la óptica.
        if (q > b.y - 0.045 - 0.16 * (x / ancho) ** 2 && q < b.y + 0.06 && !(q < Y[i - 1] - 0.035)) { (zz = z), (yy = q); break; }
      }
      if (b.alto && !Number.isNaN(zz)) { zz = this.sube(x, zz); const q = [x, -x].map((s) => this.arriba(s, zz, 0.01)).filter((s) => !Number.isNaN(s)); if (q.length) yy = Math.max(...q); }
      Z.push(zz), Y.push(yy);
    }
    // Un borde que ondula (las ópticas envolventes de la Fuego) lleva la parábola que mejor le va: un alerón no copia el escalón de cada óptica.
    const liso = (A) => {
      const X = A.map((_, i) => (i / (n / 2)) ** 2), ok = A.map((_, i) => i).filter((i) => !Number.isNaN(A[i])), M = (f) => ok.reduce((s, i) => s + f(i), 0) / ok.length;
      if (ok.length < 6) return A;
      const mx = M((i) => X[i]), ma = M((i) => A[i]), k = M((i) => (X[i] - mx) * (A[i] - ma)) / M((i) => (X[i] - mx) ** 2), q = X.map((x) => ma + k * (x - mx));
      return Math.max(...ok.map((i) => Math.abs(A[i] - q[i]))) > 0.02 ? q.map((v, i) => (Number.isNaN(A[i]) ? v : Math.min(A[i] + 0.05, Math.max(A[i] - 0.05, v)))) : A;
    };
    const z = alisa(liso(Z), 3), y = alisa(liso(Y), 3), m = z.map((q, i) => ({ x: (ancho * i) / (n / 2), z: q, y: y[i] }));
    return [...m.slice(1).reverse().map((q) => ({ ...q, x: -q.x })), ...m].map((q, i, a) => ({ ...q, t: i / (a.length - 1) }));
  }
}

// ---------- Mallas ----------
/** Terminaciones: color lineal, aspereza, metal y si lleva el color de la chapa (tint). */
export const TERM = {
  chapa: { c: [1, 1, 1], r: 0.3, m: 0.35, tint: 1 },
  negro: { c: [0.015, 0.015, 0.017], r: 0.6, m: 0 },
  mate: { c: [0.024, 0.024, 0.026], r: 0.72, m: 0 },
  hondo: { c: [0.006, 0.006, 0.006], r: 0.9, m: 0 },
  cromo: { c: [0.6, 0.61, 0.62], r: 0.14, m: 0.95 },
  acero: { c: [0.34, 0.345, 0.35], r: 0.34, m: 0.75 },
  goma: { c: [0.0085, 0.0091, 0.0103], r: 0.92, m: 0 },
  // El vidrio de un faro agregado: faro -0,5 lo distingue de las ópticas del modelo (pintura.js lo prende).
  auxiliar: { c: [0.42, 0.43, 0.44], r: 0.12, m: 0.7, faro: -0.5 },
};
export class Malla {
  constructor(uvBlanca = [0.5, 0.5]) {
    this.uv = uvBlanca;
    this.partes = [];
  }
  /** Triángulos sueltos (lista plana de números). cerrada: se da vuelta sola si quedó al revés. pliegue: desde qué ángulo es un canto. */
  pone(tris, term, { cerrada = true, pliegue = 0.6, uvs = null } = {}) {
    if (!tris.length) return this;
    let p = Float32Array.from(tris);
    if (cerrada) {
      let v = 0;
      for (let i = 0; i < p.length; i += 9) v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
      if (v < 0) for (let i = 0; i < p.length; i += 9) for (let c = 0; c < 3; c++) [p[i + 3 + c], p[i + 6 + c]] = [p[i + 6 + c], p[i + 3 + c]];
    }
    let g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g = toCreasedNormals(g, pliegue);
    this.partes.push({ p: g.attributes.position.array, n: g.attributes.normal.array, term, uvs });
    return this;
  }
  /** Un caño: `filas` de secciones cerradas con la misma cantidad de puntos [x, y, z], con tapas. */
  cano(filas, term, o = {}) {
    const t = [], m = filas[0].length;
    for (let i = 0; i < filas.length - 1; i++)
      for (let k = 0; k < m; k++) {
        const a = filas[i][k], b = filas[i][(k + 1) % m], c = filas[i + 1][(k + 1) % m], d = filas[i + 1][k];
        t.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    if (o.tapas !== false)
      for (const [f, s] of [[filas[0], 1], [filas.at(-1), 0]]) {
        const c = [0, 1, 2].map((j) => f.reduce((q, v) => q + v[j], 0) / m);
        for (let k = 0; k < m; k++) s ? t.push(...c, ...f[(k + 1) % m], ...f[k]) : t.push(...c, ...f[k], ...f[(k + 1) % m]);
      }
    return this.pone(t, term, o);
  }
  /** Lo mismo, y su espejo del otro lado del auto. */
  par(filas, term, o) {
    this.cano(filas, term, o);
    return this.cano(filas.map((f) => f.map(([x, y, z]) => [-x, y, z])), term, o);
  }
  /** Una caja entre dos puntos con ancho y alto: soportes y tensores. */
  barra(a, b, w, h, term) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(),
      u = new T.Vector3(0, 1, 0).cross(d);
    if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
    u.normalize();
    const v = d.clone().cross(u), S = (q) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((c) => q[c] + (i * u.getComponent(c) * w + j * v.getComponent(c) * h) / 2));
    return this.cano([S(a), S(b)], term);
  }
  /** Una superficie de revolución alrededor de una recta: perfil [[radio, a lo largo]...]. ve: 1, se mira de afuera o de la punta; -1, de adentro. */
  torno(centro, dir, perfil, term, { seg = 24, pliegue = 0.6, ve = 1 } = {}) {
    const d = new T.Vector3(...dir).normalize(), u = Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u), t = [],
      en = ([r, l], k) => { const a = (k / seg) * 2 * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r; return [0, 1, 2].map((i) => centro[i] + d.getComponent(i) * l + u.getComponent(i) * c + v.getComponent(i) * s); };
    for (let i = 0; i < perfil.length - 1; i++)
      for (let k = 0; k < seg; k++) {
        const a = en(perfil[i], k), b = en(perfil[i], k + 1), c = en(perfil[i + 1], k + 1), e = en(perfil[i + 1], k);
        if (perfil[i][0] > 1e-5) t.push(...a, ...b, ...c);
        if (perfil[i + 1][0] > 1e-5) t.push(...a, ...c, ...e);
      }
    // Para qué lado quedó: lo que mira para afuera o para la punta.
    let mira = 0;
    const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), Q = new T.Vector3(...centro);
    for (let i = 0; i < t.length; i += 9) {
      A.fromArray(t, i), B.fromArray(t, i + 3).sub(A), C.fromArray(t, i + 6).sub(A), B.cross(C);
      A.sub(Q);
      A.addScaledVector(d, -A.dot(d));
      if (A.lengthSq() > 1e-12) mira += B.dot(A.normalize());
      if (ve > 0) mira += 1.01 * B.dot(d);
    }
    if (mira * ve < 0) for (let i = 0; i < t.length; i += 9) for (let c = 0; c < 3; c++) [t[i + 3 + c], t[i + 6 + c]] = [t[i + 6 + c], t[i + 3 + c]];
    return this.pone(t, term, { cerrada: false, pliegue });
  }
  get vacia() {
    return !this.partes.length;
  }
  geometria() {
    const n = this.partes.reduce((s, q) => s + q.p.length / 3, 0),
      A = { position: new Float32Array(3 * n), normal: new Float32Array(3 * n), uv: new Float32Array(2 * n), color: new Float32Array(3 * n), tint: new Float32Array(n), rm: new Float32Array(2 * n), lamp: new Float32Array(n), head: new Float32Array(n) };
    let o = 0;
    for (const { p, n: nor, term, uvs } of this.partes) {
      const m = p.length / 3;
      A.position.set(p, 3 * o);
      A.normal.set(nor, 3 * o);
      for (let i = 0; i < m; i++) {
        A.uv[2 * (o + i)] = uvs ? uvs[2 * i] : this.uv[0];
        A.uv[2 * (o + i) + 1] = uvs ? uvs[2 * i + 1] : this.uv[1];
        A.color.set(term.c, 3 * (o + i));
        A.tint[o + i] = term.tint || 0;
        A.rm[2 * (o + i)] = term.r;
        A.rm[2 * (o + i) + 1] = term.m;
        if (term.faro) A.head[o + i] = term.faro;
      }
      o += m;
    }
    const g = new T.BufferGeometry();
    for (const [k, a] of Object.entries(A)) g.setAttribute(k, new T.BufferAttribute(a, { uv: 2, rm: 2, tint: 1, lamp: 1, head: 1 }[k] || 3));
    return g;
  }
}
