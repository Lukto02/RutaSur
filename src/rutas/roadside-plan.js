// Dónde va cada cosa al costado de las rutas (roadside.js lo dibuja). Sólo cuentas, sin three.js,
// para poder probarlo en node (roadside.test.js).
//
// Convención de world.js: un tramo es [x, z, u, v, ancho, clase, ...] con x al este y z al sur. Con
// el rumbo (dx, dz), el punto a `o` metros del eje es (x - o·dz, z + o·dx): o > 0 es la derecha de
// quien va en ese sentido.
import { closest } from "../fisica/physics.js";

export const RUTAS = new Set(["motorway", "trunk", "primary", "secondary", "tertiary"]);

/**
 * Rutas de un `ref` del mapa base ("RN8", "RN9;RN34", "RP 41", "RNA024"). Los códigos de la red
 * secundaria de Buenos Aires ("027-14") no llevan escudo: no se ven en la ruta.
 */
export function parseRefs(ref) {
  const out = [];
  for (const part of String(ref || "").split(/[;,/]/)) {
    const m = part.trim().match(/^R\.?\s*([NP])\.?\s*(A?\s*\d{1,4}[A-Z]?)$/i);
    if (m) out.push({ net: m[1].toUpperCase() === "N" ? "RN" : "RP", num: m[2].replace(/\s+/g, "").toUpperCase() });
  }
  return out;
}

/** Límite de velocidad de la ruta abierta (ley 24.449, autos): autopista 130, autovía 120, ruta 110. */
export function ruralLimit(kind, dual) {
  if (kind === "motorway") return 130;
  if (dual && (kind === "trunk" || kind === "primary")) return 120;
  if (kind === "trunk" || kind === "primary") return 110;
  return 100;
}

const key = (x, z) => Math.round(x * 2) + "," + Math.round(z * 2);
// Sentido de marcha de un tramo: 1 de (x, z) a (u, v), -1 al revés, 0 doble mano.
const flow = (r) => r.oneway || 0;

/**
 * Cadenas de tramos seguidos (la misma ruta de un cruce al otro), para medir distancias a lo largo.
 * Se sigue por el tramo que sigue más derecho (menos de 40°), de la misma clase o el mismo `ref`, y
 * con la misma mano (dos calzadas de mano única no se mezclan con una de doble mano). Las de mano
 * única quedan en el sentido de marcha. Devuelve [{ pts: [[x, z]], segs: [tramo por pedazo], cum:
 * [distancia acumulada], length, oneway, kind, ref }].
 */
export function chains(roads, accept = (r) => RUTAS.has(r[5]) && !r.ramp) {
  const list = roads.filter(accept);
  const ends = new Map();
  for (const r of list)
    for (const k of [key(r[0], r[1]), key(r[2], r[3])]) {
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(r);
    }
  const used = new Set(),
    out = [];
  // Desde el nodo `at` (punto [x, z]) con rumbo (dx, dz): el tramo que sigue.
  const next = (at, dx, dz, from) => {
    let best = null,
      bestCos = Math.cos((40 * Math.PI) / 180);
    for (const r of ends.get(key(at[0], at[1])) || []) {
      if (r === from || used.has(r)) continue;
      if (!!flow(r) !== !!flow(from)) continue;
      if (r[5] !== from[5] && !(r.ref && r.ref === from.ref)) continue;
      const fwd = key(r[0], r[1]) === key(at[0], at[1]);
      // Mano única: tiene que salir del nodo en su sentido.
      if (flow(r) && (flow(r) === 1) !== fwd) continue;
      const [ax, az, bx, bz] = fwd ? r.slice(0, 4) : [r[2], r[3], r[0], r[1]];
      const L = Math.hypot(bx - ax, bz - az) || 1,
        c = ((bx - ax) * dx + (bz - az) * dz) / L;
      if (c > bestCos) [bestCos, best] = [c, { r, fwd, to: [bx, bz], dx: (bx - ax) / L, dz: (bz - az) / L }];
    }
    return best;
  };
  for (const start of list) {
    if (used.has(start)) continue;
    used.add(start);
    const fwd0 = flow(start) !== -1;
    const a = fwd0 ? [start[0], start[1]] : [start[2], start[3]],
      b = fwd0 ? [start[2], start[3]] : [start[0], start[1]];
    let pts = [a, b],
      segs = [start];
    // Hacia adelante.
    let L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      dir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L],
      last = start,
      n;
    while ((n = next(pts.at(-1), dir[0], dir[1], last))) {
      used.add(n.r);
      pts.push(n.to);
      segs.push(n.r);
      dir = [n.dx, n.dz];
      last = n.r;
    }
    // Hacia atrás (en las de mano única, el tramo que llega).
    dir = [(a[0] - b[0]) / L, (a[1] - b[1]) / L];
    last = start;
    const back = (at, dx, dz, from) => {
      if (!flow(from)) return next(at, dx, dz, from);
      // De mano única: buscar el que llega a `at` en su sentido.
      let best = null,
        bestCos = Math.cos((40 * Math.PI) / 180);
      for (const r of ends.get(key(at[0], at[1])) || []) {
        if (r === from || used.has(r) || !flow(r)) continue;
        if (r[5] !== from[5] && !(r.ref && r.ref === from.ref)) continue;
        const endsHere = key(r[2], r[3]) === key(at[0], at[1]);
        if ((flow(r) === 1) !== endsHere) continue;
        const [ax, az, bx, bz] = endsHere ? [r[2], r[3], r[0], r[1]] : r.slice(0, 4);
        const LL = Math.hypot(bx - ax, bz - az) || 1,
          c = ((bx - ax) * dx + (bz - az) * dz) / LL;
        if (c > bestCos) [bestCos, best] = [c, { r, to: [bx, bz], dx: (bx - ax) / LL, dz: (bz - az) / LL }];
      }
      return best;
    };
    while ((n = back(pts[0], dir[0], dir[1], last))) {
      used.add(n.r);
      pts.unshift(n.to);
      segs.unshift(n.r);
      dir = [n.dx, n.dz];
      last = n.r;
    }
    const cum = [0];
    for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
    out.push({ pts, segs, cum, length: cum.at(-1), oneway: !!flow(start), kind: start[5], ref: start.ref });
  }
  return out;
}

