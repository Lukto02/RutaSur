// Rasante de las calzadas: a qué altura sobre el terreno (el DEM) va cada tramo, para los puentes, sus
// accesos, las ramas de los distribuidores y los rulos. Antes estaba en bridges.js (que sigue dibujando
// los puentes y terraplenes con `rise`).
//
// Cada tramo guarda la altura de sus dos nudos (start, end) y `rise(r, t)` da la altura a t metros del
// comienzo. Cómo se arman:
// 1. Las calles que no son ramas: los nudos de un puente suben 6,2 m por piso y desde ahí bajan por la red
//    con la pendiente de cada calle (5,5 % en autopistas y autovías, 7,2 % en las demás).
// 2. Las ramas de enlace (motorway_link y demás) van después: sus puntas en una calle que no es rama
//    quedan a la altura de esa calle, y lo que hagan falta para sus propios puentes (rulos elevados,
//    viaductos de un distribuidor) baja hasta esas puntas con 6,5 % y, si no hay lugar, más empinado
//    (hasta 10 %). Antes una rama corta que salía de un puente levantaba el nudo de la autopista y la
//    autopista entera hacía una joroba de 170 m en el empalme.
// 3. Entre dos puntos altos a menos de 250 m por la misma calle (dos puentes seguidos, un viaducto con un
//    tramo sin marcar en el medio) la calzada sigue derecho en vez de bajar en V y volver a subir.
// 4. Los quiebres de pendiente en un nudo (arriba de una rampa, al pie, al entrar a un puente) se
//    redondean con una curva vertical (parábola) de hasta 20 m a cada lado: el auto y la cámara no
//    pegan un salto.
import { hondura } from "./bajonivel.js";
const STEEP = 0.072,
  ROUTE = 0.055,
  RAMP = 0.065,
  RAMP_MAX = 0.1,
  FLOOR = 6.2,
  FILL = 250,
  CURVE = 20;
// Calles que una rama no levanta.
const MAIN = new Set(["motorway", "trunk", "primary", "secondary"]);
// Pendiente con que baja la calzada de este tramo desde un punto alto.
export const slopeOf = (r) => (r.ramp ? RAMP : r[5] === "motorway" || r[5] === "trunk" ? ROUTE : STEEP);

// Si se cruzan los segmentos a-b y c-d (sin contar las puntas compartidas).
function crosses(a, b, c, d, e, f, g, h) {
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const d1 = o(a, b, c, d, e, f),
    d2 = o(a, b, c, d, g, h),
    d3 = o(e, f, g, h, a, b),
    d4 = o(e, f, g, h, c, d);
  return d1 * d2 < -1e-6 && d3 * d4 < -1e-6;
}
// Pisos de verdad: `layer` de OSM dice quién pasa por arriba de quién, no a qué altura. El puente de la calle Salta en San Salvador de
// Jujuy tiene layer 3 y cruza sólo el río: subía 18,6 m y dejaba medio centro en rampa, con muros y guardarraíles en las esquinas. Cada
// puente va un piso arriba del más alto que cruza, sin pasar de su layer. La subida de otro puente (hasta ACCESO metros) cuenta
// como un piso: pasarle por arriba a 6,2 m del suelo la chocaba.
export function pisosReales(roads) {
  const altos = roads.filter((r) => r.bridge > 1);
  if (!altos.length) return;
  const ACCESO = 110,
    puntas = (r) => [r[0] + "," + r[1], r[2] + "," + r[3]],
    red = new Map(),
    lejos = new Map();
  for (const r of roads) for (const k of puntas(r)) (red.get(k) || red.set(k, []).get(k)).push(r);
  // Metros por calle desde el puente más cercano.
  const cola = [];
  for (const r of roads) if (r.bridge) for (const k of puntas(r)) if (!lejos.has(k)) lejos.set(k, 0), cola.push(k);
  while (cola.length) {
    const k = cola.shift(),
      d = lejos.get(k);
    for (const r of red.get(k)) {
      if (r.bridge) continue;
      const [a, b] = puntas(r),
        o = a === k ? b : a,
        e = d + Math.hypot(r[2] - r[0], r[3] - r[1]);
      if (e < ACCESO && e < (lejos.get(o) ?? Infinity)) lejos.set(o, e), cola.push(o);
    }
  }
  const acceso = (r) => !r.bridge && puntas(r).some((k) => lejos.has(k));
  const posibles = roads.filter((r) => r.bridge || acceso(r)),
    piso = new Map(roads.filter((r) => r.bridge).map((r) => [r, Math.min(1, r.bridge)]));
  // De abajo hacia arriba: el de abajo ya tiene su piso.
  altos.sort((a, b) => a.bridge - b.bridge);
  for (const r of altos) {
    let p = 1;
    for (const o of posibles) {
      if (o === r || p >= r.bridge || (o.bridge && o.bridge >= r.bridge)) continue;
      if (Math.max(o[0], o[2]) < Math.min(r[0], r[2]) || Math.min(o[0], o[2]) > Math.max(r[0], r[2])) continue;
      if (crosses(r[0], r[1], r[2], r[3], o[0], o[1], o[2], o[3])) p = Math.max(p, 1 + (piso.get(o) ?? 1));
    }
    piso.set(r, Math.min(r.bridge, p));
  }
  for (const r of altos) r.bridge = piso.get(r);
}
// Bajadas de autopista que OSM marca como puente hasta la esquina misma: la calle subía 6,2 m y quedaba al ras de la autopista que le
// pasa por arriba (Barragán y Perito Moreno, Liniers). Nudos en el medio de una calle común donde sólo llegan ramas en puente: la
// calle queda donde está y baja la rama. No si la rama cruza algo antes de LEJOS metros: a esa altura no llegaría a pasarle por arriba.
function alPiso(roads, nodes) {
  const LEJOS = 60,
    out = [],
    porNudo = new Map();
  for (const r of roads) for (const n of [r.a, r.b]) (porNudo.get(n) || porNudo.set(n, []).get(n)).push(r);
  for (const n of nodes.values()) {
    const l = porNudo.get(n);
    if (!l.some((r) => r.ramp && r.bridge && !r.level) || l.some((r) => !r.ramp && r.bridge)) continue;
    const calle = l.filter((r) => !r.ramp),
      rumbo = (r) => (r.a === n ? [(r[2] - r[0]) / r.lengthM, (r[3] - r[1]) / r.lengthM] : [(r[0] - r[2]) / r.lengthM, (r[1] - r[3]) / r.lengthM]),
      sigue = calle.some((p, i) => calle.some((q, j) => j > i && rumbo(p)[0] * rumbo(q)[0] + rumbo(p)[1] * rumbo(q)[1] < -0.7));
    if (!sigue) continue;
    const dist = new Map([[n, 0]]),
      cola = [n];
    let cruza = false;
    while (cola.length && !cruza) {
      const m = cola.shift(),
        d = dist.get(m);
      if (d > LEJOS) continue;
      for (const r of porNudo.get(m)) {
        if (!r.ramp || !r.bridge || r.level) continue;
        if (roads.some((o) => o !== r && (o.bridge || 0) < r.bridge && crosses(r[0], r[1], r[2], r[3], o[0], o[1], o[2], o[3]))) cruza = true;
        const o = r.a === m ? r.b : r.a;
        if (d + r.lengthM < (dist.get(o) ?? Infinity)) dist.set(o, d + r.lengthM), cola.push(o);
      }
    }
    if (!cruza) out.push(n);
  }
  return out;
}
// Puentes a nivel: un puente corto (menos de 80 m de tablero seguido) que no pasa por encima de
// ninguna calle ni vía cruza agua o una zanja y va a la altura de la calle. Antes todo puente subía
// 6,2 m por piso: el Bv. San Juan de Córdoba (foto co1) se levantaba en una loma de 170 m para
// cruzar La Cañada, que corre encajonada debajo del nivel de la calle. Los largos (ríos grandes)
// siguen subiendo. `rails` son las vías como lista de caminos [[x, z], ...].
function flatBridges(roads, rails) {
  const bridges = roads.filter((r) => r.bridge);
  if (!bridges.length) return;
  const lines = [];
  for (const r of roads) if (!r.bridge) lines.push([r[0], r[1], r[2], r[3]]);
  for (const path of rails || [])
    for (let k = 1; k < path.length; k++) lines.push([...path[k - 1], ...path[k]]);
  // Tableros seguidos: puentes que comparten una punta.
  const parent = new Map(bridges.map((r) => [r, r]));
  const find = (r) => (parent.get(r) === r ? r : find(parent.get(r)));
  const ends = new Map();
  for (const r of bridges)
    for (const k of [r[0] + "," + r[1], r[2] + "," + r[3]]) {
      if (ends.has(k)) parent.set(find(r), find(ends.get(k)));
      else ends.set(k, r);
    }
  const groups = new Map();
  for (const r of bridges) {
    const g = find(r);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(r);
  }
  for (const list of groups.values()) {
    const length = list.reduce((s, r) => s + Math.hypot(r[2] - r[0], r[3] - r[1]), 0);
    if (length >= 80) continue;
    const over = list.some((r) => lines.some((l) => crosses(r[0], r[1], r[2], r[3], ...l)));
    if (!over) for (const r of list) r.level = true;
  }
}

