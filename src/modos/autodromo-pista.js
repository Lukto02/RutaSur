// Autódromos (public/autodromos/*.json, armados por datos/autodromos.mjs): la pista como geometría, lo que choca, lo que
// pisa cada rueda y el lugar que hay que dejarle libre. Sin three ni navegador: los triángulos van a `lotes`, que en el
// juego son los Batch de world.js (así toman el asfalto, el pasto y la pintura de siempre) y en las pruebas, un arreglo.
import earcut from "earcut";
import { box } from "../fisica/collide.js";
import { closest } from "../fisica/physics.js";

// Dónde están: lat y lon son el origen de cada archivo; boxes, donde aparece el auto al viajar desde el mapa.
export const AUTODROMOS = [
  { id: "galvez", nombre: "Autódromo Oscar y Juan Gálvez", corto: "Autódromo de Buenos Aires", provincia: "Ciudad de Buenos Aires", lat: -34.6935, lon: -58.4575, boxes: [-34.695298, -58.462091] },
  { id: "termas", nombre: "Autódromo Termas de Río Hondo", corto: "Autódromo de Termas", provincia: "Santiago del Estero", lat: -27.507, lon: -64.9165, boxes: [-27.511356, -64.918517] },
  { id: "villicum", nombre: "Circuito San Juan Villicum", corto: "Autódromo El Villicum", provincia: "San Juan", lat: -31.3965, lon: -68.562, boxes: [-31.398281, -68.56382] },
];

// Lo que se pisa, con los campos de surface.js. La leca frena mucho pero se sale en primera.
export const PISOS = {
  pista: { name: "pista", dirt: false, mu: 1, crr: 1, b: 1, wetMu: 0.68, rough: 0, wave: 1, dust: 0 },
  piano: { name: "piano", dirt: false, mu: 0.95, crr: 1.2, b: 1, wetMu: 0.55, rough: 0.006, wave: 0.75, dust: 0 },
  leca: { name: "leca", dirt: true, mu: 0.85, crr: 9, b: 0.7, wetMu: 0.95, rough: 0.012, wave: 1.1, dust: 0.8 },
};

const PASO = 3, // m entre cortes de la pista
  CELDA = 40,
  LEJOS = 40, // más lejos que esto del asfalto, `borde` da Infinity
  PIANO = 1.2, // ancho
  ESCAPE = 7; // franja sin árboles, casas ni calles a los costados
const COLOR = { pista: 0x363a42, calle: 0x454950, pasto: 0x6e8a4a, tierra: 0xb09a78, leca: 0xc0a983, blanco: 0xf2f2ee, rojo: 0xc4231f, negro: 0x1b1c1e, gris: 0xa9aaa6, chapa: 0xb9bec2 };

const suave = (t) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
function dentro(anillo, x, z) {
  let odd = false;
  for (let k = 0, l = anillo.length - 1; k < anillo.length; l = k++) {
    const [a, b] = anillo[k],
      [c, d] = anillo[l];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) odd = !odd;
  }
  return odd;
}
/** Cortes parejos de una línea [[x, z, ancho]…]: posición, ancho, tangente (tx, tz) y distancia recorrida s. */
export function cortes(eje, cerrada, paso = PASO) {
  const acum = [0];
  for (let k = 1; k < eje.length; k++) acum.push(acum[k - 1] + Math.hypot(eje[k][0] - eje[k - 1][0], eje[k][1] - eje[k - 1][1]));
  const L = acum.at(-1),
    n = Math.max(1, Math.round(L / paso)),
    en = (s, desde = 1) => {
      s = cerrada ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
      let k = desde;
      while (k > 1 && acum[k - 1] > s) k--;
      while (k < eje.length - 1 && acum[k] < s) k++;
      const t = (s - acum[k - 1]) / (acum[k] - acum[k - 1] || 1),
        a = eje[k - 1],
        b = eje[k];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t, k];
    };
  const out = [];
  for (let i = 0, k = 1; i <= n; i++) {
    const s = (L * i) / n,
      p = en(s, k);
    k = p[3];
    const a = en(s - 2, k),
      b = en(s + 2, k),
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    out.push({ x: p[0], z: p[1], w: p[2], tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l, s });
  }
  return out;
}

