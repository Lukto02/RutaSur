// Las cuentas del relieve lejano por niveles (lod.js), sin three.js ni navegador: las usan el juego, el trabajador (lod.worker.js)
// y las pruebas. Todo va en teselas z14 (u al este, v al sur), el mismo sistema que el mundo: un trozo z14 es justo una tesela del
// juego y cuando ésta se carga, el trozo no se dibuja.
import { capaGruesa, enCapa, enNumeros, nieve as nieveEn, VUELTA } from "./geologia.js";
import { biome, biomeOf } from "../vegetacion/biomes.js";
import { mezclaCentro, pesoCentro } from "../centro/centro.js";
import { aspecto } from "./agua.js";

export const CELDAS = 64, // celdas por lado de un trozo
  LADO = CELDAS + 1,
  FINO = 14, // el nivel más fino: el lado de una tesela del juego (~2 km) y celdas de ~32 m
  GRUESO = 11, // el más grueso: ~17 km de lado, celdas de ~260 m
  // Un trozo se parte en cuatro cuando está a menos de PARTE veces su lado.
  PARTE = 1.6;
export const lado = (z) => 2 ** (FINO - z);
export const clave = (z, x, y) => z + "/" + x + "/" + y;
/** De (u, v) a la caja del trozo, en teselas z14. */
export const distancia = (z, x, y, u, v) => {
  const s = lado(z);
  return Math.hypot(Math.max(x * s - u, 0, u - (x + 1) * s), Math.max(y * s - v, 0, v - (y + 1) * s));
};
/**
 * Dónde se funde un nivel con el de arriba, en teselas z14 desde la cámara: [empieza, termina]. Termina donde ya puede estar
 * dibujado el trozo grueso vecino; el grueso empieza a fundirse recién después, así que en el borde compartido los dos usan la
 * altura gruesa y no hay grieta.
 */
export const fundido = (z) => [2 * PARTE * lado(z) * 0.93, 2 * PARTE * lado(z)];

/**
 * Qué trozos dibujar desde (u, v). listo(clave): ya está armado; cargada(i, j): hay tesela del juego ahí; radio en teselas.
 * Devuelve { dibujar: [{ z, x, y, clave, tapado }], pedir: [{ z, x, y, clave, d }], usados: Set }. Un trozo que tendría que estar partido
 * se dibuja entero hasta que estén sus cuatro hijos: nunca queda un hueco. `tapado`: tiene teselas del juego adentro (se recorta).
 */
export function elige(u, v, radio, listo, cargada) {
  const pedir = new Map(),
    usados = new Set();
  const falta = (z, x, y, k) => pedir.has(k) || pedir.set(k, { z, x, y, clave: k, d: distancia(z, x, y, u, v) });
  const visita = (z, x, y) => {
    if (distancia(z, x, y, u, v) > radio) return [];
    const k = clave(z, x, y),
      hay = listo(k);
    usados.add(k);
    if (!hay) falta(z, x, y, k);
    if (z === FINO) return cargada(x, y) ? [] : hay ? [{ z, x, y, clave: k }] : null;
    let tapado = false;
    if (distancia(z, x, y, u, v) < PARTE * lado(z)) {
      const hijos = [];
      let entero = true;
      for (let q = 0; q < 4; q++) {
        const h = visita(z + 1, 2 * x + (q & 1), 2 * y + (q >> 1));
        if (h) hijos.push(...h);
        else entero = false;
      }
      if (entero) return hijos;
      const s = lado(z);
      if (s <= 8) for (let i = x * s; i < (x + 1) * s && !tapado; i++) for (let j = y * s; j < (y + 1) * s && !tapado; j++) tapado = !!cargada(i, j);
    }
    return hay ? [{ z, x, y, clave: k, tapado }] : null;
  };
  const dibujar = [],
    S = lado(GRUESO);
  for (let x = Math.floor((u - radio) / S); x <= Math.floor((u + radio) / S); x++)
    for (let y = Math.floor((v - radio) / S); y <= Math.floor((v + radio) / S); y++) dibujar.push(...(visita(GRUESO, x, y) || []));
  // Primero lo grueso (tapa el hueco enseguida) y, en cada nivel, lo más cercano.
  return { dibujar, usados, pedir: [...pedir.values()].sort((a, b) => a.z - b.z || a.d - b.d) };
}

