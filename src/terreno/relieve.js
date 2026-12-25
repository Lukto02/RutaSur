// Relieve conducible: el terreno de una tesela ajustado a las calzadas y a los cursos de agua.
//
// Qué pasaba: el auto y las calles iban pegados al modelo de elevación (30 m por píxel, un modelo de
// SUPERFICIE con ruido de 1 a 3 m). Sobre una ruta eso es una calzada que sube y baja cada 30 m, que se
// inclina de costado con la ladera, y un terreno que asoma por encima del asfalto donde el modelo es
// cóncavo. Los ríos y arroyos no tenían cauce y el agua de los lagos seguía la pendiente del terreno.
//
// Qué hace este módulo (sin three.js, para probarlo en node):
// 1. Rasante de cada calle: las alturas del terreno muestreadas cada ≤ 10 m sobre la red de calles se
//    suavizan sobre el grafo (membrana: w·(h − b) − σ²·h'' = 0, núcleo simétrico: respeta las pendientes
//    parejas y saca el ruido). Los cruces comparten nudo, así que dos calles que se cruzan quedan a la
//    misma altura. Cerca del borde de la tesela la rasante vuelve al dato (la tesela vecina hace lo mismo
//    y no queda escalón). Las rutas fuera de las zonas urbanas van sobre un terraplén bajo.
// 2. Sección transversal: calzada a nivel de costado (bombeo configurable), banquina con 4 % de caída,
//    talud de terraplén o de desmonte con la pendiente de la clase de calle y cuneta en V en las rutas
//    rurales. Lo que no alcanza a llegar al terreno se esfuma al final del radio de influencia.
// 3. Agua: arroyos, ríos y canales (líneas) cavan un cauce trapezoidal bajo un pelo de agua que siempre
//    baja en el sentido de la línea; los espejos de agua (polígonos) quedan planos y el fondo se hunde.
// 4. Malla: grilla de 128 × 128 que se subdivide (2, 4 u 8 veces) sólo en las celdas donde el terreno
//    ajustado se aparta de la grilla gruesa más que `tol`; los bordes con celdas más gruesas siguen la
//    arista gruesa (sin grietas) y el borde de la tesela lleva un faldón para tapar las diferencias con
//    la vecina.

import { adentro, cercania, esFuente } from "./agua-fuentes.js";
import { aguaEn, brazos, CampoAgua, CANALES, cauceDe, empalmar, encauzado, holgura, lechoDe, TOPE } from "./agua.js";

import { bankVectors, betweenLegs, borderWindow, byTile, cutTan, fillTan, heightOn, hillK, hillSlope, MAIN, mountainField, shiftField, solveProfile } from "./montana.js";
import { VECINAS } from "../calles/rasante.js";

const GRID = 32; // celda del índice de tramos (m)
const STEP = 10; // muestreo de la rasante (m)
const MANOS_HUECO = 5, // cantero más ancho (m) con que las dos manos van a la misma altura (atarManos)
  MANOS_DIF = 3.5,
  MANOS_K = 20;
const PIN = 120; // en los últimos PIN m antes del borde de la tesela, la rasante vuelve al dato
const MASK = 4; // celda de las máscaras de agua y de zona urbana (m)
const MARGIN = 64; // las máscaras cubren la tesela más este margen (el buffer del mapa base)

// Parámetros por clase del mapa base (OpenMapTiles). sigma: largo de suavizado de la rasante (m); emb:
// alto del terraplén en zona rural (m); sh: banquina (m); fill / cut: talud de terraplén y de desmonte
// (horizontal por 1 vertical); dw / dd: ancho y hondo de la cuneta (m); dev: cuánto puede apartarse la
// rasante del terreno (m).
export const CLASES = {
  motorway: {
    sigma: 80,
    emb: 1.2,
    sh: 3,
    fill: 3,
    cut: 1.5,
    dw: 4,
    dd: 0.9,
    dev: 4,
  },
  trunk: {
    sigma: 70,
    emb: 1.0,
    sh: 2.5,
    fill: 3,
    cut: 1.5,
    dw: 4,
    dd: 0.8,
    dev: 4,
  },
  primary: {
    sigma: 55,
    emb: 0.8,
    sh: 2,
    fill: 2.5,
    cut: 1.25,
    dw: 3.5,
    dd: 0.7,
    dev: 3.5,
  },
  secondary: {
    sigma: 45,
    emb: 0.6,
    sh: 1.5,
    fill: 2,
    cut: 1,
    dw: 3,
    dd: 0.6,
    dev: 3,
  },
  tertiary: {
    sigma: 40,
    emb: 0.4,
    sh: 1.2,
    fill: 2,
    cut: 1,
    dw: 3,
    dd: 0.5,
    dev: 3,
  },
  minor: {
    sigma: 25,
    emb: 0,
    sh: 0.6,
    fill: 1.5,
    cut: 1,
    dw: 2.5,
    dd: 0.4,
    dev: 2,
  },
  service: {
    sigma: 20,
    emb: 0,
    sh: 0.3,
    fill: 1.5,
    cut: 1,
    dw: 0,
    dd: 0,
    dev: 1.5,
  },
  track: {
    sigma: 20,
    emb: 0,
    sh: 0.3,
    fill: 1.5,
    cut: 1,
    dw: 2,
    dd: 0.3,
    dev: 1.5,
  },
};
// Cauces por clase de la capa waterway: ancho del fondo (m), hondo bajo el pelo de agua (m) y cuánto
// baja el agua bajo el terreno de la orilla (m).
export const CAUCES = {
  river: { w: 10, d: 2, f: 0.8 },
  canal: { w: 6, d: 1.6, f: 0.6 },
  stream: { w: 2.5, d: 0.8, f: 0.5 },
  drain: { w: 2, d: 0.7, f: 0.4 },
  ditch: { w: 1.2, d: 0.5, f: 0.3 },
};
export const CANAL = 1.5; // vereda que queda entre una calle y la pared de un canal de piedra (m)
const BANK = 1.5; // talud de las orillas (horizontal por 1 vertical)
// Zanja de las calles de tierra en zona urbana (eval): ancho y hondo en V (m). Arranca a 0,3 m del borde
// de la calzada (la banquina urbana); barrio.js pone el agua, el pasto y las alcantarillas de las entradas.
export const ZANJA = { w: 2.2, d: 0.6 };
// ?relieve=0 en la dirección: el suelo como antes (la altura del DEM y nada más), para comparar.
export const RELIEF_ON = !(
  globalThis.location &&
  new URLSearchParams(globalThis.location.search).get("relieve") === "0"
);
export const BOMBEO = 0; // caída transversal de la calzada desde el eje (0,02 = 2 %); ver README
const SHOULDER = 0.04; // caída de la banquina
// En ciudad el suelo sigue a la altura de la calle el ancho de la vereda (m) y recién ahí va el talud. Eran 0,3 m: en una calle en
// barranca (Mar del Plata) la vereda quedaba apoyada en un talud de 45°, hecha rampas y cuñas. Con 3,2 alcanzaba para la vereda, pero
// el frente de los edificios (a 3 a 5 m) arrancaba arriba del talud.
const VEREDA = 5;
const BED = 0.3; // en ladera, la calzada va casi al ras del cerro (sin el terraplén de la llanura) (m)

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Rasteriza anillos [[x, z], ...] (regla par-impar) en una máscara de celdas `cell` desde (x0, z0). */
export function rasterize(
  rings,
  x0,
  z0,
  nx,
  nz,
  cell,
  out = new Uint8Array(nx * nz),
  value = 1,
) {
  // Cada lado se anota sólo en las filas que cruza (dos vueltas: contar y guardar). Antes cada fila miraba todos
  // los lados de todos los anillos: con los edificios del centro de Córdoba, unos 60 ms por tesela.
  const start = new Uint32Array(nz + 1);
  const sides = (fn) => {
    for (const ring of rings)
      for (let k = 0, m = ring.length - 1; k < ring.length; m = k++) {
        const az = ring[m][1],
          bz = ring[k][1],
          j1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz) - z0) / cell) + 1);
        for (let j = Math.max(0, Math.floor((Math.min(az, bz) - z0) / cell) - 2); j <= j1; j++) {
          const zc = z0 + (j + 0.5) * cell;
          if (az > zc !== bz > zc) fn(j, zc, ring[m][0], az, ring[k][0], bz);
        }
      }
  };
  sides((j) => start[j + 1]++);
  for (let j = 0; j < nz; j++) start[j + 1] += start[j];
  const all = new Float64Array(start[nz]),
    next = start.slice(0, nz);
  sides((j, zc, ax, az, bx, bz) => (all[next[j]++] = ax + ((zc - az) * (bx - ax)) / (bz - az)));
  for (let j = 0; j < nz; j++) {
    if (start[j] === start[j + 1]) continue;
    const xs = all.subarray(start[j], start[j + 1]).sort();
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)),
        b = Math.min(nx - 1, Math.floor((xs[k + 1] - x0) / cell - 0.5));
      for (let i = a; i <= b; i++) out[j * nx + i] = value;
    }
  }
  return out;
}

/** Distancia (en celdas, aproximada con chaflán 3-4) desde cada celda con mask = 0 hasta la más
 * cercana con mask = 1; en las celdas con mask = 1, la distancia al borde de adentro (negativa no:
 * se devuelven las dos por separado). */
function chamfer(mask, nx, nz, inside) {
  const INF = 1e9,
    d = new Float32Array(nx * nz);
  for (let p = 0; p < d.length; p++)
    d[p] = (mask[p] === 1) === inside ? INF : 0;
  const pass = (i, j, di, dj, w) => {
    const a = i + di,
      b = j + dj;
    if (a < 0 || b < 0 || a >= nx || b >= nz) return INF;
    return d[b * nx + a] + w;
  };
  // Adentro de la grilla los cuatro vecinos van directos (son 300.000 celdas por tesela); `pass`, sólo en el borde.
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const p = j * nx + i;
      if (!d[p]) continue;
      if (j > 0 && i > 0 && i < nx - 1) {
        const q = p - nx;
        d[p] = Math.min(d[p], d[p - 1] + 3, d[q] + 3, d[q - 1] + 4, d[q + 1] + 4);
        continue;
      }
      d[p] = Math.min(
        d[p],
        pass(i, j, -1, 0, 3),
        pass(i, j, 0, -1, 3),
        pass(i, j, -1, -1, 4),
        pass(i, j, 1, -1, 4),
      );
    }
  for (let j = nz - 1; j >= 0; j--)
    for (let i = nx - 1; i >= 0; i--) {
      const p = j * nx + i;
      if (!d[p]) continue;
      if (j < nz - 1 && i > 0 && i < nx - 1) {
        const q = p + nx;
        d[p] = Math.min(d[p], d[p + 1] + 3, d[q] + 3, d[q + 1] + 4, d[q - 1] + 4);
        continue;
      }
      d[p] = Math.min(
        d[p],
        pass(i, j, 1, 0, 3),
        pass(i, j, 0, 1, 3),
        pass(i, j, 1, 1, 4),
        pass(i, j, -1, 1, 4),
      );
    }
  for (let p = 0; p < d.length; p++) d[p] /= 3;
  return d;
}

/** Suavizado de membrana sobre un grafo: nodos {b, w}, aristas [i, j, k]. Gauss-Seidel con
 * sobrerrelajación. Devuelve las alturas. */
// Pendiente máxima de la rasante por clase (las cuestas de montaña de la Argentina: Miranda,
// Portezuelo, Altas Cumbres, Uspallata andan entre el 6 y el 10 %). El DEM en una ladera da 20-30 %.
export const GRADE = {
  motorway: 0.06,
  trunk: 0.08,
  primary: 0.1,
  secondary: 0.11,
  tertiary: 0.12,
  minor: 0.15,
  service: 0.18,
  track: 0.18,
};

// Rendimiento: lo pesado del relieve (la membrana, el límite de pendiente, `setRoads`, la malla) está
// escrito como generadores que ceden (yield) entre vueltas, filas o celdas; world.js los corre con una
// pausa cada 8 ms (como `pave`) y las versiones de siempre los corren de un tirón con `finish`. Las
// cuentas y su orden no cambian: el resultado es idéntico.
export function finish(steps) {
  let r;
  while (!(r = steps.next()).done);
  return r.value;
}

/**
 * Limita la pendiente de cada arista [i, j, k, G, largo] a G proyectando las dos puntas (los nudos
 * con .fixed, sobre el borde de la tesela, no se mueven) y suaviza después con una membrana corta
 * para que el límite no deje quiebres.
 */
/**
 * Cruces en X sin nudo (datos, tanda 7): parte las dos calzadas en el punto del cruce, con las mismas
 * coordenadas, así `setRoads` les da un solo nudo (la clave es "x,z"). Antes se ataban con una arista
 * entre los nudos más cercanos de cada una, que están hasta 5 m del cruce (STEP 10 m) y con la pendiente
 * de la clase como tolerancia: las dos camas quedaban hasta medio metro distintas y la superficie saltaba
 * de una a la otra en un metro (Gral. Paz y Panamericana, Escobar: 0,4 → 0,65 m). ok(r): entra al cruce.
 * Devuelve los tramos partidos (copias con las mismas propiedades) o el mismo arreglo si no hay cruces.
 */
export function splitCrossings(roads, ok) {
  const list = roads.filter(ok),
    grid = new Map();
  for (let i = 0; i < list.length; i++) {
    const [x, z, u, v] = list[i];
    for (let a = Math.floor(Math.min(x, u) / GRID); a <= Math.floor(Math.max(x, u) / GRID); a++)
      for (let b = Math.floor(Math.min(z, v) / GRID); b <= Math.floor(Math.max(z, v) / GRID); b++) {
        const k = a * 65536 + b;
        let l = grid.get(k);
        if (!l) grid.set(k, (l = []));
        l.push(i);
      }
  }
  const cuts = new Map(),
    seen = new Set();
  for (const cell of grid.values())
    for (let a = 0; a < cell.length; a++)
      for (let b = a + 1; b < cell.length; b++) {
        const key = cell[a] * 1048576 + cell[b];
        if (seen.has(key)) continue;
        seen.add(key);
        const s = list[cell[a]],
          o = list[cell[b]];
        const Ls = Math.hypot(s[2] - s[0], s[3] - s[1]),
          Lo = Math.hypot(o[2] - o[0], o[3] - o[1]);
        if (Ls < 2 || Lo < 2) continue;
        const sx = (s[2] - s[0]) / Ls,
          sz = (s[3] - s[1]) / Ls,
          ox = (o[2] - o[0]) / Lo,
          oz = (o[3] - o[1]) / Lo,
          den = sx * oz - sz * ox;
        if (Math.abs(den) < 0.2) continue;
        const wx = o[0] - s[0],
          wz = o[1] - s[1],
          ts = (wx * oz - wz * ox) / den,
          to = (wx * sz - wz * sx) / den;
        // Lejos de las puntas: una calle que termina en la otra es una T (la ata setRoads).
        if (ts < 1 || ts > Ls - 1 || to < 1 || to > Lo - 1) continue;
        const px = s[0] + sx * ts,
          pz = s[1] + sz * ts;
        for (const [r, t] of [[s, ts], [o, to]]) {
          let l = cuts.get(r);
          if (!l) cuts.set(r, (l = []));
          l.push([t, px, pz]);
        }
      }
  if (!cuts.size) return roads;
  const out = [];
  for (const r of roads) {
    const c = cuts.get(r);
    if (!c) {
      out.push(r);
      continue;
    }
    c.sort((p, q) => p[0] - q[0]);
    let x = r[0],
      z = r[1],
      last = 0;
    for (const [t, px, pz] of [...c, [Infinity, r[2], r[3]]]) {
      // Dos cortes a menos de 1 m: queda el primero (el otro cruce lo ata setRoads como antes).
      if (t !== Infinity && t - last < 1) continue;
      const piece = Object.assign(r.slice(), r);
      piece[0] = x;
      piece[1] = z;
      piece[2] = px;
      piece[3] = pz;
      out.push(piece);
      (x = px), (z = pz), (last = t);
    }
  }
  return out;
}

