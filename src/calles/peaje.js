// Playas de peaje: dónde van, cuántas vías tienen y por dónde pasa cada auto. Sólo cuentas, sin three.js: el dibujo está
// en peaje-dibujo.js, el tránsito en peaje-transito.js y el cobro en vida.js.
//
// La calzada se abre de a poco hacia una playa con más vías que carriles y se vuelve a cerrar igual. Las medidas salen de
// los planos de Vialidad (anexo IV de los corredores PPP: techo de 20 m a lo largo de la calzada, gálibo de 5,70, cabina
// a 0,20 m o más del borde, defensa de 0,90 alrededor de la isla) y de los techos de OpenStreetMap: Carcarañá, 60,9 m para
// 5 + 5 vías; General Lagos, 46,6 para 4 + 4; Samborombón, 66; Dock Sud, 137. Son 5,4 a 6 m por vía con su isla.
//
// Todo va en coordenadas de la calle: f, a lo largo desde la barrera (hacia donde va el tramo), y s, a la derecha del eje.
import { closest } from "../fisica/physics.js";

const KINDS = new Set(["motorway", "trunk", "primary", "secondary", "tertiary"]);
const PASO = 4, // m entre estaciones del eje
  LEJOS = 60; // sin nada al costado
export const VIA = 3.4,
  ANCHA = 4.6, // camiones y cargas anchas, a la derecha
  ISLA = 2,
  MEDIA = 13, // medio largo de la isla
  MESA = 32, // medio largo de la parte de ancho parejo
  RAMA = 74, // una rama puede entrar en el embudo a esta distancia de la barrera
  BARRERA = 2; // la barrera, pasando la cabina
const TALUD = 12;

/**
 * Lo que se sabe de cada uno: [lat, lon, { vias: por mano }] (OSM: carriles en la cabina o el techo; ortofoto del IGN) o
 * { libre: true }, cobro sin barrera. Los demás se estiman por carriles.
 */
export const SABIDO = [
  [-32.8764, -61.1699, { vias: 5 }], // Carcarañá: lanes=5, techo de 60,9 m
  [-33.1288, -60.578, { vias: 5 }], // General Lagos: 5 vías por mano dibujadas en OSM, techo de 46,6 m
  [-34.1181, -59.0113, { vias: 4 }], // Zárate (RN 12): techo de 52,9 m
  [-34.1012, -59.1504, { vias: 4 }], // Zárate (RN 9): techo de 45,2 m
  [-34.7743, -58.1638, { vias: 12 }], // Hudson: ~145 m de techo para las dos manos en la foto
  [-34.6512, -58.3532, { vias: 12 }], // Dock Sud: techo de 137 m; en la foto, unos 62 y 70 m por mano
  [-34.6312, -58.676, { vias: 12 }], // Ituzaingó: ~127 m de techo en la foto
  [-35.3075, -58.0536, { vias: 6 }], // Samborombón: techo de 66 m
  [-33.1564, -60.7203, { vias: 2 }], // Coronel Domínguez: 2 cabinas por mano
  [-34.4984, -58.5509, { vias: 5 }], // Márquez: 5 y 6 carriles en las ramas
  [-34.7843, -58.1532, { vias: 3 }], // Gutiérrez: techo de 19 m en una mano
  // Sin barrera: las autopistas de la Ciudad (AUSA, desde mayo de 2026; Illia, desde 2023) e Hinojo (agosto de 2026).
  [-34.6505, -58.4658, { libre: true }],
  [-34.6479, -58.4643, { libre: true }],
  [-34.6479, -58.478, { libre: true }],
  [-34.6252, -58.4001, { libre: true }],
  [-34.5733, -58.3959, { libre: true }],
  [-36.8617, -60.1227, { libre: true }],
];
const sabido = (lat, lon) => SABIDO.find((q) => Math.hypot(q[0] - lat, (q[1] - lon) * 0.83) < 0.0025)?.[2] || {};
/** Vías por mano, si no hay dato: con dos carriles hay 4 o 5; con tres, unas 8; con cuatro, 12. */
export const estimar = (kind, carriles, mano, ramp) => (ramp ? carriles + 2 : !mano ? 2 * carriles : carriles === 1 ? 2 : carriles === 2 ? (kind === "motorway" ? 5 : 4) : carriles === 3 ? 8 : 12);

const S = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clave = (x, z) => Math.round(x * 4) + "," + Math.round(z * 4);
const largo = (r) => Math.hypot(r[2] - r[0], r[3] - r[1]);
/** Carriles por mano de un tramo, como city.js. */
export const carrilesDe = (r) => {
  const n = r.laneCount || r.lanes || 0,
    w = r[4];
  return r.oneway ? n || Math.max(1, Math.round((w - 1) / 3.4)) : n ? Math.max(1, Math.floor(n / 2)) : w >= 13 ? 2 : 1;
};

