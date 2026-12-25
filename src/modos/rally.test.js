// Rally (rally.js): las notas del copiloto, cuándo se cantan, y un tramo entero manejado con la física del auto propio.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Rally, paceNotes, decode, phrase, glyph, lead, sayTime, clockOf, metres, PENALTY } from "./rally.js";
import { vehicle, specFor } from "../fisica/physics.js";
import { drive, place } from "../fisica/rigid.js";
import { SURFACES, puddle } from "../fisica/surface.js";
import { tuned, PRESETS } from "../taller/tune.js";

const read = (f) => JSON.parse(readFileSync(new URL("../../public/rally/" + f, import.meta.url), "utf8")),
  IDS = read("indice.json"),
  STAGES = IDS.map((id) => decode(read(id + ".json"))),
  deg = Math.PI / 180;

// Un camino con tramos [largo, radio con signo (+ derecha) o 0 si es recto], con un punto cada `step` metros.
function road(parts, step = 8) {
  let x = 0, z = 0, h = 0;
  const out = [[0, 0]];
  for (const [L, R] of parts) {
    const n = Math.max(1, Math.round(L / step)), d = L / n;
    for (let i = 0; i < n; i++) {
      const turn = R ? d / R : 0, chord = R ? 2 * R * Math.sin(turn / 2) : d;
      h += turn / 2;
      out.push([(x += Math.sin(h) * chord), (z -= Math.cos(h) * chord)]);
      h += turn / 2;
    }
  }
  return out;
}
// El mundo de juguete: la misma proyección de world.js con el origen en (lat, lon).
function world(lat, lon, height = () => 0) {
  const N = 16384, S = (40075017 * Math.cos(lat * deg)) / N,
    X = ((lon + 180) * N) / 360, Z = ((1 - Math.asinh(Math.tan(lat * deg)) / Math.PI) * N) / 2;
  return { height, ll: (x, z) => [Math.atan(Math.sinh(Math.PI * (1 - (2 * (Z + z / S)) / N))) / deg, ((X + x / S) * 360) / N - 180] };
}
const memory = () => ({ m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = v; } });

