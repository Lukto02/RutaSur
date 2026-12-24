import test from "node:test";
import assert from "node:assert/strict";
import { roundaboutOf } from "./roundabout.js";

const circle = (cx, cz, r, n) =>
  Array.from({ length: n + 1 }, (_, k) => [cx + r * Math.cos((k / n) * 2 * Math.PI), cz + r * Math.sin((k / n) * 2 * Math.PI)]);

test("anillo redondo de mano única: rotonda con su centro y radio", () => {
  const ring = roundaboutOf({ class: "minor", oneway: 1 }, circle(10, -4, 7, 10));
  assert.ok(ring);
  assert.ok(Math.abs(ring.x - 10) < 0.01 && Math.abs(ring.z + 4) < 0.01);
  assert.ok(Math.abs(ring.R - 7) < 0.01);
});

test("manzana en una sola mano, doble mano o estacionamiento: no es rotonda", () => {
  const block = [[0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [50, 100], [0, 100], [0, 50], [0, 0]];
  assert.equal(roundaboutOf({ class: "minor", oneway: 1 }, block), null);
  // Sin mano: con pocos vértices no; un anillo cerrado bien redondo sí (Córdoba, cenital co_r1).
  assert.equal(roundaboutOf({ class: "minor", oneway: 0 }, circle(0, 0, 7, 8)), null);
  assert.ok(roundaboutOf({ class: "secondary" }, circle(0, 0, 11, 16)));
  assert.equal(roundaboutOf({ class: "minor" }, block), null);
  assert.equal(roundaboutOf({ class: "service", oneway: 1 }, circle(0, 0, 7, 10)), null);
  assert.equal(roundaboutOf({ class: "minor", oneway: 1 }, circle(0, 0, 200, 40)), null);
});

test("rotonda partida en tres caminos con una salida: se encadena el anillo, no la salida", async () => {
  const { findRoundabouts } = await import("./roundabout.js");
  const c = circle(0, 0, 12, 12);
  const props = { class: "secondary", oneway: 1 };
  // La salida arranca en el punto 4 y abre hacia afuera.
  const exit = [c[4], [c[4][0] * 1.6 + 3, c[4][1] * 1.6], [c[4][0] * 3, c[4][1] * 3]];
  const paths = [
    { props, pts: c.slice(0, 5) },
    { props, pts: exit },
    { props, pts: c.slice(4, 9) },
    { props, pts: c.slice(8) },
  ];
  const rings = findRoundabouts(paths);
  assert.equal(rings.length, 1);
  assert.deepEqual([...rings[0].members].sort(), [0, 2, 3]);
  assert.ok(Math.abs(rings[0].R - 12) < 0.1);
});