class Grilla {
  celdas = new Map();
  poner(item, x0, x1, z0, z1) {
    for (let a = Math.floor(x0 / CELDA); a <= Math.floor(x1 / CELDA); a++)
      for (let b = Math.floor(z0 / CELDA); b <= Math.floor(z1 / CELDA); b++) {
        const k = a + "," + b;
        if (!this.celdas.has(k)) this.celdas.set(k, []);
        this.celdas.get(k).push(item);
      }
  }
  // La cápsula, en todas las celdas a menos de `m` metros.
  capsula(c, m) {
    this.poner(c, Math.min(c[0], c[2]) - m, Math.max(c[0], c[2]) + m, Math.min(c[1], c[3]) - m, Math.max(c[1], c[3]) + m);
  }
  en(x, z) {
    return this.celdas.get(Math.floor(x / CELDA) + "," + Math.floor(z / CELDA)) || [];
  }
}

export class Pista {
  /** datos: el JSON. x, z: su origen en metros del mundo; k: metros del mundo por metro del archivo. */
  constructor(datos, { x = 0, z = 0, k = 1 } = {}) {
    Object.assign(this, { datos, id: datos.id, nombre: datos.nombre, x, z, k });
    const P = (p) => [x + p[0] * k, z + p[1] * k, ...(p.length > 2 ? [p[2]] : [])];
    this.predio = datos.predio?.map(P) || null;
    this.leca = (datos.leca || []).map((a) => a.map(P));
    this.cajas = [datos.boxes && { ...datos.boxes, boxes: true }, ...(datos.tribunas || [])].filter(Boolean).map((c) => {
      const [a, b] = P([c.x, c.z]);
      return { ...c, x: a, z: b };
    });
    this.tramos = [];
    this.asfalto = new Grilla();
    this.pistas = datos.pistas.map((q, i) => {
      const eje = q.eje.map(P);
      for (let n = 1; n < eje.length; n++) {
        const [a, b, wa] = eje[n - 1],
          [c, d, wb] = eje[n],
          t = { a, b, c, d, wa, wb, tipo: q.tipo, i };
        this.asfalto.poner(t, Math.min(a, c) - LEJOS, Math.max(a, c) + LEJOS, Math.min(b, d) - LEJOS, Math.max(b, d) + LEJOS);
      }
      return { tipo: q.tipo, cerrada: q.cerrada, cortes: cortes(eje, q.cerrada) };
    });
    // Sentido de marcha: el del primer circuito (los demás van para el mismo lado donde se superponen).
    this.vuelta = cortes(datos.circuitos[0].eje.map(P), true, 10);
    this.pianos = this.pistas.flatMap((q) => (q.tipo === "pista" ? this.#pianos(q) : []));
    this.pianoEn = new Grilla();
    for (const p of this.pianos) for (let n = 1; n < p.linea.length; n++) this.pianoEn.capsula([...p.linea[n - 1], ...p.linea[n]], 1);
    this.muros = this.#muros((datos.muros || []).map((m) => ({ tipo: m.tipo, linea: m.linea.map(P) })));
    this.solidos = new Grilla();
    for (const m of this.muros) {
      const r = m.tipo === "gomas" ? 0.42 : 0.13;
      for (let n = 1; n < m.linea.length; n++) this.solidos.capsula([...m.linea[n - 1], ...m.linea[n], r], 2);
    }
    for (const c of this.cajas) {
      const out = [];
      box(out, c.x, c.z, c.ux, c.uz, c.largo / 2, c.fondo / 2);
      for (const o of out) this.solidos.capsula(o, 2);
    }
    // Pórtico de la meta.
    const m = this.vuelta[0],
      w = this.pistas[0].cortes[0].w;
    this.portico = [-1, 1].map((l) => [m.x - m.tz * l * (w / 2 + 1.6), m.z + m.tx * l * (w / 2 + 1.6)]).filter(([a, b]) => this.borde(a, b) > 0.4);
    if (this.portico.length < 2) this.portico = [];
    for (const [a, b] of this.portico) this.solidos.capsula([a, b, a, b, 0.2], 2);
  }

  // ---------- Consultas ----------
  /**
   * Distancia al borde del asfalto más cercano (negativa adentro), o Infinity a más de 40 m. tipo: sólo el de esa clase
   * ("pista", "boxes", "acceso"). Las preguntas de una misma vuelta suelen repetir el punto: se guarda la última.
   */
  borde(x, z, tipo) {
    if (this.ux === x && this.uz === z && this.ut === tipo) return this.ud;
    let d = Infinity;
    for (const t of this.asfalto.en(x, z)) {
      if (tipo && t.tipo !== tipo) continue;
      const ex = t.c - t.a,
        ez = t.d - t.b,
        u = Math.max(0, Math.min(1, ((x - t.a) * ex + (z - t.b) * ez) / (ex * ex + ez * ez || 1))),
        e = Math.hypot(x - t.a - ex * u, z - t.b - ez * u) - (t.wa + (t.wb - t.wa) * u) / 2;
      if (e < d) d = e;
    }
    if (d > LEJOS) d = Infinity;
    Object.assign(this, { ux: x, uz: z, ut: tipo, ud: d });
    return d;
  }
  /** Lo que pisa una rueda (PISOS) o null si es el terreno de siempre. */
  superficie(x, z) {
    if (this.pianoEn.en(x, z).some((c) => closest(x, z, c).d < PIANO / 2)) return PISOS.piano;
    if (this.borde(x, z) <= 0) return PISOS.pista;
    return this.leca.some((a) => dentro(a, x, z)) ? PISOS.leca : null;
  }
  /** Adentro del autódromo: sin tránsito, sin límite de velocidad. */
  adentro(x, z) {
    return Math.min(this.borde(x, z, "pista"), this.borde(x, z, "boxes")) < 25 || (!!this.predio && dentro(this.predio, x, z));
  }
  /** Cuánto falta para lo que tiene que quedar libre: asfalto y escape, leca, tribunas y boxes (negativo adentro). */
  libre(x, z) {
    let d = this.borde(x, z) - ESCAPE;
    for (const c of this.cajas) {
      const a = x - c.x,
        b = z - c.z;
      d = Math.min(d, Math.max(Math.abs(a * c.ux + b * c.uz) - c.largo / 2, Math.abs(b * c.ux - a * c.uz) - c.fondo / 2) - 1.5);
    }
    return d > 0 && this.leca.some((a) => dentro(a, x, z)) ? -1 : d;
  }
  /**
   * El terreno del autódromo: relieve promediado del predio cerca de la pista y el de siempre (`crudo`) a 170 m. Con el
   * relieve tal cual, el asfalto quedaba ondulado por el ruido de la medición. B-spline cuadrática: pendiente continua.
   */
  altura(x, z, crudo) {
    const r = this.datos.relieve,
      u = ((x - this.x) / this.k - r.x0) / r.paso,
      v = ((z - this.z) / this.k - r.z0) / r.paso;
    if (!(u > -1 && v > -1 && u < r.nx && v < r.nz)) return crudo;
    const i = Math.round(u),
      j = Math.round(v),
      peso = (t) => [0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2],
      U = peso(u - i),
      V = peso(v - j);
    let h = 0,
      hay = 0,
      mezcla = 0;
    for (let b = 0; b < 3; b++)
      for (let a = 0; a < 3; a++) {
        const col = i + a - 1,
          fila = j + b - 1;
        if (col < 0 || fila < 0 || col >= r.nx || fila >= r.nz) continue;
        const w = U[a] * V[b],
          p = +r.peso[fila][col],
          alto = r.alturas[fila * r.nx + col];
        mezcla += (w * p) / 9;
        if (p || alto) (h += w * alto), (hay += w);
      }
    if (!(mezcla > 0 && hay > 0)) return crudo;
    return crudo + (r.base + h / hay / 100 - crudo) * Math.min(1, mezcla);
  }
  /** Una calle del mapa base que no va: la que pisa la pista, los boxes o la leca, y la que repite el acceso. */
  pisa(x, z, u, v) {
    const n = Math.ceil(Math.hypot(u - x, v - z) / 3) || 1;
    let igual = 0;
    for (let k = 0; k <= n; k++) {
      const a = x + ((u - x) * k) / n,
        b = z + ((v - z) * k) / n,
        d = this.borde(a, b);
      if (d === Infinity) continue;
      if (Math.min(this.borde(a, b, "pista"), this.borde(a, b, "boxes")) < 2 || this.leca.some((l) => dentro(l, a, b))) return true;
      if (d < 0) igual++;
    }
    // La calle pública donde empieza el acceso lo toca en una punta: ésa queda.
    return igual > 0.6 * (n + 1);
  }
  /** Lotes falsos (como un Forecourt) cada 60 m para que casas, árboles, cercos y matas dejen el lugar. */
  marcas(X, Z, S) {
    const puntos = [
      ...this.pistas.flatMap((q) => q.cortes.filter((_, n) => n % (60 / PASO) === 0)),
      ...this.cajas.flatMap((c) => [-1, 0, 1].map((t) => ({ x: c.x + (c.ux * t * c.largo) / 3, z: c.z + (c.uz * t * c.largo) / 3 }))),
      ...this.leca.map((a) => ({ x: a.reduce((s, p) => s + p[0], 0) / a.length, z: a.reduce((s, p) => s + p[1], 0) / a.length })),
    ];
    return puntos
      .filter((p) => p.x > X - 80 && p.x < X + S + 80 && p.z > Z - 80 && p.z < Z + S + 80)
      .map((p) => {
        const edge = (x, z) => (Math.abs(x - p.x) > 70 || Math.abs(z - p.z) > 70 ? 999 : this.libre(x, z));
        return { x: p.x, z: p.z, pista: this, taller: true, aw: 35, ad: 35, edge, yardEdge: edge, hit: () => false };
      });
  }
  /** Dónde aparece el auto: en la calle de boxes, o en la pista (en su sentido) si (x, z) cae en ella. */
  llegada(x, z) {
    const b = this.salida();
    if (x === undefined || Math.hypot(x - b.x, z - b.z) < 60) return b;
    let q = null;
    for (const c of this.vuelta) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < (q?.d ?? 60)) q = { ...c, d };
    }
    if (q) return { x: q.x, z: q.z, h: Math.atan2(q.tx, -q.tz) };
    for (const p of this.pistas) for (const c of p.cortes) {
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < (q?.d ?? 60)) q = { ...c, d };
    }
    return q && { x: q.x, z: q.z, h: Math.atan2(q.tx, -q.tz) };
  }
  salida() {
    if (this.box) return this.box;
    const calle = this.pistas.find((q) => q.tipo === "boxes").cortes,
      m = this.vuelta[0];
    let c = calle[0];
    const b = this.cajas.find((q) => q.boxes) || m;
    for (const q of calle) if (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(c.x - b.x, c.z - b.z)) c = q;
    const s = c.tx * m.tx + c.tz * m.tz < 0 ? -1 : 1;
    return (this.box = { x: c.x, z: c.z, h: Math.atan2(c.tx * s, -c.tz * s) });
  }
  /** Cápsulas [ax, az, bx, bz, r] de collide.js a menos de R. */
  obstacles(x, z, R, out) {
    if (Math.abs(x - this.x) > 1700 || Math.abs(z - this.z) > 1700) return;
    const vistas = new Set();
    for (let a = Math.floor((x - R) / CELDA); a <= Math.floor((x + R) / CELDA); a++)
      for (let b = Math.floor((z - R) / CELDA); b <= Math.floor((z + R) / CELDA); b++)
        for (const c of this.solidos.celdas.get(a + "," + b) || [])
          if (!vistas.has(c) && closest(x, z, c).d < R + c[4]) vistas.add(c), out.push(c);
  }
  hit(x, z) {
    return this.solidos.en(x, z).some((c) => closest(x, z, c).d < 1 + c[4]);
  }

  // ---------- Armado ----------
  // Pianos por la curva: adentro en el vértice y afuera a la salida, en las de menos de 250 m de radio.
  #pianos(q) {
    const C = q.cortes,
      n = C.length - 1,
      at = (k) => C[q.cerrada ? ((k % n) + n) % n : Math.max(0, Math.min(n, k))],
      giro = (k) => {
        const a = at(k - 3),
          b = at(k + 3);
        return Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / (6 * PASO);
      },
      out = [];
    // Las curvas seguidas para el mismo lado. En la vuelta cerrada se empieza en la meta, que está en una recta.
    for (let k = 0; k < n; k++) {
      const lado = Math.abs(giro(k)) > 1 / 250 ? Math.sign(giro(k)) : 0;
      if (!lado) continue;
      let e = k;
      while (e + 1 < n && giro(e + 1) * lado > 1 / 250) e++;
      const largo = e - k;
      if (largo * PASO > 12) {
        out.push([lado, k + Math.round(largo * 0.2), k + Math.round(largo * 0.8)]);
        out.push([-lado, k + Math.round(largo * 0.75), e + Math.round(18 / PASO)]);
      }
      k = e;
    }
    // giro > 0 es a la derecha (x al este, z al sur): la derecha es (−tz, tx).
    return out.flatMap(([lado, a, b]) => {
      const tiras = [];
      let linea = [];
      const cerrar = () => (linea.length > 2 && tiras.push({ linea }), (linea = []));
      for (let k = a; k <= b; k++) {
        const c = at(k),
          o = lado * (c.w / 2 + PIANO / 2),
          p = [c.x - c.tz * o, c.z + c.tx * o];
        // Donde se abre otra pista (la bifurcación de dos circuitos) no hay piano.
        if (this.borde(...p) > PIANO / 2 - 0.12 && (!q.cerrada ? k > 0 && k < n : true)) linea.push(p);
        else cerrar();
      }
      cerrar();
      return tiras;
    });
  }
  // Los de OSM, cortados donde pisan asfalto o el acceso; donde no hay, gomas afuera de las curvas y el muro de boxes.
  #muros(osm) {
    const out = [],
      cerca = new Grilla(),
      paso = (x, z, r) => this.borde(x, z) > r && this.borde(x, z, "acceso") > 1.5 && !this.cajas.some((c) => {
        const a = x - c.x,
          b = z - c.z;
        return Math.abs(a * c.ux + b * c.uz) < c.largo / 2 + 1 && Math.abs(b * c.ux - a * c.uz) < c.fondo / 2 + 1;
      }),
      sumar = (tipo, puntos, ok) => {
        let linea = [];
        const cerrar = () => (linea.length > 1 && out.push({ tipo, linea }), (linea = []));
        for (const p of puntos) ok(p) ? linea.push([p.x, p.z]) : cerrar();
        cerrar();
      };
    for (const m of osm) {
      for (let n = 1; n < m.linea.length; n++) cerca.capsula([...m.linea[n - 1], ...m.linea[n]], 30);
      sumar(m.tipo, cortes(m.linea, false, 2.5), (p) => paso(p.x, p.z, m.tipo === "gomas" ? 0.9 : 0.5));
    }
    const hay = (x, z, r) => cerca.en(x, z).some((c) => closest(x, z, c).d < r);
    for (const q of this.pistas) {
      if (q.tipo !== "pista") continue;
      const C = q.cortes,
        n = C.length - 1;
      for (const lado of [-1, 1]) {
        const puntos = C.map((c, k) => {
          const a = C[q.cerrada ? (k - 4 + n) % n : Math.max(0, k - 4)],
            b = C[q.cerrada ? (k + 4) % n : Math.min(n, k + 4)],
            giro = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz) / (8 * PASO),
            o = lado * (c.w / 2 + 20);
          return { x: c.x - c.tz * o, z: c.z + c.tx * o, afuera: -giro * lado > 1 / 180 };
        });
        sumar("gomas", puntos, (p) => p.afuera && this.borde(p.x, p.z) > 14 && paso(p.x, p.z, 6) && !hay(p.x, p.z, 28) && (!this.predio || dentro(this.predio, p.x, p.z)));
      }
    }
    // Muro entre la recta y la calle de boxes, frente al edificio.
    const caja = this.cajas.find((c) => c.boxes),
      calle = this.pistas.find((q) => q.tipo === "boxes");
    if (caja && calle)
      for (const lado of [-1, 1])
        sumar("muro", calle.cortes.map((c) => {
          const en = (o) => [c.x - c.tz * lado * (c.w / 2 + o), c.z + c.tx * lado * (c.w / 2 + o)];
          let hueco = 0;
          while (hueco < 40 && this.borde(...en(hueco), "pista") > 0) hueco += 0.5;
          const [x, z] = en(0.8);
          return { x, z, va: hueco > 1.8 && hueco < 40 && !hay(x, z, 8) && Math.abs((c.x - caja.x) * caja.ux + (c.z - caja.z) * caja.uz) < caja.largo / 2 + 30 };
        }), (p) => p.va && paso(p.x, p.z, 0.4));
    return out;
  }
}