// ---------- El eje ----------
/** La calle que pasa por el tramo r, hacia los dos lados: [[tramo, para adelante], ...] en el orden de la marcha. */
function cadena(r, dir, puntas, metros = 420) {
  const sirve = (o) => o[5] === r[5] && !o.oneway === !r.oneway && !!o.ramp === !!r.ramp && !(o.bridge && !o.level) && !o.dirt && !o.ring,
    out = [[r, dir > 0]],
    vistos = new Set([r]);
  for (const s of [1, -1]) {
    let [o, fwd] = [r, dir > 0],
      van = 0;
    while (van < metros) {
      const fin = fwd === s > 0,
        x = fin ? o[2] : o[0],
        z = fin ? o[3] : o[1],
        L = largo(o),
        k = fwd ? 1 : -1,
        ux = ((o[2] - o[0]) / L) * k,
        uz = ((o[3] - o[1]) / L) * k;
      let best = null,
        cos = 0.9;
      for (const q of puntas.get(clave(x, z)) || []) {
        if (vistos.has(q) || !sirve(q)) continue;
        const nace = clave(q[0], q[1]) === clave(x, z),
          f = nace === s > 0;
        if (q.oneway && q.oneway > 0 !== f) continue;
        const M = largo(q),
          c = (((q[2] - q[0]) * ux + (q[3] - q[1]) * uz) / M) * (f ? 1 : -1);
        if (c > cos) [best, cos] = [[q, f], c];
      }
      if (!best) break;
      [o, fwd] = best;
      vistos.add(o);
      van += largo(o);
      if (s > 0) out.push(best);
      else out.unshift(best);
    }
  }
  return out;
}
// Puntos cada PASO m sobre la cadena, con los quiebres suavizados; f = 0 en el más cercano a (x, z).
function ejeDe(cad, x, z) {
  const P = [];
  cad.forEach(([r, fwd], i) => {
    if (!i) P.push(fwd ? [r[0], r[1]] : [r[2], r[3]]);
    P.push(fwd ? [r[2], r[3]] : [r[0], r[1]]);
  });
  const acc = [0];
  for (let i = 1; i < P.length; i++) acc.push(acc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  let at = 0,
    bd = Infinity;
  for (let i = 1; i < P.length; i++) {
    const q = closest(x, z, [...P[i - 1], ...P[i]]);
    if (q.d < bd) (bd = q.d), (at = acc[i - 1] + Math.hypot(q.x - P[i - 1][0], q.z - P[i - 1][1]));
  }
  const i0 = -Math.floor(at / PASO),
    i1 = Math.floor((acc.at(-1) - at) / PASO),
    E = [];
  for (let i = i0, k = 1; i <= i1; i++) {
    const d = at + i * PASO;
    while (k < P.length - 1 && acc[k] < d) k++;
    const t = (d - acc[k - 1]) / (acc[k] - acc[k - 1] || 1);
    E.push([P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t]);
  }
  for (let v = 0; v < 6; v++)
    for (let i = 1, a = E[0]; i < E.length - 1; i++) {
      const b = E[i];
      E[i] = [(a[0] + 2 * b[0] + E[i + 1][0]) / 4, (a[1] + 2 * b[1] + E[i + 1][1]) / 4];
      a = b;
    }
  return { P: E, i0 };
}

/** Una playa. lanes: { x, z, ux, uz, half, off, back } en la barrera (vida.js); islands: { off, edge }. */
export class Toll {
  constructor(data) {
    Object.assign(this, { islands: [], lanes: [], muros: [], libre: false }, data);
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    for (const [x, z] of this.eje.P) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    this.caja = [x0 - 60, x1 + 60, z0 - 60, z1 + 60];
  }
  // Derecho por la barrera: la zona de las cabinas es recta.
  point(f, s) {
    return [this.x + this.ux * f - this.uz * s, this.z + this.uz * f + this.ux * s];
  }
  /** (f, s) siguiendo la curva de la calle. */
  punto(f, s) {
    const { P, i0 } = this.eje,
      q = Math.min(P.length - 1.001, Math.max(0, f / PASO - i0)),
      i = Math.floor(q),
      t = q - i,
      // Rumbo mezclado entre las estaciones: si no, el costado quedaba dentado en las curvas.
      [ax, az] = this.rumbo(i),
      [bx, bz] = this.rumbo(i + 1);
    let ux = ax + (bx - ax) * t,
      uz = az + (bz - az) * t;
    const L = Math.hypot(ux, uz);
    ux /= L;
    uz /= L;
    return [P[i][0] + (P[i + 1][0] - P[i][0]) * t - uz * s, P[i][1] + (P[i + 1][1] - P[i][1]) * t + ux * s, ux, uz];
  }
  rumbo(i) {
    const { P } = this.eje,
      a = P[Math.max(0, i - 1)],
      b = P[Math.min(P.length - 1, i + 1)],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }
  /** [f, s] de un punto del mundo, o null si está lejos. */
  locate(x, z) {
    const c = this.caja;
    if (x < c[0] || x > c[1] || z < c[2] || z > c[3]) return null;
    const { P, i0 } = this.eje,
      n = P.length - 2;
    let i = Math.max(0, Math.min(n, Math.floor(((x - this.x) * this.ux + (z - this.z) * this.uz) / PASO) - i0)),
      t = 0;
    // Caminando desde donde caería si fuera recta.
    for (let v = 0; v < 24; v++) {
      const [ax, az] = P[i],
        ux = P[i + 1][0] - ax,
        uz = P[i + 1][1] - az;
      t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz);
      if (t < 0 && i > 0) i--;
      else if (t > 1 && i < n) i++;
      else break;
      if (v > 1 && t < 0 && i < n) {
        // Del lado de afuera de un quiebre: entre los dos.
        const [bx, bz] = P[i + 1],
          wx = bx - P[i][0],
          wz = bz - P[i][1];
        if (((x - P[i][0]) * wx + (z - P[i][1]) * wz) / (wx * wx + wz * wz) > 1) {
          i++;
          t = 0;
          break;
        }
      }
    }
    const [ax, az] = P[i],
      ux = P[i + 1][0] - ax,
      uz = P[i + 1][1] - az,
      L = Math.hypot(ux, uz);
    if (i > 0 && i < n) t = Math.max(0, Math.min(1, t));
    return [(i + i0 + t) * PASO, (-(x - ax) * uz + (z - az) * ux) / L];
  }
  /** Cuánto está abierta a la altura f: 0 en la calle, 1 en las cabinas. */
  abre(f) {
    return S((this.A - Math.abs(f)) / (this.A - MESA));
  }
  /** Bordes de la playa a la altura f: [izquierdo (negativo), derecho]. */
  borde(f) {
    const k = this.abre(f),
      b = this.w0 / 2;
    return [-b + (this.izq + b) * k, b + (this.der - b) * k];
  }
  /** Distancia al borde (negativa adentro). */
  edge(x, z) {
    const q = this.locate(x, z);
    if (!q || this.libre) return 1e3;
    const [l, r] = this.borde(q[0]);
    return Math.max(q[1] - r, l - q[1], Math.abs(q[0]) - this.A);
  }
  /** Marcas para `sites`: que casas, árboles, cercos y comercios le dejen lugar (como hitos.js). */
  marcas() {
    const out = [],
      edge = (x, z) => this.edge(x, z);
    if (this.libre) return out;
    for (let f = -this.A + 10; f < this.A; f += 24) {
      const [l, r] = this.borde(f),
        n = Math.max(1, Math.ceil((r - l) / 24));
      for (let k = 0; k < n; k++) {
        const [x, z] = this.punto(f, l + ((r - l) * (k + 0.5)) / n);
        out.push({ x, z, pista: this, taller: true, aw: 14, ad: 14, edge, yardEdge: edge, hit: () => false });
      }
    }
    return out;
  }
  /** Vías de la mano `back` (1 o -1), de derecha a izquierda de quien llega. */
  vias(back) {
    return this.lanes.filter((l) => l.back === back);
  }
  /** Carriles de la calle por mano → vías que le tocan a cada uno: sin cruzarse. */
  grupo(back, carril) {
    const v = this.vias(back),
      m = this.carriles;
    return v.filter((_, k) => Math.min(m - 1, Math.floor(((k + 0.5) * m) / v.length)) === Math.min(m - 1, carril));
  }
  /** A la derecha del eje (de quien va), el centro del carril. */
  carril(g) {
    const ancho = this.mano ? this.w0 : this.w0 / 2;
    return this.w0 / 2 - ((g + 0.5) * ancho) / this.carriles;
  }
  /** Camino por la vía l entrando y saliendo por el carril g: a la derecha del eje de quien va, a `a` m de la barrera. */
  camino(l, a, entra, sale = entra) {
    const r = l.off * l.back,
      b = a < 0 ? entra : sale;
    return b + (r - b) * this.abre(a);
  }
  /** Islas, defensas y postes como cápsulas de collide.js. Las barreras no están acá: las da vida.js (`solids`). */
  obstacles(x, z, R, out, soloBordes = false) {
    const c = this.caja;
    if (x < c[0] - R || x > c[1] + R || z < c[2] - R || z > c[3] + R) return;
    // Con los peajes apagados (`soloBordes`) quedan los bordes, sin islas.
    const cerca = !soloBordes && Math.hypot(x - this.x, z - this.z) < this.der - this.izq + MEDIA + R;
    if (cerca)
      for (const { off, half } of this.islands) {
        const h = MEDIA - half,
          q = [...this.point(-h, off), ...this.point(h, off), half];
        q.peaje = true;
        out.push(q);
      }
    for (const m of this.muros) if (Math.hypot((m[0] + m[2]) / 2 - x, (m[1] + m[3]) / 2 - z) < R + 8) out.push(m);
  }
}

