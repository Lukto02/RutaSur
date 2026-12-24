// Arma public/autodromos/*.json con las respuestas guardadas de Overpass y el mismo relieve que usa el juego.
//   node datos/autodromos.mjs <carpeta>
// La carpeta tiene osm/race.json (highway=raceway y type=circuit con `out body geom`), osm/amb.json (edificios, barandas,
// leca y calles de alrededor) y tiles/d<x>-<y>.f32 (Mapterhorn z12 decodificado, 512 × 512 Float32). No baja nada.
// Lo que no sale de ahí está en LUGARES, con su fuente o marcado como estimado.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { conditionDem, demOptions, sampleDemAcross } from "../src/terreno/dem.js";

const DIR = process.argv[2],
  OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/autodromos");
const race = JSON.parse(fs.readFileSync(path.join(DIR, "osm/race.json"))),
  amb = JSON.parse(fs.readFileSync(path.join(DIR, "osm/amb.json")));
const FECHA = race.osm3s.timestamp_osm_base.slice(0, 10);
const ways = new Map(race.elements.filter((e) => e.type === "way").map((e) => [e.id, e]));
const EARTH = 40075017;

const LUGARES = [
  {
    id: "galvez",
    nombre: "Autódromo Oscar y Juan Gálvez",
    lugar: "Buenos Aires",
    provincia: "Ciudad de Buenos Aires",
    origen: [-34.6935, -58.4575],
    predio: 19224331,
    // Medido sobre la ortofoto del IGN (amba_2_2013): 12 m en la confitería y los mixtos, 17 en la recta (acá 16, por el muro de boxes).
    ancho: 12,
    anchos: { 130552390: 16 },
    anchoFuente: "Medido sobre la ortofoto del IGN de 2013 (± 1 m)",
    boxesVia: { ways: [48747026], ancho: 8 },
    extra: [48743061, 48743062, 48747025, 130552390, 130552651, 581254092],
    circuitos: [
      { id: "6", nombre: "Circuito N.º 6", largo: 4259, fuente: "https://es.wikipedia.org/wiki/Autódromo_Oscar_y_Juan_Gálvez", nota: "Con la S de Senna, el de la Fórmula 1 de 1995 a 1998",
        nudos: [618682527, 618682550, 618653765, 618682581, 618682551, 618682593, 618682642, 618682575, 618654721, 618653747, 618682573, 618682661, 618682671, 618682687, 618682560, 618682561, 618682572, 618653749, 618682533, "48747024:8", 618682527] },
      { id: "12", nombre: "Circuito N.º 12", largo: 5651, otroLargo: 5240, fuente: "https://es.wikipedia.org/wiki/Autódromo_Oscar_y_Juan_Gálvez (5.651 m; también da 5.240,10 m como medida anterior)", nota: "El del Turismo Carretera, con el curvón Salotto y la recta del lago",
        nudos: [618682527, 618682550, 618653765, 618653770, 618653773, 5083809011, 1839963575, 1839963580, 1839963581, 12822496623, 618653747, 618682573, 618682572, 618653749, 618682533, "48747024:8", 618682527] },
    ],
    meta: [-34.6945638, -58.4616652],
    metaFuente: "OpenStreetMap, nodo raceway=start-finish",
    boxes: { edificio: 48747058, alto: 7 },
    barandas: true,
    // A los boxes se entra por un túnel bajo la pista (way 48747555), que el juego no tiene: el acceso llega al borde del asfalto.
    accesoPista: [-34.6974441, -58.4648178],
    notas: ["En obra desde enero de 2026: el trazado es el que tiene OpenStreetMap, el de antes de la obra."],
  },
  {
    id: "termas",
    nombre: "Autódromo Termas de Río Hondo",
    lugar: "Termas de Río Hondo",
    provincia: "Santiago del Estero",
    origen: [-27.507, -64.9165],
    predio: 341878304,
    ancho: 16,
    anchos: {},
    anchoFuente: "Ficha del circuito en motogp.com (16 m)",
    boxesVia: { ways: [677314876], ancho: 9 },
    extra: [170936090, 261477878],
    circuitos: [
      { id: "gp", nombre: "Gran Premio", largo: 4805, fuente: "https://en.wikipedia.org/wiki/Autódromo_Termas_de_Río_Hondo", nota: "El del MotoGP",
        nudos: [1820455473, "261477878:15", 5353943402, "170936090:60", 1820455486, "170936090:127", 1820455474, 1820455473] },
    ],
    meta: "boxes",
    metaFuente: "Estimada: al medio de la calle de boxes",
    boxes: { estimado: { largo: 210, fondo: 14, alto: 8 } },
    notas: [],
  },
  {
    id: "villicum",
    nombre: "Circuito San Juan Villicum",
    lugar: "Albardón",
    provincia: "San Juan",
    origen: [-31.3965, -68.562],
    suelo: "tierra",
    predio: 586151163,
    ancho: 14,
    anchos: {},
    anchoFuente: "Estimado: ninguna fuente encontrada da el ancho construido",
    boxesVia: { ways: [865874139], ancho: 7 },
    extra: [987228937, 1011550811],
    circuitos: [
      { id: "gp", nombre: "Gran Premio", largo: 4276, fuente: "https://en.wikipedia.org/wiki/Circuito_San_Juan_Villicum", nota: "El del Superbike, con las 17 curvas",
        nudos: [5601092580, 5601092581, 5601092587, 5601092592, 5601092601, 5601092611, 5601092616, 5601093323, 5601093329, 5601093330, 5601093334, 5601093338, 5601093346, 5601093351, 5601093366, 5601093370, 5601093377, 5601093379, 5601092570, 5601092575, 5601092577, 5601092580] },
      { id: "tc", nombre: "Turismo Carretera", largo: 4254, fuente: "https://www.racingcircuits.info/south-america/argentina/el-villicum.html", nota: "Con la recta que saltea la curva 13",
        nudos: [5601092580, 5601092581, 5601092587, 5601092592, 5601092601, 5601092611, 5601092616, 5601093323, 5601093329, 5601093330, 5601093334, 5601093338, 5601093346, 5601093351, 5601093367, 5601093377, 5601093379, 5601092570, 5601092575, 5601092577, 5601092580] },
    ],
    meta: "boxes",
    metaFuente: "Estimada: al medio de la calle de boxes",
    // La tribuna de boxes va arriba del edificio.
    boxes: { edificio: 909136891, alto: 7, tribuna: true },
    barandas: true,
    notas: [],
  },
];