/** Índices de un trozo: la grilla y una falda alrededor, que cuelga y tapa cualquier diferencia con el vecino. */
export function indices() {
  const idx = [];
  for (let b = 0; b < CELDAS; b++)
    for (let a = 0; a < CELDAS; a++) {
      const p = b * LADO + a;
      idx.push(p, p + LADO, p + 1, p + 1, p + LADO, p + LADO + 1);
    }
  const borde = contorno(),
    n = LADO * LADO;
  for (let k = 0; k < borde.length; k++) {
    const q = (k + 1) % borde.length;
    // La cara, hacia afuera.
    idx.push(borde[k], borde[q], n + k, borde[q], n + q, n + k);
  }
  return new Uint16Array(idx);
}
/** Los vértices del borde, dando la vuelta (norte, este, sur, oeste). */
export function contorno() {
  const out = [];
  for (let a = 0; a < CELDAS; a++) out.push(a);
  for (let b = 0; b < CELDAS; b++) out.push(b * LADO + CELDAS);
  for (let a = CELDAS; a > 0; a--) out.push(CELDAS * LADO + a);
  for (let b = CELDAS; b > 0; b--) out.push(b * LADO);
  return out;
}
/** (a, b, falda) de cada vértice: igual para todos los trozos. */
export function grilla() {
  const borde = contorno(),
    pos = new Float32Array((LADO * LADO + borde.length) * 3);
  let p = 0;
  for (let b = 0; b < LADO; b++) for (let a = 0; a < LADO; a++) pos.set([a, b, 0], 3 * p++);
  for (const k of borde) pos.set([k % LADO, Math.floor(k / LADO), 1], 3 * p++);
  return pos;
}

/**
 * Altura del DEM del nivel de un trozo en (u, v). dem(dz, x, y): { h, n } de la tesela o null; el nivel del DEM es el del trozo
 * menos 2 (z12, ~16 m por píxel, para el más fino). Entre teselas lee los píxeles de las dos: dos trozos vecinos dan lo mismo.
 */