// ---------- Cuánto lugar hay ----------
/** Por estación: hasta dónde se puede abrir a cada lado (m del eje), `techo` (pasa un puente por arriba) y la otra mano. */
function lugar(eje, cad, roads, justo) {
  const n = eje.P.length,
    der = new Float32Array(n).fill(LEJOS),
    izq = new Float32Array(n).fill(LEJOS),
    talD = new Float32Array(n).fill(LEJOS),
    talI = new Float32Array(n).fill(LEJOS),
    otra = new Float32Array(n).fill(LEJOS * 2),
    techo = new Uint8Array(n),
    propios = new Set(cad.map((q) => q[0])),
    t = new Toll({ eje, x: eje.P[-eje.i0][0], z: eje.P[-eje.i0][1], ux: 1, uz: 0 }),
    r0 = cad.find((q) => q[0].oneway)?.[0];
  [t.ux, t.uz] = t.rumbo(-eje.i0);
  const [x0, x1, z0, z1] = t.caja;
  // Las ramas que salen o entran en el embudo, lejos de las cabinas (Hudson, Dock Sud), quedan adentro de la playa.
  const ramas = new Set(),
    dentro = new Set();
  for (const o of propios) dentro.add(clave(o[0], o[1])).add(clave(o[2], o[3]));
  for (let v = 0; v < 6; v++)
    for (const o of roads) {
      if (propios.has(o) || ramas.has(o) || o.bridge || o.dirt) continue;
      const a = dentro.has(clave(o[0], o[1])),
        b = dentro.has(clave(o[2], o[3]));
      if (!a && !b) continue;
      const p = t.locate(o[0], o[1]),
        q = t.locate(o[2], o[3]);
      if (!p || !q || Math.min(Math.abs(p[0]), Math.abs(q[0])) < (o[5] === "service" ? MESA : RAMA) || p[0] * q[0] < 0 || Math.max(Math.abs(p[1]), Math.abs(q[1])) > 34) continue;
      ramas.add(o);
      dentro.add(clave(o[0], o[1])).add(clave(o[2], o[3]));
    }
  for (const o of roads) {
    if (propios.has(o) || ramas.has(o) || Math.max(o[0], o[2]) < x0 || Math.min(o[0], o[2]) > x1 || Math.max(o[1], o[3]) < z0 || Math.min(o[1], o[3]) > z1) continue;
    const L = largo(o);
    if (L < 0.1) continue;
    const pasos = Math.ceil(L / 3);
    for (let k = 0; k <= pasos; k++) {
      const x = o[0] + ((o[2] - o[0]) * k) / pasos,
        z = o[1] + ((o[3] - o[1]) * k) / pasos,
        q = t.locate(x, z);
      if (!q) continue;
      const j = Math.round(q[0] / PASO) - eje.i0;
      if (j < 0 || j >= n) continue;
      const alto = o.bridge && !o.level,
        [ux, uz] = t.rumbo(j),
        c = ((o[2] - o[0]) * ux + (o[3] - o[1]) * uz) / L,
        enfrente = r0 && o[5] === r0[5] && o.oneway && !o.ramp && c * o.oneway < -0.85,
        d = Math.abs(q[1]),
        borde = d - Math.max(o[4], o.ancho || 0) / 2,
        // La otra mano también abre: cada una hasta la mitad (`justo`), o más si la de enfrente abre para el otro lado.
        lim = d < 2 ? 0 : enfrente ? (justo ? d / 2 - 0.4 : Math.max(d / 2 - 0.4, borde > 9 ? borde - 8 : 0)) : borde - 1.2;
      for (let i = Math.max(0, j - 1); i <= Math.min(n - 1, j + 1); i++) {
        if (alto) {
          if (borde < 25) techo[i] = 1;
          continue;
        }
        if (q[1] > 0 || d < 2) (der[i] = Math.min(der[i], lim)), (talD[i] = Math.min(talD[i], borde));
        if (q[1] <= 0 || d < 2) (izq[i] = Math.min(izq[i], lim)), (talI[i] = Math.min(talI[i], borde));
        if (enfrente) otra[i] = Math.min(otra[i], d);
      }
    }
  }
  return { der, izq, techo, talD, talI, otra, ramas };
}
/** Anchos de las vías de una mano, de derecha a izquierda, y las que son sólo TelePASE. */
export function reparto(n) {
  const anchas = n >= 6 ? 2 : 1,
    solo = n >= 4 ? Math.round(n * 0.4) : n === 3 ? 1 : 0;
  return Array.from({ length: n }, (_, k) => ({ ancho: k < anchas ? ANCHA : VIA, ancha: k < anchas, telepase: k >= n - solo }));
}