const r1 = (v) => Math.round(v * 10) / 10,
  r2 = (v) => Math.round(v * 100) / 100;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function near(p, line) {
  let best = { d: Infinity };
  for (let k = 1; k < line.length; k++) {
    const [ax, az] = line[k - 1],
      ex = line[k][0] - ax,
      ez = line[k][1] - az,
      t = Math.max(0, Math.min(1, ((p[0] - ax) * ex + (p[1] - az) * ez) / (ex * ex + ez * ez || 1))),
      d = Math.hypot(p[0] - ax - ex * t, p[1] - az - ez * t);
    if (d < best.d) best = { d, k, t, side: Math.sign(ex * (p[1] - az) - ez * (p[0] - ax)) };
  }
  return best;
}
const inside = (p, ring) => {
  let odd = false;
  for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
    const [a, b] = ring[k],
      [c, d] = ring[l];
    if (b > p[1] !== d > p[1] && p[0] < a + ((c - a) * (p[1] - b)) / (d - b)) odd = !odd;
  }
  return odd;
};
const long = (l) => l.slice(1).reduce((s, p, k) => s + dist(p, l[k]), 0);

// Catmull-Rom centrípeta por los nudos de OSM, cada 1 m, y un promedio corto: las esquinas del dibujo no son de la pista.
function curve(pts, closed) {
  pts = pts.filter((p, k) => !k || dist(p, pts[k - 1]) > 0.3);
  if (closed && dist(pts[0], pts.at(-1)) < 0.3) pts.pop();
  const n = pts.length,
    at = (k) => (closed ? pts[(k + n) % n] : k < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : k >= n ? [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]] : pts[k]);
  const dense = [];
  for (let k = 0; k < (closed ? n : n - 1); k++) {
    const P = [at(k - 1), at(k), at(k + 1), at(k + 2)],
      t = [0];
    for (let i = 1; i < 4; i++) t.push(t[i - 1] + Math.sqrt(dist(P[i], P[i - 1])));
    const m = Math.max(1, Math.ceil(dist(P[1], P[2])));
    for (let i = 0; i < m; i++) {
      const u = t[1] + ((t[2] - t[1]) * i) / m,
        mix = (a, b, ta, tb) => [0, 1].map((c) => ((tb - u) * a[c] + (u - ta) * b[c]) / (tb - ta));
      const A1 = mix(P[0], P[1], t[0], t[1]), A2 = mix(P[1], P[2], t[1], t[2]), A3 = mix(P[2], P[3], t[2], t[3]);
      dense.push(mix(mix(A1, A2, t[0], t[2]), mix(A2, A3, t[1], t[3]), t[1], t[2]));
    }
  }
  if (!closed) dense.push(pts[n - 1]);
  const step = resample(dense, 1, closed),
    N = step.length,
    out = [];
  for (let k = 0; k < N; k++) {
    let x = 0, z = 0, w = 0;
    const reach = closed ? 9 : Math.min(9, k, N - 1 - k);
    for (let i = -reach; i <= reach; i++) {
      const g = Math.exp((-i * i) / 32),
        p = step[(k + i + N) % N];
      x += p[0] * g;
      z += p[1] * g;
      w += g;
    }
    out.push([x / w, z / w]);
  }
  return closed ? [...out, out[0]] : out;
}
function resample(line, h, closed) {
  const l = closed ? [...line, line[0]] : line,
    L = long(l),
    n = Math.max(1, Math.round(L / h)),
    out = [];
  let k = 1, run = 0;
  for (let i = 0; i < n + (closed ? 0 : 1); i++) {
    const s = (L * i) / n;
    while (k < l.length - 1 && run + dist(l[k], l[k - 1]) < s) run += dist(l[k], l[k - 1]), k++;
    const t = Math.min(1, (s - run) / (dist(l[k], l[k - 1]) || 1));
    out.push([l[k - 1][0] + (l[k][0] - l[k - 1][0]) * t, l[k - 1][1] + (l[k][1] - l[k - 1][1]) * t]);
  }
  return out;
}
// Douglas-Peucker con el ancho como tercera coordenada.
function thin(line, tol) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const todo = [[0, line.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop();
    let worst = 0, at = -1;
    const A = line[a], B = line[b], L = dist(A, B) || 1;
    for (let k = a + 1; k < b; k++) {
      const p = line[k],
        t = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / (L * L),
        e = L === 1 && dist(A, B) < 1e-6 ? dist(p, A) : Math.max(Math.abs((p[0] - A[0]) * (B[1] - A[1]) - (p[1] - A[1]) * (B[0] - A[0])) / L, Math.abs((p[2] ?? 0) - ((A[2] ?? 0) + ((B[2] ?? 0) - (A[2] ?? 0)) * t)) / 2);
      if (e > worst) (worst = e), (at = k);
    }
    if (at > 0 && (worst > tol || b - a > 120)) keep[at] = 1, todo.push([a, at], [at, b]);
  }
  return line.filter((_, k) => keep[k]);
}

