// Rally: tramos contrarreloj por caminos de ripio de verdad (public/rally/*.json) con un copiloto que canta las curvas.
// Sin nada del navegador ni de three (rally.test.js): la voz y lo que se ve están en rally-pantalla.js.
//
// Las notas salen de la forma del camino y del relieve (`paceNotes`); nadie las escribió a mano. Todo lo de a lo
// largo del tramo se mide en `s`, metros desde el primer punto del dato (la largada está unos 60 m después).

import { MUESTRA, enTrazo, guardarTrazo, leerTrazo } from "./autodromo.js";

const G = 9.81,
  STEP = 2, // m entre muestras de la curvatura
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  bearing = (a, b) => Math.atan2(b[0] - a[0], -(b[1] - a[1]));

// ---------- Notas ----------

// Hasta qué radio (m, el que se puede trazar usando el ancho del camino) llega cada número. A 0,5 g, que es lo que da el
// ripio, son 30, 39, 50, 64 y 83 km/h: el 1 es casi parado y el 6 casi a fondo.
export const GRADES = [14, 24, 40, 65, 110];
const FLAT = 300; // más abierto que esto no se canta
const gradeOf = (R) => 1 + GRADES.filter((r) => R >= r).length;
// Lo que se gana abriéndose 1,6 m de cada lado: mucho en una curva corta y casi nada en una horquilla.
const traced = (R, angle) => R + 1.6 / (1 - Math.cos(Math.min(Math.PI, Math.max(0.05, angle)) / 2));
export const cornerSpeed = (R) => Math.sqrt(0.45 * G * R);