// Red para graduar una tesela junto con sus vecinas. Cada tesela trae las calles de la vecina hasta 64
// unidades (~31 m) pasado el borde, y antes cada una se graduaba sola, con una semilla en esa punta sacada de
// la vecina graduada también sola: la misma rama salía a 1,4 m en una y a 4,1 en la otra (rulo de Gral. Paz)
// y en el borde quedaba un escalón de hasta 1,1 m. Ahora se gradúa lo propio junto con las calles de las
// vecinas (`others`, como vienen en su tesela): las dos teselas ven la misma red cerca del borde que
// comparten y les da la misma rasante, sin importar cuál se cargó primero.
// - Los nudos de la vecina que caen en un nudo propio (a menos de 5 cm) toman sus coordenadas exactas.
// - Un tramo de la vecina que pasa por una punta propia cortada en el margen (`clipped(x, z)`), de la misma
//   clase, se parte ahí: la rama propia sigue en la de la vecina por un nudo común. La punta cortada no es
//   un vértice de OSM: la tesela la redondea a su unidad (~0,5 m) y cae hasta 0,35 m al costado de la línea
//   de la vecina (terra, Escobar), así que se busca a 0,6 m.
// - Lo de la vecina que ya está en lo propio (el margen de la una sobre la otra: misma clase, paralelo y a
//   menos de 0,6 m en las dos puntas y el medio) no se suma dos veces: con un nudo de tres tramos se
//   cortaban las cadenas del relleno de V y las curvas verticales.
// VECINAS: las calles de las vecinas de cada tesela, sin tocar, por su primer tramo propio. relieve.js las usa en la
// montaña para que las dos teselas de un borde le den la misma altura a la ruta (montana.js), y las suelta.
export const VECINAS = new WeakMap();
export function withNeighbors(own, others, clipped) {
  if (own.length) VECINAS.set(own[0], others);
  const NEAR = 0.6;
  const cellOf = (x, z, size) => Math.floor(x / size) + "," + Math.floor(z / size);
  // Nudos propios en una grilla de 1 m.
  const nodes = new Map();
  for (const r of own)
    for (const k of [0, 2]) {
      const c = cellOf(r[k], r[k + 1], 1);
      if (!nodes.has(c)) nodes.set(c, []);
      nodes.get(c).push([r[k], r[k + 1]]);
    }
  const fix = (x, z) => {
    const i = Math.floor(x),
      j = Math.floor(z);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const n of nodes.get(a + "," + b) || []) if (Math.hypot(n[0] - x, n[1] - z) < 0.05) return n;
    return [x, z];
  };
  const cuts = [];
  for (const r of own) for (const k of [0, 2]) if (clipped(r[k], r[k + 1])) cuts.push([r[k], r[k + 1], r[5]]);
  // Grilla de 32 m de lo propio, para ver si un trozo de la vecina ya está.
  const cells = new Map();
  for (const r of own) {
    const n = Math.ceil(Math.hypot(r[2] - r[0], r[3] - r[1]) / 16) + 1;
    for (let k = 0; k <= n; k++)
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const c = cellOf(r[0] + ((r[2] - r[0]) * k) / n + dx, r[1] + ((r[3] - r[1]) * k) / n + dz, 32);
          if (!cells.has(c)) cells.set(c, new Set());
          cells.get(c).add(r);
        }
  }
  const dist = (x, z, a, b, c, d) => {
    const dx = c - a,
      dz = d - b,
      t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
    return [Math.hypot(a + t * dx - x, b + t * dz - z), t];
  };
  const covered = (x, z, u, v, cls) => {
    const L = Math.hypot(u - x, v - z) || 1;
    for (const r of cells.get(cellOf((x + u) / 2, (z + v) / 2, 32)) || []) {
      if (r[5] !== cls) continue;
      const l = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1;
      if (Math.abs(((u - x) * (r[2] - r[0]) + (v - z) * (r[3] - r[1])) / (L * l)) < 0.99) continue;
      if ([0, 0.5, 1].every((f) => dist(x + (u - x) * f, z + (v - z) * f, r[0], r[1], r[2], r[3])[0] < NEAR)) return true;
    }
    return false;
  };
  const out = [...own];
  for (const e of others) {
    const A = fix(e[0], e[1]),
      B = fix(e[2], e[3]);
    const pts = [[...A, 0]];
    for (const c of cuts) {
      if (c[2] !== e[5]) continue;
      const [d, t] = dist(c[0], c[1], A[0], A[1], B[0], B[1]);
      if (d < NEAR && t > 1e-4 && t < 1 - 1e-4) pts.push([c[0], c[1], t]);
    }
    pts.push([...B, 1]);
    pts.sort((p, q) => p[2] - q[2]);
    for (let k = 1; k < pts.length; k++) {
      const [x, z] = pts[k - 1],
        [u, v] = pts[k];
      if (Math.hypot(u - x, v - z) < 0.05) continue;
      if (covered(x, z, u, v, e[5])) continue;
      const part = [x, z, u, v, e[4], e[5]];
      part.ramp = e.ramp;
      part.bridge = e.bridge;
      out.push(part);
    }
  }
  return out;
}

