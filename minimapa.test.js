// Las calles del minimapa en su lienzo (minimapa.js).
import test from "node:test";
import assert from "node:assert/strict";
import { Calles } from "./minimapa.js";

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