/** Punto de la cadena a `d` metros del comienzo: { x, z, dx, dz, seg }. */
export function at(chain, d) {
  const { pts, cum, segs } = chain;
  d = Math.max(0, Math.min(chain.length, d));
  let k = 1;
  while (k < cum.length - 1 && cum[k] < d) k++;
  const [x, z] = pts[k - 1],
    [u, v] = pts[k],
    L = cum[k] - cum[k - 1] || 1,
    t = (d - cum[k - 1]) / L;
  return { x: x + (u - x) * t, z: z + (v - z) * t, dx: (u - x) / L, dz: (v - z) / L, seg: segs[k - 1] };
}

/**
 * La velocidad del tránsito al llegar a un pueblo, como los carteles: 80 en los últimos 400 m y 60 adentro en las troncales
 * de doble mano (las demás ya bajan por su clase). Sólo en los tramos sin `maxspeed` de OSM y nunca en autopista: antes el
 * tránsito pasaba el cartel de 60 a 110. Pide c.edges, c.runs y c.limit.
 */
export function approachSpeeds(c) {
  if (c.kind === "motorway" || !(c.limit > 80)) return;
  c.segs.forEach((r, k) => {
    if (r.maxspeed) return;
    const mid = (c.cum[k] + c.cum[k + 1]) / 2,
      before = (a) => a > 0 && a <= 400;
    if (r[5] === "trunk" && !c.oneway && c.runs.some((t) => mid >= t.from && mid <= t.to)) r.maxspeed = 60;
    else if (c.edges.some((t) => (!t.openStart && before(t.from - mid)) || (!t.openEnd && !c.oneway && before(mid - t.to)))) r.maxspeed = 80;
  });
}

/** Distancia a lo largo de la cadena del punto más cercano a (x, z), y a qué distancia queda. */
export function locate(chain, x, z) {
  let best = { d: Infinity };
  for (let k = 1; k < chain.pts.length; k++) {
    const q = closest(x, z, [...chain.pts[k - 1], ...chain.pts[k]]);
    if (q.d < best.d) {
      const along = chain.cum[k - 1] + Math.hypot(q.x - chain.pts[k - 1][0], q.z - chain.pts[k - 1][1]);
      best = { d: q.d, along, x: q.x, z: q.z };
    }
  }
  return best;
}

/**
 * Tramos urbanos de una cadena: cada `step` m se cuenta lo construido alrededor (`homes(x, z)`, casas a
 * ~150 m) y se marca ciudad desde `town` casas. Se tapan los huecos de menos de 180 m (una plaza, un
 * arroyo) y se sacan los pedazos de ciudad de menos de 150 m (un casco de estancia). Lo que no
 * cumple `known(x, z)` no se sabe (cerca del borde de la tesela las casas de la vecina no están).
 * Resultado: [{ from, to, openStart, openEnd }] en metros a lo largo. Una punta es "abierta" (no es
 * una entrada ni una salida del pueblo) si da al final de la cadena o a lo que no se sabe, o si del
 * lado del campo no hay `lead` m conocidos y sin casas (para los carteles de entrada: con 180 m, un
 * parque o una playa ferroviaria en medio de la ciudad daban una salida y una entrada falsas).
 */
