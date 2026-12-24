// Rutas de montaña: la rasante, el relieve corrido y el corte de costado de las calzadas en ladera
// (relieve.js lo usa sólo donde el terreno pasa de ~7 % de pendiente y no hay pueblo; en lo llano y en la
// ciudad no corre nada de esto y el resultado es el de siempre, bit a bit).
//
// Qué pasaba (Miranda, Villavicencio, Obispo, Lipán): junto al borde de la tesela la rasante quedaba atada al
// DEM promediado, y una cuesta que cruza varias veces el borde subía y bajaba 30 m por el dato (23 % de
// pendiente, quiebres del 30 %). Adentro, el límite de pendiente por vueltas no llegaba a converger. Y como el
// DEM de 30 m no sabe dónde está la ruta, lo que la rasante se apartaba del dato (hasta 25 m) era un
// terraplén o una zanja de paredes sueltas en el medio de la ladera.
//
// Qué se hace: 1) la franja del borde se resuelve con las calles de las dos teselas (`borderWindow`): las dos
// arman el mismo problema y les da la misma altura; 2) la pendiente se limita con la envolvente exacta
// (`capGrade`); 3) la ladera entera se corre con la ruta (`shiftField`); 4) corte parado del lado del cerro y
// talud del lado del vacío (`crossSection`).

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Pendiente máxima de las clases que mandan en los empalmes (de autopista a terciaria). */
export const MAIN = 0.125;
const SIGMA = 60, // largo de suavizado de la rasante (m)
  ROUND = 30, // redondeo de los quiebres que deja el límite de pendiente (m)
  BAND = 300, // a cada lado del borde, lo que entra en la ventana compartida (m)
  REACH = 110; // hasta dónde se corre la ladera con la ruta (m)

/** Pendiente (tangente) del terreno a escala de ladera: diferencias a ±40 y ±24 m. */
export function hillSlope(base, x, z) {
  const d = (r) => Math.hypot(base(x + r, z) - base(x - r, z), base(x, z + r) - base(x, z - r)) / (2 * r);
  return (d(40) + d(24)) / 2;
}
/** 0 en lo llano, 1 en la ladera. */
export const hillK = (slope) => smooth(0.07, 0.15, slope);

/**
 * Cuánto de montaña es la zona (0 a 1): el desnivel del terreno en 600 m a la redonda, de 65 a 110 m. Sin esto, las
 * barrancas y lomas de una ciudad (Mar del Plata, Córdoba: hasta 55 m) contaban como ladera y se les cambiaba el
 * terraplén. Sobre una grilla que coincide con la de las vecinas (S/16), así en el borde da lo mismo de los dos lados.
 * Devuelve la función (x, z), o null si no hay montaña cerca de la tesela.
 */
export function* mountainField(base, { X, Z, S }) {
  const g = S / 16,
    reach = Math.ceil(600 / g),
    pad = Math.ceil((BAND + 1) / g),
    N = 17 + 2 * pad, // grilla del resultado: la tesela y lo que mira la ventana de cada borde
    M = N + 2 * reach,
    h = new Float32Array(M * M),
    out = new Float32Array(N * N);
  let top = -Infinity,
    low = Infinity;
  for (let j = 0; j < M; j++) {
    if (j % 8 === 7) yield;
    for (let i = 0; i < M; i++) {
      const v = (h[j * M + i] = base(X + (i - pad - reach) * g, Z + (j - pad - reach) * g));
      if (v > top) top = v;
      if (v < low) low = v;
    }
  }
  if (!(top - low > 65)) return null;
  let any = false;
  for (let j = 0; j < N; j++) {
    if (j % 8 === 7) yield;
    for (let i = 0; i < N; i++) {
      let a = Infinity,
        b = -Infinity;
      for (let q = -reach; q <= reach; q++)
        for (let p = -reach; p <= reach; p++) {
          if ((p * p + q * q) * g * g > 360000) continue;
          const v = h[(j + reach + q) * M + i + reach + p];
          if (v < a) a = v;
          if (v > b) b = v;
        }
      if ((out[j * N + i] = b - a) > 65) any = true;
    }
  }
  if (!any) return null;
  return (x, z) => {
    const u = Math.min(N - 1.001, Math.max(0, (x - X) / g + pad)),
      v = Math.min(N - 1.001, Math.max(0, (z - Z) / g + pad)),
      a = Math.floor(u),
      b = Math.floor(v),
      f = u - a,
      t = v - b,
      q = b * N + a;
    return smooth(65, 110, (out[q] * (1 - f) + out[q + 1] * f) * (1 - t) + (out[q + N] * (1 - f) + out[q + N + 1] * f) * t);
  };
}