/**
 * Lo que cae en la caja { X, Z, S } de una tesela, en pasos (cada `yield`, una pausa posible). alto(x, z): el terreno ya
 * con `altura`. lotes: { verde, suelo, pintura, solido }, cada uno con tri(a, b, c, color) y quad(a, b, c, d, color).
 */
export function* pasosPista(pista, alto, { X, Z, S }, { verde, suelo, pintura, solido }) {
  const en = (x, z) => x >= X && x < X + S && z >= Z && z < Z + S,
    Y = (x, z, h) => [x, alto(x, z) + h, z],
    // Punto a `o` metros a la derecha del corte.
    P = (c, o, h) => Y(c.x - c.tz * o, c.z + c.tx * o, h);
  let cuenta = 0;
  const franja = (lote, a, b, oa0, oa1, ob0, ob1, h0, h1, color) => lote.quad(P(a, oa0, h0), P(b, ob0, h0), P(b, ob1, h1), P(a, oa1, h1), color);
  const tierra = pista.datos.suelo === "tierra" ? COLOR.tierra : COLOR.pasto;
  for (const q of pista.pistas) {
    const C = q.cortes,
      color = q.tipo === "pista" ? COLOR.pista : COLOR.calle;
    for (let k = 1; k < C.length; k++) {
      const a = C[k - 1],
        b = C[k];
      if (!en((a.x + b.x) / 2, (a.z + b.z) / 2)) continue;
      if (++cuenta % 60 === 0) yield;
      const A = a.w / 2,
        B = b.w / 2;
      for (const [f, g] of [[-1, -0.33], [-0.33, 0.33], [0.33, 1]]) franja(suelo, a, b, f * A, g * A, f * B, g * B, 0.03, 0.03, color);
      for (const l of [-1, 1]) {
        const m = (o) => [(a.x + b.x) / 2 - ((a.tz + b.tz) / 2) * l * ((A + B) / 2 + o), (a.z + b.z) / 2 + ((a.tx + b.tx) / 2) * l * ((A + B) / 2 + o)];
        // Lo que cae sobre otra pista (empalmes, boxes, la bifurcación de dos circuitos) no se dibuja.
        if (pista.borde(...m(1.6)) > 1) {
          franja(verde, a, b, l * A, l * (A + 1), l * B, l * (B + 1), 0.02, -0.01, tierra);
          franja(verde, a, b, l * (A + 1), l * (A + 3.2), l * (B + 1), l * (B + 3.2), -0.01, -0.3, tierra);
        }
        if (q.tipo !== "acceso" && pista.borde(...m(-0.25)) > -0.5) franja(pintura, a, b, l * (A - 0.35), l * (A - 0.2), l * (B - 0.35), l * (B - 0.2), 0.036, 0.036, COLOR.blanco);
      }
    }
  }
  for (const p of pista.pianos)
    for (let k = 1; k < p.linea.length; k++) {
      const [ax, az] = p.linea[k - 1],
        [bx, bz] = p.linea[k];
      if (!en((ax + bx) / 2, (az + bz) / 2)) continue;
      const c = p.linea[Math.max(0, k - 2)],
        d = p.linea[Math.min(p.linea.length - 1, k + 1)],
        n = (u, v) => {
          const l = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1;
          return [(-(v[1] - u[1]) / l) * (PIANO / 2), ((v[0] - u[0]) / l) * (PIANO / 2)];
        },
        na = n(c, p.linea[k]),
        nb = n(p.linea[k - 1], d);
      // Dos bloques por corte (1,5 m): rojo y blanco.
      for (let t = 0; t < 2; t++) {
        const e = (f, s) => [ax + (bx - ax) * f + s * (na[0] + (nb[0] - na[0]) * f), az + (bz - az) * f + s * (na[1] + (nb[1] - na[1]) * f)],
          y = (r) => Y(...r, 0.045);
        pintura.quad(y(e(t / 2, -1)), y(e((t + 1) / 2, -1)), y(e((t + 1) / 2, 1)), y(e(t / 2, 1)), t ? COLOR.blanco : COLOR.rojo);
      }
    }
  yield;
  // Leca: el polígono de OSM, partido hasta 10 m para seguir el terreno.
  for (const anillo of pista.leca) {
    const ids = earcut(anillo.flat()),
      pila = [];
    for (let k = 0; k < ids.length; k += 3) pila.push([anillo[ids[k]], anillo[ids[k + 1]], anillo[ids[k + 2]]]);
    while (pila.length) {
      const t = pila.pop(),
        l = [0, 1, 2].map((k) => Math.hypot(t[k][0] - t[(k + 1) % 3][0], t[k][1] - t[(k + 1) % 3][1])),
        k = l.indexOf(Math.max(...l)),
        [a, b, c] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
      if (l[k] > 10) {
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        pila.push([a, m, c], [m, b, c]);
      } else if (en((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3)) verde.tri(Y(...a, 0.01), Y(...b, 0.01), Y(...c, 0.01), COLOR.leca);
    }
    yield;
  }
  // Muros: gomas apiladas (de a 2,5 m, una de cada tres pintada), guardarrail con sus postes, hormigón.
  for (const m of pista.muros)
    for (let k = 1; k < m.linea.length; k++) {
      const [ax, az] = m.linea[k - 1],
        [bx, bz] = m.linea[k];
      if (!en((ax + bx) / 2, (az + bz) / 2)) continue;
      if (++cuenta % 200 === 0) yield;
      const l = Math.hypot(bx - ax, bz - az) || 1,
        [r, h0, h1, color] = m.tipo === "gomas" ? [0.4, -0.25, 1, k % 3 ? COLOR.negro : k % 2 ? COLOR.blanco : COLOR.rojo] : m.tipo === "guardarrail" ? [0.05, 0.42, 0.78, COLOR.chapa] : [0.12, -0.25, 1, COLOR.gris],
        nx = (-(bz - az) / l) * r,
        nz = ((bx - ax) / l) * r,
        q = (x, z, s, h) => Y(x + nx * s, z + nz * s, h);
      for (const s of [-1, 1]) solido.quad(q(ax, az, s, h0), q(bx, bz, s, h0), q(bx, bz, s, h1), q(ax, az, s, h1), color);
      solido.quad(q(ax, az, -1, h1), q(bx, bz, -1, h1), q(bx, bz, 1, h1), q(ax, az, 1, h1), color);
      if (m.tipo === "guardarrail") solido.quad(q(ax, az, 0, -0.25), Y(ax + (nx * 2), az + nz * 2, -0.25), Y(ax + nx * 2, az + nz * 2, 0.78), q(ax, az, 0, 0.78), 0x6f7579);
    }
  yield;
  // Cuerpos en ejes de una caja: u a lo largo, v hacia la pista; altos sobre el piso más bajo de la huella.
  for (const c of pista.cajas) {
    if (!en(c.x, c.z)) continue;
    const vx = -c.uz * c.mira,
      vz = c.ux * c.mira,
      U = c.largo / 2,
      V = c.fondo / 2,
      xz = (u, v) => [c.x + c.ux * u + vx * v, c.z + c.uz * u + vz * v],
      esquinas = [[-U, -V], [U, -V], [U, V], [-U, V]].map(([u, v]) => alto(...xz(u, v))),
      piso = Math.max(...esquinas),
      bajo = Math.min(...esquinas) - 0.5 - piso,
      Q = (u, y, v) => {
        const [x, z] = xz(u, v);
        return [x, piso + y, z];
      },
      cubo = (u0, u1, y0, y1, v0, v1, color, techo = color) => {
        for (const v of [v0, v1]) solido.quad(Q(u0, y0, v), Q(u1, y0, v), Q(u1, y1, v), Q(u0, y1, v), color);
        for (const u of [u0, u1]) solido.quad(Q(u, y0, v0), Q(u, y0, v1), Q(u, y1, v1), Q(u, y1, v0), color);
        solido.quad(Q(u0, y1, v0), Q(u1, y1, v0), Q(u1, y1, v1), Q(u0, y1, v1), techo);
      };
    const gradas = (u0, u1, y0, v0, v1) => {
      const filas = Math.max(3, Math.round((v1 - v0) / 1.4)),
        f = (v1 - v0) / filas;
      cubo(u0, u1, y0, y0 + 0.9, v1 - 0.15, v1, 0xb4b3ad);
      for (let k = 0; k < filas; k++) {
        const v = v1 - k * f,
          y = y0 + 0.6 + k * 0.5;
        solido.quad(Q(u0, y, v), Q(u1, y, v), Q(u1, y + 0.5, v), Q(u0, y + 0.5, v), 0x8f8f8a);
        solido.quad(Q(u0, y + 0.5, v), Q(u1, y + 0.5, v), Q(u1, y + 0.5, v - f), Q(u0, y + 0.5, v - f), 0xb9b8b2);
      }
      const top = y0 + 0.6 + filas * 0.5;
      for (const u of [u0, u1]) solido.quad(Q(u, bajo, v0), Q(u, bajo, v1), Q(u, y0 + 0.6, v1), Q(u, top, v0), 0x9b9a94);
      solido.quad(Q(u0, bajo, v0), Q(u1, bajo, v0), Q(u1, top + 1, v0), Q(u0, top + 1, v0), 0x9b9a94);
    };
    if (!c.boxes) gradas(-U, U, 0, -V, V);
    else {
      const h = c.tribuna ? 4.4 : c.alto;
      cubo(-U, U, bajo, h, -V, V, 0xd8d8d3, 0x8d9296);
      // Portones de los boxes de cara a la pista, cartel corrido y la línea de ventanas del piso de arriba.
      const n = Math.max(1, Math.floor(c.largo / 6.5)),
        paso = c.largo / n;
      for (let k = 0; k < n; k++) {
        const u = -U + paso * (k + 0.5);
        solido.quad(Q(u - paso * 0.4, 0, V + 0.04), Q(u + paso * 0.4, 0, V + 0.04), Q(u + paso * 0.4, 3, V + 0.04), Q(u - paso * 0.4, 3, V + 0.04), k % 3 ? 0x2b3036 : 0x59626a);
      }
      solido.quad(Q(-U, 3.3, V + 0.05), Q(U, 3.3, V + 0.05), Q(U, 4.1, V + 0.05), Q(-U, 4.1, V + 0.05), 0x1f4f8f);
      if (c.tribuna) gradas(-U, U, h, -V, V);
      else if (h > 6) solido.quad(Q(-U + 1, 4.8, V + 0.05), Q(U - 1, 4.8, V + 0.05), Q(U - 1, h - 0.6, V + 0.05), Q(-U + 1, h - 0.6, V + 0.05), 0x35424d);
    }
    yield;
  }
  // La meta: damero de dos filas a lo ancho, los cajones de la largada detrás y el pórtico.
  const m = pista.vuelta[0],
    w = pista.pistas[0].cortes[0].w;
  if (!en(m.x, m.z)) return;
  const F = (s, o, h) => Y(m.x + m.tx * s - m.tz * o, m.z + m.tz * s + m.tx * o, h),
    raya = (s0, s1, o0, o1, color) => pintura.quad(F(s0, o0, 0.04), F(s1, o0, 0.04), F(s1, o1, 0.04), F(s0, o1, 0.04), color),
    n = Math.round(w / 0.8);
  for (let f = 0; f < 2; f++) for (let k = 0; k < n; k++) raya(f * 0.8, f * 0.8 + 0.8, -w / 2 + (k * w) / n, -w / 2 + ((k + 1) * w) / n, (f + k) % 2 ? COLOR.negro : COLOR.blanco);
  for (let k = 0; k < 20; k++) {
    const s = -8 - k * 8,
      o = (k % 2 ? 1 : -1) * w * 0.2;
    raya(s, s + 0.15, o - 1.2, o + 1.2, COLOR.blanco);
    for (const l of [-1.2, 1.05]) raya(s - 1.5, s, o + l, o + l + 0.15, COLOR.blanco);
  }
  if (pista.portico.length) {
    const alza = Math.max(...pista.portico.map((p) => alto(...p)));
    const viga = (s0, s1, o0, o1, y0, y1, color) => {
      const Q = (s, o, y) => [m.x + m.tx * s - m.tz * o, alza + y, m.z + m.tz * s + m.tx * o];
      for (const s of [s0, s1]) solido.quad(Q(s, o0, y0), Q(s, o1, y0), Q(s, o1, y1), Q(s, o0, y1), color);
      for (const o of [o0, o1]) solido.quad(Q(s0, o, y0), Q(s1, o, y0), Q(s1, o, y1), Q(s0, o, y1), color);
      for (const y of [y0, y1]) solido.quad(Q(s0, o0, y), Q(s1, o0, y), Q(s1, o1, y), Q(s0, o1, y), color);
    };
    const o = w / 2 + 1.6;
    for (const l of [-1, 1]) viga(-0.15, 0.15, l * o - 0.15, l * o + 0.15, -1, 6.6, 0x30363c);
    viga(-0.2, 0.2, -o, o, 5.5, 6.6, 0x1f4f8f);
    for (let k = -2; k <= 2; k++) viga(-0.3, -0.2, k * 0.7 - 0.2, k * 0.7 + 0.2, 4.95, 5.4, 0x17191b);
  }
}
export function armarPista(...args) {
  for (const _ of pasosPista(...args));
}

/** La pista de esta tesela, o null. Una por mundo: la comparten todas sus teselas y queda en world.pistas. */
export async function pistaCerca(world, project, X, Z, S, bajar = (id) => fetch("/autodromos/" + id + ".json").then((r) => (r.ok ? r.json() : Promise.reject(Error(r.status))))) {
  for (const a of AUTODROMOS) {
    const [u, v] = project(a.lat, a.lon),
      x = (u - world.x) * world.size,
      z = (v - world.z) * world.size;
    if (x < X - 1700 || x > X + S + 1700 || z < Z - 1700 || z > Z + S + 1700) continue;
    world.pistas ??= [];
    world.pistasPedidas ??= new Map();
    if (!world.pistasPedidas.has(a.id))
      world.pistasPedidas.set(a.id, bajar(a.id).then((datos) => {
        const pista = new Pista(datos, { x, z, k: (world.size * 16384) / (40075017 * Math.cos((a.lat * Math.PI) / 180)) });
        world.pistas.push(pista);
        return pista;
      }).catch((e) => {
        // Sin los datos queda el terreno de siempre; se vuelve a pedir con la próxima tesela.
        console.warn("autódromo", e);
        world.pistasPedidas.delete(a.id);
        return null;
      }));
    return world.pistasPedidas.get(a.id);
  }
  return null;
}
/** El autódromo en el que está (x, z), o null. */
export const pistaEn = (world, x, z) => world?.pistas?.find((p) => p.adentro(x, z)) || null;