const cumulative = (path) => {
  const c = [0];
  for (let i = 1; i < path.length; i++) c.push(c[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  return c;
};

// Vértices que hacen falta para no apartarse más de `eps` del trazado (Douglas-Peucker).
function corners(path, eps = 0.2) {
  const keep = new Set([0, path.length - 1]),
    todo = [[0, path.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(),
      dx = path[b][0] - path[a][0],
      dz = path[b][1] - path[a][1],
      L2 = dx * dx + dz * dz || 1e-9;
    let far = eps,
      at = -1;
    for (let i = a + 1; i < b; i++) {
      const t = clamp(((path[i][0] - path[a][0]) * dx + (path[i][1] - path[a][1]) * dz) / L2, 0, 1),
        d = Math.hypot(path[a][0] + dx * t - path[i][0], path[a][1] + dz * t - path[i][1]);
      if (d > far) [far, at] = [d, i];
    }
    if (at >= 0) {
      keep.add(at);
      todo.push([a, at], [at, b]);
    }
  }
  return [...keep].sort((a, b) => a - b);
}

function gaussian(v, sigma) {
  const r = Math.ceil((3 * sigma) / STEP),
    w = [];
  for (let k = -r; k <= r; k++) w.push(Math.exp(-0.5 * ((k * STEP) / sigma) ** 2));
  return v.map((_, i) => {
    let s = 0,
      t = 0;
    for (let k = -r; k <= r; k++) if (i + k >= 0 && i + k < v.length) (s += v[i + k] * w[k + r]), (t += w[k + r]);
    return s / t;
  });
}

/** Curvatura (1/m, + a la derecha) cada STEP metros. El giro de cada vértice se reparte en el arco que cabe ahí. */
function curvature(path, cum) {
  const ids = corners(path),
    k = new Array(Math.ceil(cum.at(-1) / STEP) + 1).fill(0);
  for (let j = 1; j < ids.length - 1; j++) {
    const [a, b, c] = [ids[j - 1], ids[j], ids[j + 1]],
      turn = wrap(bearing(path[b], path[c]) - bearing(path[a], path[b]));
    if (Math.abs(turn) < 1e-4) continue;
    // El arco tangente a los dos lados que no se aparta más de 2,5 m del vértice, y hasta la mitad de cada lado. Donde
    // la curva termina en una recta larga, no se mete en la recta.
    const before = cum[b] - cum[a],
      after = cum[c] - cum[b],
      fit = Math.min(2.5 / Math.tan(Math.min(Math.PI, Math.abs(turn)) / 4), 0.75 * Math.min(before, after)),
      s0 = cum[b] - Math.max(1, Math.min(before / 2, fit)),
      s1 = cum[b] + Math.max(1, Math.min(after / 2, fit));
    for (let i = Math.max(0, Math.floor(s0 / STEP)); i < k.length && i * STEP < s1; i++) {
      const over = Math.min(s1, (i + 1) * STEP) - Math.max(s0, i * STEP);
      if (over > 0) k[i] += ((turn / (s1 - s0)) * over) / STEP;
    }
  }
  return gaussian(k, 4);
}

// El tramo [a, a + 1] donde cae `s`.
const slot = (cum, s) => {
  let a = 0,
    b = cum.length - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (cum[m] <= s) a = m;
    else b = m;
  }
  return a;
};
const pick = (cum, v, s) => {
  const a = slot(cum, s),
    b = a + 1;
  const t = clamp((s - cum[a]) / (cum[b] - cum[a] || 1), 0, 1);
  return v[a] + (v[b] - v[a]) * t;
};

/**
 * Las notas de un camino. path: [[x, z], ...] en metros (z al sur, como el mundo); heights: alto de cada punto (o nada).
 * extra: { left, right: cuánto más alto está el terreno a 5 m del eje en cada punto; bridges: [[s0, s1], ...] }.
 * Cada nota: { kind: curva | horquilla | rasante | baden | puente, s, end, gap (m hasta la siguiente), link (va pegada
 * a la siguiente), v (m/s a los que conviene llegar) } y, si es curva, side (1 derecha, -1 izquierda), n (1 a 6),
 * r (radio más cerrado, m), angle (rad), long, closes / opens (a qué número termina), noCut, crest (rasante en la curva).
 */
export function paceNotes(path, heights = null, extra = {}) {
  if (!path || path.length < 3) return [];
  const cum = cumulative(path),
    total = cum.at(-1),
    k = curvature(path, cum),
    notes = [],
    MIN = 1 / 220;
  // Tramos que doblan siempre para el mismo lado; un respiro de menos de 14 m no los separa.
  const runs = [];
  for (let i = 0; i < k.length; i++) {
    if (Math.abs(k[i]) < MIN) continue;
    const side = Math.sign(k[i]),
      last = runs.at(-1);
    if (last && last.side === side && (i - last.b) * STEP <= 14) last.b = i;
    else runs.push({ side, a: i, b: i });
  }
  // El radio más cerrado entre dos muestras, promediado en 10 m; en las abiertas, en 30: ahí el dibujo del camino
  // tiene un punto cada tanto y el promedio corto ve los quiebres.
  const tight = (a, b, w = 2) => {
    let best = 1e-6;
    for (let i = a; i <= b; i++) {
      let s = 0;
      for (let j = -w; j <= w; j++) s += k[clamp(i + j, 0, k.length - 1)];
      best = Math.max(best, Math.abs(s) / (2 * w + 1));
    }
    return w === 2 && 1 / best > 60 && b - a > 20 ? tight(a, b, 7) : 1 / best;
  };
  for (const { side, a, b } of runs) {
    let angle = 0;
    // Con las puntas, donde el volante todavía se está moviendo.
    const more = (i) => Math.max(0, (k[i] || 0) * side);
    for (let i = a; i <= b; i++) angle += k[i] * STEP;
    for (let j = 1; j <= 6 && more(a - j); j++) angle += side * more(a - j) * STEP;
    for (let j = 1; j <= 6 && more(b + j); j++) angle += side * more(b + j) * STEP;
    angle = Math.abs(angle);
    const r = tight(a, b);
    // Un quiebre de menos de 10 grados, o de menos de 17 y abierto, se pasa derecho.
    if (angle < 0.17 || (angle < 0.3 && r > 60) || traced(r, angle) > FLAT) continue;
    const L = (b - a) * STEP,
      cut = Math.round((b - a) * 0.4),
      n = gradeOf(traced(r, angle)),
      r0 = tight(a, a + cut),
      r1 = tight(b - cut, b),
      n0 = gradeOf(traced(r0, angle)),
      n1 = gradeOf(traced(r1, angle)),
      note = { kind: angle > 2.3 && r < 20 ? "horquilla" : "curva", side, n, r, angle, s: a * STEP, end: b * STEP, v: cornerSpeed(traced(r, angle)) };
    if (L > 80 && angle > 0.9 && r > 14) note.long = true;
    if (note.kind === "curva" && L > 24) {
      if (n1 < n0 && n1 === n && r1 < 0.7 * r0) Object.assign(note, { n: n0, closes: n1 });
      else if (n0 < n1 && n0 === n && r0 < 0.7 * r1) note.opens = n1;
    }
    // No cortar: adentro hay una barranca, una piedra o una zanja de verdad.
    const inner = side > 0 ? extra.right : extra.left;
    if (inner && n < 6)
      for (let s = note.s; s <= note.end; s += 4) {
        const h = pick(cum, inner, s);
        if (h > 0.5 || h < -0.7) note.noCut = true;
      }
    notes.push(note);
  }
  if (heights) {
    const h = gaussian(k.map((_, i) => pick(cum, heights, Math.min(total, i * STEP))), 6),
      D = 20 / STEP,
      bend = k.map((_, i) => {
        if (i < D || i + D >= k.length) return 0;
        const g1 = (h[i] - h[i - D]) / 20,
          g2 = (h[i + D] - h[i]) / 20;
        // Rasante: de subir a bastante menos, y deja de verse lo que sigue. Badén: de bajar a subir.
        return g1 > 0.015 && g2 - g1 < -0.07 ? g2 - g1 : g1 < -0.015 && g2 > 0.015 && g2 - g1 > 0.09 ? g2 - g1 : 0;
      });
    for (let i = 0; i < bend.length; i++) {
      if (!bend[i]) continue;
      let top = i;
      while (i + 1 < bend.length && bend[i + 1] * bend[i] > 0) if (Math.abs(bend[++i]) > Math.abs(bend[top])) top = i;
      const s = top * STEP,
        crest = bend[top] < 0,
        inside = notes.find((n) => n.side && s >= n.s - 6 && s <= n.end);
      // En la curva, la rasante se canta con ella; el badén no cambia nada.
      if (inside) inside.crest ||= crest;
      else notes.push({ kind: crest ? "rasante" : "baden", s, end: s + 4, v: Math.sqrt((0.8 * G * 20) / Math.abs(bend[top])) });
    }
  }
  let bridge = null;
  for (const [a, b] of extra.bridges || []) {
    if (bridge && a - bridge.end < 60) bridge.end = b;
    else notes.push((bridge = { kind: "puente", s: a, end: b, v: 22 }));
  }
  notes.sort((a, b) => a.s - b.s);
  notes.forEach((n, i) => {
    const next = notes[i + 1];
    n.gap = next ? Math.max(0, next.s - n.end) : Math.max(0, total - n.end);
    n.link = !!next && n.gap < 40;
  });
  return notes;
}

const LADO = { 1: "derecha", "-1": "izquierda" },
  NOMBRE = { rasante: "rasante", baden: "badén", puente: "puente angosto" };
/** Cómo se dice una nota. brief: sólo lo que hace falta para no irse. */
export function phrase(n, brief = false) {
  if (NOMBRE[n.kind]) return NOMBRE[n.kind];
  const t = n.kind === "horquilla" ? `horquilla ${LADO[n.side]}` : `${LADO[n.side]} ${brief && n.closes ? n.closes : n.n}`;
  if (brief) return t;
  return t + (n.long ? " larga" : "") + (n.crest ? " en rasante" : "") + (n.closes ? ` se cierra a ${n.closes}` : n.opens ? " se abre" : "") + (n.noCut ? ", no cortar" : "");
}
/** Los metros como se cantan: de a 10 hasta 100 y de a 50 después. */
export const metres = (d) => (d < 100 ? Math.round(d / 10) * 10 : Math.round(d / 50) * 50);
// Lo que tarda en decirse (s), con la voz un poco apurada.
export const sayTime = (text) => 0.35 + 0.062 * text.length;

/** El dibujo de una nota: el `d` de un <path> en un cuadro de 100 × 100, entrando por abajo. */
export function glyph(n) {
  if (n.kind === "rasante") return "M8 72 Q50 8 92 72";
  if (n.kind === "baden") return "M8 32 Q50 96 92 32";
  if (n.kind === "puente") return "M36 92V8M64 92V8M36 50H64M36 28H64M36 72H64";
  const turn = n.kind === "horquilla" ? 180 : [0, 140, 110, 82, 56, 36, 20][n.closes || n.n],
    pts = [[0, 0], [0, -26]],
    N = 10,
    len = [0, 5, 5.5, 6, 6.5, 7, 7.5][n.kind === "horquilla" ? 1 : n.n];
  let [x, y] = pts[1];
  for (let i = 1; i <= N; i++) {
    const a = ((turn * Math.PI) / 180) * (n.closes ? (i / N) ** 1.8 : n.opens ? (i / N) ** 0.6 : i / N);
    pts.push([(x += Math.sin(a) * len * n.side), (y -= Math.cos(a) * len)]);
  }
  const a = (turn * Math.PI) / 180;
  pts.push([x + Math.sin(a) * 14 * n.side, y - Math.cos(a) * 14]);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)],
    k = Math.min(1.25, 80 / Math.max(x1 - x0, y1 - y0));
  return "M" + pts.map(([u, v]) => (50 + (u - (x0 + x1) / 2) * k).toFixed(1) + " " + (50 + (v - (y0 + y1) / 2) * k).toFixed(1)).join("L");
}