/** Σ w (h − b)² + Σ k (hi − hj)², por sobrerrelajación hasta que nada se mueve 0,1 mm. fixed: no se tocan. */
function* relax(b, w, edges, kOf, fixed, start) {
  const n = b.length,
    h = Float64Array.from(start || b),
    off = new Int32Array(n + 1);
  for (const e of edges) (off[e.i + 1]++, off[e.j + 1]++);
  for (let i = 0; i < n; i++) off[i + 1] += off[i];
  const at = off.slice(0, n),
    nb = new Int32Array(off[n]),
    kk = new Float64Array(off[n]);
  for (const e of edges) {
    const k = kOf(e);
    nb[at[e.i]] = e.j;
    kk[at[e.i]++] = k;
    nb[at[e.j]] = e.i;
    kk[at[e.j]++] = k;
  }
  for (let it = 0; it < 600; it++) {
    let moved = 0;
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      let num = w[i] * b[i],
        den = w[i];
      for (let e = off[i]; e < off[i + 1]; e++) {
        num += kk[e] * h[nb[e]];
        den += kk[e];
      }
      if (!(den > 0)) continue;
      const d = 1.8 * (num / den - h[i]);
      h[i] += d;
      if (d > moved || -d > moved) moved = Math.abs(d);
    }
    if (moved < 1e-4) break;
    if (it % 8 === 7) yield;
  }
  return h;
}

/**
 * La rasante con pendiente ≤ G en cada arista que menos se aparta de h en su peor punto: el medio entre la
 * envolvente de arriba (min h + G·distancia) y la de abajo. Es exacta y no depende del orden, a diferencia de
 * empujar arista por arista. Los nudos fijos mandan; si dos fijos piden más que G, se reparte entre ellos.
 */
function* capGrade(h, edges, G, fixed) {
  const n = h.length;
  const spread = function* (v, sign) {
    for (let it = 0, more = true; more && it < 400; it++) {
      more = false;
      const one = (e) => {
        const step = sign * G * e.len * (e.steep || 1);
        if (sign * (v[e.j] - v[e.i] - step) > 1e-9) ((v[e.j] = v[e.i] + step), (more = true));
        if (sign * (v[e.i] - v[e.j] - step) > 1e-9) ((v[e.i] = v[e.j] + step), (more = true));
      };
      for (let k = 0; k < edges.length; k++) one(edges[k]);
      for (let k = edges.length - 1; k >= 0; k--) one(edges[k]);
      yield;
    }
    return v;
  };
  const up = yield* spread(Float64Array.from(h), 1),
    down = yield* spread(Float64Array.from(h), -1),
    hi = yield* spread(Float64Array.from(h, (v, i) => (fixed[i] ? v : 1e6)), 1),
    lo = yield* spread(Float64Array.from(h, (v, i) => (fixed[i] ? v : -1e6)), -1);
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const m = (up[i] + down[i]) / 2;
    out[i] = fixed[i] ? h[i] : lo[i] > hi[i] ? (lo[i] + hi[i]) / 2 : Math.min(hi[i], Math.max(lo[i], m));
  }
  return out;
}