export function townRuns(chain, homes, { step = 25, town = 14, gap = 180, min = 150, lead = 0, known = () => true } = {}) {
  const n = Math.max(1, Math.ceil(chain.length / step));
  const flags = [];
  for (let k = 0; k <= n; k++) {
    const p = at(chain, (k * chain.length) / n);
    flags.push(known(p.x, p.z) ? homes(p.x, p.z) >= town : null);
  }
  const ds = chain.length / n;
  // Huecos rurales cortos entre dos pedazos urbanos: urbanos.
  const runs = [];
  let k = 0;
  while (k <= n) {
    if (flags[k] !== true) {
      k++;
      continue;
    }
    let e = k;
    while (e + 1 <= n && flags[e + 1] === true) e++;
    runs.push({ from: k * ds, to: e * ds, a: k, b: e });
    k = e + 1;
  }
  const merged = [];
  for (const r of runs) {
    const last = merged.at(-1);
    if (last && r.from - last.to < gap) Object.assign(last, { to: r.to, b: r.b });
    else merged.push({ ...r });
  }
  const unknownAt = (d) => flags[Math.round(d / ds)] === null;
  // Campo conocido (sin casas) en [a, b].
  const field = (a, b) => {
    if (a < 0 || b > chain.length + 0.5) return false;
    for (let k = Math.round(a / ds); k <= Math.round(b / ds); k++) if (flags[k] !== false) return false;
    return true;
  };
  // Un pueblo que llega a lo que no se sabe sigue en lo que no se sabe (si no, el alambrado y la
  // banquina de campo entraban 60 m al pueblo en el borde de la tesela).
  const grow = (r) => {
    let a = r.a,
      b = r.b;
    while (a - 1 >= 0 && flags[a - 1] === null) a--;
    while (b + 1 <= n && flags[b + 1] === null) b++;
    return { ...r, from: a * ds, to: b * ds };
  };
  return merged
    .filter((r) => r.to - r.from >= min || unknownAt(Math.max(0, r.from - ds)) || unknownAt(Math.min(chain.length, r.to + ds)))
    .map((r0) => ({ r0, r: grow(r0) }))
    .map(({ r0, r }) => ({
      from: r.from,
      to: r.to,
      // La punta que toca lo desconocido (borde de la tesela) o el final de la cadena no es un
      // cambio de rural a urbano de verdad.
      openStart: r0.from <= 0 || unknownAt(Math.max(0, r0.from - ds)) || (lead > 0 && !field(r0.from - lead, r0.from - ds)),
      openEnd: r0.to >= chain.length - 0.5 || unknownAt(Math.min(chain.length, r0.to + ds)) || (lead > 0 && !field(r0.to + ds, r0.to + lead)),
    }));
}

/** Si (x, z) cae en tramo urbano. */
export const inTown = (runs, d) => runs.some((r) => d >= r.from - 1 && d <= r.to + 1);

/**
 * Lugar al costado: el punto a `o` m del eje (o > 0, derecha de quien va en el sentido de la
 * cadena), corrido hacia afuera de a 1 m (hasta `spare`) mientras pise una calzada (`onRoad(x, z,
 * pad)`). null si no hay lugar.
 */
export function roadsidePoint(chain, d, o, onRoad, { spare = 5, pad = 0.8 } = {}) {
  const p = at(chain, d);
  const s = Math.sign(o) || 1;
  for (let extra = 0; extra <= spare; extra += 1) {
    const off = o + s * extra;
    const x = p.x - off * p.dz,
      z = p.z + off * p.dx;
    if (!onRoad(x, z, pad)) return { x, z, dx: p.dx, dz: p.dz, seg: p.seg, off };
  }
  return null;
}

/**
 * Lugares del país (public/rutas/lugares.json: [nombre, clase, lat×1e5, lon×1e5, población]) en
 * metros del mundo con `toWorld(lat, lon)`, sólo los que quedan a menos de `radius` m de (cx, cz).
 */
export function nearbyPlaces(list, toWorld, cx, cz, radius) {
  const out = [];
  for (const [name, cls, la, lo, pop] of list || []) {
    const [x, z] = toWorld(la / 1e5, lo / 1e5);
    const d = Math.hypot(x - cx, z - cz);
    if (d < radius) out.push({ name, cls, x, z, pop, d });
  }
  return out;
}