// Conos: cada nudo queda al menos a la altura de un vecino menos el largo por la pendiente de la calle
// que los une. `edges` de cada nudo: [vecino, largo, tramo]. `fixed`: nudos que no se tocan.
function cones(queue, fixed) {
  for (let n = 0; n < queue.length; n++) {
    const a = queue[n];
    for (const [b, len, r] of a.edges) {
      if (b.fijo || fixed?.has(b)) continue;
      const h = a.h - len * slopeOf(r);
      if (h > b.h + 1e-9) {
        b.h = h;
        queue.push(b);
      }
    }
  }
}

export function gradeRoads(roads, seed, options) {
  if (options) {
    pisosReales(roads);
    flatBridges(roads, options.rails);
  }
  const nodes = new Map();
  function node(x, z) {
    const key = x + "," + z;
    if (!nodes.has(key)) nodes.set(key, { key, h: 0, edges: [], ramps: 0, others: 0 });
    return nodes.get(key);
  }
  // Alturas pedidas por nudo: las de las calles que no son ramas (want) y las de las ramas (wantRamp).
  const want = new Map(),
    wantRamp = new Map();
  const ask = (n, h, ramp) => {
    const m = ramp ? wantRamp : want;
    if (h > (m.get(n) ?? 0)) m.set(n, h);
  };
  for (const r of roads) {
    const [x, z, u, v] = r,
      a = node(x, z),
      b = node(u, v);
    r.lengthM = Math.hypot(u - x, v - z);
    r.a = a;
    r.b = b;
    for (const n of [a, b]) r.ramp ? n.ramps++ : n.others++;
    if (seed)
      for (const [n, X, Z] of [
        [a, x, z],
        [b, u, v],
      ])
        ask(n, seed(X, Z, r), r.ramp);
    if (r.bridge && !r.level)
      for (const [n, X, Z] of [
        [a, x, z],
        [b, u, v],
      ]) {
        // Puentes navegables (puentes-grandes.js): su altura manda y el relleno de V no la toca.
        const h = options?.tablero?.(X, Z, r);
        if (h != null) n.fijo = true;
        ask(n, h ?? FLOOR * r.bridge, r.ramp);
      }
  }
  // 1. Calles que no son ramas, solas.
  for (const r of roads)
    if (!r.ramp) {
      r.a.edges.push([r.b, r.lengthM, r]);
      r.b.edges.push([r.a, r.lengthM, r]);
    }
  const queue = [];
  for (const [n, h] of want) {
    n.h = h;
    queue.push(n);
  }
  cones(queue);
  // 2. Ramas: sus puntas en una calle principal (autopista, autovía, avenida) quedan a la altura de esa
  // calle; en una calle menor (colectora, calle de barrio) la rama puede levantar la calle, como antes.
  for (const r of roads)
    if (r.ramp) {
      r.a.edges.push([r.b, r.lengthM, r]);
      r.b.edges.push([r.a, r.lengthM, r]);
    }
  // Todos los nudos de las calles principales quedan fijos (no sólo los que tocan una rama: una calle
  // menor levantada por una rama tampoco puede levantar la autopista donde se le junta).
  const anchors = new Set();
  for (const r of roads) if (!r.ramp && MAIN.has(r[5])) for (const n of [r.a, r.b]) anchors.add(n);
  if (options) for (const n of alPiso(roads, nodes)) anchors.add(n);
  const again = [...nodes.values()];
  for (const [n, h] of wantRamp)
    if (!anchors.has(n) && h > n.h) n.h = h;
  cones(again, anchors);
  // Techo: desde cada punta fija la rama puede subir a lo sumo 10 % (Dijkstra por el mínimo), sin
  // contar las calles principales.
  const cap = new Map([...anchors].map((n) => [n, n.h]));
  const open = [...anchors].filter((n) => n.edges.some(([b, len, r]) => !anchors.has(b) && b.h > n.h + len * RAMP_MAX && (r.ramp || !MAIN.has(r[5]))));
  while (open.length) {
    let best = 0;
    for (let k = 1; k < open.length; k++) if (cap.get(open[k]) < cap.get(open[best])) best = k;
    const a = open.splice(best, 1)[0];
    for (const [b, len, r] of a.edges) {
      if (anchors.has(b) || (!r.ramp && MAIN.has(r[5]))) continue;
      const c = cap.get(a) + len * RAMP_MAX;
      // Si el nudo ya está bajo el techo, lo que sigue también (sube a lo sumo 6,5 o 7,2 % desde él).
      if (c < (cap.get(b) ?? Infinity) && b.h > c) {
        cap.set(b, c);
        open.push(b);
      }
    }
  }
  for (const [n, c] of cap) if (!anchors.has(n)) n.h = Math.min(n.h, c);
  // 3. Sin V entre dos puntos altos cercanos de la misma calle: cadenas de nudos de dos tramos.
  fillDips(roads);
  for (const r of roads) {
    r.start = r.a.h;
    r.end = r.b.h;
    r.kA = r.kB = 0;
  }
  // 4. Curvas verticales en los nudos de dos tramos. En un puente grande (puentes-grandes.js) la base también tiene pendiente:
  // en el estribo pasa del terreno al agua, y con la subida sola la curva salía de un quiebre del 46 % que no existe (una loma de
  // 3 m en la punta del Rosario-Victoria: el auto volaba).
  const piso = (r) => {
    if (!options?.base || !r.bridge || r.level) return 0;
    const a = options.base(r[0], r[1], r),
      b = options.base(r[2], r[3], r);
    return a == null || b == null ? 0 : (b - a) / r.lengthM;
  };
  for (const n of nodes.values()) {
    const list = [];
    for (const [, , r] of n.edges) if (!list.includes(r)) list.push(r);
    if (list.length !== 2) continue;
    const [r1, r2] = list;
    const at = (r) => (r.a === n ? 0 : r.lengthM);
    const out = (r) => {
      const t0 = at(r),
        d = Math.min(0.5, r.lengthM / 2);
      return (rise(r, t0 ? t0 - d : d) - rise(r, t0)) / d + piso(r) * (t0 ? -1 : 1);
    };
    const k = out(r1) + out(r2);
    const D = Math.min(CURVE, r1.lengthM * 0.45, r2.lengthM * 0.45);
    if (Math.abs(k) < 0.004 || D < 2) continue;
    for (const r of [r1, r2])
      if (r.a === n) {
        r.kA = k;
        r.dA = D;
      } else {
        r.kB = k;
        r.dB = D;
      }
  }
  // Puentes por nudo: la punta de un puente que no sigue en otro puente lleva estribo.
  const decks = new Map();
  for (const r of roads)
    if (r.bridge)
      for (const k of [r.a.key, r.b.key]) decks.set(k, (decks.get(k) || 0) + 1);
  for (const r of roads) {
    if (r.bridge) {
      r.abutA = decks.get(r.a.key) === 1;
      r.abutB = decks.get(r.b.key) === 1;
    }
    delete r.a;
    delete r.b;
  }
  superelevate(roads);
  enrasar(roads);
}