test("curvas conocidas: lado, radio y número", () => {
  for (const [R, n] of [[15, 2], [30, 3], [50, 4], [90, 5], [180, 6]])
    for (const side of [1, -1]) {
      const [c, ...rest] = paceNotes(road([[150, 0], [R * 1.4, R * side], [150, 0]], Math.min(8, R / 4)));
      assert.equal(rest.length, 0, `R ${R}: ${rest.length + 1} notas`);
      assert.equal(c.side, side);
      assert.ok(Math.abs(c.r / R - 1) < 0.12, `R ${R}: ${c.r.toFixed(1)}`);
      assert.ok(Math.abs(c.angle - 1.4) < 0.1, `ángulo ${c.angle}`);
      assert.equal(c.n, n, `R ${R} → ${c.n}`);
      assert.ok(Math.abs(c.s - 150) < 14 && Math.abs(c.end - 150 - R * 1.4) < 14, `de ${c.s} a ${c.end}`);
    }
});
test("horquilla, se cierra, se abre, larga, y dos pegadas", () => {
  const one = (parts) => paceNotes(road(parts, 4));
  const [u] = one([[100, 0], [Math.PI * 11, -11], [100, 0]]);
  assert.equal(phrase(u), "horquilla izquierda");
  const [c] = one([[100, 0], [60, 90], [40, 26], [100, 0]]);
  assert.ok(c.closes < c.n && c.side === 1, phrase(c));
  const [o] = one([[100, 0], [30, 22], [70, 90], [100, 0]]);
  assert.ok(o.opens > o.n, phrase(o));
  const [l] = one([[100, 0], [130, -60], [100, 0]]);
  assert.match(phrase(l), /^izquierda 4 larga/);
  const two = one([[200, 0], [60, 55], [20, 0], [40, -30], [200, 0]]);
  assert.deepEqual(two.map((n) => n.side), [1, -1]);
  assert.ok(two[0].link && !two[1].link && two[0].gap < 40);
});
test("una recta con el ruido del dato no canta nada; puntos muy separados no inventan curvas", () => {
  const line = road([[1500, 0]], 11).map(([x, z], i) => [x + 0.12 * Math.sin(i * 7.7), z]);
  assert.equal(paceNotes(line).length, 0);
  // Una curva abierta de 300 m de radio dibujada con un punto cada 60 m no es una seguidilla de quiebres.
  for (const n of paceNotes(road([[200, 0], [240, 200], [200, 0]], 60))) assert.ok(n.n >= 5, phrase(n));
  assert.deepEqual(paceNotes([]), []);
  assert.deepEqual(paceNotes([[0, 0], [1, 1]]), []);
});
test("rasante, badén, puente y no cortar", () => {
  const p = road([[600, 0]], 10),
    s = p.map((_, i) => i * 10),
    crest = paceNotes(p, s.map((x) => -0.09 * Math.abs(x - 300)));
  assert.deepEqual(crest.map((n) => n.kind), ["rasante"]);
  assert.ok(Math.abs(crest[0].s - 300) < 8, "en " + crest[0].s);
  assert.deepEqual(paceNotes(p, s.map((x) => 0.09 * Math.abs(x - 300))).map((n) => n.kind), ["baden"]);
  assert.equal(paceNotes(p, s.map((x) => 0.12 * x)).length, 0, "una subida pareja no es nada");
  assert.deepEqual(paceNotes(p, null, { bridges: [[100, 110], [130, 140], [400, 420]] }).map((n) => [n.kind, n.s, n.end]), [["puente", 100, 140], ["puente", 400, 420]]);
  const q = road([[100, 0], [50, 30], [100, 0]], 5),
    drop = q.map(() => -1.5), none = q.map(() => 0);
  assert.match(phrase(paceNotes(q, null, { right: drop, left: none })[0]), /no cortar$/);
  assert.doesNotMatch(phrase(paceNotes(q, null, { right: none, left: drop })[0]), /cortar/);
});
test("los dibujos entran en el cuadro y doblan para su lado", () => {
  for (const s of STAGES)
    for (const n of s.notes) {
      const v = glyph(n).match(/-?[\d.]+/g).map(Number);
      assert.ok(v.length > 3 && v.every((x) => x >= 0 && x <= 100), phrase(n) + " " + glyph(n));
      if (n.kind === "curva") {
        const pts = glyph(n).slice(1).split("L").map((t) => t.split(" ").map(Number));
        assert.ok((pts.at(-1)[0] - pts[0][0]) * n.side > 0, phrase(n));
      }
    }
  assert.equal(clockOf(245.36), "4:05,4");
  assert.equal(clockOf(59.96), "1:00,0");
  assert.equal(metres(84), 80);
  assert.equal(metres(330), 350);
});

test("los tramos: largo, continuos, con crédito, y con curvas para los dos lados", () => {
  assert.ok(STAGES.length >= 4 && STAGES.length <= 6);
  for (const s of STAGES) {
    const run = s.end - s.start;
    assert.ok(run >= 4000 && run <= 12000, `${s.id}: ${run} m`);
    assert.ok(s.cum.at(-1) > s.end + 100, "falta lugar para frenar");
    for (let i = 1; i < s.cum.length; i++) assert.ok(s.cum[i] - s.cum[i - 1] < 13, `${s.id}: hueco en ${s.cum[i]}`);
    for (let i = 1; i < s.heights.length; i++) assert.ok(Math.abs(s.heights[i] - s.heights[i - 1]) < 0.25 * (s.cum[i] - s.cum[i - 1]) + 0.4, `${s.id}: escalón en ${s.cum[i]}`);
    assert.ok(s.lat.every((v) => v > -32.4 && v < -30.6) && s.lon.every((v) => v > -65.1 && v < -64.2));
    assert.match(s.source.roads, /OpenStreetMap.*ODbL/);
    assert.match(s.source.date, /^20\d\d-/);
    assert.ok(s.source.ways.length && s.note && s.zone);
    const turns = s.notes.filter((n) => n.side);
    assert.ok(turns.some((n) => n.side > 0) && turns.some((n) => n.side < 0));
    for (const n of s.notes) assert.ok(Number.isFinite(n.s + n.end + n.v + n.gap) && n.end >= n.s, phrase(n));
  }
});