/**
 * Plazas dibujadas en OSM como un manojo de calles, una por cabina (General Lagos, San Lorenzo, Coronel Domínguez): pasan
 * a ser un tramo solo de nudo a nudo. Devuelve los tramos que sobran; el nuevo queda en `roads`.
 */
export function juntar(records, roads, { at, inside = () => true }) {
  const puntas = nudos(roads),
    sobran = new Set();
  const unir = (r) => {
    const L = largo(r),
      ux = (r[2] - r[0]) / L,
      uz = (r[3] - r[1]) / L,
      igual = (o) => o[5] === r[5] && !o.bridge && !o.ring && !!o.ramp === !!r.ramp && Math.abs((o[2] - o[0]) * ux + (o[3] - o[1]) * uz) > 0.8 * largo(o);
    // Para cada lado, hasta el nudo donde se juntan tres o más.
    const punta = (s) => {
      let o = r,
        k = (o[2] - o[0]) * ux + (o[3] - o[1]) * uz > 0 === s > 0 ? 2 : 0,
        van = 0;
      for (;;) {
        const x = o[k],
          z = o[k + 1],
          l = (puntas.get(clave(x, z)) || []).filter(igual);
        van += largo(o);
        if (l.length >= 3) return [x, z];
        if (l.length < 2 || van > 160) return null;
        const q = l[0] === o ? l[1] : l[0];
        k = clave(q[0], q[1]) === clave(x, z) ? 2 : 0;
        o = q;
      }
    };
    const A = punta(-1),
      B = punta(1);
    if (!A || !B || Math.hypot(A[0] - B[0], A[1] - B[1]) < 12) return null;
    const D = Math.hypot(B[0] - A[0], B[1] - A[1]),
      vx = (B[0] - A[0]) / D,
      vz = (B[1] - A[1]) / D;
    // El manojo: todo lo que corre a lo largo entre los dos nudos.
    const manojo = roads.filter((o) => {
      if (!igual(o) || sobran.has(o)) return false;
      return [0, 2].every((k) => {
        const f = (o[k] - A[0]) * vx + (o[k + 1] - A[1]) * vz,
          s = Math.abs(-(o[k] - A[0]) * vz + (o[k + 1] - A[1]) * vx);
        return f > -0.5 && f < D + 0.5 && s < 30;
      });
    });
    const unidos = conectados(manojo, r);
    if (unidos.size < 2) return null;
    const ida = [...unidos].map((o) => o.oneway * Math.sign((o[2] - o[0]) * vx + (o[3] - o[1]) * vz)),
      nuevo = [...A, ...B, r[4], r[5], Math.min(A[0], B[0]), Math.max(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[1], B[1])];
    for (const k in r) if (!/^\d+$/.test(k)) nuevo[k] = r[k];
    nuevo.oneway = ida.every((d) => d > 0) ? 1 : ida.every((d) => d < 0) ? -1 : 0;
    // Los carriles y el ancho, los de la calle que llega.
    const fuera = (puntas.get(clave(...A)) || []).find((o) => !unidos.has(o) && igual(o)) || (puntas.get(clave(...B)) || []).find((o) => !unidos.has(o) && igual(o));
    if (fuera) for (const k of [4, "lanes", "laneCount", "ancho", "oneway"]) if (k !== "oneway") nuevo[k] = fuera[k];
    nuevo.manojo = Math.ceil(unidos.size / Math.max(1, new Set([...unidos].map((o) => clave(o[0], o[1]))).size));
    delete nuevo.way;
    for (const o of unidos) sobran.add(o);
    roads.push(nuevo);
    for (const [x, z] of [A, B]) puntas.get(clave(x, z)).push(nuevo);
    return nuevo;
  };
  for (const [lat, lon] of records) {
    const [px, pz] = at(lat, lon);
    if (!inside(px, pz)) continue;
    let r = null,
      bd = 4;
    for (const o of roads) {
      if (!KINDS.has(o[5]) || !o.oneway || o.bridge || sobran.has(o)) continue;
      const q = closest(px, pz, o);
      if (q.d < bd) [bd, r] = [q.d, o];
    }
    for (let v = 0; r && v < 4; v++) r = unir(r);
  }
  return sobran;
}
function conectados(lista, r) {
  const de = nudos(lista),
    out = new Set([r]),
    cola = [r];
  while (cola.length) {
    const o = cola.pop();
    for (const k of [clave(o[0], o[1]), clave(o[2], o[3])]) for (const q of de.get(k) || []) if (!out.has(q)) out.add(q), cola.push(q);
  }
  return out;
}
function nudos(roads) {
  const m = new Map();
  for (const r of roads)
    for (const k of [clave(r[0], r[1]), clave(r[2], r[3])]) {
      if (!m.has(k)) m.set(k, []);
      if (!m.get(k).includes(r)) m.get(k).push(r);
    }
  return m;
}