// Calzadas que se juntan o corren pegadas, a la misma altura (enrasar). Cada calle se gradúa por su lado: la rama que sale
// del acceso a un puente bajaba con su pendiente mientras la principal subía con la suya y, donde todavía comparten el
// asfalto, quedaba una pared de hasta 1,2 m (Carlos Paz, -31.4205,-64.5032; Gral. Paz; Nueva Córdoba). Por cadena de nudos
// de dos tramos, de la calle que manda a la que menos (puente, calle antes que rama, clase): donde los bordes quedan a
// menos de PEGADA metros la de menor rango toma la altura de la otra en su borde, y al separarse vuelve a la suya de a
// poco. Queda en r.corr (m a sumar, puntos parejos a lo largo del tramo), que lee `rise`. Los tableros no se tocan.
const PEGADA = 1.5,
  TOPE = 0.12, // pendiente máxima de lo corregido
  RANGO = { motorway: 7, trunk: 6, primary: 5, secondary: 4, tertiary: 3, minor: 2 };
export function enrasar(roads) {
  for (const r of roads) delete r.corr;
  const alto = (r) => r.start > 0.05 || r.end > 0.05;
  if (!roads.some(alto)) return;
  const cel = 24,
    grid = new Map(),
    celdas = function* (r, m) {
      for (let a = Math.floor((Math.min(r[0], r[2]) - m) / cel); a <= Math.floor((Math.max(r[0], r[2]) + m) / cel); a++)
        for (let b = Math.floor((Math.min(r[1], r[3]) - m) / cel); b <= Math.floor((Math.max(r[1], r[3]) + m) / cel); b++) yield a * 1048576 + b;
    };
  // Lo que está cerca de algo alto; con margen de sobra, porque lo que se corrige vuelve a su altura en decenas de metros.
  const zona = new Set();
  for (const r of roads) if (alto(r)) for (const k of celdas(r, 96)) zona.add(k);
  const cerca = new Set();
  for (const r of roads)
    for (const k of celdas(r, 16))
      if (zona.has(k)) {
        cerca.add(r);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(r);
      }
  const nudos = new Map(),
    clave = (x, z) => x + "," + z,
    otro = (r, k) => (clave(r[0], r[1]) === k ? clave(r[2], r[3]) : clave(r[0], r[1]));
  for (const r of roads)
    for (const k of [clave(r[0], r[1]), clave(r[2], r[3])]) {
      if (!nudos.has(k)) nudos.set(k, []);
      nudos.get(k).push(r);
    }
  const sigue = (r, k) => {
    const l = nudos.get(k);
    if (l.length !== 2) return null;
    const s = l[0] === r ? l[1] : l[0];
    return s !== r && !s.bridge === !r.bridge && !s.ramp === !r.ramp && s[5] === r[5] ? s : null;
  };
  const cadenas = [],
    puesto = new Set();
  for (const r0 of cerca) {
    if (puesto.has(r0)) continue;
    let r = r0,
      k = clave(r0[0], r0[1]);
    const vistos = new Set([r0]);
    for (let s; (s = sigue(r, k)) && !vistos.has(s); ) (vistos.add(s), (r = s), (k = otro(s, k)));
    const cad = { tramos: [], desde: k, L: 0, nudos: new Set([k]) };
    for (let c = r, n = k; c && !puesto.has(c); ) {
      puesto.add(c);
      const f = clave(c[0], c[1]) === n; // el tramo va en el sentido de la cadena
      cad.tramos.push([c, f, cad.L]);
      cad.L += c.lengthM;
      n = otro(c, n);
      cad.hasta = n;
      cad.nudos.add(n);
      c = sigue(c, n);
    }
    const alt = Math.max(...cad.tramos.map(([c]) => Math.max(c.start, c.end)));
    // El rango: total y sin depender del orden de la lista (las dos teselas de un borde tienen que elegir igual).
    const xs = cad.tramos.map(([c]) => [c[0], c[1]]).sort((p, q) => p[0] - q[0] || p[1] - q[1])[0];
    cad.rango = [r0.bridge ? 1 : 0, r0.ramp ? 0 : 1, RANGO[r0[5]] ?? 1, Math.round(alt * 10), xs[0], xs[1]];
    cadenas.push(cad);
  }
  cadenas.sort((p, q) => {
    for (let i = 0; i < 6; i++) if (p.rango[i] !== q.rango[i]) return q.rango[i] - p.rango[i];
    return 0;
  });
  const orden = new Map();
  cadenas.forEach((c, i) => c.tramos.forEach(([r]) => orden.set(r, i)));
  const enNudo = new Map(); // cuánto corrigió en cada nudo la calle que manda
  // Diferencia con la calle de más rango que corre pegada en ese punto, o null.
  const pide = (r, t) => {
    const ux = (r[2] - r[0]) / r.lengthM,
      uz = (r[3] - r[1]) / r.lengthM,
      x = r[0] + ux * t,
      z = r[1] + uz * t;
    let mejor = null,
      men = Infinity;
    for (const q of grid.get(Math.floor(x / cel) * 1048576 + Math.floor(z / cel)) || []) {
      if (!(orden.get(q) < orden.get(r)) || q.lengthM < 0.5) continue;
      const vx = (q[2] - q[0]) / q.lengthM,
        vz = (q[3] - q[1]) / q.lengthM;
      const s = (x - q[0]) * vx + (z - q[1]) * vz;
      if (s < -0.5 || s > q.lengthM + 0.5) continue;
      const o = -(x - q[0]) * vz + (z - q[1]) * vx;
      if (Math.abs(ux * vx + uz * vz) < 0.7) {
        // Un brazo que llega de costado: mientras su eje está adentro de la otra calzada va a la altura de ésa, y recién al salir toma su
        // pendiente. En las rotondas de Carlos Paz cada uno arrancaba con la suya desde el centro y se pisaban a 70 cm.
        const d = rise(q, s) - rise(r, t);
        if (q.bridge || r.bridge || q.foso || r.foso || Math.abs(o) > q[4] / 2 || Math.abs(d) > 1.2 || men <= -q[4] / 2) continue;
        if (mejor?.pisa && !mejor.brazo) continue;
        if (mejor?.brazo && Math.abs(o) >= mejor.brazo) continue;
        mejor = { d, con: cadenas[orden.get(q)], pisa: true, brazo: Math.abs(o) + 1e-6 };
        continue;
      }
      const
        hueco = Math.abs(o) - (q[4] + r[4]) / 2;
      if (hueco > PEGADA || hueco >= men) continue;
      // El borde de cada una que mira a la otra, con su peralte.
      const lado = -(q[0] + vx * s - x) * uz + (q[1] + vz * s - z) * ux,
        yq = rise(q, s) + bankAt(q, s, Math.max(-q[4] / 2, Math.min(q[4] / 2, o))),
        yr = rise(r, t) + bankAt(r, t, Math.max(-r[4] / 2, Math.min(r[4] / 2, lado))),
        d = yq - yr;
      // Con los bordes separados y a distinta altura ya hay lugar para un muro entre las dos.
      if (hueco > 0.3 && Math.abs(d) > 0.7) continue;
      if (mejor?.brazo && hueco > -0.3) continue;
      men = hueco;
      // Dos calzadas sobre tierra que se pisan van juntas aunque no compartan nudo: las manos de Sabattini (Carlos Paz) bajan del puente
      // por caminos de distinto largo y quedaban a 1,2 m.
      mejor = { d, con: cadenas[orden.get(q)], libre: 1 + hueco / r[4], pisa: hueco < -0.3 && !q.bridge && !r.bridge && !q.foso && !r.foso && Math.abs(d) < CRUCE };
    }
    return mejor;
  };
  const suave = (f) => (f >= 1 ? 0 : 1 - f * f * (3 - 2 * f));
  // Cruces a nivel que el mapa trae sin nudo (Salta y Lavalle, San Salvador de Jujuy): cada calle subía a su puente por su lado y en la
  // esquina quedaban a 1,4 m. Con menos de CRUCE metros no hay paso a distinto nivel: la de menor rango toma la altura de la otra.
  const CRUCE = 2.5;
  const cruces = (r) => {
    const l = [];
    if (r.bridge) return l;
    for (const k of celdas(r, 0))
      for (const q of grid.get(k) || []) {
        if (q.bridge || q.foso || r.foso || l.some((c) => c.q === q) || !(orden.get(q) < orden.get(r)) || !crosses(...r.slice(0, 4), ...q.slice(0, 4))) continue;
        const ux = r[2] - r[0], uz = r[3] - r[1], vx = q[2] - q[0], vz = q[3] - q[1],
          f = ((q[0] - r[0]) * vz - (q[1] - r[1]) * vx) / (ux * vz - uz * vx),
          g = ((q[0] - r[0]) * uz - (q[1] - r[1]) * ux) / (ux * vz - uz * vx),
          d = rise(q, g * q.lengthM) - rise(r, f * r.lengthM);
        if (Math.abs(d) < CRUCE) l.push({ q, t: f * r.lengthM, d });
      }
    return l;
  };
  for (const cad of cadenas) {
    const fijos = [],
      pone = (s, d) => {
        if (fijos.length && s - fijos.at(-1).s < 0.01) return;
        fijos.push({ s, d });
      };
    if (cad.tramos[0][0].bridge) {
      for (const k of [cad.desde, cad.hasta, ...cad.tramos.flatMap(([r]) => [clave(r[0], r[1]), clave(r[2], r[3])])]) enNudo.set(k, 0);
      continue;
    }
    if (enNudo.has(cad.desde)) pone(0, enNudo.get(cad.desde));
    const puntas = [];
    for (const [k, s] of [[cad.desde, 0], [cad.hasta, cad.L]])
      if (enNudo.has(k)) puntas.push({ s, d: enNudo.get(k) });
    const pedidos = [];
    for (const [r, f, s0] of cad.tramos) {
      const n = Math.max(1, Math.ceil(r.lengthM / 4));
      for (let i = 0; i <= n; i++) {
        const s = s0 + (r.lengthM * i) / n,
          p = pide(r, f ? s - s0 : r.lengthM - (s - s0));
        if (!p) continue;
        // Nace: a metros del nudo donde las dos se abren o se juntan.
        const nace = (s < 5 && p.con.nudos.has(cad.desde)) || (cad.L - s < 5 && p.con.nudos.has(cad.hasta));
        pedidos.push({ s, ...p, nace, va: nace || p.pisa || Math.abs(p.d) <= 0.7 });
      }
    }
    // Una diferencia grande vale sólo si se fue armando de a poco desde el nudo donde las dos se abren. Si no comparten
    // nudo, es una calle que pasa por debajo o por encima de la otra.
    // La de al lado puede seguir en otra cadena: una esquina de tres la corta aunque sea la misma avenida (Riestra, Lugano).
    const continua = (a, b) => {
      if (a === b) return true;
      for (const k of a.nudos) if (b.nudos.has(k)) return true;
      return false;
    };
    const sube = (a, b) => a?.nace && !b.nace && continua(a.con, b.con) && b.s - a.s < 5 && a.s - b.s < 5 && Math.abs(a.d - b.d) < Math.max(0.6, 0.24 * Math.abs(a.s - b.s)) && Math.abs(b.d) < 4.5 && (b.va = b.nace = true);
    for (let i = 1; i < pedidos.length; i++) sube(pedidos[i - 1], pedidos[i]);
    for (let i = pedidos.length - 2; i >= 0; i--) sube(pedidos[i + 1], pedidos[i]);
    // La colectora que baja al pie del puente (Riestra y Celedonio Escalada, Lugano): sale de la avenida y sigue pegada a ella, medio encimada en
    // el mapa, hasta la otra esquina. Siguiéndola subía 4 m con el puente y le dejaba una loma a la calle siguiente. Va con la avenida sólo mientras
    // comparten el asfalto; cuando le queda libre más de la mitad se suelta y baja hasta su esquina, con el muro de por medio.
    // Sólo si es de menos clase: las dos manos de una avenida van juntas (Sabattini, Carlos Paz).
    const sueltos = [];
    if (!cad.tramos[0][0].ramp)
      for (const [punta, sg] of [[0, 1], [cad.L, -1]]) {
        const l = sg > 0 ? pedidos : [...pedidos].reverse(),
          i = l.findIndex((p, k) => p.libre > 0.5 && Math.abs(p.d) > 1 && l[k - 1]?.nace && cad.rango[2] < p.con.rango[2]);
        if (i < 1 || Math.abs(l[0].s - punta) > 5 || !l[0].nace) continue;
        let j = i;
        while (j + 1 < l.length && Math.abs(l[j + 1].s - l[j].s) < 10 && l[j + 1].libre > 0.5 && l[j + 1].d * l[i].d > 0) j++;
        const resta = sg > 0 ? cad.L - l[i].s : l[i].s;
        if (Math.abs(l[j].s - l[i].s) < 30 || resta < Math.abs(l[i].d) / 0.1) continue;
        for (let k = i + 1; k <= j; k++) l[k].va = false;
        // A su altura donde termina el puente de al lado (en el nudo de la punta, si no lo fijó otra calle).
        const s = Math.max(Math.abs(l[j].s - punta), Math.abs(l[i].s - punta) + Math.abs(l[i].d) / 0.1);
        if (cad.L - s > 1) pedidos.push({ s: sg > 0 ? s : cad.L - s, d: 0, va: true });
        else if (!enNudo.has(sg > 0 ? cad.hasta : cad.desde)) sueltos.push(sg > 0 ? cad.L : 0);
      }
    for (const [r, f, s0] of cad.tramos) for (const c of cruces(r)) pedidos.push({ s: s0 + (f ? c.t : r.lengthM - c.t), d: c.d, va: true });
    pedidos.sort((p, q) => p.s - q.s);
    for (const { s, d, va } of pedidos) if (va && !(enNudo.has(cad.hasta) && cad.L - s < 0.01)) pone(s, d);
    if (enNudo.has(cad.hasta)) pone(cad.L, enNudo.get(cad.hasta));
    for (const s of sueltos) s ? pone(s, 0) : fijos.unshift({ s, d: 0 });
    const hay = fijos.some((q) => Math.abs(q.d) > 0.03);
    const P = [];
    if (hay)
      for (const [r, f, s0] of cad.tramos) {
        const n = Math.max(1, Math.ceil(r.lengthM / 4));
        for (let i = P.length ? 1 : 0; i <= n; i++) {
          const t = (r.lengthM * i) / n,
            y = rise(r, f ? t : r.lengthM - t),
            p = P.at(-1),
            ds = p ? s0 + t - p.s : 0;
          P.push({ s: s0 + t, y, g: ds ? Math.abs(y - p.y) / ds : 0, c: p ? p.c + Math.max(TOPE * ds, Math.abs(y - p.y) + 0.006 * ds) : 0 });
        }
      }
    // Largo en que vuelve a su rasante: con pendiente de hasta 6 %, y suave (1,8 %) si la calle ya viene en rampa.
    const vuelta = (q) => {
      let g = 0;
      for (const p of P) if (Math.abs(p.s - q.s) < 60) g = Math.max(g, p.g);
      return (1.5 * Math.abs(q.d)) / Math.min(0.06, Math.max(0.018, 0.08 - g));
    };
    for (const q of fijos) q.la = Math.abs(q.d) > 0.03 ? -1 : 0;
    const en = (s) => {
      if (!hay) return 0;
      let a = null,
        b = null;
      for (const q of fijos) {
        if (q.s <= s) a = q;
        else {
          b = q;
          break;
        }
      }
      const la = a && (a.la < 0 ? (a.la = vuelta(a)) : a.la),
        lb = b && (b.la < 0 ? (b.la = vuelta(b)) : b.la);
      if (a && b && (b.s - a.s < 40 || b.s - a.s < la + lb)) return b.d + (a.d - b.d) * suave((s - a.s) / (b.s - a.s));
      return (a && la ? a.d * suave((s - a.s) / la) : 0) + (b && lb ? b.d * suave((b.s - s) / lb) : 0);
    };
    if (!hay) {
      for (const k of [cad.desde, cad.hasta]) if (!enNudo.has(k)) enNudo.set(k, 0);
      continue;
    }
    // Perfil corregido con la pendiente acotada (TOPE, o la que ya tenía ahí): el medio entre la envolvente de arriba y la de
    // abajo, sin mover las puntas fijas. Donde no entra (una bajada corta entre dos puentes) queda lo que falte de muro.
    for (const p of P) p.n = p.y + en(p.s);
    const envuelve = (sg) => {
      const v = P.map((p) => sg * p.n);
      for (let i = 1; i < P.length; i++) v[i] = Math.min(v[i], v[i - 1] + P[i].c - P[i - 1].c);
      for (let i = P.length - 2; i >= 0; i--) v[i] = Math.min(v[i], v[i + 1] + P[i + 1].c - P[i].c);
      return v;
    };
    const hi = envuelve(1),
      lo = envuelve(-1);
    P.forEach((p, i) => {
      let v = (hi[i] - lo[i]) / 2;
      for (const q of puntas) {
        const e = q.s === 0 ? P[0] : P.at(-1),
          D = Math.abs(p.c - e.c),
          y = e.y + q.d;
        v = Math.min(y + D, Math.max(y - D, v));
      }
      p.d = v - p.y;
    });
    if (!enNudo.has(cad.desde)) enNudo.set(cad.desde, P[0].d);
    if (!enNudo.has(cad.hasta)) enNudo.set(cad.hasta, P.at(-1).d);
    let k = 0;
    for (const [r, f] of cad.tramos) {
      const n = Math.max(1, Math.ceil(r.lengthM / 4)),
        corr = P.slice(k, k + n + 1).map((p) => p.d);
      if (!f) corr.reverse();
      k += n;
      if (!corr.some((v) => Math.abs(v) > 0.02)) continue;
      // Ya no va a nivel: que barrio.js y las veredas la traten como calzada en alto.
      // `lisa`: sólo se alisó un bache del relieve; sigue siendo una calle con vereda (Yerbal, en Caballito, quedaba con tierra a los lados).
      if (corr.some((v) => v > 0.1)) (r.lisa = !r.start && !r.end && !r.ramp), ["start", "end"].forEach((k) => (r[k] ||= 1e-6));
      r.corr = corr;
    }
  }
}