export function limitGrades(h, nodes, edges, iters = 2000) {
  return finish(limitGradesSteps(h, nodes, edges, iters));
}
function* limitGradesSteps(h, nodes, edges, iters = 2000) {
  const out = Float64Array.from(h);
  // Aristas en arreglos planos: son hasta 2.000 vueltas sobre miles, y desarmar cada una era casi todo el costo.
  const N = edges.length,
    from = new Int32Array(N),
    to = new Int32Array(N),
    limit = new Float64Array(N),
    still = Uint8Array.from(nodes, (p) => (p.fixed ? 1 : 0));
  edges.forEach(([i, j, , G, len], e) => ((from[e] = i), (to[e] = j), (limit[e] = G * len)));
  for (let it = 0; it < iters; it++) {
    yield;
    let moved = 0;
    for (let e = 0; e < N; e++) {
      const i = from[e],
        j = to[e],
        d = out[j] - out[i],
        lim = limit[e];
      if (Math.abs(d) <= lim) continue;
      const ex = (Math.abs(d) - lim) * Math.sign(d);
      moved = Math.max(moved, Math.abs(ex));
      const fi = still[i],
        fj = still[j];
      if (fi && fj) continue;
      if (fi) out[j] -= ex;
      else if (fj) out[i] += ex;
      else {
        out[i] += ex / 2;
        out[j] -= ex / 2;
      }
    }
    if (moved < 1e-3) break;
  }
  const soft = nodes.map((p, q) => ({ b: out[q], w: Math.max(1, p.w) }));
  return yield* membraneSteps(
    soft,
    edges.map(([i, j, k]) => [i, j, k * 0.15]),
    60,
  );
}

export function membrane(nodes, edges, iters = 160) {
  return finish(membraneSteps(nodes, edges, iters));
}
function* membraneSteps(nodes, edges, iters = 160) {
  const n = nodes.length,
    h = new Float64Array(n),
    off = new Int32Array(n + 1),
    deg = new Int32Array(n);
  for (const [i, j] of edges) (deg[i]++, deg[j]++);
  for (let i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
  const nb = new Int32Array(off[n]),
    kk = new Float64Array(off[n]),
    fill = off.slice(0, n);
  for (const [i, j, k] of edges) {
    nb[fill[i]] = j;
    kk[fill[i]++] = k;
    nb[fill[j]] = i;
    kk[fill[j]++] = k;
  }
  for (let i = 0; i < n; i++) h[i] = nodes[i].b;
  const omega = 1.7;
  for (let it = 0; it < iters; it++, yield)
    for (let i = 0; i < n; i++) {
      const { b, w } = nodes[i];
      let num = w * b,
        den = w;
      for (let e = off[i]; e < off[i + 1]; e++) {
        num += kk[e] * h[nb[e]];
        den += kk[e];
      }
      if (den > 0) h[i] += omega * (num / den - h[i]);
    }
  return h;
}

/** Regresión isotónica no creciente (pool adjacent violators): mínimos cuadrados con h[k+1] ≤ h[k]. */
export function isotonicDown(h) {
  const val = [],
    cnt = [];
  for (const v of h) {
    val.push(v);
    cnt.push(1);
    while (val.length > 1 && val[val.length - 1] > val[val.length - 2]) {
      const c = cnt.pop(),
        v2 = val.pop(),
        c1 = cnt[cnt.length - 1];
      val[val.length - 1] = (val[val.length - 1] * c1 + v2 * c) / (c1 + c);
      cnt[cnt.length - 1] = c1 + c;
    }
  }
  const out = new Float64Array(h.length);
  let k = 0;
  for (let b = 0; b < val.length; b++)
    for (let n = 0; n < cnt[b]; n++) out[k++] = val[b];
  return out;
}

const URBAN = new Set([
  "residential",
  "commercial",
  "industrial",
  "retail",
  "suburb",
  "quarter",
  "neighbourhood",
  "village",
  "town",
  "city",
]);

/**
 * Altura de la malla dibujada (lo que devuelve `mesh`, ya con su offset) en (x, z). No es la de `at`: la
 * malla se aparta hasta `tol` en las celdas con calzada y más en el campo. Para apoyar algo fino en el
 * suelo que se ve (la banquina de roadside.js). box: { X, Z, S } de la tesela.
 */
export function drawnHeight({ position, cells: { n, level, first } }, { X, Z, S }) {
  const g = S / n;
  return (x, z) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor((x - X) / g))),
      j = Math.min(n - 1, Math.max(0, Math.floor((z - Z) / g))),
      c = j * n + i,
      k = level[c],
      u = Math.min(k, Math.max(0, ((x - X) / g - i) * k)),
      v = Math.min(k, Math.max(0, ((z - Z) / g - j) * k)),
      a = Math.min(k - 1, Math.floor(u)),
      b = Math.min(k - 1, Math.floor(v)),
      row = k === 1 ? n + 1 : k + 1,
      p = first[c] + b * row + a,
      y = (q) => position[3 * q + 1],
      fx = u - a,
      fz = v - b;
    return fx + fz <= 1
      ? y(p) + (y(p + 1) - y(p)) * fx + (y(p + row) - y(p)) * fz
      : y(p + row + 1) + (y(p + row) - y(p + row + 1)) * (1 - fx) + (y(p + 1) - y(p + row + 1)) * (1 - fz);
  };
}

// Cuánto se ensancha la mezcla entre dos calzadas vecinas. Con más de 0,6 m de desnivel, los 8 m de siempre se metían en el
// asfalto de las dos (las manos de la costanera de Bella Vista, a 1,5 m una de otra: el talud tapaba medio carril). Ahí va justo
// entre los dos bordes: `hueco` es el lugar que hay. Las dos manos de una calle se pisan acá hasta 1,5 m, porque se angostan
// después (narrowDuals, world.js): cuentan como si hubiera 0,8 m. Encimadas de otra manera (una rama), la mezcla de siempre.
function angosta(wide, s, cerca, hueco, dif) {
  if (wide <= 1.5 || !cerca || cerca === s) return wide;
  if (hueco < 0.8 && hueco > -1.5 && s.r.oneway && cerca.r.oneway && !s.r.ramp && !cerca.r.ramp && Math.abs(s.dx * cerca.dx + s.dz * cerca.dz) > 0.95) hueco = 0.8;
  if (hueco <= 0.3) return wide;
  return wide + (Math.min(wide, hueco) - wide) * smooth(0.6, 1.2, Math.abs(dif)) * smooth(0.3, 0.8, hueco);
}

/**
 * Una calle en pendiente que cruza a otra más ancha queda a nivel en el BORDE de la ancha, no en su eje: la rasante se
 * comprime en lo que queda de cuadra. Si no, los 7 u 8 m entre el borde y el eje (hasta 1,8 m de altura con 25 %) se
 * resolvían de golpe en el cordón (Lamadrid y Peralta Ramos, Mar del Plata: 1 m en 1 m). Entre dos del mismo ancho, la
 * empinada hace una meseta en la esquina. Las de ladera (`hill`) no: las lleva montana.js.
 * Cambia `prof`, `n` y `step` de los tramos que toca. Devuelve cuántos.
 */
export function llegarANivel(segs) {
  const grid = new Map(),
    celdas = (s) => {
      const u = s.x + s.dx * s.L,
        v = s.z + s.dz * s.L,
        l = [];
      for (let a = Math.floor(Math.min(s.x, u) / GRID); a <= Math.floor(Math.max(s.x, u) / GRID); a++)
        for (let b = Math.floor(Math.min(s.z, v) / GRID); b <= Math.floor(Math.max(s.z, v) / GRID); b++) l.push(a * 65536 + b);
      return l;
    };
  for (const s of segs) if (!s.r.bridge) for (const k of celdas(s)) (grid.get(k) || grid.set(k, []).get(k)).push(s);
  const en = (s, prof, t) => {
    const q = Math.min(s.L, Math.max(0, t)) / s.step,
      k = Math.min(s.n - 1, Math.floor(q));
    return prof[k] + (prof[k + 1] - prof[k]) * (q - k);
  };
  const cambios = [],
    // La colectora que se angostó (colectoras.js) manda en el cruce como antes: más angosta que la bajada, quedaba afuera y el escalón volvía.
    medio = (s) => Math.max(s.hw, (s.r.eraAncho || 0) / 2);
  for (const s of segs) {
    if (s.r.bridge || s.hill || s.L < 6) continue;
    // Las mesetas de `s`: { c: dónde la cruza, f: media meseta, h: altura en c, g: pendiente de la otra a lo largo de `s`, hw }.
    let l = [];
    const visto = new Set([s]);
    for (const k of celdas(s))
      for (const o of grid.get(k) || []) {
        if (visto.has(o)) continue;
        visto.add(o);
        const ancha = medio(o) >= medio(s) + 1;
        if (!ancha && medio(o) < medio(s) - 0.5) continue;
        const m = s.dx * o.dz - s.dz * o.dx;
        if (Math.abs(m) < (ancha ? 0.3 : 0.7)) continue; // en diagonal también (Moreno y la costanera, Mar del Plata: 26°)
        const wx = o.x - s.x,
          wz = o.z - s.z,
          c = (wx * o.dz - wz * o.dx) / m,
          t = (wx * s.dz - wz * s.dx) / m,
          f = (o.hw + 0.5) / Math.abs(m);
        if (t < -1 || t > o.L + 1 || c < -f || c > s.L + f) continue;
        const P = en(s, s.prof, c),
          h = en(o, o.prof, t);
        // Otra altura: no es el mismo cruce (una pasa por arriba).
        if (Math.abs(P - h) > 2.5) continue;
        if (!ancha && Math.max(Math.abs(en(s, s.prof, c + f) - P), Math.abs(P - en(s, s.prof, c - f))) < 0.15) continue;
        l.push({ c, f, h: ancha ? h : P, g: ancha ? ((o.prof[o.n] - o.prof[0]) / o.L) * (s.dx * o.dx + s.dz * o.dz) : 0, hw: o.hw });
      }
    if (!l.length) continue;
    // Dos en el mismo lugar (los dos tramos de la que cruza): la más ancha. Dos que se pisan: cada una hasta el medio.
    l.sort((p, q) => q.hw - p.hw);
    l = l.filter((p, i) => !l.slice(0, i).some((q) => Math.abs(q.c - p.c) < 3)).sort((p, q) => p.c - q.c);
    for (const p of l) (p.a = Math.max(0, p.c - p.f)), (p.b = Math.min(s.L, p.c + p.f));
    for (let i = 1; i < l.length; i++) if (l[i].a < l[i - 1].b) l[i].a = l[i - 1].b = Math.min(l[i].c, Math.max(l[i - 1].c, (l[i].a + l[i - 1].b) / 2));
    // Lo que queda entre mesetas no puede ser menos del 30 % del tramo.
    const plano = l.reduce((n, p) => n + p.b - p.a, 0),
      k = Math.min(1, (0.7 * s.L) / plano);
    if (k < 1)
      for (const p of l) {
        const q = Math.min(s.L, Math.max(0, p.c));
        p.a = q + (p.a - q) * k;
        p.b = q + (p.b - q) * k;
      }
    // Cada trecho entre mesetas lleva el perfil de antes entre los dos cruces, comprimido, y corregido en las puntas.
    const n = Math.max(s.n, Math.ceil(s.L / 2)),
      prof = new Float32Array(n + 1),
      alt = (p, a) => p.h + p.g * (a - p.c);
    for (let i = 0; i <= n; i++) {
      const a = (s.L * i) / n,
        en1 = l.find((p) => a >= p.a - 1e-6 && a <= p.b + 1e-6);
      if (en1) {
        prof[i] = alt(en1, a);
        continue;
      }
      const j = l.findIndex((p) => p.a > a),
        Q = j < 0 ? null : l[j],
        p = j < 0 ? l.at(-1) : l[j - 1],
        a0 = p ? p.b : 0,
        a1 = Q ? Q.a : s.L,
        c0 = p ? Math.min(s.L, Math.max(0, p.c)) : 0,
        c1 = Q ? Math.min(s.L, Math.max(0, Q.c)) : s.L,
        u = (a - a0) / (a1 - a0);
      prof[i] = en(s, s.prof, c0 + (c1 - c0) * u) + (p ? (alt(p, a0) - en(s, s.prof, c0)) * (1 - u) : 0) + (Q ? (alt(Q, a1) - en(s, s.prof, c1)) * u : 0);
    }
    // El quiebre al pie, redondeado en unos metros (las puntas no se mueven).
    for (let v = 0; v < 2; v++) for (let i = 1, q = prof[0]; i < n; i++) [q, prof[i]] = [prof[i], (q + 2 * prof[i] + prof[i + 1]) / 4];
    cambios.push([s, prof, n]);
  }
  for (const [s, prof, n] of cambios) Object.assign(s, { prof, n, step: s.L / n });
  return cambios.length;
}