export function muestreador(z, dem) {
  const dz = z - 2,
    s = lado(dz);
  let ux = NaN,
    uy = NaN,
    u0 = null;
  const tesela = (x, y) => (x === ux && y === uy ? u0 : ((ux = x), (uy = y), (u0 = dem(dz, x, y))));
  return (u, v) => {
    const x = Math.floor(u / s),
      y = Math.floor(v / s),
      t = tesela(x, y);
    if (!t) return null;
    const n = t.n,
      px = (u / s - x) * n - 0.5,
      py = (v / s - y) * n - 0.5,
      a = Math.floor(px),
      b = Math.floor(py),
      f = px - a,
      g = py - b;
    let h;
    if (a >= 0 && b >= 0 && a < n - 1 && b < n - 1) {
      const p = b * n + a;
      h = (t.h[p] * (1 - f) + t.h[p + 1] * f) * (1 - g) + (t.h[p + n] * (1 - f) + t.h[p + n + 1] * f) * g;
    } else {
      const at = (c, d) => {
        const ox = c < 0 ? -1 : c >= n ? 1 : 0,
          oy = d < 0 ? -1 : d >= n ? 1 : 0,
          o = ox || oy ? dem(dz, x + ox, y + oy) : t;
        // Vecina de otra fuente (otro tamaño): proporcional.
        if (o) return o.h[Math.floor(((d - oy * n) / n) * o.n) * o.n + Math.floor(((c - ox * n) / n) * o.n)];
        return t.h[Math.min(n - 1, Math.max(0, d)) * n + Math.min(n - 1, Math.max(0, c))];
      };
      h = (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g;
      ux = NaN;
    }
    const k = pesoCentro(u, v); // el centro porteño, a 22 m (centro.js)
    return k ? mezclaCentro(k, h) : h;
  };
}
/** Las teselas de DEM que toca un trozo (con una celda de margen, para las normales) y las del nivel de arriba. */
export function demDe(z, x, y) {
  const out = [];
  for (const [nz, X, Y, S] of [[z, x, y, 1], ...(z > GRUESO ? [[z - 1, x / 2, y / 2, 0.5]] : [])]) {
    const dz = nz - 2,
      e = 0.05;
    for (let a = Math.floor((X - e) / 4); a <= Math.floor((X + S + e) / 4); a++) for (let b = Math.floor((Y - e) / 4); b <= Math.floor((Y + S + e) / 4); b++) out.push([dz, a, b]);
  }
  return out;
}

/**
 * Alturas y normales de un trozo. metros: lado de una tesela z14 en ese lugar. { alt: [propia, la del nivel de arriba] por vértice,
 * nor: Int8 [x, z propias, x, z de arriba], min, max }. La de arriba está interpolada en los mismos triángulos con los que se
 * dibuja el trozo grueso.
 */
export function alturas(z, x, y, metros, dem) {
  const s = lado(z),
    W = LADO + 4, // dos celdas de margen: las normales de arriba necesitan un vecino a dos celdas
    grid = (nivel, paso) => {
      const at = muestreador(nivel, dem),
        out = new Float32Array(W * W).fill(NaN);
      let ultimo = 0;
      for (let b = 0; b < W; b += paso)
        for (let a = 0; a < W; a += paso) {
          const h = at((x + (a - 2) / CELDAS) * s, (y + (b - 2) / CELDAS) * s);
          if (h != null) ultimo = h;
          out[b * W + a] = h ?? ultimo;
        }
      return out;
    },
    own = grid(z, 1),
    up = z > GRUESO ? grid(z - 1, 2) : own;
  const paso = (s * metros) / CELDAS,
    normal = (H, a, b, e) => {
      const gx = (H[b * W + a + e] - H[b * W + a - e]) / (2 * e * paso),
        gz = (H[(b + e) * W + a] - H[(b - e) * W + a]) / (2 * e * paso),
        l = 127 / Math.hypot(gx, 1, gz);
      return [-gx * l, -gz * l];
    };
  const borde = contorno(),
    total = LADO * LADO + borde.length,
    alt = new Float32Array(total * 2),
    nor = new Int8Array(total * 4);
  let min = Infinity,
    max = -Infinity;
  for (let j = 0; j < LADO; j++)
    for (let i = 0; i < LADO; i++) {
      const a = i + 2,
        b = j + 2,
        p = j * LADO + i,
        h = own[b * W + a];
      let c = h,
        n = normal(own, a, b, 1),
        m = n;
      if (up !== own) {
        const oa = i & 1,
          ob = j & 1,
          // Los dos puntos gruesos entre los que cae: sobre un lado o, en el medio del cuadro, sobre su diagonal.
          [p1, p2] = oa && ob ? [[a + 1, b - 1], [a - 1, b + 1]] : [[a - oa, b - ob], [a + oa, b + ob]];
        c = (up[p1[1] * W + p1[0]] + up[p2[1] * W + p2[0]]) / 2;
        const n1 = normalArriba(normal, up, p1, W),
          n2 = normalArriba(normal, up, p2, W);
        m = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2];
      }
      alt[2 * p] = h;
      alt[2 * p + 1] = c;
      nor.set([Math.round(n[0]), Math.round(n[1]), Math.round(m[0]), Math.round(m[1])], 4 * p);
      min = Math.min(min, h, c);
      max = Math.max(max, h, c);
    }
  borde.forEach((k, q) => {
    const p = LADO * LADO + q;
    alt.copyWithin(2 * p, 2 * k, 2 * k + 2);
    nor.copyWithin(4 * p, 4 * k, 4 * k + 4);
  });
  return { alt, nor, min, max };
}
const normalArriba = (normal, H, [a, b], W) => normal(H, Math.min(W - 3, Math.max(2, a)), Math.min(W - 3, Math.max(2, b)), 2);