// Peralte. Las ramas y las autopistas eran planas de costado: en un rulo de Gral. Paz (radio ~50 m) el
// asfalto no se inclinaba hacia adentro como en la foto. En cada nudo de dos tramos de mano única (ramas,
// autopistas, troncales) se mide el radio con el quiebre (R = largo medio / ángulo) y el peralte es 12/R,
// hasta el 8 % (norma de Vialidad para 60-80 km/h: 8 % en R ~150 m o menos, 4 % en 300 m); menos de 1,5 %
// (R > 800 m) o radios de menos de 20 m (quiebres de una esquina) no llevan. Se guarda como pendiente hacia
// afuera de la curva, un vector por punta del tramo (gA, gB), que varía lineal a lo largo: el peralte entra
// y sale de a poco (transición) y en los nudos de tres tramos (bifurcaciones, empalmes) es 0, así la rama
// llega plana a la autopista. `bankAt` da la altura extra a `o` m del eje (o > 0: a la derecha del tramo).
// Gira sobre el eje y sólo donde la calzada va alta: a nivel, el borde de adentro quedaría enterrado en la cama
// que el relieve aplana a la altura del eje (y el de afuera, en el aire). Entre 0 y 1 m de alto entra de a poco.
const BANK_MAX = 0.08;
export function superelevate(roads) {
  const ok = (r) => r.oneway && (r.ramp || r[5] === "motorway" || r[5] === "trunk");
  const ends = new Map();
  for (const r of roads) {
    delete r.gA;
    delete r.gB;
    if (!ok(r)) continue;
    for (const k of [0, 2]) {
      const key = r[k] + "," + r[k + 1];
      if (!ends.has(key)) ends.set(key, []);
      ends.get(key).push([r, k]);
    }
  }
  const grad = new Map();
  for (const [key, list] of ends) {
    if (list.length !== 2) continue;
    const [[r1, k1], [r2, k2]] = list;
    const px = r1[k1],
      pz = r1[k1 + 1],
      ax = r1[2 - k1],
      az = r1[3 - k1],
      bx = r2[2 - k2],
      bz = r2[3 - k2];
    const l1 = Math.hypot(px - ax, pz - az),
      l2 = Math.hypot(bx - px, bz - pz);
    if (l1 < 0.5 || l2 < 0.5) continue;
    const u1x = (px - ax) / l1,
      u1z = (pz - az) / l1,
      u2x = (bx - px) / l2,
      u2z = (bz - pz) / l2;
    const th = Math.abs(Math.atan2(u1x * u2z - u1z * u2x, u1x * u2x + u1z * u2z));
    if (th < 1e-3) continue;
    const R = (l1 + l2) / 2 / th;
    if (R < 20) continue;
    const e = Math.min(BANK_MAX, 12 / R);
    if (e < 0.015) continue;
    // El cambio de rumbo apunta al centro de la curva: afuera es al revés.
    const ix = u2x - u1x,
      iz = u2z - u1z,
      m = Math.hypot(ix, iz);
    grad.set(key, [(-ix / m) * e, (-iz / m) * e]);
  }
  for (const r of roads) {
    if (!ok(r)) continue;
    const a = grad.get(r[0] + "," + r[1]),
      b = grad.get(r[2] + "," + r[3]);
    if (a || b) {
      r.gA = a || [0, 0];
      r.gB = b || [0, 0];
    }
  }
}
export function bankAt(r, t, o) {
  if (!r.gA) return 0;
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1,
    f = Math.max(0, Math.min(1, t / L)),
    gx = r.gA[0] + (r.gB[0] - r.gA[0]) * f,
    gz = r.gA[1] + (r.gB[1] - r.gA[1]) * f;
  const lift = Math.min(1, rise(r, t));
  if (lift <= 0) return 0;
  return lift * o * ((gx * -(r[3] - r[1])) / L + (gz * (r[2] - r[0])) / L);
}