export class Relief {
  /**
   * base(x, z): altura del terreno (el DEM acondicionado). box: { X, Z, S } de la tesela (para volver
   * al dato cerca del borde); sin box, nada se ancla.
   */
  constructor(base, box = null) {
    this.base = base;
    this.box = box;
    this.cells = new Map();
    // La última celda pedida y su lista (candidates): las consultas vienen de a muchas de la misma celda.
    this.lastKey = NaN;
    this.lastList = undefined;
    // Tramos cercanos al punto (eval), de a cuatro: seg, t, d, cap. Uno por relieve, para no armarlo en cada consulta.
    this.near = [];
    this.segs = [];
    this.streams = [];
    this.stats = { roads: 0, nodes: 0, streams: 0, lakes: 0 };
    this.urbanMask = null;
    this.agua = null; // CampoAgua (agua.js): mar, ríos y lagos con polígono
    this.fuentes = []; // los anillos de las fuentes de plaza (agua-fuentes.js): van sobre el piso, sin cavarlo
  }
  /** ¿(x, z) cae en una fuente? */
  enFuente(x, z) {
    return this.fuentes.some((r) => adentro(r[0], x, z));
  }
  inside(x, z) {
    const B = this.box;
    return B
      ? Math.min(x - B.X, B.X + B.S - x, z - B.Z, B.Z + B.S - z)
      : Infinity;
  }
  // Zona urbana: los polígonos de landuse (residencial, comercial, industrial…) y todo lo que está a
  // menos de 40 m de un edificio (muchos pueblos no tienen landuse en OSM). Ahí no hay terraplén ni
  // cuneta: la calle va al ras de las veredas. La máscara se difumina ~20 m para que la cuneta de la
  // ruta no termine en seco al entrar al pueblo.
  setUrban(rings, buildings = []) {
    finish(this.setUrbanSteps(rings, buildings));
  }
  /** `setUrban` en pasos (generador; ver `finish`): eran unos 30 ms de un tirón. */
  *setUrbanSteps(rings, buildings = []) {
    const g = this.maskGrid();
    if (!g || (!rings.length && !buildings.length)) return;
    const { nx, nz } = g,
      m = rasterize(rings, g.x0, g.z0, nx, nz, MASK);
    if (buildings.length) {
      yield true;
      const b = rasterize(buildings, g.x0, g.z0, nx, nz, MASK);
      yield true;
      const d = chamfer(b, nx, nz, false);
      yield true;
      for (let p = 0; p < m.length; p++) if (d[p] * MASK < 40) m[p] = 1;
    }
    let data = Float32Array.from(m);
    const blur = (src, r) => {
      const tmp = new Float32Array(src.length),
        out = new Float32Array(src.length);
      for (let j = 0; j < nz; j++) {
        // La ventana entera desde el arranque: antes se restaban las muestras repetidas del borde sin haberlas sumado, la
        // máscara daba negativo ahí y, en una sierra, la rasante explotaba (Carlos Paz: 0,6 km² sin suelo).
        let acc = 0;
        for (let k = -r - 1; k < r; k++) acc += src[j * nx + Math.min(nx - 1, Math.max(0, k))];
        for (let i = 0; i < nx; i++) {
          acc += src[j * nx + Math.min(nx - 1, i + r)] - src[j * nx + Math.max(0, i - r - 1)];
          tmp[j * nx + i] = acc;
        }
      }
      for (let i = 0; i < nx; i++) {
        let acc = 0;
        for (let k = -r - 1; k < r; k++) acc += tmp[Math.min(nz - 1, Math.max(0, k)) * nx + i];
        for (let j = 0; j < nz; j++) {
          acc += tmp[Math.min(nz - 1, j + r) * nx + i] - tmp[Math.max(0, j - r - 1) * nx + i];
          out[j * nx + i] = acc / (2 * r + 1) ** 2;
        }
      }
      return out;
    };
    data = blur(data, 3);
    yield true;
    data = blur(data, 2);
    this.urbanMask = { ...g, data };
  }
  maskGrid() {
    const B = this.box;
    if (!B) return null;
    const x0 = B.X - MARGIN,
      z0 = B.Z - MARGIN,
      n = Math.ceil((B.S + 2 * MARGIN) / MASK);
    return { x0, z0, nx: n, nz: n };
  }
  sampleMask(m, x, z) {
    if (!m) return 0;
    const u = (x - m.x0) / MASK - 0.5,
      v = (z - m.z0) / MASK - 0.5,
      a = Math.floor(u),
      b = Math.floor(v);
    if (a < 0 || b < 0 || a + 1 >= m.nx || b + 1 >= m.nz) return 0;
    const f = u - a,
      g = v - b,
      d = m.data,
      p = b * m.nx + a;
    return (
      (d[p] * (1 - f) + d[p + 1] * f) * (1 - g) +
      (d[p + m.nx] * (1 - f) + d[p + m.nx + 1] * f) * g
    );
  }
  urban(x, z) {
    // Toda la tesela es ciudad (el centro porteño nivelado, world.js `capital`): en el medio de la 9 de
    // Julio (140 m de ancho, sin edificios a 40 m) la máscara daba campo y la avenida subía 1-1,3 m de
    // terraplén sobre la plaza y el tránsito relevado, que están a 22 m.
    if (this.allUrban) return 1;
    const m = this.sampleMask(this.urbanMask, x, z);
    return this.centro ? Math.max(m, this.centro.peso(x, z)) : m;
  }
  // Espejos de agua (agua.js): polys [{ rings: [[[x, z], ...], ...], cls }] y los anillos de arena. Desde acá el dato
  // para las calles (`base`) no baja nunca del agua: una ruta que cruza una laguna sin puente en el mapa va en terraplén.
  setLakes(polys, sand = []) {
    finish(this.setLakesSteps(polys, sand));
  }
  /** `setLakes` en pasos (generador; ver `finish`). */
  *setLakesSteps(polys, sand = []) {
    if (!this.box || !polys.length) return;
    const raw = this.base,
      agua = new CampoAgua();
    yield* agua.pasos(this.box, raw, polys, { arena: sand, urban: (x, z) => this.urban(x, z), centro: this.centro });
    this.agua = agua;
    this.raw = raw;
    this.base = (x, z) => agua.piso(x, z, raw(x, z));
    this.stats.lakes = polys.length;
  }
  /** { nivel, hondo } del agua en (x, z) o null (agua.js, aguaEn). */
  aguaEn(x, z) {
    return aguaEn(this.agua, (a, b) => this.at(a, b), x, z, this.streams.length ? this.candidates(x, z) : null);
  }
  /**
   * Cursos de agua: [{ cls, pts: [[x, z], ...] }], en el sentido de la corriente si se sabe (el
   * sentido se corrige si la punta final está más alta que la inicial).
   */
  setWaterways(lines, construido = []) {
    // Los ríos primero: un arroyo tiene que saber dónde entra al suyo.
    const ancho = (l) => CAUCES[l.cls]?.w || 0,
      libre = this.pedregal ? holgura(construido) : null;
    for (const line of [...lines.filter((l) => ancho(l) >= 6), ...lines.filter((l) => ancho(l) < 6)]) {
      const c = CAUCES[line.cls];
      if (!c || line.pts.length < 2) continue;
      // Muestreo cada ≤ 10 m, terreno suavizado y pelo de agua que nunca sube aguas abajo.
      const pts = [];
      for (let k = 1; k < line.pts.length; k++) {
        const [ax, az] = line.pts[k - 1],
          [bx, bz] = line.pts[k],
          L = Math.hypot(bx - ax, bz - az),
          n = Math.max(1, Math.ceil(L / STEP));
        for (let s = k === 1 ? 0 : 1; s <= n; s++)
          pts.push([ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n]);
      }
      // En un canal de piedra, el dato pelado: su nivel sale de acá (perfil, abajo) y no al revés.
      // Lo mismo un río de montaña cortado en pedazos por los puentes.
      const cuesta = c.w >= 6 && line.cls === "river" && this.pedregal?.(...pts[pts.length >> 1]) > 0,
        dato = (x, z) => (this.agua && this.agua.orilla(x, z) > -TOPE && (this.agua.canal(x, z) || (cuesta && this.agua.cuesta(x, z))) ? this.raw : this.base)(x, z);
      const nodes = pts.map(([x, z]) => ({ b: dato(x, z), w: 1 }));
      const edges = [];
      for (let k = 1; k < pts.length; k++) {
        const len =
          Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]) || 1;
        edges.push([k - 1, k, (30 * 30) / (len * len)]);
      }
      for (const p of nodes) p.w = 1;
      const smoothH = membrane(nodes, edges, 80);
      if (smoothH[smoothH.length - 1] > smoothH[0] + 0.5) {
        pts.reverse();
        smoothH.reverse();
      }
      // En los arroyos de llanura el DEM no ve el cauce y la línea "sube" y "baja": el agua baja
      // siempre (regresión isotónica: lo más parecido al terreno que nunca sube aguas abajo). Cerca
      // del borde de la tesela vuelve al terreno suavizado, que la vecina calcula igual.
      const mono = isotonicDown(smoothH),
        water = new Float32Array(pts.length);
      for (let k = 0; k < pts.length; k++) {
        const pin = 1 - smooth(0, PIN, this.inside(...pts[k]));
        water[k] = mono[k] + (smoothH[k] - mono[k]) * pin - c.f;
      }
      // Un río no cae 4 m en 15: ese escalón es el puente, que el dato de alturas trae como suelo, y quedaba un dique de pasto bajo el puente con
      // el agua cortada (Jujuy). La caída se reparte aguas arriba, con tres veces la pendiente del tramo o 3 %.
      if (c.w >= 6) {
        let largo = 0;
        for (let k = 1; k < pts.length; k++) largo += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        const cae = Math.max(0.03, (3 * (smoothH[0] - smoothH[smoothH.length - 1])) / Math.max(largo, 1));
        for (let k = pts.length - 2; k >= 0; k--) {
          const tope = water[k + 1] + cae * Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
          if (water[k] > tope) water[k] += (tope - water[k]) * smooth(0, PIN, this.inside(...pts[k]));
        }
      }
      // Donde entra a un río, un lago o el mar (agua.js), al nivel de ése; aguas arriba, nunca más bajo.
      const A = this.agua;
      A?.perfil(pts, Array.from(water, (h) => h + c.f), cuesta);
      const dentro = A && pts.map(([x, z]) => A.orilla(x, z));
      if (A)
        for (let k = pts.length - 1, L = -Infinity; k >= 0; k--) {
          const n = dentro[k] > -TOPE ? A.nivel(...pts[k]) : null;
          if (n != null) water[k] += (n - water[k]) * smooth(-20, 0, dentro[k]);
          if (dentro[k] > 0) L = water[k];
          else if (water[k] < L) water[k] = L;
        }
      // Lo mismo con un río que en el mapa es una línea: el arroyo llega a su altura y termina en su agua. Seguía de largo por encima.
      // En la montaña, también los brazos de un río que se abre y se vuelve a juntar: cada uno a su altura, el de arriba cruzaba al otro en escalón.
      const brazo = c.w >= 6 && this.pedregal?.(...pts[pts.length >> 1]) > 0,
        rio = c.w < 6 || brazo ? pts.map((p) => this.enRio(...p)) : null;
      if (rio?.some(Boolean))
        for (let k = pts.length - 1, L = -Infinity; k >= 0; k--) {
          const r = rio[k];
          if (r) water[k] += (r.nivel - water[k]) * smooth(-10, 0, brazo ? r.borde : r.d) * (brazo ? smooth(20, 60, this.inside(...pts[k])) : 1);
          if (r?.d > 0) L = water[k];
          else if (water[k] < L) water[k] = L;
        }
      // El que sale de otro arranca a esa altura y de ahí para abajo.
      if (brazo)
        for (let k = 1, v = Infinity; k < pts.length; k++) {
          if (rio[k - 1]?.borde > 0) v = Math.min(v, water[k - 1]);
          if (water[k] > v) water[k] += (v - water[k]) * smooth(20, 60, this.inside(...pts[k]));
          v = Math.min(v, v === Infinity ? v : water[k]);
        }
      const s = { c, pts, water, half: c.w / 2 + BANK * c.d };
      s.R = s.half + 2 + BANK * 3;
      s.dentro = dentro;
      if (!brazo && rio?.some(Boolean)) s.rio = rio.map((r) => (r ? r.d : -TOPE));
      // En la montaña, donde hay pendiente, el agua baja entre piedras: el arroyo, por un fondo de canto rodado, y el río, por un lecho ancho y
      // playo con el agua en brazos. En el mapa es una línea, y de 10 m parejos y hondos parecía un camino de tierra (Jujuy).
      if (libre && (line.cls === "river" || line.cls === "stream") && !/canal|cañada|zanj|acequia/i.test(line.name || "")) {
        const L = pts.reduce((v, p, k) => v + (k ? Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1]) : 0), 0),
          piedra = this.pedregal(...pts[pts.length >> 1]) * (L < 150 ? 1 : smooth(0.0008, 0.0025, (smoothH[0] - smoothH[smoothH.length - 1]) / L));
        if (piedra > 0.15) {
          s.piedra = piedra;
          if (line.cls === "river") {
            s.lecho = lechoDe(pts, piedra, libre, (x, z) => this.inside(x, z));
            if (s.lecho) s.R = cauceDe(Math.max(...s.lecho)).R;
            else s.piedra = 0;
            // El que en el mapa tiene polígono, igual de playo (agua.js, suelo).
            if (s.lecho && A) pts.forEach((p, k) => dentro[k] > 0 && A.pedregoso(...p, piedra));
          } else {
            // El arroyo, playo: las piedras se ven y se pisan.
            s.c = { ...c, d: c.d + (0.35 - c.d) * piedra };
            s.half = c.w / 2 + BANK * s.c.d;
          }
        }
      }
      this.streams.push(s);
      // Adentro del agua grande no cavan ni se dibujan.
      for (let k = 1; k < pts.length; k++)
        if (!dentro || Math.min(dentro[k - 1], dentro[k]) < (A.canal(...pts[k]) ? 0 : 6)) this.index(pts[k - 1], pts[k], s.R, { stream: s, k });
    }
    this.stats.streams = this.streams.length;
  }
  /**
   * El río o canal de línea que pasa por (x, z): { d: metros adentro de su agua (negativo, afuera), nivel, borde: metros adentro del lecho, piedra }, o
   * null. desde: el ancho mínimo (0, también los arroyos).
   */
  enRio(x, z, desde = 6) {
    let out = null;
    for (const { stream: s, k } of this.candidates(x, z) || []) {
      if (!s || s.c.w < desde) continue;
      const [ax, az] = s.pts[k - 1],
        ex = s.pts[k][0] - ax,
        ez = s.pts[k][1] - az,
        L2 = ex * ex + ez * ez || 1,
        t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / L2)),
        px = ax + ex * t,
        pz = az + ez * t,
        lejos = Math.hypot(x - px, z - pz);
      let d = s.half - lejos,
        borde = d;
      if (s.lecho) {
        // Entre las piedras el agua está en los brazos.
        const q = s.lecho[k - 1] + (s.lecho[k] - s.lecho[k - 1]) * t,
          u = ((z - pz) * ex - (x - px) * ez) / Math.sqrt(L2),
          [a, w, b, v] = brazos(px, pz, q);
        borde = cauceDe(q).w / 2 - lejos;
        d = Math.min(borde, Math.max(w - Math.abs(u - a), v - Math.abs(u - b))); // más allá de la punta del tramo, nada
      }
      if (!out || d > out.d) out = { d, borde, piedra: s.piedra, nivel: s.water[k - 1] + (s.water[k] - s.water[k - 1]) * t };
    }
    return out;
  }
  index([x, z], [u, v], R, item) {
    for (
      let a = Math.floor((Math.min(x, u) - R) / GRID);
      a <= Math.floor((Math.max(x, u) + R) / GRID);
      a++
    )
      for (
        let b = Math.floor((Math.min(z, v) - R) / GRID);
        b <= Math.floor((Math.max(z, v) + R) / GRID);
        b++
      ) {
        const key = a * 65536 + b;
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push(item);
      }
    this.lastKey = NaN;
  }
  /**
   * Tramos del mapa base [x, z, u, v, w, clase, …] con .bridge, .level, .dirt. Los puentes que no son a
   * nivel no ajustan el terreno (abajo pasa el río o la otra calle); los demás entran en la rasante.
   */
  setRoads(roads) {
    finish(this.setRoadsSteps(roads));
  }
  /** `setRoads` en pasos (generador; ver `finish`). */
  *setRoadsSteps(roads) {
    const net = VECINAS.get(roads[0]),
      plain = roads;
    if (net) VECINAS.delete(roads[0]);
    this.puentesBajos(roads);
    const nodes = [],
      keys = new Map(),
      edges = [];
    const node = (x, z, key, c, w) => {
      if (key && keys.has(key)) {
        const n = nodes[keys.get(key)];
        n.emb = Math.max(n.emb, c.emb);
        n.w = Math.min(n.w, w);
        n.deg++;
        return keys.get(key);
      }
      nodes.push({ x, z, emb: c.emb, w, b: 0, deg: 1 });
      if (key) keys.set(key, nodes.length - 1);
      return nodes.length - 1;
    };
    this.vados = this.buscarVados(roads);
    const segs = [];
    roads = splitCrossings(roads, (r) => CLASES[r[5]] && !r.bridge);
    for (const r of roads) {
      yield;
      const c = CLASES[r[5]];
      if (!c) continue;
      if (r.bridge && !r.level) continue;
      // r.ancho: el ancho con que se va a dibujar la calzada (world.js lo calcula por los carriles de
      // OSM después de armar el relieve); si es mayor, manda. Si no, la calzada dibujada de una avenida
      // de cuatro carriles (14,2 m) apoyaba sus bordes en el talud de la de 12 m que conocía el relieve y
      // quedaba medio metro abajo del suelo (Mar del Plata: la ortofoto encima del asfalto).
      const [x, z, u, v] = r,
        w = Math.max(r[4], r.ancho || 0),
        L = Math.hypot(u - x, v - z);
      if (L < 0.05) continue;
      // Cerca de un vado, más nudos: la bajada al agua mide 10 o 15 m.
      const vado = this.vados.some((q) => (r.vado || r.dirt || r[5] === "track") && Math.hypot(q.x - x - ((u - x) / L) * Math.min(L, Math.max(0, ((q.x - x) * (u - x) + (q.z - z) * (v - z)) / L)), q.z - z - ((v - z) / L) * Math.min(L, Math.max(0, ((q.x - x) * (u - x) + (q.z - z) * (v - z)) / L))) < 25);
      const n = Math.max(1, Math.ceil(L / (vado ? 3 : STEP))),
        ids = [];
      // Dentro de un puente a nivel el terreno de abajo es el cauce: no cuenta como dato.
      const inner = r.bridge ? 0 : 1;
      for (let s = 0; s <= n; s++) {
        const end = s === 0 || s === n;
        const px = x + ((u - x) * s) / n,
          pz = z + ((v - z) * s) / n;
        ids.push(
          node(
            px,
            pz,
            end ? (s ? u + "," + v : x + "," + z) : null,
            c,
            end ? 1 : inner,
          ),
        );
      }
      const k = (c.sigma * c.sigma) / ((L / n) * (L / n));
      for (let s = 1; s <= n; s++) edges.push([ids[s - 1], ids[s], k, GRADE[r[5]] ?? 0.15, L / n]);
      for (const id of ids) {
        nodes[id].dev = Math.max(nodes[id].dev || 0, c.dev);
        if (r.dirt) nodes[id].dirt = true;
      }
      segs.push({
        r,
        c,
        x,
        z,
        L,
        n,
        dx: (u - x) / L,
        dz: (v - z) / L,
        hw: w / 2,
        ids,
        dirt: !!r.dirt,
        vado,
      });
    }
    // En la punta de un puente bajo la calzada termina en el estribo: la malla muestra el cauce abierto (alto).
    const bajos = new Set(roads.flatMap((r) => (r.bajo ? [r[0] + "," + r[1], r[2] + "," + r[3]] : [])));
    if (bajos.size)
      for (const s of segs) {
        s.bajoA = bajos.has(s.r[0] + "," + s.r[1]);
        s.bajoB = bajos.has(s.r[2] + "," + s.r[3]);
      }
    // Calles que se tocan sin compartir nudo (una T a la que el mapa base le sacó el vértice, una calle
    // que termina contra otra, un cruce sin nudo): se atan con una arista corta entre los nudos más
    // cercanos. Si no, al limitar la pendiente cada una iba por su lado y en el cruce quedaba un
    // escalón (Uspallata y Cosquín: pendientes del 40 % y calzadas ladeadas un 30 % en los cruces).
    {
      const grid = new Map(),
        put = (s, a, b) => {
          const k = a * 65536 + b;
          let l = grid.get(k);
          if (!l) grid.set(k, (l = []));
          l.push(s);
        };
      for (const s of segs) {
        const [x, z, u, v] = s.r;
        for (let a = Math.floor(Math.min(x, u) / GRID); a <= Math.floor(Math.max(x, u) / GRID); a++)
          for (let b = Math.floor(Math.min(z, v) / GRID); b <= Math.floor(Math.max(z, v) / GRID); b++) put(s, a, b);
      }
      const tied = new Set();
      const nearestId = (s, x, z) => {
        let best = s.ids[0],
          bd = Infinity;
        for (const id of s.ids) {
          const d = Math.hypot(nodes[id].x - x, nodes[id].z - z);
          if (d < bd) (bd = d), (best = id);
        }
        return best;
      };
      for (const s of segs)
        for (const end of [0, s.n]) {
          yield;
          const P = nodes[s.ids[end]];
          if (P.deg > 2) continue;
          for (const o of grid.get(Math.floor(P.x / GRID) * 65536 + Math.floor(P.z / GRID)) || []) {
            if (o === s || o.ids.includes(s.ids[end])) continue;
            const t = Math.min(o.L, Math.max(0, (P.x - o.x) * o.dx + (P.z - o.z) * o.dz)),
              d = Math.hypot(P.x - o.x - o.dx * t, P.z - o.z - o.dz * t);
            if (d > o.hw + 4) continue; // el mapa base corta muchas calles antes del borde de la avenida
            const q = nearestId(o, o.x + o.dx * t, o.z + o.dz * t),
              key = Math.min(q, s.ids[end]) + ":" + Math.max(q, s.ids[end]);
            if (q === s.ids[end] || tied.has(key)) continue;
            tied.add(key);
            const len = Math.max(1, Math.hypot(nodes[q].x - P.x, nodes[q].z - P.z));
            edges.push([q, s.ids[end], 2500 / (len * len), Math.max(GRADE[s.r[5]] ?? 0.15, GRADE[o.r[5]] ?? 0.15), len, true]);
          }
        }
      // Cruces en X sin nudo (el mapa base no marca puente ni nivel): también se atan. Si no, en
      // Cosquín la RN 38 pasaba 4,7 m por encima de una calle sin puente y la calle tenía un pico de
      // 2,4 m en el medio (la superficie mezclaba las dos alturas): quiebres del 25 %/10 m.
      for (const cellSegs of grid.values())
        for (let a = 0; a < cellSegs.length; a++, yield)
          for (let b = a + 1; b < cellSegs.length; b++) {
            const s = cellSegs[a],
              o = cellSegs[b];
            if (s.r.bridge || o.r.bridge) continue;
            const den = s.dx * o.dz - s.dz * o.dx;
            if (Math.abs(den) < 0.2) continue;
            const wx = o.x - s.x,
              wz = o.z - s.z,
              ts = (wx * o.dz - wz * o.dx) / den,
              to = (wx * s.dz - wz * s.dx) / den;
            if (ts < 0 || ts > s.L || to < 0 || to > o.L) continue;
            const px = s.x + s.dx * ts,
              pz = s.z + s.dz * ts,
              p = nearestId(s, px, pz),
              q = nearestId(o, px, pz),
              key = Math.min(p, q) + ":" + Math.max(p, q);
            if (p === q || tied.has(key) || s.ids.includes(q) || o.ids.includes(p)) continue;
            // Aunque los nudos estén a menos de medio metro: son nudos distintos y sin la arista cada
            // calle va por su lado (Mar del Plata: 4,5 m de escalón en un cruce con nudos a 0,45 m).
            tied.add(key);
            const len = Math.max(1, Math.hypot(nodes[q].x - nodes[p].x, nodes[q].z - nodes[p].z));
            edges.push([p, q, 2500 / (len * len), Math.max(GRADE[s.r[5]] ?? 0.15, GRADE[o.r[5]] ?? 0.15), len, true]);
          }
      yield* this.atarManos(segs, nodes, edges, grid);
    }
    // Rutas en ladera (montana.js): cuánto de montaña es cada nudo (0 en lo llano y en los pueblos) y la altura
    // acordada con la vecina en los bordes.
    const hills = yield* this.hillSteps(nodes, plain, net);
    // Dato: terreno (más el terraplén en zona rural) y peso, que crece hasta anclarse en el borde.
    for (const p of nodes) {
      yield;
      const rural = 1 - this.urban(p.x, p.z);
      p.b = this.base(p.x, p.z) + p.emb * rural;
      p.raw = p.b;
      // Cerca del borde de la tesela la rasante vuelve a un dato que la vecina calcula igual: el DEM
      // promediado en ±40 m (no el crudo: en las sierras el crudo sobre el eje sube y baja 2-3 m cada
      // 30 m y la franja anclada quedaba con pendientes del 25 %). Sólo los nudos a menos de 3 m del
      // borde quedan fijos; los demás de la franja también respetan la pendiente máxima.
      const ins = this.inside(p.x, p.z),
        edge = 1 - smooth(0, PIN, ins);
      if (edge > 0) {
        let want = this.ref(p.x, p.z) + p.emb * rural;
        if (p.agreed !== undefined) want += (p.agreed - want) * rural;
        p.b += (want - p.b) * edge;
        p.raw = p.b;
        p.w += 400 * edge * edge;
      }
      p.fixed = ins < 3;
      // En una ladera el DEM de 30 m mezcla la calzada con el cerro: corrido 10-15 m de costado, el
      // dato queda metros arriba o abajo. La rasante puede apartarse más cuanto más empinado.
      const gx = this.base(p.x + 8, p.z) - this.base(p.x - 8, p.z),
        gz = this.base(p.x, p.z + 8) - this.base(p.x, p.z - 8);
      p.dev += Math.min(10, (12 * Math.hypot(gx, gz)) / 16) * rural; // en el pueblo, la calle va con las casas
    }
    let h = yield* membraneSteps(nodes, edges);
    // Lo que queda muy lejos de la rasante (una arboleda, un galpón en el DEM) pesa menos, y otra vuelta.
    let again = false;
    for (let i = 0; i < nodes.length; i++)
      if (
        Math.abs(nodes[i].b - h[i]) > 2.5 &&
        nodes[i].w > 0 &&
        nodes[i].w < 50
      ) {
        nodes[i].w *= 0.1;
        again = true;
      }
    if (again) h = yield* membraneSteps(nodes, edges, 120);
    for (let q = 0; q < nodes.length; q++) {
      const p = nodes[q];
      h[q] = Math.min(p.raw + p.dev, Math.max(p.raw - p.dev, h[q]));
    }
    h = yield* limitGradesSteps(h, nodes, edges);
    const bank = hills && (yield* this.climbSteps(nodes, edges, h, hills));
    this.bajarVados(segs, nodes, h);
    for (const s of segs) {
      yield;
      const prof = new Float32Array(s.n + 1);
      for (let k = 0; k <= s.n; k++) prof[k] = h[s.ids[k]];
      s.prof = prof;
      s.step = s.L / s.n;
      const c = s.c;
      s.R = Math.min(
        48,
        s.hw + Math.max(c.sh + c.dw, VEREDA) + c.dev * Math.max(c.fill, c.cut) + 4,
      );
      s.R2 = s.R * s.R * (1 + 1e-9); // descarte rápido de eval
      s.surf = s.hw + c.sh;
      // Pendiente del terreno alrededor de un tramo de tierra (DEM promediado, ±40 m del medio): la zanja
      // de barrio es de llanura (eval). En la ladera de Bariloche (Melipal, reg6-melipal-b) se sumaba al
      // desmonte del cerro y quedaba una trinchera en cuña.
      if (s.dirt) {
        const mx = s.x + (s.dx * s.L) / 2,
          mz = s.z + (s.dz * s.L) / 2;
        s.slope = Math.hypot(this.ref(mx + 40, mz) - this.ref(mx - 40, mz), this.ref(mx, mz + 40) - this.ref(mx, mz - 40)) / 80;
      }
      if (hills && s.ids.some((id) => nodes[id].hill > 0)) {
        s.hill = Float32Array.from(s.ids, (id) => nodes[id].hill);
        s.steep = Float32Array.from(s.ids, (id) => nodes[id].slope || 0);
        // Peralte: pendiente de costado (positiva: sube hacia la derecha del tramo).
        s.bank = Float32Array.from(s.ids, (id) => (bank ? bank[0][id] * -s.dz + bank[1][id] * s.dx : 0));
        s.main = GRADE[s.r[5]] <= MAIN;
        s.R = Math.max(s.R, 48);
        s.R2 = s.R * s.R * (1 + 1e-9);
        this.climbs = true;
      }
      // Puntas que siguen en otro tramo: ahí manda el tramo siguiente (ver eval).
      s.degA = nodes[s.ids[0]].deg;
      s.degB = nodes[s.ids[s.n]].deg;
      this.segs.push(s);
      this.index([s.x, s.z], [s.r[2], s.r[3]], s.R, { seg: s });
    }
    this.stats.llegadas = llegarANivel(segs);
    this.stats.roads = segs.length;
    this.stats.nodes = nodes.length;
  }
  /**
   * Las dos manos de una avenida con un cantero angosto, a la misma altura. El DEM de 30 m mezcla la barranca con la avenida: en la
   * costanera de Rosario la mano del río quedaba 1,9 m abajo de la otra, con un talud de 3 m de ancho en dientes. Con más de MANOS_DIF
   * metros se deja: puede ser una calzada a dos niveles de verdad. Cada nudo se ata a los dos que lo encierran en la otra mano (al más
   * cercano solo, en subida quedaba corrido hasta medio paso).
   */
  *atarManos(segs, nodes, edges, grid) {
    const mano = (r) => r.oneway && !r.ramp && !r.bridge && !r.tunnel && !r.foso && !r.dirt && r[5] !== "service" && r[5] !== "track";
    this.stats.manos = 0;
    for (const s of segs) {
      if (!mano(s.r)) continue;
      yield;
      for (const id of s.ids) {
        const P = nodes[id],
          a = Math.floor(P.x / GRID),
          b = Math.floor(P.z / GRID);
        let mejor = null,
          men = MANOS_HUECO;
        for (let i = a - 1; i <= a + 1; i++)
          for (let j = b - 1; j <= b + 1; j++)
            for (const o of grid.get(i * 65536 + j) || []) {
              // Mano contraria, paralela y de la misma clase.
              if (o === s || o.r[5] !== s.r[5] || !mano(o.r) || s.dx * o.dx + s.dz * o.dz > -0.95) continue;
              const t = (P.x - o.x) * o.dx + (P.z - o.z) * o.dz;
              if (t < 0 || t > o.L) continue;
              const hueco = Math.abs((P.x - o.x) * o.dz - (P.z - o.z) * o.dx) - s.hw - o.hw;
              if (hueco < men) (men = hueco), (mejor = { o, t });
            }
        if (!mejor) continue;
        const { o, t } = mejor,
          q = (t / o.L) * o.n,
          k = Math.min(o.n - 1, Math.floor(q)),
          i = o.ids[k],
          j = o.ids[k + 1],
          f = q - k;
        if (i === id || j === id) continue;
        const alto = (n) => this.base(n.x, n.z);
        // Si todavía se pisan (donde la ruta se abre en dos) no hay dos niveles posibles, diga lo que diga el DEM.
        if (men > 0.3 && Math.abs(alto(P) - alto(nodes[i]) * (1 - f) - alto(nodes[j]) * f) > MANOS_DIF) continue;
        this.stats.manos++;
        // Sin tope de pendiente (Infinity): lo que las junta es la rigidez.
        const G = GRADE[s.r[5]] ?? 0.15; // para la ladera (climbSteps)
        if (f < 0.98) edges.push([id, i, MANOS_K * (1 - f), Infinity, 1, undefined, G]);
        if (f > 0.02) edges.push([id, j, MANOS_K * f, Infinity, 1, undefined, G]);
      }
    }
  }
  /**
   * Vados: donde un arroyo chico cruza un camino de tierra, o el mapa dice "ford": [{ x, z, agua, w }]. Lejos del borde de la tesela, porque
   * la vecina calcula el mismo tramo sin saber de éste.
   */
  buscarVados(roads) {
    const out = [];
    for (const s of this.streams)
      for (let k = 1; k < s.pts.length; k++) {
        const [ax, az] = s.pts[k - 1],
          [bx, bz] = s.pts[k];
        if (this.inside(ax, az) < 70 || (s.dentro && s.dentro[k] > -2)) continue;
        for (const r of roads) {
          if (!CLASES[r[5]] || r.bridge || r.tunnel || r.bajo || r.ramp) continue;
          if (!r.vado && !(s.c.w < 5 && (r.dirt || r[5] === "track"))) continue;
          const ex = r[2] - r[0],
            ez = r[3] - r[1],
            D = (bx - ax) * ez - (bz - az) * ex;
          if (Math.abs(D) < 0.45 * Math.hypot(ex, ez) * Math.hypot(bx - ax, bz - az) || !D) continue;
          const t = ((r[0] - ax) * ez - (r[1] - az) * ex) / D,
            u = ((r[0] - ax) * (bz - az) - (r[1] - az) * (bx - ax)) / D;
          if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
          const x = ax + (bx - ax) * t,
            z = az + (bz - az) * t;
          if (this.urban(x, z) > 0.5 || out.some((q) => Math.hypot(q.x - x, q.z - z) < 25)) continue;
          out.push({ x, z, agua: s.water[k - 1] + (s.water[k] - s.water[k - 1]) * t, w: s.c.w });
        }
      }
    return out;
  }
  /** Baja la rasante hasta 20 cm bajo el agua (que se dibuja 12 cm bajo su nivel), con rampas del 12 %. Si hay que bajar más de 2 m, no es un vado. */
  bajarVados(segs, nodes, h) {
    this.vados = this.vados.filter((q) => {
      const ids = new Set();
      for (const s of segs) if (s.vado) for (const id of s.ids) if (Math.hypot(nodes[id].x - q.x, nodes[id].z - q.z) < 30) ids.add(id);
      let cerca = -1,
        d0 = 6;
      for (const id of ids) {
        const d = Math.hypot(nodes[id].x - q.x, nodes[id].z - q.z);
        if (d < d0) (d0 = d), (cerca = id);
      }
      const y = q.agua - 0.32;
      if (cerca < 0 || h[cerca] - y > 2) return false;
      for (const id of ids) h[id] = Math.min(h[id], y + Math.max(0, Math.hypot(nodes[id].x - q.x, nodes[id].z - q.z) - q.w / 2 - 1) * 0.12);
      return true;
    });
  }
  /**
   * Puentes a la altura de la calle (rasante.js, `level`) que cruzan agua: `bajo`. La malla del suelo no los rellena
   * (alto) y el tablero se dibuja aparte (bridges.js). Antes eran un terraplén de lado a lado: el arroyo o La Cañada se cortaban en cada calle.
   */
  puentesBajos(roads) {
    const at = new Map(),
      list = [];
    for (const r of roads)
      for (const k of [r[0] + "," + r[1], r[2] + "," + r[3]]) {
        if (!at.has(k)) at.set(k, []);
        at.get(k).push(r);
      }
    const cruza = ([ax, az, bx, bz]) => {
      if (this.agua)
        for (let f = 0; f <= 1; f += 0.125) if (this.agua.orilla(ax + (bx - ax) * f, az + (bz - az) * f) > 0.5) return true;
      const lado = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
      return this.streams.some((s) => {
        for (let k = 1; k < s.pts.length; k++) {
          const [cx, cz] = s.pts[k - 1],
            [dx, dz] = s.pts[k];
          if (Math.max(cx, dx) < Math.min(ax, bx) || Math.min(cx, dx) > Math.max(ax, bx) || Math.max(cz, dz) < Math.min(az, bz) || Math.min(cz, dz) > Math.max(az, bz)) continue;
          if (lado(ax, az, bx, bz, cx, cz) * lado(ax, az, bx, bz, dx, dz) <= 0 && lado(cx, cz, dx, dz, ax, az) * lado(cx, cz, dx, dz, bx, bz) <= 0) return true;
        }
        return false;
      });
    };
    const seen = new Set();
    for (const r0 of roads) {
      if (!r0.bridge || !r0.level || seen.has(r0)) continue;
      const tablero = [r0];
      seen.add(r0);
      let ok = true;
      for (const r of tablero)
        for (const k of [r[0] + "," + r[1], r[2] + "," + r[3]]) {
          const l = at.get(k),
            puentes = l.filter((o) => o.bridge);
          // Una calle que entra en el medio del tablero, o un tablero que se abre: queda como antes.
          if (puentes.length > 2 || (puentes.length === 2 && l.length > 2)) ok = false;
          for (const o of puentes) if (!seen.has(o)) (seen.add(o), tablero.push(o));
        }
      if (ok && tablero.some(cruza)) list.push(...tablero);
    }
    for (const r of list) r.bajo = true;
    this.stats.bajos = list.length;
  }
  /** Nudos en ladera (p.hill, p.slope) y alturas acordadas en los bordes de la tesela (p.agreed). null: todo llano. */
  *hillSteps(nodes, roads, others) {
    if (!this.box || this.allUrban) return null;
    // El dato pelado: el terraplén junto al agua (agua.js, `piso`) sale distinto en cada tesela.
    const dem = this.raw || this.base,
      mountain = yield* mountainField(dem, this.box);
    if (!mountain) return null;
    let some = false;
    for (let q = 0; q < nodes.length; q++) {
      const p = nodes[q],
        rural = (1 - this.urban(p.x, p.z)) * mountain(p.x, p.z);
      p.hill = 0;
      if (rural <= 0) continue;
      p.slope = hillSlope(dem, p.x, p.z);
      p.hill = hillK(p.slope) * rural;
      if (p.hill > 0) some = true;
      if (q % 32 === 31) yield;
    }
    const { X, Z, S } = this.box,
      windows = [],
      lists = others && byTile(others, this.box);
    if (others)
      for (const [axis, at, from, n] of [[0, X, Z, 0], [0, X + S, Z, 3], [1, Z, X, 1], [1, Z + S, X, 2]]) {
        const from0 = axis ? Z : X,
          theirs = lists[n];
        const list = yield* borderWindow(at === from0 ? theirs : roads, at === from0 ? roads : theirs, { axis, at, from, to: from + S }, dem, (x, z) => dem(x, z) + BED, (cls) => GRADE[cls], mountain);
        if (list) windows.push({ axis, at, list, find: heightOn(list) });
      }
    if (!some && !windows.length) return null;
    for (const p of nodes) {
      if (Math.abs(this.inside(p.x, p.z)) > PIN || this.urban(p.x, p.z) >= 1) continue;
      let sum = 0,
        total = 0;
      for (const w of windows) {
        // Pegado a un borde manda ése, aunque el otro esté cerca (la esquina): la vecina no ve el otro.
        const away = Math.abs((w.axis ? p.z : p.x) - w.at),
          e = away < PIN ? 1 / (1 + away) ** 6 : 0,
          h = e > 0 ? w.find(p.x, p.z) : null;
        if (h !== null) ((sum += e * h), (total += e));
      }
      if (total) p.agreed = this.agua ? Math.max(sum / total, this.base(p.x, p.z) - (this.raw(p.x, p.z) < this.base(p.x, p.z) ? 0 : 1e6)) : sum / total;
    }
    yield;
    return { windows };
  }
  /**
   * La rasante de los nudos en ladera (montana.js `solveProfile`; los de lo llano no se tocan y hacen de punta fija),
   * la ladera corrida con la ruta y el peralte. Cambia h; devuelve los vectores del peralte por nudo (o null).
   */
  *climbSteps(nodes, edges, h, { windows }) {
    const ids = new Map(),
      net = [],
      own = [];
    const add = (q) => {
      let i = ids.get(q);
      if (i !== undefined) return i;
      ids.set(q, (i = net.length));
      own.push(q);
      const p = nodes[q],
        ins = this.inside(p.x, p.z),
        edge = 1 - smooth(0, PIN, ins);
      // Pasada la línea, sin altura acordada (la vecina no se sabe), el nudo queda suelto.
      const loose = p.agreed === undefined && ins < -3;
      // Con altura acordada, fijos los de los dos lados de la línea: entre uno y otro va el tramo que la cruza.
      const pinned = !loose && (p.fixed || (p.agreed !== undefined && ins < 12));
      if (!(p.hill > 0) || pinned) {
        net.push({ x: p.x, z: p.z, k: p.hill, fixed: true, h: pinned ? this.pinAt(p) : h[q], b: h[q], w: 1 });
        return i;
      }
      let b = this.base(p.x, p.z) + BED;
      b = h[q] + (b - h[q]) * p.hill;
      if (p.agreed !== undefined) b += (this.pinAt(p) - b) * (1 - smooth(40, PIN, Math.abs(ins)));
      else if (edge > 0 && !loose) b += (p.b - b) * edge;
      net.push({ x: p.x, z: p.z, k: p.hill, dirt: p.dirt, flat: smooth(3, 28, ins), b, w: (p.w > 0 ? 1 : 0.02) + 20 * (1 - p.hill) + (loose ? 0 : 400 * edge * edge) });
      return i;
    };
    // Los del cruce del borde, a la altura acordada también en lo llano de al lado.
    for (let q = 0; q < nodes.length; q++) {
      const p = nodes[q];
      if (p.agreed !== undefined && Math.abs(this.inside(p.x, p.z)) < 12) h[q] = this.pinAt(p);
    }
    // Los lazos entre calles pegadas, salvo entre nudos seguidos del mismo camino (tramos cortos en una curva cerrada):
    // esos los ponía a la misma altura y dejaba un escalón de rampa en el medio de la cuesta.
    const next = new Map();
    for (const [i, j, , , , tie] of edges) if (!tie) for (const [a, b] of [[i, j], [j, i]]) (next.get(a) || next.set(a, new Set()).get(a)).add(b);
    const chained = (i, j) => next.get(i)?.has(j) || [...(next.get(i) || [])].some((k) => next.get(k).has(j));
    yield;
    const links = [];
    // El lazo entre las dos manos (atarManos) va con la pendiente de la ruta y la distancia real: con Infinity, solveProfile lo tomaba por una
    // huella y no hacía nada (Cuesta del Obispo: las manos a 1,4 m donde la ruta se abre).
    for (const [i, j, , G, len, tie, mano] of edges)
      if ((nodes[i].hill > 0 || nodes[j].hill > 0) && i !== j && !(tie && chained(i, j)))
        links.push(mano ? { i: add(i), j: add(j), G: mano, len: Math.max(1, Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z)), tie } : { i: add(i), j: add(j), G, len, tie });
    let bank = null;
    if (links.length) {
      const solved = yield* solveProfile(net, links);
      own.forEach((q, i) => (h[q] = solved[i]));
      const g = yield* bankVectors(net, links);
      if (g) {
        bank = [new Float32Array(nodes.length), new Float32Array(nodes.length)];
        own.forEach((q, i) => ((bank[0][q] = g[0][i]), (bank[1][q] = g[1][i])));
      }
    }
    yield;
    // La ladera corrida con la ruta. Junto al borde, la de la ventana compartida: la misma de los dos lados.
    const { X, Z, S } = this.box,
      N = 129,
      grid = { X, Z, g: S / (N - 1), N };
    const mine = yield* shiftField(
      nodes.map((p, q) => ({ x: p.x, z: p.z, k: p.hill, dev: h[q] - BED - this.base(p.x, p.z) })),
      grid,
    );
    const sides = [];
    for (const w of windows) {
      const f = yield* shiftField(w.list.map((p) => ({ x: p.x, z: p.z, k: p.k, dev: p.h - p.b })), grid);
      sides.push({ ...w, f });
    }
    if (!mine && !sides.some((s) => s.f)) return bank;
    const field = new Float32Array(N * N);
    for (let j = 0; j < N; j++, yield)
      for (let i = 0; i < N; i++) {
        const q = j * N + i,
          x = X + i * grid.g,
          z = Z + j * grid.g;
        let v = mine ? mine[q] : 0;
        // En cada borde manda su ventana (o nada, si la vecina no se sabe); en las esquinas, donde se juntan
        // cuatro teselas que no comparten ventana, vuelve al dato.
        let most = 0,
          sum = 0,
          total = 0;
        for (const [axis, at] of [[0, X], [0, X + S], [1, Z], [1, Z + S]]) {
          const away = Math.abs((axis ? z : x) - at),
            e = 1 - smooth(0, 90, away);
          if (!e) continue;
          const s = sides.find((s) => s.axis === axis && s.at === at),
            w = e / (0.01 + away) ** 2;
          sum += w * (s?.f ? s.f[q] : 0);
          total += w;
          most = Math.max(most, e);
        }
        if (total) v += (sum / total - v) * most;
        const dx = Math.min(x - X, X + S - x),
          dz = Math.min(z - Z, Z + S - z);
        v *= smooth(0, 90, Math.max(dx, dz)) * (1 - this.urban(x, z));
        // La ladera no baja junto al agua: el arroyo o el lago quedarían en el aire.
        if (v < 0 && this.wetNear(x, z)) v = 0;
        // Un dato malo no puede dejar un agujero en el mapa: ahí vale el terreno sin correr.
        field[q] = Number.isFinite(v) ? v : 0;
      }
    this.shift = { ...grid, field };
    return bank;
  }
  /** Altura de un nudo atado al borde: la acordada con la vecina o, en lo llano, el DEM promediado de siempre. */
  pinAt(p) {
    const want = this.ref(p.x, p.z) + p.emb * (1 - this.urban(p.x, p.z));
    return p.agreed === undefined ? want : want + (p.agreed - want) * (1 - this.urban(p.x, p.z));
  }
  /** Si hay un arroyo o un lago a menos de ~35 m de (x, z). */
  wetNear(x, z) {
    for (const [a, b] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [24, 24], [-24, 24], [24, -24], [-24, -24], [35, 0], [-35, 0], [0, 35], [0, -35]]) {
      if ((this.cells.get(Math.floor((x + a) / GRID) * 65536 + Math.floor((z + b) / GRID)) || []).some((it) => it.stream)) return true;
      if (this.agua && this.agua.orilla(x + a, z + b) > -20) return true;
    }
    return false;
  }
  /** Cuánto se corrió la ladera en (x, z) (montana.js, `shiftField`). */
  shiftAt(x, z) {
    const { X, Z, g, N, field } = this.shift,
      u = Math.min(N - 1.001, Math.max(0, (x - X) / g)),
      v = Math.min(N - 1.001, Math.max(0, (z - Z) / g)),
      a = Math.floor(u),
      b = Math.floor(v),
      f = u - a,
      t = v - b,
      q = b * N + a;
    return (field[q] * (1 - f) + field[q + 1] * f) * (1 - t) + (field[q + N] * (1 - f) + field[q + N + 1] * f) * t;
  }
  /**
   * El corte de costado en ladera: calzada con su peralte, banquina angosta, cuneta chica al pie del corte, corte
   * parado del lado del cerro y talud del lado del vacío. near: los `count / 4` tramos de cerca (ver eval).
   */
  hillCut(b, near, count, x, z, dmin) {
    let floor = b,
      floorD = 0,
      ceil = b,
      ceilD = 0,
      surfW = 0,
      surfH = 0,
      surfMax = 0,
      href = null,
      cerca = null,
      road = Infinity; // distancia al borde de la ruta que manda (por si acá también pasa una huella)
    for (let n = 0; n < count; n += 4) if (near[n].main) road = Math.min(road, near[n + 2] - near[n].hw);
    const reach = this.box ? 28 + Math.max(0, this.inside(x, z)) : 1e9;
    const at = (list, k, f) => list[k] + (list[k + 1] - list[k]) * f;
    for (let pass = 0; pass < 2; pass++)
      for (let n = 0; n < count; n += 4) {
        const s = near[n],
          d = near[n + 2],
          cap = near[n + 3];
        if (!pass && (href !== null || d - s.hw > dmin + 1e-6)) continue;
        // Los que ya no llegan hasta acá (la mayoría), sin cuentas.
        if (pass && d > s.hw + 2.2 && d >= Math.min(s.R, reach)) continue;
        const q = near[n + 1] / s.step,
          k = Math.min(s.n - 1, Math.floor(q)),
          f = q - k,
          o = (z - s.z) * s.dx - (x - s.x) * s.dz,
          P = at(s.prof, k, f) + (s.bank ? at(s.bank, k, f) * Math.min(s.hw + 0.6, Math.max(-s.hw - 0.6, o)) : 0);
        if (!pass) {
          href = P;
          cerca = s;
          continue;
        }
        const sh = Math.min(s.c.sh, 1.2),
          ds = s.hw + sh,
          // La mezcla se ensancha con el desnivel (como en eval) y pasada la punta vuelve de a poco a 1,5 m: de golpe, por
          // adentro de una curva en pendiente quedaba un escalón de 15 cm en el medio de la mano.
          ancha = href === null ? 1.5 : 1.5 + (Math.min(8, Math.max(1.5, Math.abs(P - href) / 0.06)) - 1.5) * (1 - smooth(0, 4, cap)),
          wide = cap ? ancha : angosta(ancha, s, cerca, d - s.hw + dmin, P - href),
          sw = (1 - smooth(ds, ds + 1, d)) * (1 - smooth(0, wide, d - s.hw - dmin)) * (s.main ? 1 : smooth(0, 5, road));
        if (sw > 0) {
          const w = sw * sw;
          surfW += w;
          surfH += w * (P - SHOULDER * Math.max(0, d - s.hw));
          surfMax = Math.max(surfMax, sw);
        }
        const e = P - SHOULDER * sh,
          dd = Math.max(0, d - ds),
          slope = s.steep ? at(s.steep, k, f) : 0,
          // Pegado al borde, sólo lo que la vecina también ve (cada tesela trae 31 m de margen): si no, un tajo.
          R = Math.min(s.R, reach),
          fade = 1 - smooth(R - 10, R, d),
          up = b + Math.max(0, e - dd * fillTan(slope) - b) * fade,
          ditch = 0.3 * smooth(0, 0.6, b - e) * Math.max(0, 1 - Math.abs(dd - 0.9) / 0.9) * (1 - smooth(0, 2, cap)),
          down = b - Math.max(0, b - (e + Math.max(0, dd - 1.8) * cutTan(slope) - ditch)) * fade;
        if (up > floor) ((floor = up), (floorD = dd));
        if (down < ceil) ((ceil = down), (ceilD = dd));
      }
    let out = betweenLegs(b, floor, floorD, ceil, ceilD);
    // Como en eval: la cuneta no baja del agua de al lado.
    if (out < b && this.agua) {
      const s = this.agua.orilla(x, z);
      if (s < 0 && s > -14) out = Math.max(out, Math.min(b, this.agua.nivel(x, z) + 0.3));
    }
    return surfW ? out + (surfH / surfW - out) * surfMax : out;
  }
  /**
   * Todo lo del mapa base que cambia el relieve, en el orden que hace falta. each(layer, fn(props,
   * rings, type)) es el de world.js; roads, los tramos ya graduados (con .bridge y .level).
   */
  fromLayers(each, roads) {
    return finish(this.fromLayersSteps(each, roads));
  }
  /** `fromLayers` en pasos (generador; ver `finish`). */
  *fromLayersSteps(each, roads) {
    const urban = [],
      buildings = [],
      streams = [],
      lakes = [],
      sand = [];
    each(
      "landuse",
      (p, r, type) => type === 3 && URBAN.has(p.class) && urban.push(...r),
    );
    each("building", (p, r, type) => type === 3 && buildings.push(...r));
    each("waterway", (p, r, type) => {
      if (type !== 2 || p.brunnel === "tunnel" || !CAUCES[p.class]) return;
      for (const pts of r) streams.push({ cls: p.class, pts, name: p.name });
    });
    const calle = cercania(roads.filter((r) => !r.dirt && r[5] !== "track")),
      casa = (x, z) => buildings.reduce((m, r) => Math.min(m, ...r.map(([a, b]) => Math.hypot(a - x, b - z))), Infinity);
    each("water", (p, r, type) => {
      if (
        type !== 3 ||
        p.class === "swimming_pool" ||
        p.brunnel === "tunnel" ||
        !r[0]?.length
      )
        return;
      if (this.box && esFuente(r, p.class, { caja: this.box, calle, casa })) return void this.fuentes.push(r);
      lakes.push({ rings: r, cls: p.class, hondo: CANALES ? encauzado(p.class, r, streams) : 0 });
    });
    if (lakes.length) each("landcover", (p, r, type) => type === 3 && p.class === "sand" && sand.push(...r));
    yield true;
    yield* this.setUrbanSteps(urban, buildings);
    yield true;
    yield* this.setLakesSteps(lakes, sand);
    yield true;
    // Lo que frena el ancho de un río de montaña: casas, calles, puentes y vías (agua.js, lechoDe).
    const construido = [];
    if (this.pedregal && streams.some((s) => s.cls === "river")) {
      for (const r of buildings) for (let k = 1; k < r.length; k++) construido.push([...r[k - 1], ...r[k], 0]);
      for (const r of roads) construido.push([r[0], r[1], r[2], r[3], Math.max(r[4], r.ancho || 0) / 2]);
      each("transportation", (p, r, type) => {
        if (type === 2 && p.class === "rail" && p.brunnel !== "tunnel") for (const q of r) for (let k = 1; k < q.length; k++) construido.push([...q[k - 1], ...q[k], 2.5]);
      });
      yield true;
    }
    this.setWaterways(empalmar(streams), construido);
    yield true;
    yield* this.setRoadsSteps(roads);
    return lakes;
  }
  /** DEM promediado en una grilla de 5 × 5 puntos a ±40 m: el dato de la rasante junto al borde. */
  ref(x, z) {
    let s = 0;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) s += this.base(x + a * 20, z + b * 20);
    return s / 25;
  }
  /** Altura del terreno sin las calles (con el agua). */
  ground(x, z) {
    const lift = this.shift ? this.shiftAt(x, z) : 0; // la ladera corrida con la ruta (climbSteps)
    return this.agua ? this.agua.suelo(x, z, this.raw(x, z) + lift) : this.base(x, z) + lift;
  }
  candidates(x, z) {
    const key = Math.floor(x / GRID) * 65536 + Math.floor(z / GRID);
    if (key === this.lastKey) return this.lastList;
    this.lastKey = key;
    return (this.lastList = this.cells.get(key));
  }
  at(x, z) {
    const M = this.memo;
    if (!M || this.sinPlayas) return this.eval(x, z, this.candidates(x, z));
    // Las últimas alturas pedidas, en una tabla chica: las cintas de una calle comparten las puntas (cordón, vereda, líneas)
    // y las capas se arman una detrás de otra sobre los mismos puntos.
    const k = (Math.imul((x * 16) | 0, 73856093) ^ Math.imul((z * 16) | 0, 19349663)) & 16383;
    if (M.x[k] === x && M.z[k] === z) return M.y[k];
    const y = this.eval(x, z, this.candidates(x, z));
    M.x[k] = x;
    M.z[k] = z;
    return (M.y[k] = y);
  }
  /** Recordar alturas desde acá: sólo cuando el relieve ya no cambia (calles, agua y playas puestas). false: olvidarlas. */
  fijar(si = true) {
    this.memo = si ? { x: new Float64Array(16384).fill(NaN), z: new Float64Array(16384), y: new Float64Array(16384) } : null;
  }
  /**
   * Altura que se dibuja: la de `at`, salvo bajo los puentes bajos, donde se ve el cauce. Lo que se pisa ahí es el tablero
   * (`at`): con el cauce también en `at`, la rueda de adelante caía 2 a 3 m al llegar al estribo.
   */
  alto(x, z, list) {
    this.abierto = true;
    this.salteado = false;
    const h = this.eval(x, z, list);
    this.abierto = false;
    // En una ladera, sin la calzada del puente queda el cerro entero, por encima del tablero: ahí vale lo que se pisa.
    return this.salteado ? Math.min(h, this.eval(x, z, list)) : h;
  }
  /** Altura ajustada en (x, z) con la lista de candidatos de su celda. */
  eval(x, z, list) {
    // Las playas de peaje van a nivel de costado (peaje.js, aplanar).
    if (this.playas && !this.sinPlayas) {
      const h = this.playas(x, z, list);
      if (h !== null) return h;
    }
    let b = this.ground(x, z);
    if (!list) return b;
    // Cauces primero (un camino que cruza un arroyo lo tapa: alcantarilla).
    if (this.streams.length) for (const it of list) {
      const s = it.stream;
      if (!s) continue;
      const k = it.k,
        [ax, az] = s.pts[k - 1],
        [bx, bz] = s.pts[k];
      const ex = bx - ax,
        ez = bz - az,
        L2 = ex * ex + ez * ez || 1;
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / L2));
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d > s.R) continue;
      // El lecho de un río de montaña cambia de ancho (agua.js, lechoDe).
      const { w, d: hondo, R } = s.lecho ? cauceDe(s.lecho[k - 1] + (s.lecho[k] - s.lecho[k - 1]) * t) : { w: s.c.w, d: s.c.d, R: s.R };
      if (d > R) continue;
      const water = s.water[k - 1] + (s.water[k] - s.water[k - 1]) * t,
        bed = water - hondo;
      const carve = bed + Math.max(0, d - w / 2) / BANK;
      if (carve < b) b += (carve - b) * (1 - smooth(R - 3, R, d));
    }
    let surfW = 0,
      surfH = 0,
      surfMax = 0,
      up = 0,
      down = 0;
    // Primera vuelta: distancia a cada tramo. Pasada la punta de un tramo que sigue en otro ("cap"),
    // su calzada no cuenta: si no, en una recta partida cada 60 m el tramo anterior mezclaba la altura
    // de su punta con la del siguiente (escalones de 10 cm cada 10 m) y su cuneta cortaba el terraplén
    // del siguiente en arco.
    const near = this.near;
    let dmin = Infinity,
      count = 0;
    for (let q = 0; q < list.length; q++) {
      const s = list[q].seg;
      if (!s) continue;
      const px = x - s.x,
        pz = z - s.z,
        tr = px * s.dx + pz * s.dz;
      if (this.abierto && (s.r.bajo || (s.bajoA && tr < 0) || (s.bajoB && tr > s.L))) {
        this.salteado = true;
        continue;
      }
      const t = Math.min(s.L, Math.max(0, tr)),
        ex = px - s.dx * t,
        ez = pz - s.dz * t;
      // Casi todos los de la celda quedan lejos: se descartan sin Math.hypot (con un pelo de más; decide la de abajo).
      if (ex * ex + ez * ez > s.R2) continue;
      const d = Math.hypot(ex, ez);
      if (d > s.R) continue;
      const cap =
        (tr < 0 && s.degA > 1) || (tr > s.L && s.degB > 1)
          ? Math.max(-tr, tr - s.L)
          : 0;
      near[count] = s;
      near[count + 1] = t;
      near[count + 2] = d;
      near[count + 3] = cap;
      count += 4;
      // Distancia al borde de la calzada (no al eje): si no, junto a una calle angosta paralela a una
      // ruta ancha ganaba la del eje más cercano aunque el punto estuviera sobre la ruta, y la
      // superficie caía al talud de la calle (zanjas de 2 m sobre la RN 38 en Cosquín).
      if (!cap) dmin = Math.min(dmin, d - s.hw);
    }
    // Altura de la calzada más cercana (la de dmin), para fundir con ella las vecinas (abajo).
    let href = null,
      cerca = null;
    if (!count) return b;
    // Un canal de piedra entre dos calles: el talud de cada una lo rellenaba de pasto.
    // En el dibujo, 4 m más hondo: el escalón de la malla (celdas de 2 m) cruza el agua pegado a la orilla, detrás de la
    // pared (agua-vista.js, piedra).
    if (dmin > CANAL && this.agua && this.agua.orilla(x, z) > 0 && this.agua.canal(x, z)) return this.abierto ? b - 4 : b;
    // Del lado de afuera de un quiebre, los tramos de la calle están todos pasados de la punta: vale la punta más
    // cercana. Sin esto pesaban igual todas las de alrededor y en una curva en pendiente quedaba un escalón de 15 a 25 cm.
    let body = Infinity,
      tip = Infinity;
    for (let n = 0; n < count; n += 4)
      if (near[n + 3]) tip = Math.min(tip, near[n + 2]);
      else body = Math.min(body, near[n + 2]);
    if (tip < body - 1e-6) for (let n = 0; n < count; n += 4) if (near[n + 3] && near[n + 2] < tip + 1e-6) dmin = Math.min(dmin, tip - near[n].hw);
    // En ladera, otro corte de costado (hillCut); al entrar y salir de lo llano, la mezcla de los dos.
    let hill = 0,
      cutH = 0;
    if (this.climbs) {
      let total = 0;
      for (let n = 0; n < count; n += 4) {
        const s = near[n],
          d = near[n + 2],
          w = (1 - Math.min(1, d / (s.R + 0.01))) ** 2 / (1 + Math.max(0, d - s.hw));
        total += w;
        if (!s.hill) continue;
        const q = near[n + 1] / s.step,
          k = Math.min(s.n - 1, Math.floor(q));
        hill += w * (s.hill[k] + (s.hill[k + 1] - s.hill[k]) * (q - k));
      }
      hill = total ? hill / total : 0;
      if (hill > 0) {
        cutH = this.hillCut(b, near, count, x, z, dmin);
        if (hill > 0.999) return cutH;
      }
    }
    if (count > 4)
      for (let n = 0; n < count; n += 4) {
        const s = near[n],
          d = near[n + 2];
        if (near[n + 3] || d - s.hw > dmin + 1e-6) continue;
        const f = near[n + 1] / s.step,
          k = Math.min(s.n - 1, Math.floor(f));
        href = s.prof[k] + (s.prof[k + 1] - s.prof[k]) * (f - k);
        cerca = s;
        break;
      }
    // Es del punto, no del tramo: una vez por consulta.
    const u = this.urban(x, z),
      rural = 1 - u;
    for (let n = 0; n < count; n += 4) {
      const s = near[n],
        t = near[n + 1],
        d = near[n + 2],
        cap = near[n + 3],
        c = s.c;
      const f = t / s.step,
        k = Math.min(s.n - 1, Math.floor(f)),
        P = s.prof[k] + (s.prof[k + 1] - s.prof[k]) * (f - k);
      const crown = BOMBEO * (s.dirt ? 1.5 : 1);
      const top = P - crown * Math.min(d, s.hw),
        // La de tierra, sólo en pendiente: en el llano lleva la zanja pegada (abajo).
        acera = s.r[5] === "service" || s.r[5] === "track" ? 0 : s.dirt ? smooth(0.03, 0.07, s.slope || 0) : 1,
        cae = SHOULDER * (1 - u * acera),
        sh = c.sh * rural + (0.3 + (VEREDA - 0.3) * acera) * u,
        ds = s.hw + sh,
        e = P - crown * s.hw - cae * sh;
      // Calzada y banquina: exactas, y 1,5 m más afuera mezcladas con el talud. Pesa el tramo más
      // cercano (en un cruce, los dos; en la punta de un tramo que sigue, el siguiente).
      // Dos calzadas pegadas a distinta altura (una primaria junto a la autopista en Escobar, con 0,2 m
      // de diferencia en 2 m): la mezcla se ensancha según el desnivel, para que entre una y otra quede
      // ~6 % de pendiente (hasta 8 m más de distancia al borde, unos 4 m en el terreno). Sola o a la
      // misma altura, como siempre (1,5 m); también pasada la punta de un tramo que sigue (cap).
      let wide = href === null || cap ? 1.5 : Math.min(8, Math.max(1.5, Math.abs(P - href) / 0.06));
      wide = angosta(wide, s, cerca, d - s.hw + dmin, P - href);
      let sw = (1 - smooth(ds, ds + Math.max(1.5, wide / 2), d)) * (1 - smooth(0, wide, d - s.hw - dmin));
      // Adentro de una calzada, la de al lado a otro nivel no la inclina: el desnivel va entre los dos bordes. Con 0,8 m entre las dos manos de
      // Belgrano (Rosario) el borde caía 36 cm y el pasto asomaba por el medio del hormigón, que va recto de cordón a cordón.
      // Sólo si van a la par: en un cruce tienen que fundirse (General Roca, Ushuaia: 28 cm de golpe en el borde).
      if (sw > 0 && href !== null && !cap && d > s.hw && dmin < 0.6) sw *= 1 - smooth(0.6, 0.85, Math.abs(s.dx * cerca.dx + s.dz * cerca.dz)) * smooth(0.2, 0.45, Math.abs(P - href)) * smooth(-0.6, -0.05, -dmin) * smooth(0, 0.5, d - s.hw);
      if (sw > 0) {
        const hs = d <= s.hw ? top : P - crown * s.hw - cae * (d - s.hw);
        const w = sw * sw;
        surfW += w;
        surfH += w * hs;
        surfMax = Math.max(surfMax, sw);
      }
      if (d <= ds) continue;
      const dd = d - ds,
        mf = c.fill * rural + 1 * u,
        mc = c.cut * rural + 1 * u,
        dw = c.dw * rural;
      // Zanja de las calles de tierra de los barrios (mapa, tanda 6; aviso a datos en AGENTES.md): en
      // Moreno, Merlo o José C. Paz la calle de tierra no tiene cordón y el agua corre por una zanja a
      // cada lado, también en zona urbana (donde las demás calles no llevan cuneta). Sólo las de tierra
      // de barrio y más (minor en adelante: no service ni track). Fuera de eso, todo igual que antes.
      // En pendiente (más de 3 % alrededor del tramo) se achica y desde 7 % no hay: en la montaña la cuneta es
      // chica (de piedra u hormigón) y el agua no se estanca; queda como antes de la zanja (mapa, tanda 8).
      const zanja = s.dirt && c.dd >= 0.4 ? u * (1 - smooth(0.03, 0.07, s.slope || 0)) : 0;
      const zw = dw + ZANJA.w * zanja,
        zd = c.dd * rural + ZANJA.d * zanja;
      let h = b;
      if (b < e) h = Math.max(b, e - dd / mf);
      else h = Math.min(b, e + Math.max(0, dd - zw) / mc);
      // Cuneta en V: al pie del terraplén o al pie del desmonte, no junto a otra calzada ni pasada la
      // punta de un tramo que sigue.
      if (zw > 0 && zd > 0 && cap < 2) {
        const fillH = Math.max(0, e - b),
          c0 = zw / 2 + fillH * mf + 0.3 * smooth(0, 0.3, fillH),
          q = Math.abs(dd - c0) / (zw / 2);
        if (q < 1) {
          let other = Infinity;
          for (let m = 0; m < count; m += 4)
            if (near[m] !== s && !near[m + 3])
              other = Math.min(other, near[m + 2] - near[m].surf);
          const D =
            zd * smooth(1, 6, other) * (1 - smooth(0, 2, cap));
          h = Math.min(h, Math.min(e, b) - D * (1 - q));
        }
      }
      const delta = (h - b) * (1 - smooth(s.R - 6, s.R, d));
      if (delta > up) up = delta;
      if (delta < down) down = delta;
    }
    let out = b + up + down;
    // La cuneta de una costanera no baja del agua de al lado (en Ushuaia quedaba un charco contra la calle).
    if (down < 0 && this.agua) {
      const s = this.agua.orilla(x, z);
      if (s < 0 && s > -14) out = Math.max(out, Math.min(b, this.agua.nivel(x, z) + 0.3));
    }
    if (surfW) out += (surfH / surfW - out) * surfMax;
    return hill > 0 ? out + (cutH - out) * hill : out;
  }
  /** Tramo de calzada bajo (x, z) (para las pruebas): { seg, t, d } o null. */
  onRoad(x, z, sinBajos = false) {
    let best = null;
    for (const it of this.candidates(x, z) || []) {
      const s = it.seg;
      if (!s || (sinBajos && s.r.bajo)) continue;
      const px = x - s.x,
        pz = z - s.z,
        t = Math.min(s.L, Math.max(0, px * s.dx + pz * s.dz)),
        d = Math.hypot(px - s.dx * t, pz - s.dz * t);
      if (d <= s.hw && (!best || d < best.d)) best = { seg: s, t, d };
    }
    return best;
  }
  /**
   * Cintas de agua de los cauces, cortadas donde pasa una calzada por encima: [[[x, y, z] izquierda, eje, derecha], ...]
   * por pedazo seguido. En las curvas las secciones van por la bisectriz: antes eran rectángulos sueltos con cuñas.
   */
  cintas(offset = -0.12) {
    const out = [];
    // En un vado el agua sigue de largo por encima del camino.
    const tapa = (x, z) => this.onRoad(x, z, true) && !this.vados?.some((q) => Math.hypot(q.x - x, q.z - z) < 16);
    for (const s of this.streams) {
      // Un poco más ancha que el espejo: el borde queda enterrado en la orilla.
      const half = s.c.w / 2 + BANK * (s.c.d + 0.3),
        P = s.pts,
        PASA = 4.5, // m
        pierde = s.lecho || s.piedra > 0.3;
      let run = null;
      const corta = () => {
        if (run && run.length > 1) out.push(run);
        run = null;
      };
      const pone = (x, y, z, nx, nz, q) => {
        (run ??= []).push([[x - nx, y, z - nz], [x, y, z], [x + nx, y, z + nz]]);
        run.half = half;
        run.piedra = s.piedra || 0;
        if (s.lecho) (run.lecho ??= []).push(q);
      };
      // Metros que entró en el agua de otro (un lago, un río): ahí termina.
      const entra = (k) => Math.max(s.dentro ? s.dentro[k] - 1 : -TOPE, s.rio ? s.rio[k] - 0.8 : -TOPE);
      for (let k = 0; k < P.length; k++) {
        const [ax, az] = P[Math.max(0, k - 1)],
          [bx, bz] = P[Math.min(P.length - 1, k + 1)],
          [x, z] = P[k],
          L = Math.hypot(bx - ax, bz - az) || 1,
          ancho = s.lecho ? cauceDe(s.lecho[k]).w / 2 + 0.8 : half,
          nx = (-(bz - az) / L) * ancho,
          nz = ((bx - ax) / L) * ancho,
          y = s.water[k] + offset,
          e = entra(k);
        if (e > 0 || tapa(x, z) || tapa(x + nx, z + nz) || tapa(x - nx, z - nz)) {
          // Justo en la orilla, no en el punto de antes: quedaba una punta de hasta 10 m adentro o faltaban 10 m de arroyo.
          const f = k && run && e > 0 ? entra(k - 1) / (entra(k - 1) - e) : 0;
          if (f > 0.05 && f < 1) pone(P[k - 1][0] + (x - P[k - 1][0]) * f, s.water[k - 1] + offset + (y - s.water[k - 1] - offset) * f, P[k - 1][1] + (z - P[k - 1][1]) * f, nx, nz, s.lecho?.[k]);
          // Las piedras pasan de la orilla y ahí se pierden (agua-lecho.js): terminaban en un corte recto (Cosquín).
          if (e > 0 && run && pierde) {
            const u = run.at(-1)[1];
            pone(u[0] + ((bx - ax) / L) * PASA, u[1], u[2] + ((bz - az) / L) * PASA, nx, nz, s.lecho?.[k]);
            run.hasta = true;
          }
          corta();
          continue;
        }
        // Lo mismo al salir: arrancaba en el punto siguiente y quedaban hasta 10 m de pasto entre un pedazo de río y el otro.
        const de = k && !run ? entra(k - 1) : 0;
        if (de > 0) {
          const f = de / (de - e);
          const u = P[k - 1][0] + (x - P[k - 1][0]) * f,
            v = P[k - 1][1] + (z - P[k - 1][1]) * f,
            h = s.water[k - 1] + offset + (y - s.water[k - 1] - offset) * f;
          if (pierde) {
            pone(u - ((bx - ax) / L) * PASA, h, v - ((bz - az) / L) * PASA, nx, nz, s.lecho?.[k]);
            run.desde = true;
          }
          if (f < 0.95) pone(u, h, v, nx, nz, s.lecho?.[k]);
        }
        pone(x, y, z, nx, nz, s.lecho?.[k]);
      }
      corta();
    }
    return out;
  }
  /**
   * Malla del terreno de la tesela: { position, normal, uv, index, stats }. n: celdas por lado de la
   * grilla gruesa; tol: error máximo (m) entre el terreno ajustado y la malla; offset: cuánto se baja
   * el dibujo (bajo las calles); skirt: alto del faldón del borde.
   */
  mesh(options) {
    return finish(this.meshSteps(options));
  }
  /**
   * `mesh` en pasos (generador; ver `finish`): cede entre filas y entre celdas. Era una tarea de hasta
   * 1 s por tesela en las sierras.
   */
  *meshSteps({
    n = 128,
    tol = 0.1,
    offset = -0.16,
    skirt = 2,
    maxTris = 220000,
  } = {}) {
    const { X, Z, S } = this.box,
      g = S / n,
      N1 = n + 1;
    const H = new Float32Array(N1 * N1);
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = X + i * g,
          z = Z + j * g;
        H[j * N1 + i] = this.alto(x, z, this.candidates(x, z));
      }
      yield;
    }
    // Nivel de subdivisión de cada celda: 1, 2, 4 u 8, según el error contra la interpolación.
    const level = new Uint8Array(n * n).fill(1),
      lattice = new Map(),
      coarse = new Map();
    // Si hay algo que mirar en la celda, y su error con 1, 2 y 4 subdivisiones (NaN: sin calcular): `decide`
    // vuelve a pasar por todas cada vez que se agranda la tolerancia, y las muestras no cambian.
    const touch = new Uint8Array(n * n),
      errs = new Float64Array(n * n * 4).fill(NaN);
    const touched = (i, j) => {
      const x0 = X + i * g,
        z0 = Z + j * g;
      for (const [a, b] of [
        [x0, z0],
        [x0 + g, z0],
        [x0, z0 + g],
        [x0 + g, z0 + g],
      ])
        if (this.candidates(a, b)) return true;
      if (this.agua)
        for (const [a, b] of [
          [x0, z0],
          [x0 + g, z0 + g],
          [x0 + g / 2, z0 + g / 2],
          [x0 + g, z0],
          [x0, z0 + g],
        ])
          if (Math.abs(this.agua.orilla(a, b)) < 26) return true;
      return false;
    };
    // Error de la interpolación con subdivisión k (divide a K) en cada una de las (K+1)² muestras: de qué
    // cuatro muestras sale y con qué pesos es igual en todas las celdas. Triángulos como los de la malla
    // (diagonal de (a0, b0+r) a (a0+r, b0)): [muestra, base, vecino, vecino, peso, peso] por punto.
    const errTable = (K, k) => {
      const r = K / k,
        N = K + 1,
        id = [],
        w = [];
      for (let b = 0; b <= K; b++)
        for (let a = 0; a <= K; a++) {
          const a0 = Math.min(k - 1, Math.floor(a / r)) * r,
            b0 = Math.min(k - 1, Math.floor(b / r)) * r,
            fx = (a - a0) / r,
            fz = (b - b0) / r,
            v00 = b0 * N + a0,
            v10 = v00 + r,
            v01 = (b0 + r) * N + a0,
            v11 = v01 + r;
          if (fx + fz <= 1) (id.push(b * N + a, v00, v10, v01), w.push(fx, fz));
          else (id.push(b * N + a, v11, v01, v10), w.push(1 - fx, 1 - fz));
        }
      return { id: Uint8Array.from(id), w: Float64Array.from(w) };
    };
    const tables = [errTable(4, 1), errTable(8, 1), errTable(8, 2), errTable(8, 4)];
    const errOf = (c, vals, q) => {
      let e = errs[4 * c + q];
      if (e === e) return e;
      e = 0;
      const { id, w } = tables[q];
      for (let p = 0, o = 0; p < id.length; p += 4, o += 2) {
        const v = vals[id[p + 1]];
        e = Math.max(e, Math.abs(vals[id[p]] - (v + (vals[id[p + 2]] - v) * w[o] + (vals[id[p + 3]] - v) * w[o + 1])));
      }
      return (errs[4 * c + q] = e);
    };
    // half: las 5 × 5 muestras de la misma celda (son las pares de las 9 × 9, en los mismos puntos).
    const sampleCell = (i, j, K, half) => {
      const x0 = X + i * g,
        z0 = Z + j * g,
        vals = new Float32Array((K + 1) * (K + 1));
      const list = this.candidates(x0 + g / 2, z0 + g / 2);
      for (let b = 0; b <= K; b++)
        for (let a = 0; a <= K; a++) {
          if (half && !(a & 1) && !(b & 1)) {
            vals[b * (K + 1) + a] = half[(b >> 1) * (K / 2 + 1) + (a >> 1)];
            continue;
          }
          const x = x0 + (a * g) / K,
            z = z0 + (b * g) / K;
          vals[b * (K + 1) + a] = this.alto(
            x,
            z,
            this.candidates(x, z) || list,
          );
        }
      return vals;
    };
    // Celdas con calzada adentro: ahí la tolerancia no se agranda nunca (el suelo no puede asomar por
    // encima de la calzada aunque la tesela pase el presupuesto de triángulos; en las sierras casi
    // todas las celdas se subdividen y la tolerancia subía para todas por igual).
    const paved = new Uint8Array(n * n);
    // Celdas con un cauce de piedras: es playo, y con la tolerancia del campo la malla lo salteaba y el pasto cruzaba el río en cuñas.
    const lecho = new Uint8Array(n * n);
    if (this.pedregal)
      for (let c = 0; c < n * n; c++) {
        if ((c & 1023) === 1023) yield;
        const x = X + ((c % n) + 0.5) * g,
          z = Z + (((c / n) | 0) + 0.5) * g,
          r = this.enRio(x, z);
        if (r?.piedra && r.borde > -g) lecho[c] = 1;
        else if (this.agua && Math.abs(this.agua.orilla(x, z)) < g && this.agua.cantos(x, z) > 0.2) lecho[c] = 1;
      }
    for (let j = 0; j < n; j++) {
      yield;
      for (let i = 0; i < n; i++) {
        const cx = X + (i + 0.5) * g,
          cz = Z + (j + 0.5) * g;
        for (const it of this.candidates(cx, cz) || []) {
          const s = it.seg;
          if (!s) continue;
          const px = cx - s.x,
            pz = cz - s.z,
            tt = Math.min(s.L, Math.max(0, px * s.dx + pz * s.dz));
          if (Math.hypot(px - s.dx * tt, pz - s.dz * tt) < s.surf + g * 0.75) {
            paved[j * n + i] = 1;
            break;
          }
        }
      }
    }
    // La calzada que hay en un punto de la grilla fina (8 por celda), o null.
    const N8 = 8 * n + 1,
      sitio = new Map(),
      pisa = (gi, gj) => {
        const key = gj * N8 + gi;
        let s = sitio.get(key);
        if (s === undefined) sitio.set(key, (s = this.onRoad(X + (gi * g) / 8, Z + (gj * g) / 8) || null));
        return s;
      };
    // Con el presupuesto pasado la tolerancia sube hasta 0,3 m y el suelo se dibuja sólo 0,16 m más abajo: en el centro de Quilmes
    // tapaba 285 m2 de calle. Una celda donde el suelo asomaría sobre la calzada se subdivide igual.
    const asomas = new Int8Array(n * n * 4).fill(-1);
    const asoma = (c, vals, q) => {
      if (offset >= 0 || !paved[c]) return false;
      if (asomas[4 * c + q] >= 0) return asomas[4 * c + q] === 1;
      const { id, w } = tables[q],
        N = q ? 9 : 5,
        paso = q ? 1 : 2,
        gi = (c % n) * 8,
        gj = ((c / n) | 0) * 8;
      let si = 0;
      for (let p = 0, o = 0; p < id.length && !si; p += 4, o += 2) {
        const v = vals[id[p + 1]],
          y = v + (vals[id[p + 2]] - v) * w[o] + (vals[id[p + 3]] - v) * w[o + 1];
        if (y - vals[id[p]] > -offset - 0.03 && pisa(gi + (id[p] % N) * paso, gj + ((id[p] / N) | 0) * paso)) si = 1;
      }
      asomas[4 * c + q] = si;
      return si === 1;
    };
    let refined = 0;
    // Generador (cede después de cada celda que muestrea): se llama con `yield*`.
    const decide = function* (loose) {
      refined = 0;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const c = j * n + i,
            tolerance = paved[c] ? tol : lecho[c] ? Math.min(loose, 0.14) : loose;
          level[c] = 1;
          if (!touch[c]) touch[c] = touched(i, j) ? 1 : 2;
          if (touch[c] === 2) continue;
          yield;
          // Primero 5 × 5 muestras: si con eso la celda gruesa alcanza, no se muestrea más.
          let v4 = coarse.get(c);
          if (!v4) coarse.set(c, (v4 = sampleCell(i, j, 4)));
          if (errOf(c, v4, 0) <= tolerance * 0.7 && !asoma(c, v4, 0)) continue;
          let v8 = lattice.get(c);
          if (!v8) lattice.set(c, (v8 = sampleCell(i, j, 8, v4)));
          if (errOf(c, v8, 1) <= tolerance && !asoma(c, v8, 1)) continue;
          level[c] =
            errOf(c, v8, 2) <= tolerance && !asoma(c, v8, 2)
              ? 2
              : errOf(c, v8, 3) <= tolerance && !asoma(c, v8, 3)
                ? 4
                : 8;
          refined++;
        }
    };
    let tolUsed = tol;
    yield* decide(tolUsed);
    const trisOf = () => {
      let t = 0;
      for (let c = 0; c < n * n; c++) t += 2 * level[c] * level[c];
      return t;
    };
    // Pasado el presupuesto se agranda primero la tolerancia del campo y, si no alcanza (un pueblo
    // serrano: casi todas las celdas tienen calzada), también la de las calzadas, hasta 0,3 m (el suelo
    // se dibuja 0,16 m más abajo).
    while (trisOf() > maxTris && (tolUsed < 1 || tol < 0.3)) {
      if (tolUsed < 1) tolUsed *= 1.6;
      else tol = Math.min(0.3, tol * 1.5);
      yield* decide(tolUsed);
    }
    // El triángulo que une un punto de la calzada con uno de afuera más alto (el lote, el talud) empezaba a subir adentro de la calle y la
    // tapaba: hasta 12 cm en Quilmes y casi un metro en Mar del Plata. Se baja el punto de afuera lo justo para que en el borde del
    // asfalto el suelo siga abajo. Por punto de la grilla fina, así las celdas vecinas bajan lo mismo y no hay grietas.
    {
      const baja = new Map();
      for (let c = 0; c < n * n; c++) {
        const k = level[c],
          v8 = k > 1 && lattice.get(c);
        if (!v8) continue;
        const i = c % n,
          j = (c / n) | 0,
          r = 8 / k;
        let lo = Infinity,
          hi = -Infinity;
        for (const v of v8) (lo = Math.min(lo, v)), (hi = Math.max(hi, v));
        if (hi - lo < -offset) continue;
        yield;
        const arista = (a, b, a2, b2) => {
          let p = v8[b * 9 + a],
            q = v8[b2 * 9 + a2];
          if (Math.abs(p - q) < -offset) return;
          // P, el de abajo; Q, el de arriba.
          let P = [i * 8 + a, j * 8 + b],
            Q = [i * 8 + a2, j * 8 + b2];
          if (p > q) ([P, Q] = [Q, P]), ([p, q] = [q, p]);
          const s = pisa(...P)?.seg;
          if (!s || s.r.bajo) return;
          const px = X + (P[0] * g) / 8,
            pz = Z + (P[1] * g) / 8,
            ex = ((Q[0] - P[0]) * g) / 8,
            ez = ((Q[1] - P[1]) * g) / 8,
            fuera = (t) => {
              const x = px + ex * t - s.x,
                z = pz + ez * t - s.z,
                m = Math.min(s.L, Math.max(0, x * s.dx + z * s.dz));
              return Math.hypot(x - s.dx * m, z - s.dz * m) > s.hw;
            };
          // Hasta dónde llega la calzada sobre la arista (el punto de arriba puede estar sobre otra calle, más alta).
          let t0 = 0,
            t1 = 1;
          if (fuera(1)) for (let m = 0; m < 7; m++) fuera((t0 + t1) / 2) ? (t1 = (t0 + t1) / 2) : (t0 = (t0 + t1) / 2);
          else return;
          if (t0 < 0.02) return;
          const x = px + ex * t0,
            z = pz + ez * t0,
            tope = this.alto(x, z, this.candidates(x, z)) - offset - 0.04,
            sobra = p + (q - p) * t0 - tope;
          if (sobra <= 0) return;
          const key = Q[1] * N8 + Q[0];
          baja.set(key, Math.max(baja.get(key) || 0, Math.min(q - p, sobra / t0)));
        };
        for (let b = 0; b <= 8; b += r)
          for (let a = 0; a <= 8; a += r) {
            if (a < 8) arista(a, b, a + r, b);
            if (b < 8) arista(a, b, a, b + r);
            if (a < 8 && b < 8) arista(a + r, b, a, b + r);
          }
      }
      for (const [key, d] of baja) {
        const gi = key % N8,
          gj = (key / N8) | 0;
        if (gi % 8 === 0 && gj % 8 === 0) H[(gj / 8) * N1 + gi / 8] -= d;
        for (const j of gj % 8 ? [gj >> 3] : [gj / 8 - 1, gj / 8])
          for (const i of gi % 8 ? [gi >> 3] : [gi / 8 - 1, gi / 8]) {
            if (i < 0 || j < 0 || i >= n || j >= n) continue;
            const v8 = lattice.get(j * n + i);
            if (v8) v8[(gj - j * 8) * 9 + gi - i * 8] -= d;
          }
      }
    }
    // Vértices: la grilla gruesa compartida y, aparte, los de cada celda subdividida.
    // Con el tamaño justo desde el principio: con arreglos comunes que crecían y se copiaban al final eran
    // decenas de MB de basura por tesela y tres copias de varios ms sin poder parar en el medio.
    let vertices = N1 * N1,
      triangles = 0,
      border = 0;
    for (let c = 0; c < n * n; c++) {
      const k = level[c];
      triangles += 2 * k * k;
      if (k > 1) vertices += (k + 1) * (k + 1);
    }
    if (skirt > 0)
      for (let c = 0; c < n; c++) border += level[c] + level[c * n + n - 1] + level[(n - 1) * n + c] + level[c * n];
    vertices += border * 4;
    triangles += border * 2;
    const position = new Float32Array(vertices * 3),
      normal = new Float32Array(vertices * 3),
      uvs = new Float32Array(vertices * 2),
      index = new Uint32Array(triangles * 3);
    let nv = 0,
      ni = 0;
    const vertex = (x, y, z, u, v, gx, gz) => {
      const p = nv * 3;
      position[p] = x;
      position[p + 1] = y;
      position[p + 2] = z;
      const l = Math.hypot(gx, 1, gz);
      normal[p] = -gx / l;
      normal[p + 1] = 1 / l;
      normal[p + 2] = -gz / l;
      uvs[nv * 2] = u;
      uvs[nv * 2 + 1] = v;
      return nv++;
    };
    const quad = (a, b, c, d) => {
      index[ni++] = a;
      index[ni++] = b;
      index[ni++] = c;
      index[ni++] = c;
      index[ni++] = b;
      index[ni++] = d;
    };
    yield;
    const Hc = (i, j) =>
      H[Math.min(n, Math.max(0, j)) * N1 + Math.min(n, Math.max(0, i))];
    for (let j = 0; j <= n; j++)
      for (let i = 0; i <= n; i++) {
        const x = X + i * g,
          z = Z + j * g;
        const gx =
            (Hc(i + 1, j) - Hc(i - 1, j)) /
            ((Math.min(n, i + 1) - Math.max(0, i - 1)) * g),
          gz =
            (Hc(i, j + 1) - Hc(i, j - 1)) /
            ((Math.min(n, j + 1) - Math.max(0, j - 1)) * g);
        vertex(x, H[j * N1 + i] + offset, z, (x - X) / S, 1 - (z - Z) / S, gx, gz);
      }
    // Fuera de la tesela no se restringe: el faldón tapa la diferencia con la vecina.
    const lv = (i, j) =>
      i < 0 || j < 0 || i >= n || j >= n ? 8 : level[j * n + i];
    const edgeLevels = [],
      // Primer vértice de cada celda (drawnHeight).
      first = new Uint32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = level[j * n + i];
        if (i === 0 || k > 1) yield;
        if (k === 1) {
          const a = j * N1 + i;
          first[j * n + i] = a;
          quad(a, a + N1, a + 1, a + N1 + 1);
          continue;
        }
        const v8 = lattice.get(j * n + i),
          r = 8 / k;
        const vals = new Float32Array((k + 1) * (k + 1));
        for (let b = 0; b <= k; b++)
          for (let a = 0; a <= k; a++)
            vals[b * (k + 1) + a] = v8[b * r * 9 + a * r];
        // Bordes contra celdas más gruesas: sobre la arista de la gruesa (sin grietas).
        const fix = (kn, get, set) => {
          if (kn >= k) return;
          const q = k / kn;
          for (let s = 0; s <= k; s++) {
            const s0 = Math.min(kn - 1, Math.floor(s / q)) * q,
              f = (s - s0) / q;
            set(s, get(s0) * (1 - f) + get(s0 + q) * f);
          }
        };
        const at = (a, b) => vals[b * (k + 1) + a];
        const put = (a, b, v) => (vals[b * (k + 1) + a] = v);
        const north = vals.slice(0, k + 1),
          south = vals.slice(k * (k + 1)),
          west = Float32Array.from({ length: k + 1 }, (_, b) => at(0, b)),
          east = Float32Array.from({ length: k + 1 }, (_, b) => at(k, b));
        fix(
          lv(i, j - 1),
          (s) => north[s],
          (s, v) => put(s, 0, v),
        );
        fix(
          lv(i, j + 1),
          (s) => south[s],
          (s, v) => put(s, k, v),
        );
        fix(
          lv(i - 1, j),
          (s) => west[s],
          (s, v) => put(0, s, v),
        );
        fix(
          lv(i + 1, j),
          (s) => east[s],
          (s, v) => put(k, s, v),
        );
        edgeLevels.push(k);
        const base = (first[j * n + i] = nv),
          gk = g / k,
          x0 = X + i * g,
          z0 = Z + j * g;
        for (let b = 0; b <= k; b++)
          for (let a = 0; a <= k; a++) {
            const x = x0 + a * gk,
              z = z0 + b * gk;
            const gx =
                (at(Math.min(k, a + 1), b) - at(Math.max(0, a - 1), b)) /
                ((Math.min(k, a + 1) - Math.max(0, a - 1)) * gk),
              gz =
                (at(a, Math.min(k, b + 1)) - at(a, Math.max(0, b - 1))) /
                ((Math.min(k, b + 1) - Math.max(0, b - 1)) * gk);
            vertex(x, at(a, b) + offset, z, (x - X) / S, 1 - (z - Z) / S, gx, gz);
          }
        for (let b = 0; b < k; b++)
          for (let a = 0; a < k; a++) {
            const p = base + b * (k + 1) + a;
            quad(p, p + k + 1, p + 1, p + k + 2);
          }
      }
    // Faldón del borde de la tesela: baja `skirt` m desde cada vértice del borde.
    if (skirt > 0) {
      const ring = [];
      const borderPoints = (side) => {
        // Puntos del borde (con las subdivisiones de las celdas de ese lado), de una punta a la otra.
        const out = [];
        for (let c = 0; c < n; c++) {
          const [i, j] =
            side === 0
              ? [c, 0]
              : side === 1
                ? [n - 1, c]
                : side === 2
                  ? [n - 1 - c, n - 1]
                  : [0, n - 1 - c];
          const k = level[j * n + i];
          for (let s = 0; s < k; s++) {
            const f = s / k;
            let x, z;
            if (side === 0) ((x = X + (i + f) * g), (z = Z));
            else if (side === 1) ((x = X + S), (z = Z + (j + f) * g));
            else if (side === 2) ((x = X + (i + 1 - f) * g), (z = Z + S));
            else ((x = X), (z = Z + (j + 1 - f) * g));
            out.push([x, z]);
          }
        }
        return out;
      };
      for (let side = 0; side < 4; side++) ring.push(...borderPoints(side));
      ring.push(ring[0]);
      const yAt = (x, z) => {
        // Misma altura que la malla en ese punto del borde.
        const i = Math.min(n - 1, Math.floor((x - X) / g + 1e-6)),
          j = Math.min(n - 1, Math.floor((z - Z) / g + 1e-6));
        const k = level[j * n + i];
        if (k === 1) {
          const fx = (x - X) / g - i,
            fz = (z - Z) / g - j;
          const v00 = H[j * N1 + i],
            v10 = H[j * N1 + i + 1],
            v01 = H[(j + 1) * N1 + i],
            v11 = H[(j + 1) * N1 + i + 1];
          return fx + fz <= 1
            ? v00 + (v10 - v00) * fx + (v01 - v00) * fz
            : v11 + (v01 - v11) * (1 - fx) + (v10 - v11) * (1 - fz);
        }
        return this.alto(x, z, this.candidates(x, z));
      };
      for (let m = 1; m < ring.length; m++) {
        if (m % 64 === 0) yield;
        const [ax, az] = ring[m - 1],
          [bx, bz] = ring[m];
        const ya = yAt(ax, az) + offset,
          yb = yAt(bx, bz) + offset,
          p = nv;
        // Con la normal para arriba (pendiente -0: así la normal sale 0, 1, 0 y no -0, 1, -0).
        const ua = (ax - X) / S,
          va = 1 - (az - Z) / S,
          ub = (bx - X) / S,
          vb = 1 - (bz - Z) / S;
        vertex(ax, ya, az, ua, va, -0, -0);
        vertex(bx, yb, bz, ub, vb, -0, -0);
        vertex(ax, ya - skirt, az, ua, va, -0, -0);
        vertex(bx, yb - skirt, bz, ub, vb, -0, -0);
        quad(p, p + 2, p + 1, p + 3);
      }
    }
    const tris = ni / 3;
    // Arena y humedad de la orilla por vértice (agua.js, `pinta`), sólo en las teselas con agua.
    let orilla = null,
      canto = null; // y cuánto de esa arena es canto rodado
    if (this.agua) {
      orilla = new Float32Array(nv * 2);
      if (this.pedregal) canto = new Uint8Array(nv);
      for (let k = 0; k < nv; k++) {
        if (canto) canto[k] = 255 * this.agua.canto(position[3 * k], position[3 * k + 2], this.pedregal(position[3 * k], position[3 * k + 2]));
        orilla.set(this.agua.pinta(position[3 * k], position[3 * k + 2]), 2 * k);
        if ((k & 4095) === 0) yield true;
      }
    }
    return {
      orilla,
      canto,
      position,
      normal,
      uv: uvs,
      index,
      cells: { n, level, first },
      stats: {
        tris,
        refined,
        tol: tolUsed,
        levels: [2, 4, 8].map((k) => edgeLevels.filter((v) => v === k).length),
      },
    };
  }
}