/**
 * Rasante de una red en ladera, primero la ruta y después lo que sale de ella: resuelto todo junto, una huella que baja
 * empinada al lado de la RN 3 (Garibaldi) la levantaba 8 m en el empalme y dejaba un lomo donde el auto volcaba.
 * nodes y edges como en `solveLevel`.
 */
export function* solveProfile(nodes, edges) {
  const minor = edges.filter((e) => e.G > MAIN);
  if (!minor.length || minor.length === edges.length) return yield* solveLevel(nodes, edges);
  const main = edges.filter((e) => e.G <= MAIN),
    first = yield* solveLevel(nodes, main),
    held = new Uint8Array(nodes.length);
  for (const e of main) held[e.i] = held[e.j] = 1;
  yield;
  // Lo que cae sobre la calzada de la ruta (una huella que se le junta en ángulo cerrado) arranca a su altura.
  const solid = main.filter((e) => nodes[e.i].w > 0.5 && nodes[e.j].w > 0.5),
    on = heightOn(Object.assign(nodes.map((p, i) => ({ x: p.x, z: p.z, h: first[i] })), { edges: solid }), 5.5);
  for (const e of minor)
    for (const i of [e.i, e.j]) {
      if (held[i] || nodes[i].fixed || !(nodes[i].w > 0.5)) continue;
      const h = on(nodes[i].x, nodes[i].z);
      if (h !== null) ((first[i] = h), (held[i] = 1));
    }
  return yield* solveLevel(nodes.map((p, i) => (held[i] ? { ...p, fixed: true, h: first[i] } : p)), minor);
}

/**
 * Rasante de una red en ladera. nodes: { b: dato, w: cuánto pesa (1), fixed, h: altura si es fijo }; edges:
 * { i, j, len, G, tie }. Devuelve las alturas.
 */
function* solveLevel(nodes, edges) {
  const n = nodes.length,
    len = new Float64Array(n),
    fixed = Uint8Array.from(nodes, (p) => (p.fixed ? 1 : 0));
  for (const e of edges) ((len[e.i] += e.len / 2), (len[e.j] += e.len / 2));
  const b = Float64Array.from(nodes, (p) => (p.fixed ? p.h : p.b)),
    w = Float64Array.from(nodes, (p, i) => Math.max(0.5, len[i]) * p.w);
  const stiff = (s) => (e) => (e.tie ? 2500 : s * s) / Math.max(0.5, e.len);
  let h = yield* relax(b, w, edges, stiff(SIGMA), fixed);
  // Lo que el DEM pone muy lejos de la rasante (una quebrada que la ruta cruza de costado) pesa menos.
  const w2 = w.map((v, i) => (nodes[i].w < 20 ? v / (1 + Math.max(0, Math.abs(b[i] - h[i]) - 2) ** 2 / 4) : v));
  h = yield* relax(b, w2, edges, stiff(SIGMA), fixed, h);
  // Un poco por debajo del máximo de la clase: el redondeo de después no lo pasa.
  const G = Math.max(0.05, ...edges.map((e) => e.G)),
    own = edges.map((e) => ({ ...e, steep: e.G / G }));
  h = yield* capGrade(h, own, G * 0.93, fixed);
  h = yield* relax(h, len.map((v) => Math.max(0.5, v)), edges, stiff(ROUND), fixed, h);
  return yield* capGrade(h, own, G, fixed);
}

/**
 * Reparte las calles de las vecinas (una lista seguida de otra: oeste, norte, sur y este, como las junta world.js) en
 * las cuatro. Cada una trae un margen (1/64 del lado): en las esquinas el mismo tramo viene dos veces, de dos vecinas, y
 * por el lugar no se sabe de cuál es. Va a las dos, y en la que ya lo tenía con sus propios puntos se saca.
 */