// Entre dos nudos altos de una misma cadena (nudos de dos tramos) a menos de FILL metros, los nudos de
// en medio quedan al menos en la recta que los une.
function fillDips(roads) {
  const degree = new Map();
  for (const r of roads) for (const n of [r.a, r.b]) degree.set(n, (degree.get(n) || 0) + 1);
  const done = new Set();
  for (const r0 of roads) {
    if (done.has(r0)) continue;
    // Cadena que pasa por r0: hacia atrás hasta un nudo que no es de dos tramos, y hacia adelante.
    // La cadena no pasa de una rama a una calle ni al revés: una rama elevada que sale de la autopista
    // levantaba la autopista hasta la recta entre la rama y el puente siguiente (La Plata, -34.8815,
    // -57.9574: 5,6 m de joroba).
    const step = (r, n) => {
      if (degree.get(n) !== 2) return null;
      for (const [, , s] of n.edges) if (s !== r && (s.a === n || s.b === n)) return !s.ramp === !r.ramp ? s : null;
      return null;
    };
    let r = r0,
      n = r0.a;
    const seen = new Set([r0]);
    for (;;) {
      const s = step(r, n);
      if (!s || seen.has(s)) break;
      seen.add(s);
      n = s.a === n ? s.b : s.a;
      r = s;
    }
    // Desde la punta n, recorrer.
    const chain = [{ n, d: 0 }];
    let d = 0,
      cur = r,
      at = n;
    const walked = new Set();
    while (cur && !walked.has(cur)) {
      walked.add(cur);
      done.add(cur);
      d += cur.lengthM;
      at = cur.a === at ? cur.b : cur.a;
      chain.push({ n: at, d });
      cur = step(cur, at);
    }
    if (chain.length < 3) continue;
    const high = chain.filter((c) => c.n.h > 0.3);
    if (high.length < 2) continue;
    for (let i = 0; i < chain.length; i++) {
      const c = chain[i];
      if (c.n.fijo) continue;
      let best = c.n.h;
      // Altos a la izquierda y a la derecha a menos de FILL entre ellos.
      for (const p of high) {
        if (p.d >= c.d) break;
        for (const q of high) {
          if (q.d <= c.d || q.d - p.d > FILL) continue;
          best = Math.max(best, p.n.h + ((q.n.h - p.n.h) * (c.d - p.d)) / (q.d - p.d));
        }
      }
      c.n.h = best;
    }
  }
}