/** Altura de la malla propia de un trozo en (a, b), en celdas: sobre el triángulo que se dibuja. */
export function sobreMalla(alt, a, b) {
  const i = Math.min(CELDAS - 1, Math.max(0, Math.floor(a))),
    j = Math.min(CELDAS - 1, Math.max(0, Math.floor(b))),
    f = a - i,
    g = b - j,
    h = (x, y) => alt[2 * (y * LADO + x)];
  return f + g <= 1 ? h(i, j) + (h(i + 1, j) - h(i, j)) * f + (h(i, j + 1) - h(i, j)) * g : h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - f) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - g);
}

// ------------------------------------------------------------------ color
const LIN = Float32Array.from({ length: 256 }, (_, k) => ((k /= 255) <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4)),
  GAMMA = Uint8Array.from({ length: 4097 }, (_, k) => ((k /= 4096), Math.round(255 * (k <= 0.0031308 ? k * 12.92 : 1.055 * k ** (1 / 2.4) - 0.055)))),
  a8 = (x) => GAMMA[x <= 0 ? 0 : x >= 1 ? 4096 : (x * 4096) | 0],
  hex = (h) => [LIN[(h >> 16) & 255], LIN[(h >> 8) & 255], LIN[h & 255]],
  lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b,
  sm = (a, b, x) => ((x = Math.min(1, Math.max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x)),
  VERDE = hex(0x81965a),
  // Color medio (lineal) de la textura de pasto de world.js: de lejos es lo que se ve.
  PASTO = [0.284, 0.2324, 0.1368],
  GRANO = 0.218;
/** Lo que el sombreador del suelo (world.js) toma del bioma, en números: los mismos valores de fábrica. */
export function suelo(b) {
  const p = b.pasto == null ? null : hex(b.pasto),
    k = (x) => Math.min(1.8, Math.max(0.4, x)),
    tierra = b.tierra ?? 0x8c7358,
    mezcla = (a, c) => [16, 8, 0].reduce((s, q) => s | (Math.round((((a >> q) & 255) + ((c >> q) & 255)) / 2) << q), 0);
  return [
    ...hex(tierra),
    ...(p ? [k(p[0] / VERDE[0]), k(p[1] / VERDE[1]), k(p[2] / VERDE[2]), Math.min(0.3, Math.max(0, (p[0] / p[1]) * 1.5 - 1.08))] : [1, 1, 1, 0]),
    b.id === "serrano" || b.id === "pastizal" ? 0.42 : 1,
    ...hex(b.paja?.[0] ?? b.pasto ?? 0x8f9865),
    b.paja?.[1] ?? 0,
    ...hex(b.roca ?? mezcla(tierra, 0x8f8a82)),
    ...enNumeros(b.geo), // 15 a 23: la roca (geologia.js)
  ];
}
export const latLon = (u, v) => [(Math.atan(Math.sinh(Math.PI * (1 - (2 * v) / 16384))) * 180) / Math.PI, (u * 360) / 16384 - 180];

/**
 * El color del suelo de un trozo, como lo daría de lejos el sombreador de world.js: la curva de la foto, el tinte del bioma, la paja
 * de las sierras y la tierra o la roca de las pendientes. rgba: la foto Sentinel-2 (n × n); agua: RGBA con el color del agua y, en
 * alfa, cuánta hay (o null). Devuelve RGBA sRGB; en alfa, el agua.
 */
export function colorea(rgba, n, { z, x, y, alt, nor, agua, nieve = 5000, linea = Infinity, metros = 2445 }) {
  const s = lado(z),
    out = new Uint8Array(n * n * 4),
    // El bioma en las esquinas de las teselas z14 que tocan el trozo, como `esquinas` en world.js, y mezclado adentro.
    E = Math.max(1, s),
    esq = [];
  for (let j = 0; j <= E; j++)
    for (let i = 0; i <= E; i++) {
      const q = 2 * (Math.round((j * CELDAS) / E) * LADO + Math.round((i * CELDAS) / E));
      esq.push(suelo(biomeOf(biome(...latLon((x + i / E) * s, (y + j / E) * s), alt[q]))));
    }
  const V = new Float32Array(24),
    // Lo de las pendientes, entero cerca; lejos cada celda promedia laderas y manda la foto.
    ladera = [0.25, 0.45, 0.7, 0.9][z - GRUESO] ?? 0.85;
  // Metros absolutos, como los cuenta el sombreador (roca.js): el estrato y la mancha de nieve siguen de cerca a lejos.
  const X0 = (x * s * metros) % VUELTA,
    Z0 = (y * s * metros) % VUELTA,
    paso = (s * metros) / n;
  let celda = -1,
    A,
    B,
    C,
    D;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const p = 4 * (j * n + i),
        fx = ((i + 0.5) / n) * E,
        fy = ((j + 0.5) / n) * E,
        ei = Math.floor(fx),
        ej = Math.floor(fy),
        e = ej * (E + 1) + ei;
      if (e !== celda) ((celda = e), (A = esq[e]), (B = esq[e + 1]), (C = esq[e + E + 1]), (D = esq[e + E + 2]));
      const f = fx - ei,
        g = fy - ej;
      for (let k = 0; k < 24; k++) V[k] = (A[k] * (1 - f) + B[k] * f) * (1 - g) + (C[k] * (1 - f) + D[k] * f) * g;
      let r = LIN[rgba[p]],
        gr = LIN[rgba[p + 1]],
        b = LIN[rgba[p + 2]];
      const nx = Math.round(((i + 0.5) / n) * CELDAS),
        q = Math.round(((j + 0.5) / n) * CELDAS) * LADO + nx,
        ax = nor[4 * q] / 127,
        az = nor[4 * q + 1] / 127,
        steep = 1 - Math.sqrt(Math.max(0, 1 - ax * ax - az * az)),
        blanco = sm(0.42, 0.62, Math.min(r, gr, b)) * sm(nieve - 900, nieve - 300, alt[2 * q]);
      const r0 = r,
        g0 = gr,
        b0 = b;
      // La luminancia de la foto (ya trae sol).
      const pl = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
      let tl = Math.pow(pl + 1e-4, 0.85) * 0.8;
      if (tl >= 0.35) tl = 0.35 + 0.15 * (1 - Math.exp(-(tl - 0.35) / 0.15));
      const k0 = tl / Math.max(pl, 1e-4);
      r *= k0;
      gr *= k0;
      b *= k0;
      // Lo azulado (sombras largas), a la tierra.
      const bl = Math.min(1, Math.max(0, ((b - Math.max(r, gr * 0.97)) / Math.max(b, 0.001)) * 6)),
        ts = lum(V[0], V[1], V[2]);
      if (bl > 0) {
        const L = Math.min(lum(r, gr, b), 0.26);
        r += (L * (0.4 + (0.6 * V[0]) / ts) - r) * bl;
        gr += (L * (0.4 + (0.6 * V[1]) / ts) - gr) * bl;
        b += (L * (0.4 + (0.6 * V[2]) / ts) - b) * bl;
      }
      const hi = Math.max(r, gr, b),
        sat = (hi - Math.min(r, gr, b)) / Math.max(hi, 0.001);
      if (sat > V[7]) {
        const L = lum(r, gr, b),
          w = V[7] / sat;
        r = L + (r - L) * w;
        gr = L + (gr - L) * w;
        b = L + (b - L) * w;
      }
      // Lo verde, teñido por el pasto del bioma.
      const verde = Math.min(1, Math.max(0, ((gr - Math.max(r, b)) / Math.max(gr, 0.001)) * 2.5));
      if (verde > 0) {
        let c0 = r * V[3],
          c1 = gr * V[4],
          c2 = b * V[5];
        const L = lum(c0, c1, c2);
        c0 += (L - c0) * V[6];
        c1 += (L - c1) * V[6];
        c2 += (L - c2) * V[6];
        r += (c0 - r) * verde;
        gr += (c1 - gr) * verde;
        b += (c2 - b) * verde;
      }
      const paja = V[11];
      if (paja > 0) {
        const w = 0.795 * 0.96 * Math.min(1.35, Math.max(0.6, 0.62 + (0.38 * lum(r, gr, b)) / lum(V[8], V[9], V[10]))),
          bare = Math.min(1, 0.18 + 1.6 * steep);
        r += ((V[8] * w * 0.95) * (1 - bare) + V[12] * 0.7 * bare - r) * paja;
        gr += ((V[9] * w * 0.985) * (1 - bare) + V[13] * 0.7 * bare - gr) * paja;
        b += ((V[10] * w * 0.93) * (1 - bare) + V[14] * 0.7 * bare - b) * paja;
      }
      const cuesta = ladera * sm(0.08, 0.19, steep);
      if (cuesta > 0) {
        const sierra = paja > 0.001 ? 1 : 0,
          roca = sm(V[22], V[22] + 0.12, steep),
          pasto = 1 - sm(0.15, 0.3, steep);
        // La roca de la zona: las capas gruesas y el tono de la foto, como rocaCara (roca.js) promediada.
        const [cual, tono] = roca > 0 ? capaGruesa(enCapa(X0 + (i + 0.5) * paso, alt[2 * q], Z0 + (j + 0.5) * paso)) : [0, 0.5],
          w2 = cual * (0.35 + 0.65 * V[21]),
          luzR = 0.96 * (1 + V[21] * (tono - 0.5) * 0.8),
          lA = lum(V[15], V[16], V[17]) / Math.max(0.004, lum(r, gr, b)),
          kF = V[23] * (1 - verde),
          foto = [r, gr, b];
        for (let c = 0; c < 3; c++) {
          const verdeL = sierra ? V[8 + c] * 0.905 : PASTO[c] * [0.5, 0.78, 0.4][c] * 1.15 * V[3 + c],
            suave = V[c] + (verdeL - V[c]) * pasto,
            piedra = (V[15 + c] + (V[18 + c] - V[15 + c]) * w2) * luzR * (1 + (Math.min(1.7, Math.max(0.5, (foto[c] * lA) / V[15 + c])) - 1) * kF),
            cara = suave + (piedra - suave) * roca;
          if (c === 0) r += (cara - r) * cuesta;
          else if (c === 1) gr += (cara - gr) * cuesta;
          else b += (cara - b) * cuesta;
        }
      }
      r *= 1.04;
      gr *= 1.04;
      b *= 1.04;
      if (blanco > 0) {
        r += (r0 * 0.8 - r) * blanco;
        gr += (g0 * 0.8 - gr) * blanco;
        b += (b0 * 0.8 - b) * blanco;
      }
      // La nieve del mes (geologia.js), como el suelo cercano.
      const nv = nieveEn(X0 + (i + 0.5) * paso, alt[2 * q], Z0 + (j + 0.5) * paso, ax, 1 - steep, az, linea);
      if (nv > 0) {
        r += (0.5 - r) * nv;
        gr += (0.53 - gr) * nv;
        b += (0.59 - b) * nv;
      }
      const w = agua ? agua[p + 3] / 255 : 0;
      if (w > 0) {
        r += (LIN[agua[p]] - r) * w;
        gr += (LIN[agua[p + 1]] - gr) * w;
        b += (LIN[agua[p + 2]] - b) * w;
      }
      out[p] = a8(r);
      out[p + 1] = a8(gr);
      out[p + 2] = a8(b);
      out[p + 3] = Math.round(255 * w);
    }
  return out;
}