// Un punto que va por el eje a velocidad fija, sin física: para la largada, la voz y las salidas.
function ghost(rally, id, w, extra = {}) {
  const at = rally.begin(id, w),
    p = { ...at, vx: 0, vz: 0, spec: { name: "gol" }, ...extra },
    said = [], notices = [],
    ctx = { p, world: w, keys: {}, say: (t) => notices.push(t), voice: (t, o) => said.push({ t, o, s: rally.s, time: rally.time, phase: rally.phase }) },
    H = 1 / 60;
  const tick = (n = 1) => { for (let i = 0; i < n; i++) rally.tick(H, ctx); };
  const go = () => { tick(20); ctx.keys = { KeyE: true }; tick(); ctx.keys = {}; };
  let pos = rally.stage.start - 6;
  const move = (v, metros) => {
    for (let d = 0; d < metros; d += v * H) {
      if (!rally.stage) return;
      const q = rally.pointAt(rally.stage, (pos += v * H));
      Object.assign(p, q, { vx: Math.sin(q.h) * v, vz: -Math.cos(q.h) * v });
      tick();
    }
  };
  return { p, ctx, said, notices, tick, go, move, get pos() { return pos; }, set pos(v) { pos = v; } };
}
const start = (id, storage = memory()) => {
  const s = STAGES.find((o) => o.id === id),
    rally = new Rally({ stages: STAGES, storage });
  return { rally, s, storage, w: world(s.lat[0] - 0.01, s.lon[0] + 0.02) };
};