// Curva vertical: con un quiebre de pendiente k en un punto, a s metros de él (s < D) la calzada va
// k·(D − s)²/(4D) más arriba (más abajo si k < 0) que las dos rectas: la parábola tangente a las dos.
const vcurve = (k, D, s) => (s < D ? (k * (D - s) ** 2) / (4 * D) : 0);
export function rise(r, t) {
  if (r.foso) return -hondura(r, t); // paso bajo nivel (bajonivel.js)
  if (!r.start && !r.end && !r.kA && !r.kB && !r.corr) return 0;
  const L = r.lengthM;
  t = Math.min(L, Math.max(0, t));
  let h;
  const g = slopeOf(r);
  // Puentes y tramos cortos entre dos puntos altos: derecho. Si no, baja con la pendiente de la calle
  // desde la punta alta y sigue a ras del terreno, con el pie del talud redondeado (sin tocar las
  // puntas del tramo, que tienen que coincidir con las del tramo vecino).
  if (r.bridge || (Math.min(r.start, r.end) > 0.3 && L <= FILL) || Math.abs(r.end - r.start) > g * L + 1e-6)
    h = r.start + ((r.end - r.start) * t) / L;
  else {
    h = Math.max(0, r.start - g * t, r.end - g * (L - t));
    const t1 = r.start / g,
      t2 = L - r.end / g;
    if (r.start > 0 && t1 < L && r.end - g * (L - t1) < 0) h += vcurve(g, Math.min(12, t1, L - t1), Math.abs(t - t1));
    if (r.end > 0 && t2 > 0 && r.start - g * t2 < 0) h += vcurve(g, Math.min(12, t2, L - t2), Math.abs(t - t2));
  }
  if (r.kA && t < r.dA) h += (r.kA * (r.dA - t) ** 2) / (4 * r.dA);
  if (r.kB && L - t < r.dB) h += (r.kB * (r.dB - (L - t)) ** 2) / (4 * r.dB);
  if (r.corr) {
    const q = (t / L) * (r.corr.length - 1),
      i = Math.min(r.corr.length - 2, Math.floor(q));
    h += r.corr[i] + (r.corr[i + 1] - r.corr[i]) * (q - i);
  }
  return Math.max(0, h);
}
// Base de un puente (world.js, `smoothBridges`): r.base = [altura del suelo en A, en B] y r.ground, el
// terreno. La losa va a `rise` sobre la recta entre las dos y no sobre el terreno de abajo, que bajo un
// puente tiene el desmonte y los taludes de la calle que pasa por abajo (Gral. Paz y Panamericana: la losa
// dibujada quedaba hasta 1,2 m arriba del auto, que seguía el pozo del terreno).
/**
 * Rama que termina en el medio de otro puente sin compartir vértice (el mapa base simplifica las líneas largas): su
 * punta caía sobre el desmonte de abajo y la losa de la rama bajaba 2,5 m respecto de la otra, atravesándola
 * (Circunvalación de Córdoba, -31.397635, -64.127448). Devuelve la altura de la base que en (x, z) la deja al ras del
 * puente que la recibe, o null. `h`: subida del tramo r en esa punta.
 */
