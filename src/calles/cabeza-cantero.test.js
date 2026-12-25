import { test } from "node:test";
import assert from "node:assert/strict";
import { contorno, ubicar } from "./cabeza-cantero.js";

// Cantero de 24 m de ancho a lo largo de +x; la calle que cruza pasa en diagonal por el origen, de 10 m de ancho.
const armar = (t) => ({ t, puntos: contorno([t + 6, 0], [0, 1], [1, 0], 12, 6) }),
  diagonal = (x, z) => Math.abs(x - z * 0.7) / Math.hypot(1, 0.7) < 5;

test("la punta es una media elipse que mira a la esquina", () => {
  const p = contorno([10, 0], [0, 1], [1, 0], 12, 6);
  assert.equal(p.length, 13);
  assert.ok(Math.abs(Math.min(...p.map((q) => q[0])) - 4) < 1e-9);
  assert.ok(Math.abs(p[0][1] + 12) < 1e-9 && Math.abs(p[12][1] - 12) < 1e-9);
});
test("con la calle que cruza en diagonal la punta se corre hasta que entra entera", () => {
  assert.ok(armar(7).puntos.some(([x, z]) => diagonal(x, z))); // el medio ya estaba libre y el costado no
  const p = ubicar(7, 40, armar, diagonal);
  assert.ok(p.t > 7 && p.t < 15);
  assert.ok(!p.puntos.some(([x, z]) => diagonal(x, z)));
});
test("con un canal a lo largo del cantero no hay punta", () => {
  assert.equal(ubicar(0, 40, armar, (x, z) => Math.abs(z) < 3), null);
  assert.equal(ubicar(0, 40, () => null, () => false), null);
});