test("cada nota se canta entera antes de la curva y con lugar para frenar, de 40 a 130 km/h", () => {
  for (const v of [40, 70, 100, 130].map((x) => x / 3.6))
    for (const n of [{ v: 7 }, { v: 12 }, { v: 25 }]) {
      const talk = sayTime("izquierda 3 se cierra a 2, no cortar"),
        left = lead(v, n, talk) - v * talk;
      assert.ok(left >= Math.max(0, v * v - n.v ** 2) / 7 - 1e-9 && left > 0, `${v}: quedan ${left}`);
    }
  // De punta a punta en el tramo más rápido y en el más trabado. El que va por el eje sin frenar es el peor caso.
  for (const [id, speeds] of [["amboy", [12, 20, 30]], ["copina", [9, 13]]])
    for (const v of speeds) {
      const { rally, s, w } = start(id), g = ghost(rally, id, w);
      g.go();
      const first = g.said[0].t;
      const n1 = s.notes.find((n) => n.end > s.start);
      assert.equal(first.startsWith(phrase(n1)), n1.s - s.start <= 250, first);
      g.tick(60 * 6 + 5);
      assert.equal(rally.phase, "tramo");
      // Qué nota llevaba cantada al llegar a cada una.
      const heard = new Map();
      const { voice } = g.ctx;
      const seen = [];
      g.ctx.voice = (t, o) => { voice(t, o); seen.push({ s: rally.s, t, before: rally.next }); };
      for (let i = 0; i < rally.next; i++) heard.set(i, s.start);
      let last = rally.next;
      const mark = () => { for (; last < rally.next; last++) heard.set(last, rally.s); };
      while (rally.phase === "tramo") { g.move(v, v / 60); mark(); }
      assert.equal(rally.phase, "fin");
      const turns = s.notes.map((n, i) => ({ n, i })).filter(({ n }) => n.side && n.s > s.start + v * 4 && n.s < s.end);
      const late = turns.filter(({ n, i }) => heard.get(i) === undefined || heard.get(i) > n.s - v * 0.24);
      assert.ok(late.length <= turns.length * 0.02, `${id} a ${v} m/s: ${late.map(({ n, i }) => phrase(n) + " en " + n.s + " cantada en " + heard.get(i))}`);
      for (const { t } of seen) assert.ok(t.length <= 80, t);
    }
});
test("muy rápido para lo que viene: ¡Frená!; despacio, no", () => {
  const { rally, w } = start("copina"), g = ghost(rally, "copina", w);
  g.go();
  g.tick(365);
  g.move(8, 700);
  assert.ok(!g.said.some((x) => /Frená/.test(x.t)));
  g.move(30, 400);
  assert.ok(g.said.some((x) => /¡Frená!/.test(x.t) && x.o.urgent));
});
test("largada: sólo parado, derecho y antes de la línea; en falso, 10 s", () => {
  const { rally, s, w } = start("pungo");
  let g = ghost(rally, "pungo", w);
  g.tick(20);
  assert.equal(rally.hud.phase, "cerca");
  assert.ok(rally.hud.ready);
  g.p.h += Math.PI;
  g.tick(20);
  assert.ok(!rally.hud.ready && /mirando/.test(rally.hud.hint));
  g.go();
  assert.equal(rally.phase, "cerca");
  g.p.h -= Math.PI;
  Object.assign(g.p, rally.pointAt(s, s.start + 4));
  g.tick(20);
  assert.ok(!rally.hud.ready && /antes de la línea/.test(rally.hud.hint));
  // Bien largada: sin penalización y el reloj en cero hasta el ¡Ya!
  g = ghost(rally, "pungo", w);
  g.go();
  assert.equal(rally.hud.count, 6);
  g.tick(60 * 5);
  assert.deepEqual(g.said.slice(1).map((x) => x.t), ["3", "2", "1"]);
  assert.equal(rally.time, 0);
  g.tick(61);
  assert.equal(rally.phase, "tramo");
  assert.ok(rally.time < 0.05 && rally.penalty === 0);
  assert.equal(g.said.at(-1).t, "¡Ya!");
  // En falso: una sola vez.
  g = ghost(rally, "pungo", w);
  g.go();
  g.tick(100);
  g.move(4, 5);
  assert.equal(rally.penalty, PENALTY);
  assert.ok(g.notices.some((t) => /falso/.test(t)));
  // Irse durante la cuenta la cancela.
  g = ghost(rally, "pungo", w);
  g.go();
  Object.assign(g.p, { x: g.p.x + 60, z: g.p.z + 60 });
  g.tick(3);
  assert.equal(rally.phase, null);
});
test("en pausa (dt 0) no cambia nada; con un auto roto (NaN), tampoco", () => {
  const { rally, w } = start("giulio"), g = ghost(rally, "giulio", w);
  g.go();
  g.tick(400);
  g.move(15, 500);
  const photo = () => JSON.stringify([rally.hud, rally.time, rally.s, rally.next, rally.clock, rally.busy, rally.penalty]),
    was = photo(), n = g.said.length;
  for (let i = 0; i < 500; i++) rally.tick(0, { ...g.ctx, keys: { KeyE: true, KeyR: true } });
  rally.tick(NaN, g.ctx);
  rally.tick(0.016, { ...g.ctx, p: { ...g.p, x: NaN } });
  rally.tick(0.016, { ...g.ctx, p: null });
  assert.equal(photo(), was);
  assert.equal(g.said.length, n);
  assert.doesNotMatch(was, /null,null|NaN/);
  // Y sin tramo elegido no hay nada que mostrar.
  const idle = new Rally({ stages: [] });
  idle.tick(0.016, g.ctx);
  assert.equal(idle.hud, null);
});
test("salirse, volver con R, y cortar camino", () => {
  const { rally, s, w } = start("giulio"), g = ghost(rally, "giulio", w);
  g.go();
  g.tick(365);
  assert.ok(rally.closed(g.p.x, g.p.z) && !rally.closed(g.p.x + 500, g.p.z + 500));
  g.move(12, 400);
  const q = rally.pointAt(s, g.pos), side = (d) => { g.p.x = q.x + Math.cos(q.h) * d; g.p.z = q.z + Math.sin(q.h) * d; };
  Object.assign(g.p, { vx: 0, vz: 0 });
  side(8);
  g.tick(240);
  assert.equal(rally.outs, 1);
  assert.match(rally.hud.hint, /R para volver/);
  assert.equal(g.said.filter((x) => x.t === "¡Afuera!").length, 1);
  assert.equal(rally.penalty, 0, "salirse no penaliza: se pierde el tiempo que se pierde");
  const t = rally.time, back = rally.recover();
  assert.ok(Math.hypot(back.x - q.x, back.z - q.z) < 10 && rally.penalty === PENALTY && rally.time === t);
  Object.assign(g.p, back);
  g.tick(5);
  assert.equal(rally.phase, "tramo");
  assert.equal(rally.hud.hint, "");
  // Cortar de una rama a otra 300 m más adelante, por el campo.
  g.pos = rally.s;
  const from = rally.s, a = rally.pointAt(s, from), b = rally.pointAt(s, from + 300), D = Math.hypot(b.x - a.x, b.z - a.z), was = rally.penalty;
  for (let k = 0; k <= D; k += 0.25) {
    // Por arriba del trazado, lejos del eje, y entrando otra vez al final.
    const out = Math.min(30, k, D - k), nx = -(b.z - a.z) / D, nz = (b.x - a.x) / D;
    Object.assign(g.p, { x: a.x + ((b.x - a.x) * k) / D + nx * out, z: a.z + ((b.z - a.z) * k) / D + nz * out, vx: (15 * (b.x - a.x)) / D, vz: (15 * (b.z - a.z)) / D });
    g.tick();
  }
  g.tick(3);
  if (300 > 45 + 1.3 * D) assert.ok(rally.penalty > was, "cortó gratis");
  // Irse lejos de golpe (viajar por el mapa) abandona.
  Object.assign(g.p, { x: g.p.x + 5000 });
  g.tick(2);
  assert.equal(rally.phase, null);
  assert.equal(rally.recover(), null);
});
test("cortar una horquilla penaliza; ir por el camino, nunca", () => {
  const { rally, s, w } = start("copina"), h = s.notes.find((n) => n.kind === "horquilla" && n.s > s.start + 200);
  let g = ghost(rally, "copina", w);
  g.go();
  g.tick(365);
  g.move(10, h.s - 60 - g.pos);
  const a = rally.pointAt(s, h.s - 60), b = rally.pointAt(s, h.end + 60), D = Math.hypot(b.x - a.x, b.z - a.z);
  for (let k = 0; k <= D; k += 10 / 60) {
    Object.assign(g.p, { x: a.x + ((b.x - a.x) * k) / D, z: a.z + ((b.z - a.z) * k) / D, vx: (10 * (b.x - a.x)) / D, vz: (10 * (b.z - a.z)) / D });
    g.tick();
  }
  g.tick(3);
  assert.equal(rally.cuts, 1, `rama a rama ${D.toFixed(0)} m, por el camino ${(h.end - h.s + 120).toFixed(0)}`);
  assert.ok(rally.penalty >= PENALTY);
});
test("llegar manejando a una largada, y que el mundo cambie de origen", () => {
  const { rally, s } = start("capilla"), w = world(s.lat[0] + 0.02, s.lon[0] - 0.01);
  rally.sync(w);
  const p = { ...rally.pointAt(s, s.start - 8), vx: 0, vz: 0, spec: { name: "uno" } },
    ctx = { p, world: w, keys: {} };
  Object.assign(p, { x: p.x + 400 });
  for (let i = 0; i < 40; i++) rally.tick(1 / 60, ctx);
  assert.equal(rally.hud, null);
  Object.assign(p, rally.pointAt(s, s.start - 8));
  for (let i = 0; i < 40; i++) rally.tick(1 / 60, ctx);
  assert.equal(rally.hud.id, "capilla");
  assert.ok(rally.hud.ready);
  // El mismo punto de la Tierra visto desde otro origen.
  const w2 = world(s.lat[0] - 0.03, s.lon[0] + 0.015);
  rally.sync(w2);
  const q = rally.pointAt(s, s.start), [la, lo] = w2.ll(q.x, q.z), at = rally.startOf("capilla");
  assert.ok(Math.abs(la - at.lat) < 1e-4 && Math.abs(lo - at.lon) < 1e-4);
  assert.ok(Math.abs(q.h - at.h) < 0.35);
});
test("el fantasma: tu mejor pasada, por donde fue y aunque el mundo tenga otro origen; una marca de antes no lo tiene", () => {
  const { rally, s, storage, w } = start("pintos"),
    pasa = (r, mundo, v, mira) => {
      const g = ghost(r, "pintos", mundo);
      g.go();
      g.tick(365);
      while (r.phase === "tramo") g.move(v, v / 60), mira?.(r, g);
      return r.result;
    };
  let vio = 0;
  pasa(rally, w, 15, (r) => (vio += r.ghost ? 1 : 0));
  assert.equal(vio, 0, "la primera, sin fantasma");
  const marca = JSON.parse(storage.getItem("rally")).pintos.gol;
  assert.ok(marca.trazo.length < 20000, `${marca.trazo.length} letras`);
  // Otro día, desde otro origen y más despacio: el fantasma va por el camino, cada vez más adelante.
  const w2 = world(s.lat[0] - 0.02, s.lon[0] + 0.02),
    otro = new Rally({ stages: STAGES, storage });
  let lejos = 0, ventaja = 0;
  pasa(otro, w2, 12, (r) => {
    const f = r.ghost;
    if (!f) return;
    const q = r.project(r.stage, f.x, f.z);
    lejos = Math.max(lejos, q.d);
    ventaja = q.s - r.s;
  });
  assert.ok(lejos < 1.5, `a ${lejos.toFixed(2)} m del camino`);
  assert.ok(ventaja > 100, `le sacó ${ventaja.toFixed(0)} m`);
  delete marca.trazo;
  const viejo = new Rally({ stages: STAGES, storage: { getItem: () => JSON.stringify({ pintos: { gol: marca } }), setItem() {} } });
  vio = 0;
  pasa(viejo, w, 12, (r) => (vio += r.ghost ? 1 : 0));
  assert.equal(vio, 0);
});
test("la mejor marca, por tramo y por auto, y lo guardado roto", () => {
  const { rally, s, storage, w } = start("pintos"),
    lap = (r, v, extra) => { const g = ghost(r, "pintos", w, extra); g.go(); g.tick(365); while (r.phase === "tramo") g.move(v, v / 60); return r.result; };
  const one = lap(rally, 15);
  assert.ok(one.first && one.record && one.penalty === 0);
  assert.ok(Math.abs(one.t - (s.end - s.start + 6) / 15) < 0.15, "tiempo " + one.t);
  const slow = lap(rally, 12);
  assert.ok(!slow.record && slow.delta > 60);
  const other = new Rally({ stages: STAGES, storage });
  assert.ok(Math.abs(other.bestOf("pintos", "gol").t - one.t) < 1e-9);
  assert.equal(other.bestOf("pintos", "gol").splits.length, 3);
  assert.equal(other.bestOf("pintos", "uno"), null);
  assert.ok(lap(other, 12, { spec: { name: "uno" } }).first);
  for (const bad of ["{", "null", '{"pintos":{"gol":{"t":"x"}}}', "[]"]) {
    const r = new Rally({ stages: STAGES, storage: { getItem: () => bad, setItem() { throw Error("lleno"); } } });
    assert.ok(lap(r, 15).first);
  }
});