export function deckBase(r, x, z, h, bridges, skip) {
  const L = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1;
  let best = null;
  for (const o of bridges) {
    if (o === r || !o.base || o.bridge !== r.bridge || skip?.(o)) continue;
    const M = o.lengthM || 1,
      ux = (o[2] - o[0]) / M,
      uz = (o[3] - o[1]) / M,
      t = (x - o[0]) * ux + (z - o[1]) * uz,
      d = Math.abs(-(x - o[0]) * uz + (z - o[1]) * ux);
    // Adentro de la otra calzada y casi en su dirección (hasta ~35°): no es un cruce a distinto nivel.
    if (t < 0 || t > M || d > o[4] / 2 || Math.abs((r[2] - r[0]) * ux + (r[3] - r[1]) * uz) / L < 0.82) continue;
    if (Math.abs(rise(o, t) - h) > 1.5) continue;
    if (!best || d < best.d) best = { d, y: baseAt(o, t) + rise(o, t) - h };
  }
  return best && best.y;
}
export function baseAt(r, t) {
  const f = Math.min(1, Math.max(0, t / r.lengthM));
  return r.base[0] + (r.base[1] - r.base[0]) * f;
}
export function deckAt(r, x, z) {
  const t = ((x - r[0]) * (r[2] - r[0]) + (z - r[1]) * (r[3] - r[1])) / r.lengthM;
  let h = rise(r, t);
  // Peralte: a la distancia del eje (hasta el borde), como lo dibuja pave.
  if (r.gA) {
    const w = r[4] / 2 + 0.5,
      o = (-(x - r[0]) * (r[3] - r[1]) + (z - r[1]) * (r[2] - r[0])) / r.lengthM;
    h += bankAt(r, t, Math.max(-w, Math.min(w, o)));
  }
  return r.base && r.ground ? h + baseAt(r, t) - r.ground(x, z) : h;
}
// mas: lo que la calzada se ensancha ahí (cunaCerca, bocina.js); sin sumarlo, en la cuña de un viaducto el auto se quedaba sin piso.
export function compatible(r, h, last, d, mas = 0) {
  return last == null || (Math.abs(h - last) < 1.15 && (h < 0.45 || d <= r[4] / 2 + mas));
}