export function byTile(others, { X, Z, S }) {
  const m = S / 64 + 0.6,
    boxes = [[X - S, Z], [X, Z - S], [X, Z + S], [X + S, Z]],
    out = [[], [], [], []],
    unsure = [],
    has = (n, x, z) => x > boxes[n][0] - m && x < boxes[n][0] + S + m && z > boxes[n][1] - m && z < boxes[n][1] + S + m;
  for (const r of others) {
    const fits = [0, 1, 2, 3].filter((n) => has(n, r[0], r[1]) && has(n, r[2], r[3]));
    for (const n of fits) (out[n].push(r), fits.length > 1 && unsure.push([n, r]));
  }
  const off = (r, x, z) => {
    const dx = r[2] - r[0],
      dz = r[3] - r[1],
      t = Math.min(1, Math.max(0, ((x - r[0]) * dx + (z - r[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(r[0] + dx * t - x, r[1] + dz * t - z);
  };
  for (const [n, o] of unsure)
    if (out[n].some((r) => r !== o && r[5] === o[5] && off(r, o[0], o[1]) < 0.6 && off(r, o[2], o[3]) < 0.6)) out[n].splice(out[n].indexOf(o), 1);
  return out;
}

/**
 * Ventana de un borde: las calles de las dos teselas a menos de BAND m de la línea, resueltas juntas. Cada una se
 * corta justo en la línea y las puntas se juntan ahí: así las dos teselas arman el mismo problema (el margen de 31 m
 * que trae cada una redondea distinto) y sacan la misma altura en el cruce. low, high: los tramos de la tesela de
 * cada lado (coordenada menor y mayor); mountain: `mountainField`; side: { axis: 0 (x) o 1 (z), at, from, to }; gradeOf(clase). Devuelve los
 * nudos { x, z, h, k } o null si ninguna calle cruza la línea o es todo llano.
 */
export function* borderWindow(low, high, { axis, at, from, to }, base, data, gradeOf, mountain = () => 1) {
  const nodes = [],
    edges = [],
    ids = new Map(),
    gates = [];
  let shared = false;
  // Recorta [p, q] → [p, q] a lo que cae en el lado (sign) y en la ventana: el tramo de t a u (0 a 1) o null.
  const clip = (p0, q0, p1, q1, sign) => {
    let t = 0,
      u = 1;
    for (const [a, b] of [
      [sign * (p0 - at), sign * (p1 - at)],
      [BAND - sign * (p0 - at), BAND - sign * (p1 - at)],
      [q0 - from, q1 - from],
      [to - q0, to - q1],
    ]) {
      if (a < 0 && b < 0) return null;
      if (a < 0) t = Math.max(t, a / (a - b));
      else if (b < 0) u = Math.min(u, a / (a - b));
    }
    return t < u ? [t, u] : null;
  };
  for (const [list, sign] of [[low, -1], [high, 1]])
    for (const r of list) {
      const G = gradeOf(r[5]);
      if (!G) continue;
      const c = clip(r[axis], r[1 - axis], r[axis + 2], r[3 - axis], sign);
      if (!c) continue;
      const pt = (t) => [r[0] + (r[2] - r[0]) * t, r[1] + (r[3] - r[1]) * t],
        L = Math.hypot(r[2] - r[0], r[3] - r[1]) * (c[1] - c[0]);
      if (L < 0.01) continue;
      const n = Math.max(1, Math.ceil(L / 10));
      let prev = -1;
      for (let s = 0; s <= n; s++) {
        const [x, z] = pt(c[0] + ((c[1] - c[0]) * s) / n),
          key = Math.round(x * 100) + "," + Math.round(z * 100);
        let id = ids.get(key);
        if (Math.abs((axis ? z : x) - at) < 0.01) {
          // En la línea: la misma calle llega del otro lado a menos de un metro y medio.
          const g = gates.find((g) => g.cls === r[5] && Math.hypot(g.x - x, g.z - z) < 1.5);
          if (g) {
            id = g.id;
            if (g.sign !== sign) shared = true;
          } else gates.push({ x, z, cls: r[5], sign, id: id ?? nodes.length });
        }
        if (id === undefined) (nodes.push({ x, z, w: 0.02 }), (id = nodes.length - 1));
        ids.set(key, id);
        if (!r.bridge) nodes[id].w = 1;
        if (prev >= 0 && prev !== id) edges.push({ i: prev, j: id, len: L / n, G });
        prev = id;
      }
    }
  if (!shared) return null;
  yield;
  let any = false;
  for (const p of nodes) {
    p.k = mountain(p.x, p.z);
    if (p.k > 0) p.k *= hillK(hillSlope(base, p.x, p.z));
    p.b = data(p.x, p.z);
    // Cerca de una esquina, donde se juntan cuatro teselas y cada ventana ve sólo dos: el dato promediado, que es el
    // mismo para todas. Un camino que cruza los dos bordes a metros de la esquina quedaba con un escalón de 3 m.
    const q = axis ? p.x : p.z,
      dc = Math.hypot((axis ? p.z : p.x) - at, Math.min(Math.abs(q - from), Math.abs(q - to))),
      c = 1 - smooth(40, 160, dc);
    if (c > 0) {
      let m = 0;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) m += data(p.x + a * 20, p.z + b * 20);
      p.b += (m / 25 - p.b) * c;
      p.w *= 1 + 300 * c * c;
      if (dc < 12) ((p.fixed = true), (p.h = m / 25));
    }
    if (p.k > 0) any = true;
  }
  if (!any) return null;
  yield;
  const h = yield* solveProfile(nodes, edges);
  nodes.forEach((p, i) => (p.h = h[i]));
  nodes.edges = edges;
  return nodes;
}

/** Altura de la red resuelta en (x, z): sobre el tramo más cercano, a menos de reach m del eje (null más lejos). */
export function heightOn(nodes, reach = 2) {
  const cells = new Map(),
    key = (x, z) => Math.floor(x / 16) * 65536 + Math.floor(z / 16);
  for (const e of nodes.edges) {
    const a = nodes[e.i],
      b = nodes[e.j];
    for (let i = Math.floor((Math.min(a.x, b.x) - reach) / 16); i <= Math.floor((Math.max(a.x, b.x) + reach) / 16); i++)
      for (let j = Math.floor((Math.min(a.z, b.z) - reach) / 16); j <= Math.floor((Math.max(a.z, b.z) + reach) / 16); j++) {
        const k = i * 65536 + j;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(e);
      }
  }
  return (x, z) => {
    let best = reach * reach,
      h = null;
    for (const e of cells.get(key(x, z)) || []) {
      const a = nodes[e.i],
        b = nodes[e.j],
        dx = b.x - a.x,
        dz = b.z - a.z,
        t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))),
        d2 = (a.x + dx * t - x) ** 2 + (a.z + dz * t - z) ** 2;
      if (d2 < best) ((best = d2), (h = a.h + (b.h - a.h) * t));
    }
    return h;
  };
}

/**
 * Cuánto se corre la ladera: el DEM no sabe dónde está la ruta (30 m por píxel), y todo lo que la rasante se
 * aparta de él es un error del dato, no una obra. En vez de un terraplén de 20 m, sube o baja la ladera entera
 * y vuelve al dato a REACH m. nodes: { x, z, dev, k }. Suma en sum y total (grilla de N × N puntos cada g m desde X, Z).
 */
export function* shiftField(nodes, { X, Z, g, N }) {
  const sum = new Float64Array(N * N),
    total = new Float64Array(N * N),
    close = new Float32Array(N * N).fill(1e9),
    R2 = REACH * REACH;
  let count = 0;
  for (const p of nodes) {
    if (!(p.k > 0)) continue;
    if (++count % 32 === 0) yield;
    const i0 = Math.max(0, Math.ceil((p.x - REACH - X) / g)),
      i1 = Math.min(N - 1, Math.floor((p.x + REACH - X) / g)),
      j0 = Math.max(0, Math.ceil((p.z - REACH - Z) / g)),
      j1 = Math.min(N - 1, Math.floor((p.z + REACH - Z) / g));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d2 = (X + i * g - p.x) ** 2 + (Z + j * g - p.z) ** 2;
        if (d2 >= R2) continue;
        const q = j * N + i,
          w = (1 - d2 / R2) ** 2 / (d2 + 100);
        sum[q] += w * p.dev * p.k;
        total[q] += w;
        if (d2 < close[q]) close[q] = d2;
      }
  }
  if (!count) return null;
  const out = new Float32Array(N * N);
  for (let q = 0; q < out.length; q++) if (total[q]) out[q] = (sum[q] / total[q]) * (1 - smooth(25, REACH, Math.sqrt(close[q])));
  return out;
}