/** Color y área de cada cuerpo de agua: `aspecto` (agua.js) en texto para un canvas. */
export function tinte(cls, lat, lon, area) {
  const { color } = aspecto(cls, lat, lon, area);
  return "rgb(" + color.map((c) => a8(c)).join() + ")";
}

// ------------------------------------------------------------------ árboles
/** Alto del monte (m) y forma (0 frondosa, 1 en punta) por bioma: lo que ponen de cerca campo.js y foliage.js. */
const MONTE = {
  pampa: [15, 0], espinal: [7, 0], monte: [5, 0], estepa: [10, 1], bosque: [18, 0.45], chaco: [8, 0], chacoHumedo: [10, 0], yungas: [15, 0], selva: [18, 0],
  delta: [12, 0], ibera: [11, 0], puna: [4, 0], altosAndes: [5, 0], campos: [14, 0.3], serrano: [5.5, 0], pastizal: [8, 0.6], costa: [12, 0.7],
};
export const MATAS = 88; // por lado de un trozo z14: una cada ~24 m
/**
 * El monte de un trozo z14: una mata de copas cada ~24 m donde la cobertura (WorldCover, clase 10) dice árboles.
 * clase(fx, fy): la clase en fracciones del trozo; tex: el RGBA de `colorea` (n × n). Devuelve
 * { sitio: Float32 [x, y, z en m desde la esquina], tinte: Uint8 [r, g, b sRGB, orden], porte: Uint8 [alto en dm, forma] }, de la que se
 * queda hasta más lejos a la que se va primero.
 */