// ---------- El tramo entero con la física de verdad ----------
// Un conductor: mira adelante, frena según las notas y corrige con el volante. El piso, ripio con el alto del dato.
function race(id, model, tune, seconds = 1500) {
  const { rally, s, w } = start(id),
    said = [], at = rally.begin(id, w),
    spec = tuned(model, tune),
    p = Object.assign(vehicle(at.x, at.z, at.h, false, spec));
  let here = s.start - 6;
  const ground = (x, z) => {
    const q = rally.project(s, x, z, here - 30, here + 30);
    let a = 1;
    while (s.cum[a] < q.s) a++;
    const t = (q.s - s.cum[a - 1]) / (s.cum[a] - s.cum[a - 1]);
    return s.heights[a - 1] + (s.heights[a] - s.heights[a - 1]) * t;
  };
  w.height = ground;
  place(p, ground, spec);
  const keys = {},
    piso = { s: new Array(4).fill(SURFACES.ripio), wet: 0, puddle },
    H = 1 / 120,
    ctx = { p, world: w, keys, say() {}, voice: (t) => said.push([rally.s, t]) };
  let top = 0, maxOff = 0, stuck = 0, worst = 0;
  for (let i = 0; i < seconds * 120 && rally.phase !== "fin"; i++) {
    const v = Math.hypot(p.vx, p.vz);
    if (i === 60) keys.KeyE = true;
    if (i % 2 === 0) {
      const q = rally.project(s, p.x, p.z, here - 20, here + 30);
      here = q.s;
      if (rally.phase === "tramo") {
        keys.KeyE = false;
        top = Math.max(top, v);
        maxOff = Math.max(maxOff, q.d);
        // A qué velocidad se puede ir para llegar bien a lo que viene.
        let goal = tune.gomas ? 28 : 22;
        for (const n of s.notes) {
          if (n.end < here) continue;
          if (n.s > here + 160) break;
          if (n.side) goal = Math.min(goal, Math.sqrt(0.27 * 9.81 * n.r + 2 * 2 * Math.max(0, n.s - here - 6)));
        }
        const t = rally.pointAt(s, here + 4 + v * 0.55),
          e = Math.atan2(Math.sin(Math.atan2(t.x - p.x, -(t.z - p.z)) - p.h), Math.cos(Math.atan2(t.x - p.x, -(t.z - p.z)) - p.h)),
          far = Math.hypot(t.x - p.x, t.z - p.z),
          L = spec.a + spec.b,
          // La curva que lleva al punto de adelante, menos lo que ya viene girando de más.
          bend = (2 * Math.sin(e)) / far - 0.25 * ((p.yaw || 0) / Math.max(v, 3) - (2 * Math.sin(e)) / far),
          max = Math.min(spec.steer, (L / Math.max(v * v, 1) + spec.under) * (spec.turn ?? 0.7) * 9.81);
        keys.steer = Math.max(-1, Math.min(1, (Math.atan(L * bend) + spec.under * v * v * bend) / max));
        const push = (goal - v) * 0.6;
        keys.KeyW = push > 0;
        keys.gas = Math.min(1, Math.max(0.15, push));
        keys.KeyS = push < -0.3;
        keys.frena = Math.min(1, -push * 0.5);
        stuck = v < 0.5 ? stuck + H * 2 : 0;
        worst = Math.max(worst, stuck);
      }
    }
    drive(p, keys, H, piso, ground);
    if (i % 2 === 0) rally.tick(H * 2, ctx);
  }
  return { rally, s, said, top, maxOff, worst };
}
// Con RALLY=1, los seis (~1 min) y sus tiempos; si no, el más trabado y el más rápido.
const RUNS = [["pintos", "gol", PRESETS.Rally], ["amboy", "gol", PRESETS.Rally], ["copina", "p208", PRESETS.Rally], ["giulio", "gol", {}], ["capilla", "uno", PRESETS.Rally], ["pungo", "corolla", {}]];
for (const [id, model, tune] of process.env.RALLY ? RUNS : RUNS.slice(0, 2))
  test(`tramo entero manejado: ${id} con ${model}${tune.gomas ? " de rally" : " de fábrica"}`, () => {
    const { rally, s, said, top, maxOff, worst } = race(id, model, tune),
      r = rally.result;
    assert.equal(rally.phase, "fin", `quedó en ${rally.s?.toFixed(0)} de ${s.end}, ${rally.phase}`);
    const mean = ((s.end - s.start) / r.clean) * 3.6;
    if (process.env.RALLY) console.log(id, model, clockOf(r.t), mean.toFixed(0) + " km/h", "tope", (top * 3.6).toFixed(0), "desvío", maxOff.toFixed(1), "salidas", r.outs, "cantadas", said.length);
    assert.ok(mean > 25 && mean < 100, `media ${mean.toFixed(0)} km/h`);
    assert.ok(maxOff < 6 && worst < 2 && r.cuts === 0 && r.penalty === 0, `desvío ${maxOff.toFixed(1)} m, parado ${worst.toFixed(1)} s, penalización ${r.penalty}`);
    assert.equal(rally.best[id][model].splits.length, 3);
    // Casi todas las curvas de 1 a 4 y las horquillas se cantaron antes de llegar.
    const sharp = s.notes.filter((n) => n.side && n.n <= 4 && n.s > s.start + 80 && n.s < s.end - 20),
      missed = sharp.filter((n) => !said.some(([at, t]) => at < n.s && at > n.s - 330 && t.includes((n.kind === "horquilla" ? "horquilla " : "") + (n.side > 0 ? "derecha" : "izquierda"))));
    assert.ok(missed.length <= sharp.length * 0.03, `${missed.length} de ${sharp.length} sin cantar`);
  });