// ---------- Datos ----------

const merc = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
/** Un tramo de public/rally: los puntos vienen de a cinco (lat, lon ·1e6 y alto ·10 como diferencias; costados ·10). */
export function decode(d) {
  if (d.path) return d;
  const lat = [], lon = [], heights = [], left = [], right = [];
  let a = 0, b = 0, h = 0;
  for (let i = 0; i < d.pts.length; i += 5) {
    lat.push((a += d.pts[i]) / 1e6);
    lon.push((b += d.pts[i + 1]) / 1e6);
    heights.push((h += d.pts[i + 2]) / 10);
    left.push(d.pts[i + 3] / 10);
    right.push(d.pts[i + 4] / 10);
  }
  // La misma proyección del mundo (Mercator), con la escala de la largada.
  const R = 40075017 / (2 * Math.PI),
    c = Math.cos((lat[0] * Math.PI) / 180),
    path = lat.map((la, i) => [(((lon[i] - lon[0]) * Math.PI) / 180) * R * c, -(merc(la) - merc(lat[0])) * R * c]),
    cum = cumulative(path);
  const { pts, ...rest } = d;
  return { width: 6, ...rest, lat, lon, heights, left, right, path, cum, notes: paceNotes(path, heights, { left, right, bridges: d.bridges }) };
}

