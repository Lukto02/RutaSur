// Las calles del minimapa en su lienzo (minimapa.js).
import test from "node:test";
import assert from "node:assert/strict";
import { Calles, PALETA, nivel } from "./minimapa.js";

function fake() {
  const log = { strokes: 0, lines: 0 };
  const ctx = new Proxy({}, { get: (o, k) => (k === "stroke" ? () => log.strokes++ : k === "lineTo" ? () => log.lines++ : k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  return Object.assign(log, { getContext: () => ctx });
}
const road = (x, z, u, v, w = 8) => [x, z, u, v, w, "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
const world = (n = 4000) => ({ x: 1, z: 1, tiles: new Map([["a", { roads: Array.from({ length: n }, (_, i) => road((i % 60) * 20 - 600, Math.floor(i / 60) * 18 - 600, (i % 60) * 20 - 580, Math.floor(i / 60) * 18 - 600, [8, 10, 14][i % 3])) }]]) });

test("minimapa: lo primero sale entero, y quieto no se vuelve a dibujar", () => {
  const made = [],
    m = new Calles(() => (made.push(fake()), made.at(-1))),
    w = world();
  m.update(w, 0, 0, () => 0);
  assert.ok(!m.job && m.front.sign);
  const n = made[0].strokes + made[1].strokes;
  assert.ok(n > 6);
  m.update(w, 60, 0);
  assert.equal(made[0].strokes + made[1].strokes, n);
});
test("minimapa: al alejarse se rehace de a poco y mientras tanto queda lo de antes", () => {
  const m = new Calles(fake),
    w = world();
  m.update(w, 0, 0, () => 0);
  let t = 0;
  const slow = () => (t += 1);
  m.update(w, 120, 0, slow);
  assert.ok(m.job && m.front.x === 0);
  for (let i = 0; i < 60 && m.job; i++) m.update(w, 120 + i, 0, slow);
  assert.ok(m.front.x === 120, "x " + m.front.x);
  // Llega una tesela: también.
  w.tiles.set("b", { roads: [road(700, 0, 720, 0)] });
  m.update(w, 121, 0, slow);
  assert.ok(m.job);
});
test("minimapa: en otro lugar no muestra lo viejo", () => {
  const m = new Calles(fake);
  m.update(world(), 0, 0, () => 0);
  m.update({ ...world(30), x: 5 }, 0, 0, () => 0);
  assert.ok(!m.job && m.front.sign.startsWith("5/"));
});
test("minimapa: agua y verde abajo de las calles, y las calles de menor a mayor", () => {
  const pasos = [],
    ctx = new Proxy({}, { get: (o, k) => (k === "fill" ? (r) => pasos.push([o.fillStyle, r]) : k === "stroke" ? () => pasos.push([o.strokeStyle, o.lineWidth]) : k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) }),
    m = new Calles(() => ({ getContext: () => ctx })),
    tipo = (c, o) => Object.assign(road(0, 0, 50, 0), { 5: c }, o),
    lado = [[0, 0], [90, 0], [90, 90], [0, 0]];
  const t = { roads: [tipo("motorway"), tipo("minor"), tipo("primary"), tipo("track", { dirt: true })], verdes: [{ ring: lado }], terrain: { agua: { polys: [{ rings: [lado, lado] }] } } };
  m.update({ x: 1, z: 1, tiles: new Map([["a", t]]) }, 0, 0, () => 0);
  const en = (c) => pasos.findIndex(([q]) => q === c);
  assert.ok(en(PALETA.verde) >= 0 && en(PALETA.verde) < en(PALETA.agua) && en(PALETA.agua) < en(PALETA.borde), JSON.stringify(pasos));
  assert.equal(pasos.find(([q]) => q === PALETA.agua)[1], "evenodd"); // las islas
  assert.ok(en(PALETA.tierra) > 0);
  assert.equal(pasos.at(-1)[1], Math.max(...pasos.filter(([q]) => q !== PALETA.borde && typeof q === "string").map(([, w]) => +w || 0)));
  const n = ["service", "minor", "tertiary", "primary", "motorway"].map((c) => nivel(tipo(c)));
  assert.deepEqual(n, [0, 1, 2, 3, 4]);
  assert.equal(nivel(tipo("motorway", { ramp: true })), 2);
  assert.equal(nivel(tipo("minor", { private: true })), 0);
});