export function matas(x, y, metros, alt, clase, tex, n) {
  let semilla = (x * 73856093) ^ (y * 19349663);
  const azar = () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const b = biomeOf(biome(...latLon(x + 0.5, y + 0.5), alt[2 * ((LADO * LADO) >> 1)])),
    [alto, punta] = MONTE[b.id] || [9, 0],
    cuantas = Math.min(1, 0.5 + 0.5 * (b.denso ?? 0.6)),
    list = [];
  for (let j = 0; j < MATAS; j++)
    for (let i = 0; i < MATAS; i++) {
      const fx = (i + 0.1 + 0.8 * azar()) / MATAS,
        fy = (j + 0.1 + 0.8 * azar()) / MATAS,
        t = azar(),
        h = azar(),
        q = azar(),
        o = azar(),
        c = clase(fx, fy);
      if ((c !== 10 && c !== 95) || t > cuantas) continue;
      const p = 4 * (Math.floor(fy * n) * n + Math.floor(fx * n));
      if (tex[p + 3] > 90) continue; // agua
      // El color del lugar, llevado a hoja: la foto de la selva es verde flúor y la del monte seco, casi tierra.
      const L = Math.max(34, 0.3 * tex[p] + 0.59 * tex[p + 1] + 0.11 * tex[p + 2]);
      list.push([o, fx, fy, alto * (0.75 + 0.5 * h), q < punta ? 1 : 0, 0.35 * tex[p] + 0.65 * 0.98 * L, 0.35 * tex[p + 1] + 0.65 * 1.1 * L, 0.35 * tex[p + 2] + 0.65 * 0.72 * L]);
    }
  list.sort((p, q) => p[0] - q[0]);
  const N = list.length,
    sitio = new Float32Array(3 * N),
    tint = new Uint8Array(4 * N),
    porte = new Uint8Array(2 * N);
  list.forEach(([, fx, fy, h, f, r, g, bl], k) => {
    sitio.set([fx * metros, sobreMalla(alt, fx * CELDAS, fy * CELDAS), fy * metros], 3 * k);
    tint.set([r, g, bl, Math.floor((255 * k) / N)], 4 * k);
    porte.set([Math.min(255, Math.round(h * 10)), f * 255], 2 * k);
  });
  return { sitio, tinte: tint, porte };
}