// ---------- El tramo ----------

export const COUNT = 6, // s de cuenta regresiva
  PENALTY = 10, // salida en falso, y volver al camino con R
  SPLITS = [0.25, 0.5, 0.75];
const BRAKE = 3.5, // m/s², lo que se frena en ripio sin apurarse
  LOST = 14; // m del eje: más lejos ya no se sigue el camino

/** A cuántos metros de la nota se empieza a cantar: lo que se tarda en decirla y entenderla, más la frenada. */
export const lead = (v, note, talk) => clamp(v * (1.4 + talk) + Math.max(0, v * v - note.v ** 2) / (2 * BRAKE), 30, 320);

export const clockOf = (t) => {
  // Redondeado una sola vez: 59,96 es 1:00,0 y no 0:60,0.
  const d = Math.round(Math.abs(t) * 10);
  return `${Math.floor(d / 600)}:${String(Math.floor(d / 10) % 60).padStart(2, "0")},${d % 10}`;
};
export const deltaOf = (d) => (d < 0 ? "−" : "+") + Math.abs(d).toFixed(1).replace(".", ",");

export class Rally {
  constructor({ stages = [], storage = null } = {}) {
    this.stages = stages.map(decode);
    this.storage = storage;
    this.key = null; // el origen del mundo con el que se calcularon los puntos
    this.phase = null; // null | "cerca" | "cuenta" | "tramo" | "fin"
    this.stage = null;
    this.clock = 0;
    this.lookAt = 0;
    this.held = true;
    try {
      this.best = JSON.parse(storage?.getItem("rally")) || {};
    } catch {
      this.best = {};
    }
  }
  /** Mientras se corre el camino está cerrado: ni tránsito ni policía. */
  get active() {
    return this.phase === "cuenta" || this.phase === "tramo";
  }
  bestOf(id, car) {
    const b = this.best?.[id]?.[car];
    return Number.isFinite(b?.t) && Array.isArray(b.splits) ? b : null;
  }