/**
 * records: filas de peajes.json [lat, lon, rumbo, mano única, nombre]; roads: tramos de world.js ([ax, az, bx, bz, ancho,
 * tipo, ...] con oneway, laneCount, lanes, bridge, ramp); at(lat, lon) → [x, z]; inside(x, z): si es de esta tesela. La
 * playa entera tiene que quedar adentro (cada tesela se arma sin saber de la vecina): si no, se corre a lo largo.
 */
export function placeTolls(records, roads, { at, inside = () => true }) {
  const out = [];
  let puntas = null;
  for (const [lat, lon, rumbo, one, name] of records) {
    const [px, pz] = at(lat, lon);
    if (!inside(px, pz)) continue;
    const a = (rumbo * Math.PI) / 180,
      hx = Math.sin(a),
      hz = -Math.cos(a);
    let best = null,
      bd = Infinity;
    for (const r of roads) {
      if (!KINDS.has(r[5]) || (r.bridge && !r.level) || r.dirt || r.ring) continue;
      const q = closest(px, pz, r),
        L = largo(r);
      if (L < 1 || q.d > Math.max(r[4], r.ancho || 0) / 2 + 9) continue;
      const cos = ((r[2] - r[0]) * hx + (r[3] - r[1]) * hz) / L,
        // De mano única tiene que ir para el mismo lado; si no, es la otra calzada.
        way = r.oneway && one ? cos * r.oneway : Math.abs(cos);
      if (way < 0.9) continue;
      // La que coincide en ser de mano única gana sobre una colectora de doble mano pegada.
      const d = q.d + (!!r.oneway === !!one ? 0 : 4);
      if (d < bd) [best, bd] = [{ r, q }, d];
    }
    if (!best) continue;
    // Los dos sentidos de una ruta de doble mano, o una cabina por vía sobre la misma calzada: una sola playa.
    const ya = out.find((t) => t.cadena.has(best.r) && Math.hypot(t.px - best.q.x, t.pz - best.q.z) < 260);
    if (ya) {
      if (!ya.name && name) ya.name = name;
      continue;
    }
    puntas ??= nudos(roads.filter((r) => KINDS.has(r[5])));
    const hacer = (o, justo) => {
        const t = armar(o.r, o.q, roads, puntas, inside, o.dato, out.filter((p) => !p.libre), justo);
        return Object.assign(t, { name: o.name || "", px: o.q.x, pz: o.q.z, pedido: o });
      },
      pedido = { ...best, name, dato: sabido(lat, lon) };
    let t = hacer(pedido, false);
    // Las dos manos se pelean el medio: mitad y mitad, si así entran más vías.
    const k = out.findIndex((p) => !p.libre && Math.hypot(p.x - t.x, p.z - t.z) < 260 && p.ux * t.ux + p.uz * t.uz < -0.8);
    if (k >= 0 && t.lanes.length < t.quiere) {
      const antes = out[k];
      out.splice(k, 1);
      const a = hacer(antes.pedido, true);
      out.splice(k, 0, a);
      const b = hacer(pedido, true),
        menor = (p, q) => Math.min(p.lanes.length, q.lanes.length) * 2 + p.lanes.length + q.lanes.length;
      if (menor(a, b) > menor(antes, t)) t = b;
      else out[k] = antes;
    }
    out.push(t);
  }
  return out;
}