// Peso de cada clase de lugar para elegir de qué localidad es una entrada (una ciudad a 3 km
// gana a un paraje a 1 km).
const WEIGHT = [4, 2.5, 1.4, 0.6];

/** La localidad de una entrada: la de menor distancia / peso a menos de 8 km. */
export function townAt(places, x, z, max = 8000) {
  let best = null,
    score = Infinity;
  for (const p of places) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > max * (p.cls <= 1 ? 1 : 0.6)) continue;
    const s = d / WEIGHT[p.cls];
    if (s < score) [score, best] = [s, p];
  }
  return best;
}

/**
 * Destinos de un cartel verde mirando hacia (dx, dz) desde (x, z): hasta tres localidades adelante
 * (a menos de 25° del rumbo, 30° las cercanas), de 3 a 300 km: la próxima, una más grande y la ciudad
 * más importante. La distancia del cartel es la recta por 1,08 (la ruta no va derecha), en km.
 * `skip` es el nombre del pueblo que se está dejando.
 */
export function destinations(places, x, z, dx, dz, skip) {
  const ahead = [];
  for (const p of places) {
    if (p.name === skip || p.cls > 2) continue;
    const vx = p.x - x,
      vz = p.z - z,
      d = Math.hypot(vx, vz);
    if (d < 3000 || d > 300000) continue;
    const cos = (vx * dx + vz * dz) / d;
    if (cos < Math.cos(((d < 40000 ? 30 : 25) * Math.PI) / 180)) continue;
    ahead.push({ ...p, km: Math.round((d * 1.08) / 1000) });
  }
  ahead.sort((a, b) => a.km - b.km);
  const pick = [];
  const add = (p) => p && !pick.some((q) => q.name === p.name) && pick.push(p);
  add(ahead.find((p) => p.cls <= 2 && p.km <= 60));
  add(ahead.find((p) => p.cls <= 1 && (!pick[0] || p.km > pick[0].km)));
  add(ahead.filter((p) => p.cls === 0).sort((a, b) => b.pop - a.pop)[0]);
  return pick.sort((a, b) => a.km - b.km).slice(0, 3);
}

/**
 * Km de la ruta a lo largo de una cadena, por los mojones mapeados (`marks`: [{ x, z, km }]) a menos
 * de 40 m: con dos o más, recta km = a + b·d ajustada (b ≈ ±0,001); con uno, la dirección sale de
 * otro mojón de la misma ruta más lejos (`far`, alineado con la cadena). null si no se sabe.
 */
export function kmFit(chain, marks, far = []) {
  const on = [];
  for (const m of marks) {
    const q = locate(chain, m.x, m.z);
    if (q.d < 40) on.push({ d: q.along, km: m.km });
  }
  if (on.length >= 2) {
    const n = on.length,
      md = on.reduce((s, p) => s + p.d, 0) / n,
      mk = on.reduce((s, p) => s + p.km, 0) / n;
    let sxy = 0,
      sxx = 0;
    for (const p of on) {
      sxy += (p.d - md) * (p.km - mk);
      sxx += (p.d - md) ** 2;
    }
    const b = sxx ? sxy / sxx : 0;
    // Tiene que dar ~1 km por km (entre 0,85 y 1,2): si no, son mojones de otra ruta o mal puestos.
    if (Math.abs(Math.abs(b) * 1000 - 1) > 0.2) return null;
    return { a: mk - b * md, b: Math.sign(b) / 1000 };
  }
  if (on.length === 1) {
    const p0 = at(chain, 0),
      p1 = at(chain, chain.length);
    const L = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1,
      ux = (p1.x - p0.x) / L,
      uz = (p1.z - p0.z) / L;
    const [m] = marks.filter((m) => locate(chain, m.x, m.z).d < 40);
    for (const f of far) {
      const vx = f.x - m.x,
        vz = f.z - m.z,
        d = Math.hypot(vx, vz);
      if (d < 500 || Math.abs(f.km - m.km) < 0.3) continue;
      // Alineado con la cadena (menos de 15°) y con el km que avanza más o menos como la distancia.
      const along = vx * ux + vz * uz;
      if (Math.abs(along) / d < Math.cos((15 * Math.PI) / 180)) continue;
      const rate = (f.km - m.km) / (along / 1000);
      if (Math.abs(Math.abs(rate) - 1) > 0.25) continue;
      const b = Math.sign(rate) / 1000;
      return { a: m.km - b * on[0].d, b };
    }
  }
  return null;
}