  // Los puntos en metros del mundo. `ll` es lineal en x (longitud) y en z (Mercator): alcanza con dos puntos.
  sync(world) {
    const [la, lo] = world.ll(0, 0),
      key = la + "," + lo;
    if (key === this.key) return;
    this.key = key;
    const [lb, lp] = world.ll(1000, 1000),
      kx = 1000 / (lp - lo),
      kz = 1000 / (merc(lb) - merc(la));
    for (const s of this.stages) s.xz = s.lat.map((a, i) => [(s.lon[i] - lo) * kx, (merc(a) - merc(la)) * kz]);
  }
  /** El punto del camino a `at` metros: { x, z, h }. */
  pointAt(stage, at) {
    const { cum, xz } = stage;
    const i = slot(cum, at) + 1,
      t = clamp((at - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), 0, 1),
      [a, b] = [xz[i - 1], xz[i]];
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, h: bearing(a, b) };
  }
  /** Lo más cercano del camino entre s0 y s1: { s, d, h }. */
  project(stage, x, z, s0 = 0, s1 = Infinity) {
    const { cum, xz } = stage;
    let best = { s: s0, d: Infinity, h: 0 };
    for (let i = slot(cum, s0) + 1; i < cum.length && cum[i - 1] <= s1; i++) {
      const [a, b] = [xz[i - 1], xz[i]],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1),
        d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
      if (d < best.d) best = { s: cum[i - 1] + (cum[i] - cum[i - 1]) * t, d, h: bearing(a, b) };
    }
    return best;
  }
  /** Dónde aparece el auto para largar: { lat, lon, h }. */
  startOf(id) {
    const s = this.stages.find((o) => o.id === id),
      at = s.start - 6,
      i = slot(s.cum, at);
    return { lat: pick(s.cum, s.lat, at), lon: pick(s.cum, s.lon, at), h: bearing(s.path[i], s.path[i + 1]), name: s.name };
  }
  /** Al lado de la largada elegida en el menú, con el mundo ya cargado: dónde poner el auto. */
  begin(id, world) {
    this.sync(world);
    this.cancel();
    this.stage = this.stages.find((s) => s.id === id) || null;
    if (!this.stage) return null;
    this.phase = "cerca";
    this.ready = false;
    this.held = true;
    return this.pointAt(this.stage, this.stage.start - 6);
  }
  cancel() {
    this.phase = this.stage = this.result = null;
  }
  /** ¿(x, z) cae en el camino cerrado? (city.js saca de ahí el tránsito) */
  closed(x, z) {
    if (!this.active || !this.stage?.xz) return false;
    return this.project(this.stage, x, z).d < 9;
  }
  /**
   * Volver al camino (R): { x, z, h } o null si no se está corriendo. En el tramo cuesta 10 s, lo que se tarda en
   * dar marcha atrás y acomodarse; el auto sale parado y con lo que tenga roto.
   */
  recover() {
    if (!this.active) return null;
    const { stage } = this;
    if (this.phase === "cuenta") {
      this.phase = "cerca";
      return this.pointAt(stage, stage.start - 6);
    }
    this.penalty += PENALTY;
    this.returns++;
    this.s = Math.max(stage.start, this.s - 8);
    this.lost = null;
    this.offT = this.wrongT = 0;
    this.warned = false;
    this.next = stage.notes.findIndex((n) => n.end > this.s);
    if (this.next < 0) this.next = stage.notes.length;
    this.busy = this.time;
    this.at = null;
    return this.pointAt(stage, this.s);
  }

  tick(dt, ctx) {
    if (!(dt > 0) || !ctx?.p || !ctx.world) return;
    const { p, world, keys = {} } = ctx;
    if (![p.x, p.z, p.vx, p.vz].every(Number.isFinite)) return;
    this.sync(world);
    this.clock += dt;
    const go = !!keys.KeyE && !this.held;
    this.held = !!keys.KeyE;
    this.car = (p.spec?.name || "auto") + (p.drift ? "*" : "");
    const speed = Math.hypot(p.vx, p.vz);
    if (this.phase === "tramo") this.race(dt, ctx, speed);
    else if (this.phase === "cuenta") this.countdown(dt, ctx, speed);
    else this.approach(dt, ctx, speed, go);
  }

  // Buscando una largada, o parado en ella esperando la E.
  approach(dt, { p, say, voice }, speed, go) {
    if (this.phase === "fin" && (this.showT -= dt) <= 0) this.cancel();
    if (this.clock >= this.lookAt || go) {
      this.lookAt = this.clock + 0.25;
      let near = null;
      for (const s of this.stages) {
        const q = this.project(s, p.x, p.z, 0, s.start + 25);
        if (q.d < 25 && (!near || q.d < near.q.d)) near = { s, q };
      }
      // Recién llegado, el resultado se deja ver aunque la largada esté cerca.
      if (near && !(this.phase === "fin" && speed > 0.5)) {
        const { s, q } = near;
        if (this.phase !== "cerca" || this.stage !== s) this.result = null;
        this.stage = s;
        this.phase = "cerca";
        this.back = q.s > s.start - 1;
        this.turned = Math.cos(p.h - q.h) < 0.75;
        this.ready = q.d < s.width / 2 + 1 && !this.back && q.s > s.start - 25 && speed < 0.6 && !this.turned;
      } else if (this.phase === "cerca") this.cancel();
    }
    if (!go || this.phase !== "cerca" || !this.ready) return;
    const { stage } = this;
    Object.assign(this, { phase: "cuenta", left: COUNT, said: COUNT, s: this.project(stage, p.x, p.z, 0, stage.start + 25).s, time: 0, trazo: null, penalty: 0, returns: 0, outs: 0, cuts: 0, jumped: false, splits: [], split: null, result: null, next: 0, busy: 0, brakeAt: -9, offT: 0, wrongT: 0, warned: false, lost: null, at: null, off: 0 });
    this.next = Math.max(0, stage.notes.findIndex((n) => n.end > stage.start));
    this.from = this.s;
    say?.(stage.name + " · camino cerrado", 2500);
    // La primera se canta antes de largar, salvo que haya una recta larga adelante.
    const chain = this.chain(0),
      far = chain.first ? chain.first.s - stage.start : 0;
    if (far > 250) voice?.(`Recta, ${metres(far)}`);
    else if (chain.text) {
      voice?.(chain.text);
      this.next += chain.count;
    }
  }

  countdown(dt, { p, say, voice }, speed) {
    const { stage } = this,
      q = this.project(stage, p.x, p.z, 0, stage.start + 60);
    if (q.d > 25 || q.s < stage.start - 45) {
      this.cancel();
      say?.("Largada cancelada", 2000);
      return;
    }
    this.s = q.s;
    // Moverse antes del cero: 10 s, y la cuenta sigue.
    if (!this.jumped && this.left > dt && (q.s > this.from + 0.5 || speed > 1)) {
      this.jumped = true;
      this.penalty += PENALTY;
      say?.(`Salida en falso · ${PENALTY} segundos`, 2500);
    }
    this.left -= dt;
    const n = Math.ceil(this.left - 1e-9);
    if (n > 0 && n < this.said && n <= 3) voice?.(String(n), { count: true });
    this.said = Math.min(this.said, n);
    if (this.left > 1e-9) return;
    this.phase = "tramo";
    this.time = Math.max(0, -this.left);
    this.busy = this.time + 0.4;
    this.far = this.s;
    voice?.("¡Ya!", { count: true, urgent: true });
  }

  // Las notas que se cantan juntas desde `next`: las que van pegadas, hasta tres.
  chain(v, brief = false) {
    const { notes } = this.stage,
      first = notes[this.next];
    if (!first) return { count: 0, text: "" };
    let text = phrase(first, brief),
      count = 1,
      last = first;
    while (count < 3 && last.link && !brief) {
      const n = notes[this.next + count],
        more = " y " + phrase(n);
      if (text.length + more.length > 64) break;
      text += more;
      last = n;
      count++;
    }
    // Cuánto hay hasta la que sigue, si da para acelerar.
    if (!brief && last.gap >= 60 && notes[this.next + count]) text += ", " + metres(last.gap);
    return { count, text, first };
  }

  race(dt, ctx, speed) {
    const { p, say, voice } = ctx,
      { stage } = this,
      was = this.s;
    this.graba(p, dt);
    this.time += dt;
    // Un salto que no es de manejar (viaje, otro reinicio): se terminó.
    if (this.at && Math.hypot(p.x - this.at[0], p.z - this.at[1]) > 30 + speed * dt * 2) return this.quit(say);
    this.at = [p.x, p.z];
    let q = this.project(stage, p.x, p.z, this.s - 25, this.s + 30 + speed * dt * 2);
    if (this.lost) {
      this.lost.run += speed * dt;
      const w = this.project(stage, p.x, p.z, this.lost.s - 60, this.lost.s + 700);
      q = w.d < stage.width / 2 + 1 ? w : { ...q, d: Math.max(q.d, LOST + 1) };
    }
    if (q.d <= LOST) {
      if (this.lost) {
        // Volvió más adelante de lo que anduvo: cortó camino.
        const gained = q.s - this.lost.s;
        if (gained > 40 + 1.3 * this.lost.run) {
          const cost = PENALTY + Math.ceil(gained / 15);
          this.penalty += cost;
          this.cuts++;
          say?.(`Cortaste camino · ${cost} segundos`, 3000);
        }
        this.lost = null;
      }
      this.s = q.s;
    } else if (!this.lost) this.lost = { s: this.s, run: 0 };
    this.off = q.d;
    if (this.lost && this.project(stage, p.x, p.z).d > 300) return this.quit(say);

    const out = q.d > stage.width / 2 + 1;
    this.offT = out ? this.offT + dt : 0;
    if (!out) this.warned = false;
    else if (!this.warned && this.offT > 0.7) {
      this.warned = true;
      this.outs++;
      this.speak(voice, "¡Afuera!", true);
    }
    const back = !this.lost && speed > 3 && (p.vx * Math.sin(q.h) - p.vz * Math.cos(q.h)) / speed < -0.5;
    this.wrongT = back ? this.wrongT + dt : 0;

    // Parciales y llegada, con el instante justo en que se cruzó la línea.
    const line = (at) => this.time - (this.s > was ? clamp((this.s - at) / (this.s - was), 0, 1) * dt : 0),
      run = stage.end - stage.start,
      best = this.bestOf(stage.id, this.car);
    while (this.splits.length < SPLITS.length && this.s >= stage.start + run * SPLITS[this.splits.length]) {
      const i = this.splits.length,
        t = line(stage.start + run * SPLITS[i]) + this.penalty;
      this.splits.push(t);
      this.split = { i: i + 1, t, delta: best ? t - best.splits[i] : null, until: this.time + 6 };
    }
    if (this.s >= stage.end && !this.lost) return this.finish(line(stage.end), best, ctx);
    if (!out && this.wrongT < 1) this.copilot(speed, voice);
  }

  /** Por dónde va, cada medio segundo, en metros del dato (el mundo cambia de origen según desde dónde se cargó). */
  graba(p, dt) {
    const T = (this.trazo ||= []),
      [x0, z0] = this.at || [p.x, p.z];
    while (T.length * MUESTRA <= this.time + dt && T.length < 4000) {
      const f = clamp((T.length * MUESTRA - this.time) / dt, 0, 1),
        o = this.stage.xz[0],
        k = this.escala;
      // El rumbo, sin saltos de una vuelta entera, que enTrazo lo recorrería girando.
      const h = T.length ? T.at(-1)[2] + wrap(p.h - T.at(-1)[2]) : p.h || 0;
      T.push([(x0 + (p.x - x0) * f - o[0]) * k, (z0 + (p.z - z0) * f - o[1]) * k, Number.isFinite(h) ? h : 0]);
    }
  }
  // Metros del dato por metro del mundo de ahora.
  get escala() {
    const { path, xz } = this.stage,
      largo = (q) => Math.hypot(q.at(-1)[0] - q[0][0], q.at(-1)[1] - q[0][1]);
    return largo(path) / (largo(xz) || 1);
  }
  /** El auto de tu mejor pasada con este mismo auto, en el mundo: { x, z, h } mientras se corre, o null. */
  get ghost() {
    if (this.phase !== "tramo" || !this.stage?.xz) return null;
    const m = this.bestOf(this.stage.id, this.car);
    if (typeof m?.trazo !== "string") return null; // las marcas de antes no lo tienen
    if (this.leido?.de !== m.trazo) this.leido = { de: m.trazo, puntos: leerTrazo(m.trazo) };
    const g = enTrazo(this.leido.puntos, this.time),
      o = this.stage.xz[0],
      k = this.escala;
    return g && [g.x, g.z, g.h].every(Number.isFinite) ? { x: o[0] + g.x / k, z: o[1] + g.z / k, h: g.h } : null;
  }

  speak(voice, text, urgent = false) {
    voice?.(text, { urgent });
    this.busy = this.time + sayTime(text);
  }
  copilot(v, voice) {
    const { notes } = this.stage;
    // La que ya pasó no se canta.
    while (notes[this.next] && notes[this.next].s < this.s + v * 0.25) this.next++;
    // Muy rápido para la que viene (cantada o no): de dónde está ahora habría que frenar más de lo que da el ripio.
    if (this.time - this.brakeAt > 4)
      for (let i = Math.max(0, this.next - 3); i < notes.length && notes[i].s < this.s + 90; i++) {
        const n = notes[i],
          d = n.s - this.s;
        if (!n.side || d < 4 || v < n.v * 1.25 || (v * v - (n.v * 1.15) ** 2) / (2 * d) < 5.5) continue;
        this.brakeAt = this.time;
        this.speak(voice, i >= this.next ? `¡Frená! ${phrase(n, true)}` : "¡Frená!", true);
        if (i >= this.next) this.next = i + 1;
        return;
      }
    if (this.time < this.busy) return;
    let c = this.chain(v);
    if (!c.count) return;
    const d = c.first.s - this.s;
    if (d > lead(v, c.first, sayTime(c.text))) return;
    // Atrasado (curvas muy seguidas): sólo lo indispensable.
    if (d < v * sayTime(c.text)) c = this.chain(v, true);
    this.speak(voice, c.text);
    this.next += c.count;
  }

  quit(say) {
    this.cancel();
    say?.("Tramo abandonado", 2500);
  }
  finish(t, best, { say, voice }) {
    const { stage, car, penalty, outs, returns, cuts } = this,
      total = t + penalty,
      record = !best || total < best.t;
    this.result = { t: total, clean: t, penalty, outs, returns, cuts, delta: best ? total - best.t : null, record, first: !best };
    if (record) {
      (this.best[stage.id] ||= {})[car] = { t: total, splits: this.splits.slice(), trazo: guardarTrazo(this.trazo || []) };
      try {
        this.storage?.setItem("rally", JSON.stringify(this.best));
      } catch {}
    }
    this.phase = "fin";
    this.showT = 14;
    voice?.("Llegada. Aflojá.", { urgent: true });
    say?.(`${stage.name} · ${clockOf(total)}${best ? " (" + deltaOf(total - best.t) + ")" : ""}`, 5000);
  }

  /** Lo que hay que mostrar, o null. */
  get hud() {
    const { stage, phase } = this;
    if (!stage || !phase) return null;
    const best = this.car ? this.bestOf(stage.id, this.car) : null,
      out = { phase, id: stage.id, name: stage.name, km: (stage.end - stage.start) / 1000, best: best?.t ?? null, notes: [] };
    if (phase === "cerca")
      return { ...out, ready: !!this.ready, hint: this.ready ? "E para largar" : this.back ? "Poné el auto antes de la línea" : this.turned ? "Poné el auto mirando al tramo" : "Frená antes de la línea" };
    if (phase === "fin") return { ...out, result: this.result };
    const s = phase === "cuenta" ? stage.start : this.s;
    for (const n of stage.notes) {
      if (n.end <= s) continue;
      out.notes.push({ kind: n.kind, side: n.side || 0, n: n.closes ? n.closes : n.n || 0, d: Math.max(0, n.s - s), text: phrase(n), glyph: glyph(n), long: !!n.long, closes: !!n.closes, opens: !!n.opens, noCut: !!n.noCut });
      if (out.notes.length === 3) break;
    }
    if (phase === "cuenta") return { ...out, count: Math.max(1, Math.ceil(this.left)), penalty: this.penalty };
    return {
      ...out,
      time: this.time,
      penalty: this.penalty,
      done: clamp((this.s - stage.start) / (stage.end - stage.start), 0, 1),
      split: this.split && this.time < this.split.until ? { i: this.split.i, t: this.split.t, delta: this.split.delta } : null,
      hint: this.lost || this.offT > 2.5 ? `R para volver al camino (+${PENALTY} s)` : this.wrongT > 1.5 ? "Vas al revés" : "",
    };
  }
}