for (const V of LUGARES.filter((v) => !process.argv[3] || v.id === process.argv[3])) {
  const [lat0, lon0] = V.origen,
    C = (EARTH * Math.cos((lat0 * Math.PI) / 180)) / 360,
    my = (lat) => (Math.asinh(Math.tan((lat * Math.PI) / 180)) * 180) / Math.PI,
    P = ({ lat, lon }) => [(lon - lon0) * C, (my(lat0) - my(lat)) * C];
  // Largo de verdad (elipsoide), para comparar con el oficial: en el Mercator del juego el norte-sur da ~0,3 % más.
  const phi = (lat0 * Math.PI) / 180,
    kz = (111132.95 - 559.82 * Math.cos(2 * phi)) / (EARTH / 360),
    kx = (111412.88 * Math.cos(phi) - 93.5 * Math.cos(3 * phi)) / C;
  // Grafo de las pistas.
  const pos = new Map(), links = new Map(), widthOf = new Map();
  for (const w of ways.values()) {
    if (Math.abs(w.geometry[0].lat - lat0) > 0.02 || /kart|cross/.test(w.tags.sport || "")) continue;
    w.nodes.forEach((n, k) => {
      pos.set(n, P(w.geometry[k]));
      if (k) for (const [a, b] of [[n, w.nodes[k - 1]], [w.nodes[k - 1], n]]) {
        if (!links.has(a)) links.set(a, []);
        links.get(a).push({ to: b, way: w.id, d: dist(P(w.geometry[k]), P(w.geometry[k - 1])) });
      }
    });
  }
  const pits = new Set(V.boxesVia.ways);
  const route = (a, b) => {
    const cost = new Map([[a, 0]]), from = new Map(), open = [a];
    while (open.length) {
      open.sort((p, q) => cost.get(q) - cost.get(p));
      const n = open.pop();
      if (n === b) break;
      for (const e of links.get(n) || []) {
        if (pits.has(e.way)) continue;
        const c = cost.get(n) + e.d;
        if (c < (cost.get(e.to) ?? Infinity)) cost.set(e.to, c), from.set(e.to, { n, way: e.way }), open.push(e.to);
      }
    }
    const out = [];
    for (let n = b; n !== a; n = from.get(n).n) out.unshift({ n, way: from.get(n).way });
    return out;
  };
  const node = (n) => (typeof n === "string" ? ways.get(+n.split(":")[0]).nodes[+n.split(":")[1]] : n);
  const pitLine = V.boxesVia.ways.flatMap((id) => ways.get(id).geometry.map(P));
  const estimado = ["Muros y gomas donde OpenStreetMap no los trae", "Pianos", "Parciales: a un tercio y dos tercios de la vuelta"];
  if (/^Estimad/.test(V.anchoFuente)) estimado.push("Ancho de la pista");
  if (/^Estimad/.test(V.metaFuente)) estimado.push("Línea de meta");
  const circuitos = [];
  for (const c of V.circuitos) {
    const steps = [];
    for (let k = 1; k < c.nudos.length; k++) steps.push(...route(node(c.nudos[k - 1]), node(c.nudos[k])));
    const raw = steps.map((s) => pos.get(s.n)),
      wide = steps.map((s) => V.anchos[s.way] ?? V.ancho);
    let real = 0;
    for (let k = 0; k < raw.length; k++) {
      const a = raw.at(k - 1), b = raw[k];
      real += Math.hypot((b[0] - a[0]) * kx, (b[1] - a[1]) * kz);
    }
    let axis = curve(raw, true);
    // El ancho del tramo de OSM más cercano, con pasajes de ~40 m.
    const closed = [...raw, raw[0]];
    let w = axis.map((p) => wide[near(p, closed).k % raw.length]);
    w.pop();
    const N = w.length;
    w = w.map((_, k) => { let s = 0; for (let i = -20; i <= 20; i++) s += w[(k + i + N) % N]; return s / 41; });
    axis = axis.slice(0, -1).map((p, k) => [p[0], p[1], w[k]]);
    // La vuelta arranca en la meta.
    let target;
    if (Array.isArray(V.meta)) target = P({ lat: V.meta[0], lon: V.meta[1] });
    else {
      // El medio de lo que la calle de boxes va a la par de la recta.
      const side = resample(pitLine, 5, false).filter((p) => { const q = near(p, [...axis, axis[0]]); return q.d < 45; });
      target = side[side.length >> 1];
    }
    const m = near(target, [...axis, axis[0]]).k - 1;
    axis = [...axis.slice(m), ...axis.slice(0, m)];
    axis.push(axis[0]);
    const L = long(axis);
    console.log(V.id, c.id, "OSM (elipsoide)", real.toFixed(0), "eje suavizado", L.toFixed(0), "oficial", c.largo, ((100 * (real - c.largo)) / c.largo).toFixed(2) + " %");
    circuitos.push({ id: c.id, nombre: c.nombre, nota: c.nota, largoOficial: c.largo, ...(c.otroLargo ? { otroLargo: c.otroLargo } : {}), fuenteLargo: c.fuente, largoOSM: Math.round(real), parciales: [r1(L / 3), r1((2 * L) / 3)], axis });
  }
  // Sentido: área con signo (z hacia el sur: positiva = horario visto de arriba).
  for (const c of circuitos) {
    let a = 0;
    for (let k = 1; k < c.axis.length; k++) a += c.axis[k - 1][0] * c.axis[k][1] - c.axis[k][0] * c.axis[k - 1][1];
    c.sentido = a > 0 ? "horario" : "antihorario";
    console.log("  sentido", c.sentido);
  }
  // Asfalto a dibujar: el primer circuito entero y, de lo demás, los trozos que no pisa otro.
  const pistas = [{ tipo: "pista", cerrada: true, eje: circuitos[0].axis }];
  const covered = (p) => pistas.some((q) => near(p, q.eje).d < 1.5);
  const add = (line, tipo, w) => {
    const off = line.map((p) => !covered(p));
    for (let k = 0; k < off.length; k++) {
      if (!off[k]) continue;
      let e = k;
      while (e + 1 < off.length && (off[e + 1] || off.slice(e + 1, e + 25).some(Boolean))) e++;
      const a = Math.max(0, k - 25), b = Math.min(line.length - 1, e + 25);
      if (e - k > 15) pistas.push({ tipo, cerrada: false, eje: line.slice(a, b + 1).map((p) => [p[0], p[1], p[2] ?? w]) });
      k = e;
    }
  };
  for (const c of circuitos.slice(1)) add(c.axis, "pista");
  for (const id of V.extra) add(curve(ways.get(id).geometry.map(P), false), "pista", V.anchos[id] ?? V.ancho);
  const lane = curve(pitLine, false).map((p) => [p[0], p[1], V.boxesVia.ancho]);
  pistas.push({ tipo: "boxes", cerrada: false, eje: lane });

  // Alrededores de OSM.
  const env = amb.elements.filter((e) => e.type === "way" && e.geometry && Math.abs(e.geometry[0].lat - lat0) < 0.03).map((e) => ({ id: e.id, t: e.tags || {}, g: e.geometry.map(P), nodes: e.nodes }));
  const lite = pistas.map((q) => ({ tipo: q.tipo, eje: thin(q.eje, 0.05) }));
  const asphalt = (p) => Math.min(...lite.map((q) => { const n = near(p, q.eje); return n.d - q.eje[n.k][2] / 2; }));
  // Rectángulo de un edificio: el lado más largo manda.
  const rect = (g) => {
    let best = 0, u;
    for (let k = 1; k < g.length; k++) { const d = dist(g[k], g[k - 1]); if (d > best) (best = d), (u = [(g[k][0] - g[k - 1][0]) / d, (g[k][1] - g[k - 1][1]) / d]); }
    const a = g.map((p) => p[0] * u[0] + p[1] * u[1]), b = g.map((p) => p[1] * u[0] - p[0] * u[1]),
      A = (Math.min(...a) + Math.max(...a)) / 2, B = (Math.min(...b) + Math.max(...b)) / 2;
    return { x: A * u[0] - B * u[1], z: A * u[1] + B * u[0], ux: u[0], uz: u[1], largo: Math.max(...a) - Math.min(...a), fondo: Math.max(...b) - Math.min(...b) };
  };
  // ux, uz: a lo largo; la pista queda del lado (−uz, ux)·mira.
  const face = (r) => {
    const n = [-r.uz, r.ux], h = r.fondo / 2 + 5;
    return asphalt([r.x + n[0] * h, r.z + n[1] * h]) < asphalt([r.x - n[0] * h, r.z - n[1] * h]) ? 1 : -1;
  };
  const pack = (r, more) => ({ x: r1(r.x), z: r1(r.z), ux: +r.ux.toFixed(4), uz: +r.uz.toFixed(4), largo: r1(r.largo), fondo: r1(r.fondo), mira: face(r), ...more });
  const tribunas = env.filter((e) => e.t.building === "grandstand" && e.id !== V.boxes.edificio && asphalt(e.g[0]) < 90).map((e) => pack(rect(e.g), e.t.name ? { nombre: e.t.name } : {}));
  let boxes;
  if (V.boxes.edificio) boxes = pack(rect(env.find((e) => e.id === V.boxes.edificio).g), { alto: V.boxes.alto, ...(V.boxes.tribuna ? { tribuna: true } : {}) });
  else {
    const m = circuitos[0].axis[0], q = near(m, lane), p = lane[q.k], o = lane[q.k - 1], d = dist(p, o),
      u = [(p[0] - o[0]) / d, (p[1] - o[1]) / d], s = -q.side || 1, E = V.boxes.estimado, off = V.boxesVia.ancho / 2 + 9 + E.fondo / 2;
    boxes = pack({ x: p[0] - u[1] * s * off, z: p[1] + u[0] * s * off, ux: u[0], uz: u[1], largo: E.largo, fondo: E.fondo }, { alto: E.alto });
    estimado.push("Edificio de boxes");
  }
  const muros = V.barandas ? env.filter((e) => e.t.barrier && long(e.g) > 3 && !e.t.leisure && !e.t.landuse && e.t.barrier !== "kerb").map((e) => ({ tipo: e.t.barrier === "tyres" || e.t.material === "tire" ? "gomas" : e.t.barrier === "guard_rail" ? "guardarrail" : "muro", linea: e.g })).filter((m) => m.linea.every((p) => asphalt(p) < 60) && !near(pitLine[0], m.linea).d < 1).map((m) => ({ tipo: m.tipo, linea: m.linea.map((p) => [r1(p[0]), r1(p[1])]) })) : [];
  const leca = env.filter((e) => ["shingle", "sand"].includes(e.t.natural) && asphalt(e.g[0]) < 40).map((e) => thin(e.g, 0.3).map((p) => [r1(p[0]), r1(p[1])]));
  if (leca.length) {
    const ds = leca.flat().map((p) => near(p, [...circuitos[0].axis]).d).sort((a, b) => a - b);
    console.log("  leca: distancia al eje, p5/p25/p50", ds[ds.length * 0.05 | 0].toFixed(1), ds[ds.length * 0.25 | 0].toFixed(1), ds[ds.length >> 1].toFixed(1));
  }
  if (muros.length) {
    const ds = muros.flatMap((m) => resample(m.linea, 5, false)).map((p) => asphalt(p)).sort((a, b) => a - b);
    console.log("  barandas:", muros.length, "al borde p2/p10/p50", ds[ds.length * 0.02 | 0].toFixed(1), ds[ds.length * 0.1 | 0].toFixed(1), ds[ds.length >> 1].toFixed(1));
  }
  // Acceso: por las calles de servicio desde una calle pública hasta la de boxes, sin cruzar la pista; el último tramo, estimado.
  const adj = new Map(), at = new Map(), pub = new Set();
  const track = lite.filter((q) => q.tipo === "pista");
  const onTrack = (p) => track.some((q) => { const n = near(p, q.eje); return n.d < q.eje[n.k][2] / 2 + 3; });
  for (const e of env) {
    const h = e.t.highway;
    if (/^(trunk|primary|secondary|tertiary|residential|unclassified|living_street)$/.test(h)) for (const n of e.nodes) pub.add(n);
    if (h !== "service" && h !== "track") continue;
    e.nodes.forEach((n, k) => {
      at.set(n, e.g[k]);
      if (!k || e.t.tunnel || resample([e.g[k - 1], e.g[k]], 3, false).some(onTrack)) return;
      for (const [a, b] of [[n, e.nodes[k - 1]], [e.nodes[k - 1], n]]) adj.has(a) ? adj.get(a).push(b) : adj.set(a, [b]);
    });
  }
  const cost = new Map(), from = new Map(), open = [];
  for (const n of at.keys()) if (pub.has(n)) cost.set(n, 0), open.push(n);
  let best = null;
  while (open.length) {
    open.sort((p, q) => cost.get(q) - cost.get(p));
    const n = open.pop(), goal = V.accesoPista ? track.map((t) => ({ ...near(at.get(n), t.eje), line: t.eje })).sort((a, b) => a.d - b.d)[0] : { ...near(at.get(n), lane), line: lane },
      A = goal.line[goal.k - 1], B = goal.line[goal.k], q = { d: goal.d, p: [A[0] + (B[0] - A[0]) * goal.t, A[1] + (B[1] - A[1]) * goal.t] },
      last = V.accesoPista ? [] : resample([at.get(n), q.p], 2, false);
    if ((!V.accesoPista || dist(at.get(n), P({ lat: V.accesoPista[0], lon: V.accesoPista[1] })) < 60) && !last.some(onTrack) && !last.some((p) => { const dx = p[0] - boxes.x, dz = p[1] - boxes.z; return Math.abs(dx * boxes.ux + dz * boxes.uz) < boxes.largo / 2 + 5 && Math.abs(dz * boxes.ux - dx * boxes.uz) < boxes.fondo / 2 + 5; })) {
      const total = cost.get(n) + 3 * q.d;
      if (!best || total < best.total) best = { total, n, q };
    }
    for (const m of adj.get(n) || []) {
      const c = cost.get(n) + dist(at.get(n), at.get(m));
      if (c < (cost.get(m) ?? Infinity)) cost.set(m, c), from.set(m, n), open.push(m);
    }
  }
  let acceso = [];
  if (best) {
    const chain = [best.q.p];
    for (let n = best.n; n !== undefined; n = from.get(n)) chain.push(at.get(n));
    acceso = chain.reverse();
    console.log("  acceso", long(acceso).toFixed(0), "m, último tramo estimado", best.q.d.toFixed(0), "m");
    if (best.q.d > 8) estimado.push("Último tramo del acceso a boxes (" + Math.round(best.q.d) + " m)");
    pistas.push({ tipo: "acceso", cerrada: false, eje: curve(acceso, false).map((p) => [p[0], p[1], 7]) });
  } else console.log("  SIN ACCESO");

  // Relieve del predio: el mismo DEM del juego, promediado, en una grilla de 25 m (autodromo-pista.js lo lee con una B-spline).
  const dem = new Map(), Z = 2 ** 14;
  const demAt = (i, j) => {
    const k = i + "-" + j;
    if (!dem.has(k)) {
      const f = path.join(DIR, "tiles/d" + k + ".f32");
      dem.set(k, fs.existsSync(f) ? conditionDem(new Float32Array(new Uint8Array(fs.readFileSync(f)).buffer), 512, demOptions(512)) : null);
    }
    return dem.get(k);
  };
  const u0 = ((lon0 + 180) / 360) * Z, v0 = ((1 - my(lat0) / 180) / 2) * Z, S = (C * 360) / Z;
  const raw = (x, z) => {
    const u = u0 + x / S, v = v0 + z / S, i = Math.floor(u), j = Math.floor(v), h = demAt(i >> 2, j >> 2);
    if (!h) throw Error("falta el DEM " + (i >> 2) + "-" + (j >> 2));
    return sampleDemAcross(h, 512, i, j, 0, 0, 1, u - i, v - j, (a, b) => demAt((i >> 2) + a, (j >> 2) + b));
  };
  const all = pistas.flatMap((q) => q.eje), G = 25, M = 175,
    x0 = Math.floor((Math.min(...all.map((p) => p[0])) - M) / G) * G, z0 = Math.floor((Math.min(...all.map((p) => p[1])) - M) / G) * G,
    nx = Math.ceil((Math.max(...all.map((p) => p[0])) + M - x0) / G) + 1, nz = Math.ceil((Math.max(...all.map((p) => p[1])) + M - z0) / G) + 1;
  const lines = pistas.map((q) => thin(q.eje, 0.5));
  const H = [], W = [];
  for (let b = 0; b < nz; b++) {
    let row = "";
    for (let a = 0; a < nx; a++) {
      const x = x0 + a * G, z = z0 + b * G, d = Math.min(...lines.map((l) => near([x, z], l).d)), t = Math.max(0, Math.min(1, (170 - d) / 85));
      row += Math.round(9 * t * t * (3 - 2 * t));
      let s = 0, w = 0;
      if (t > 0) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
        const g = Math.exp(-(i * i + j * j) / 11);
        s += g * raw(x + i * 12, z + j * 12);
        w += g;
      }
      H.push(t > 0 ? s / w : null);
    }
    W.push(row);
  }
  const base = Math.floor(Math.min(...H.filter((h) => h !== null)));
  const data = {
    id: V.id, nombre: V.nombre, lugar: V.lugar, provincia: V.provincia,
    fuente: "© colaboradores de OpenStreetMap (Overpass)", licencia: "ODbL 1.0", fecha: FECHA,
    ancho: { metros: V.ancho, fuente: V.anchoFuente }, metaFuente: V.metaFuente, notas: V.notas, estimado,
    origen: V.origen, ...(V.suelo ? { suelo: V.suelo } : {}),
    predio: V.predio ? thin(env.find((e) => e.id === V.predio).g, 2).map((p) => p.map(Math.round)) : null,
    circuitos: circuitos.map(({ axis, ...c }) => ({ ...c, eje: thin(axis, 0.05).map((p) => [r2(p[0]), r2(p[1])]) })),
    pistas: pistas.map((q) => ({ tipo: q.tipo, cerrada: q.cerrada, eje: thin(q.eje, 0.05).map((p) => p.map(r2)) })),
    boxes, tribunas, muros, leca,
    relieve: { x0, z0, paso: G, nx, nz, base, alturas: H.map((h) => (h === null ? 0 : Math.round((h - base) * 100))), peso: W },
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, V.id + ".json"), JSON.stringify(data) + "\n");
  console.log("  tribunas", tribunas.length, "pistas", pistas.map((q) => q.tipo + ":" + long(q.eje).toFixed(0)).join(" "), "alturas", (Math.min(...H.filter(Boolean))).toFixed(1), (Math.max(...H.filter(Boolean))).toFixed(1), fs.statSync(path.join(OUT, V.id + ".json")).size, "bytes");
}