/**
 * Peralte: por nudo de dos tramos, un vector que apunta hacia afuera de la curva con la pendiente de costado (como
 * `superelevate` de rasante.js), suavizado a lo largo para que entre y salga de a poco. 6 % de tope, 4 % en tierra.
 */
export function* bankVectors(nodes, edges) {
  const n = nodes.length,
    nb = nodes.map(() => []);
  for (const e of edges) (nb[e.i].push(e), nb[e.j].push(e));
  const gx = new Float64Array(n),
    gz = new Float64Array(n),
    w = new Float64Array(n),
    zero = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) {
    const p = nodes[i];
    w[i] = nb[i].reduce((s, e) => s + e.len / 2, 0);
    if (nb[i].length !== 2 || nb[i].some((e) => e.tie)) {
      zero[i] = 1;
      continue;
    }
    const [a, b] = nb[i].map((e) => nodes[e.i === i ? e.j : e.i]),
      la = Math.hypot(a.x - p.x, a.z - p.z) || 1,
      lb = Math.hypot(b.x - p.x, b.z - p.z) || 1;
    // Suma de los versores hacia los vecinos: apunta al centro de la curva y mide el quiebre.
    const cx = (a.x - p.x) / la + (b.x - p.x) / lb,
      cz = (a.z - p.z) / la + (b.z - p.z) / lb,
      turn = Math.hypot(cx, cz);
    if (turn < 0.01) continue;
    const curve = turn / ((la + lb) / 2);
    gx[i] = -(cx / turn) * curve;
    gz[i] = -(cz / turn) * curve;
    any = true;
  }
  if (!any) return null;
  const k = (e) => (18 * 18) / Math.max(0.5, e.len),
    sx = yield* relax(gx, w, edges, k, zero),
    sz = yield* relax(gz, w, edges, k, zero);
  for (let i = 0; i < n; i++) {
    const c = Math.hypot(sx[i], sz[i]),
      e = Math.min(nodes[i].dirt ? 0.04 : 0.06, 9 * c) * smooth(1 / 500, 1 / 200, c) * nodes[i].k * (nodes[i].flat ?? 1);
    sx[i] = c ? (sx[i] / c) * e : 0;
    sz[i] = c ? (sz[i] / c) * e : 0;
  }
  return [sx, sz];
}

/** Taludes por pendiente de la ladera (alto por metro): el terraplén más parado que el cerro (si no, no lo
 * encuentra nunca) y el corte, de roca. */
export const fillTan = (slope) => Math.min(2.2, Math.max(0.75, slope + 0.35));
export const cutTan = (slope) => Math.min(3, 1.4 + 1.2 * slope);

/** Entre el piso que pide el talud de arriba (floor ≥ b) y el techo que pide el corte de abajo (ceil ≤ b): el que haya,
 * y si están los dos (dos ramas de una herradura), un plano de borde a borde: un muro, si están pegadas. Cada uno entra
 * de a poco en su primer metro, así no hay salto donde empieza a pedir. floorD, ceilD: distancia a cada calzada. */
export function betweenLegs(b, floor, floorD, ceil, ceilD) {
  const c = smooth(0, 1, b - ceil) * (floorD + 0.01),
    f = smooth(0, 1, floor - b) * (ceilD + 0.01);
  if (!c && !f) return floor > b ? floor : ceil;
  return floor + ((ceil - floor) * c) / (c + f);
}