function armar(seg, q, roads, puntas, inside, dato, otras = [], justo = false) {
  const dir = seg.oneway === -1 ? -1 : 1,
    cad = cadena(seg, dir, puntas),
    base = ejeDe(cad, q.x, q.z),
    libres = lugar(base, cad, roads, justo),
    { P, i0 } = base,
    n = P.length;
  // Los tramos por estación (el más cercano), para los carriles.
  const seguro = (j) => {
    let r = seg,
      d = Infinity;
    const [x, z] = P[Math.max(0, Math.min(n - 1, j))];
    for (const [o] of cad) {
      const c = closest(x, z, o).d;
      if (c < d - 0.01) [r, d] = [o, c];
    }
    return r;
  };
  // Los carriles de la calle, lejos de la playa: OSM suele dar los de la playa (5 en Carcarañá) en los tramos de adentro.
  const calle = [-76, 76].map((d) => seguro(-i0 + d)).sort((a, b) => carrilesDe(a) - carrilesDe(b))[0],
    carriles = carrilesDe(calle),
    w0 = Math.max(calle[4], calle.ancho || 0),
    mano = !!seg.oneway,
    enOSM = mano ? Math.max(...[-6, -2, 0, 2, 6].map((d) => carrilesDe(seguro(-i0 + d)))) : 0,
    quiere = dato.vias || Math.min(14, Math.max(enOSM > carriles ? enOSM : 0, seg.manojo && mano ? seg.manojo : 0, estimar(seg[5], carriles, mano, seg.ramp)));
  const comun = { L: libres, seg, mano, carriles, w0, w: w0, cadena: new Set(cad.map((c) => c[0])), quiere };
  const desde = (j) => {
    const eje = { P, i0: -j };
    return new Toll({ ...comun, eje, x: P[j][0], z: P[j][1], ux: 1, uz: 0, A: 60, izq: -w0 / 2, der: w0 / 2 });
  };
  const recta = (j) => {
    if (j < 8 || j > n - 9) return false;
    const [ux, uz] = Toll.prototype.rumbo.call({ eje: { P } }, j);
    for (let i = j - 4; i <= j + 4; i++) if (Math.abs(-(P[i][0] - P[j][0]) * uz + (P[i][1] - P[j][1]) * ux) > 0.25) return false;
    for (let i = j - 4; i <= j + 4; i++) if (libres.techo[i]) return false;
    return true;
  };
  const cabe = (j, m, isla) => {
    const vias = reparto(m),
      W = vias.reduce((s, v) => s + v.ancho, 0) + (m - 1) * isla,
      ancho = mano ? W + 2 * isla + 1 : 2 * (W + isla + 0.5) + isla,
      crece = Math.max(0, ancho - w0) / 2,
      minimo = Math.max(40, Math.min(crece * 5, 90));
    let quieto = null;
    // Cuánto lugar hay en la mesa, para elegir hacia dónde correrla.
    let dm = LEJOS,
      im = LEJOS;
    const M = Math.ceil(MESA / PASO);
    for (let i = Math.max(0, j - M); i <= Math.min(n - 1, j + M); i++) (dm = Math.min(dm, libres.der[i])), (im = Math.min(im, libres.izq[i]));
    if (mano ? dm + im < ancho : Math.min(dm, im) < ancho / 2) return null;
    const c = mano ? Math.max(-im + ancho / 2, Math.min(dm - ancho / 2, 0)) : 0;
    for (const embudo of [Math.min(170, Math.max(68, crece * 10)), 118, 90, 70, 55, 40]) {
      if (embudo < minimo - 1 && embudo !== 40) continue;
      if (embudo === 40 && crece > 9) continue;
      const A = MESA + embudo,
        k = Math.ceil(A / PASO) + 1;
      if (j - k < 0 || j + k > n - 1) continue;
      const t = desde(j);
      Object.assign(t, { A, ideal: MESA + Math.max(68, Math.min(120, crece * 10)), izq: c - ancho / 2, der: c + ancho / 2, vias_: vias, isla, c, W });
      let ok = true;
      for (let i = j - k + 1; i < j + k && ok; i++) {
        const f = (i - j) * PASO,
          [l, r] = t.borde(f),
          // Donde todavía mide lo de la calle, lo que haya al lado ya estaba.
          abre = t.abre(f) > 0.02;
        if (abre && ((r > w0 / 2 + 0.05 && r > libres.der[i]) || (-l > w0 / 2 + 0.05 && -l > libres.izq[i]))) ok = false;
      }
      for (const f of [-A - 4, -A / 2, -MESA, MESA, A / 2, A + 4]) for (const s of t.borde(f)) if (ok && !inside(...t.punto(f, s))) ok = false;
      // Ni un metro de la playa de enfrente.
      if (ok && otras.length)
        for (let f = -A; f <= A && ok; f += 6)
          for (const s of t.borde(f)) if (otras.some((o) => o.edge(...t.punto(f, s)) < 0.7)) ok = false;
      if (ok) {
        quieto = t;
        break;
      }
    }
    return quieto;
  };
  // La mejor: que no falten vías, que el embudo no sea corto y que quede donde está de verdad.
  let t = null,
    peor = Infinity;
  if (!dato.libre)
    for (let m = quiere; m >= Math.max(1, carriles); m--)
      for (const isla of [ISLA, 1.3]) {
        if (isla < ISLA && (t || m > carriles + 1)) continue;
        for (let d = -44; d <= 44; d++) {
          const base = (quiere - m) * 14 + Math.abs(d) * 0.6 + (isla < ISLA ? 30 : 0);
          if (base >= peor || !recta(-i0 + d)) continue;
          const p = cabe(-i0 + d, m, isla);
          if (!p) continue;
          const costo = base + Math.max(0, p.ideal - p.A) * 0.35;
          if (costo < peor) [t, peor] = [p, costo];
        }
      }
  if (!t) {
    // Sin barrera, o sin lugar ni para una isla más: un pórtico sobre la calle, que no estorba.
    t = desde(-i0);
    [t.ux, t.uz] = t.rumbo(-i0);
    t.libre = true;
    t.apretado = !dato.libre;
    // Los pies del pórtico, a cada lado si no caen en otra calzada (y el derecho siempre, aunque sea en la banquina).
    t.pies = [];
    for (const [lado, libre] of [[1, libres.talD[-i0]], [-1, libres.talI[-i0]]]) {
      if (libre < w0 / 2 + 1.9) continue;
      const s = lado * (w0 / 2 + 1.2),
        [x, z] = t.point(0, s),
        m = [x, z, x, z, 0.25];
      m.peaje = true;
      t.pies.push(s);
      t.muros.push(m);
    }
    t.der = w0 / 2 + 1.2;
    t.izq = -t.der;
    return t;
  }
  const j = -t.eje.i0;
  [t.ux, t.uz] = t.rumbo(j);
  t.corrida = (j + i0) * PASO;
  t.libresD = libres.talD;
  t.libresI = libres.talI;
  t.otra = libres.otra;
  t.ramas = libres.ramas;
  // Vías de derecha a izquierda de quien va; en doble mano, las de la otra, espejadas.
  const isla = t.isla;
  for (const back of mano ? [1] : [1, -1]) {
    let r = mano ? t.c + t.W / 2 : isla / 2 + t.W;
    for (const v of t.vias_) {
      const off = (r - v.ancho / 2) * back,
        [x, z] = t.point(BARRERA * back, off);
      t.lanes.push({ x, z, ux: t.ux * back, uz: t.uz * back, off, back, half: v.ancho / 2 + 0.02, ancho: v.ancho, ancha: v.ancha, telepase: v.telepase, open: 0, roto: null });
      t.islands.push({ off: (r + isla / 2) * back, edge: v === t.vias_[0], half: isla / 2 });
      r -= v.ancho + isla;
    }
    if (mano) t.islands.push({ off: r + isla / 2, edge: true, half: isla / 2 });
    else if (back > 0) t.islands.push({ off: 0, edge: false, half: isla / 2 });
  }
  t.islands.sort((a, b) => b.off - a.off);
  delete t.vias_;
  defensas(t, otras);
  return t;
}
// Guardarraíl por el borde de la playa y, si la otra mano está pegada, un muro New Jersey en el medio.
function defensas(t, otras) {
  t.rieles = [];
  for (const lado of [1, -1]) {
    let antes = null;
    for (let f = -t.A + 14; f <= t.A - 13.9; f += 6) {
      const b = t.borde(f)[lado > 0 ? 1 : 0],
        i = Math.round(f / PASO) - t.eje.i0,
        otra = t.otra[Math.max(0, Math.min(t.otra.length - 1, i))],
        libre = (lado > 0 ? t.libresD : t.libresI)[i] - Math.abs(b),
        // La otra mano está siempre a la izquierda. Entre las dos, un muro en el medio.
        medio = lado < 0 && t.mano && otra / 2 - Math.abs(b) < 1.6,
        s = medio ? b - 0.35 : b + lado * 0.45,
        p = [...t.punto(f, s), medio];
      const rama = [...t.ramas].some((o) => closest(p[0], p[1], o).d < o[4] / 2 + 5);
      // Si la de enfrente ya puso el suyo ahí, alcanza con uno.
      const puesto = otras.some((q) => q.edge(p[0], p[1]) < 1.1);
      if (antes && antes[4] === medio && !rama && !puesto && (medio || libre > 1.5)) {
        const m = [antes[0], antes[1], p[0], p[1], medio ? 0.22 : 0.08];
        m.peaje = true;
        t.muros.push(m);
        t.rieles.push({ a: antes, b: p, medio, lado });
      }
      antes = p;
    }
  }
  // Los mástiles de luz: [f, s].
  t.mastiles = [];
  for (const f of [-MESA - 22, MESA + 22])
    for (const lado of t.mano ? [1] : [1, -1]) {
      const s = t.borde(f)[lado > 0 ? 1 : 0] + lado * 1.1,
        i = Math.round(f / PASO) - t.eje.i0;
      if ((lado > 0 ? t.libresD : t.libresI)[i] - Math.abs(s) < 1.2) continue;
      const [x, z] = t.punto(f, s),
        m = [x, z, x, z, 0.18];
      m.peaje = true;
      t.mastiles.push([f, s, lado]);
      t.muros.push(m);
    }
}