/** Distancias a lo largo donde caen los km enteros de un ajuste `fit` dentro de [0, length]. */
export function kmMarks(fit, length) {
  if (!fit) return [];
  const k0 = fit.a,
    k1 = fit.a + fit.b * length;
  const out = [];
  for (let k = Math.ceil(Math.min(k0, k1)); k <= Math.floor(Math.max(k0, k1)); k++) out.push({ km: k, d: (k - fit.a) / fit.b });
  return out;
}

/**
 * Km enteros a lo largo de una cadena cuando el km es una función conocida del lugar (`f(x, z)`, en
 * km): dónde cruza cada entero, muestreando cada `step` m. Como la función es la misma en todas las
 * teselas, los mojones de dos teselas vecinas no se pisan ni dejan huecos.
 */
export function kmByFunction(chain, f, step = 20) {
  const out = [];
  const n = Math.max(1, Math.ceil(chain.length / step));
  let prev = null;
  for (let k = 0; k <= n; k++) {
    const d = (k * chain.length) / n,
      p = at(chain, d),
      v = f(p.x, p.z);
    if (prev) {
      const a = Math.floor(Math.min(prev.v, v)),
        b = Math.floor(Math.max(prev.v, v));
      for (let km = a + 1; km <= b; km++) {
        const t = (km - prev.v) / (v - prev.v || 1);
        out.push({ km, d: prev.d + t * (d - prev.d), up: v > prev.v });
      }
    }
    prev = { d, v };
  }
  return out;
}

/** Si dos segmentos [a, b] y [c, d] se cortan (en el plano). */
export function crosses(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a),
    d2 = o(c, d, b),
    d3 = o(a, b, c),
    d4 = o(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

// Distancia del alambrado al eje según la clase (zona de camino de Vialidad: en la pampa, de 25 a
// 35 m en las rutas nacionales; menos en las provinciales y los caminos).
export const FENCE = { motorway: 32, trunk: 24, primary: 20, secondary: 15, tertiary: 11 };

/**
 * Alambrado de un lado de una cadena: postes cada `step` m a `o` m del eje, cortado donde hay
 * ciudad, donde el poste pisa una calle (`onRoad`) o algo (`blocked`), y donde el paño cruza una
 * calle (`roadsAcross(a, b)` devuelve el tramo que corta el paño o undefined). Devuelve { spans:
 * [[a, b]] paños de poste a poste, gates: [{ x, z, dx, dz, w }] tranqueras donde un camino de tierra,
 * de servicio o una huella cruza el alambrado }.
 */
export function fenceLine(chain, o, opciones) {
  const pasos = fenceSteps(chain, o, opciones);
  for (;;) {
    const r = pasos.next();
    if (r.done) return r.value;
  }
}
/** En pasos, un poste cada uno: en una cadena larga de Córdoba, preguntar si está rodeado de ciudad eran decenas de ms seguidos. */
export function* fenceSteps(chain, o, { step = 10, runs = [], onRoad, blocked = () => false, roadsAcross = () => null, inside = () => true }) {
  const spans = [],
    gates = [];
  const post = (d) => {
    const p = at(chain, d);
    return [p.x - o * p.dz, p.z + o * p.dx];
  };
  // `prev`: el último poste puesto; `gap`: cuántos lugares seguidos se saltearon desde ahí (un camino
  // que cruza saca uno o dos postes: el paño de antes y el de después se miran juntos para la tranquera).
  let prev = null,
    gap = 0;
  for (let d = 0; d <= chain.length; d += step) {
    yield;
    const P = post(d);
    const town = inTown(runs, d);
    const ok = !town && inside(P[0], P[1]) && !onRoad(P[0], P[1], 2) && !blocked(P[0], P[1]);
    if (!ok) {
      // En el pueblo o fuera de la tesela no hay tranquera que valga.
      if (town || !inside(P[0], P[1])) prev = null;
      gap++;
      continue;
    }
    if (prev) {
      const cut = roadsAcross(prev, P);
      if (!cut && !gap) spans.push([prev, P]);
      else if (cut?.gate && gap <= 3) {
        const L = Math.hypot(P[0] - prev[0], P[1] - prev[1]) || 1;
        const mid = cut.at || [(prev[0] + P[0]) / 2, (prev[1] + P[1]) / 2];
        if (!gates.some((g) => Math.hypot(g.x - mid[0], g.z - mid[1]) < 15))
          gates.push({ x: mid[0], z: mid[1], dx: (P[0] - prev[0]) / L, dz: (P[1] - prev[1]) / L, w: cut.w, from: prev, to: P });
      }
    }
    prev = P;
    gap = 0;
  }
  return { spans, gates };
}