/**
 * Los tramos de adentro de la playa, con los carriles y el ancho de la calle: OSM da ahí los de las vías, y el tránsito
 * veía una autopista que pasa de 2 a 5 carriles y vuelve a 2.
 */
export function emparejar(playas) {
  for (const t of playas) {
    if (t.libre) continue;
    for (const r of t.cadena) {
      const a = t.locate(r[0], r[1]),
        b = t.locate(r[2], r[3]);
      if (!a || !b || Math.min(a[0], b[0]) > t.A + 40 || Math.max(a[0], b[0]) < -t.A - 40) continue;
      // Uno largo que sigue mucho más allá es la calle de siempre.
      r.playa = t;
      if (carrilesDe(r) === t.carriles && Math.abs(r[4] - t.w0) <= 0.5) continue;
      r.lanes = r.laneCount = t.mano ? t.carriles : t.carriles * 2;
      r[4] = t.w0;
      if (r.ancho) r.ancho = t.w0;
    }
  }
}
/** ¿El pedazo de t a fin de este tramo lo tapa la playa? (world.js `pave`) */
export function tapado(r, x, z, u, v) {
  const p = r.playa;
  if (!p || p.libre) return false;
  const a = p.locate(x, z),
    b = p.locate(u, v);
  return !!a && !!b && Math.abs(a[0]) < p.A && Math.abs(b[0]) < p.A;
}
/** ¿La planta de una casa pisa una playa? (OSM trae el techo del peaje como un edificio, macizo.) */
export const pisa = (playas, ring) =>
  playas.some((p) => {
    if (p.libre) return ring.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 60 && Math.abs(p.locate(x, z)?.[1] ?? 99) < p.w0 / 2);
    const c = p.caja,
      n = ring.length;
    if (ring.every((q) => q[0] < c[0]) || ring.every((q) => q[0] > c[1]) || ring.every((q) => q[1] < c[2]) || ring.every((q) => q[1] > c[3])) return false;
    for (let i = 0; i < n; i++) {
      const [x, z] = ring[i],
        [u, v] = ring[(i + 1) % n],
        k = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 3));
      for (let j = 0; j < k; j++) if (p.edge(x + ((u - x) * j) / k, z + ((v - z) * j) / k) < 0.5) return true;
    }
    return false;
  });
export const enPlaya = (playas, x, z, pad = 0) => playas.some((p) => p.edge(x, z) < pad);

/**
 * El suelo con las playas a nivel de costado: la altura del eje, a lo ancho de toda la playa, y un talud suave hasta el
 * terreno. Devuelve la función que relieve.js consulta antes que nada (`Relief.playas`): null donde no cambia.
 */
export function aplanar(relief, playas) {
  playas = playas.filter((p) => !p.libre);
  if (!playas.length) return null;
  const crudo = (x, z, list) => {
    relief.sinPlayas = true;
    const h = relief.eval(x, z, list);
    relief.sinPlayas = false;
    return h;
  };
  return (x, z, list) => {
    let h = null;
    const van = [];
    for (const p of playas) {
      const q = p.locate(x, z);
      if (!q) continue;
      const f = Math.max(-p.A, Math.min(p.A, q[0])),
        [l, r] = p.borde(f),
        e = Math.max(q[1] - r, l - q[1], Math.abs(q[0]) - p.A);
      if (e >= TALUD) continue;
      // Al borde de otra calle ya no manda.
      const i = Math.max(0, Math.min(p.eje.P.length - 1, Math.round(f / PASO) - p.eje.i0)),
        hueco = (q[1] > 0 ? p.libresD[i] - r : p.libresI[i] + l) || TALUD,
        ancho = Math.max(1.2, Math.min(TALUD, hueco)),
        k = 1 - S((e - 0.4) / ancho);
      if (k > 0) van.push([k, p, f]);
    }
    if (!van.length) return null;
    van.sort((a, b) => a[0] - b[0]);
    for (const [k, p, f] of van) {
      p.perfil ??= p.eje.P.map(([a, b]) => crudo(a, b, relief.candidates(a, b)));
      const q = Math.max(0, Math.min(p.perfil.length - 1.001, f / PASO - p.eje.i0)),
        i = Math.floor(q),
        y = p.perfil[i] + (p.perfil[i + 1] - p.perfil[i]) * (q - i);
      if (k >= 1) h = y;
      else {
        h ??= crudo(x, z, list);
        h += (y - h) * k;
      }
    }
    return h;
  };
}
