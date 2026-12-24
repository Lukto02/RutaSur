import test from "node:test";
import assert from "node:assert/strict";
import { comerciales, tiras } from "./peatonales.js";

test("peatonal: con locales de los dos lados sí, la senda de una plaza no", () => {
  const cuadra = (x, z) => Math.abs(x) > 5 && Math.abs(x) < 20 && z > 0 && z < 100;
  const [c, ...mas] = comerciales([[[0, 0], [0, 100]], [[60, 0], [60, 100]]], cuadra);
  assert.equal(mas.length, 0);
  assert.ok(c.medio >= 5 && c.medio <= 5.5);
});
test("el piso sigue el suelo, mira para arriba y no pisa la calzada que cruza", () => {
  const { position: p, index } = tiras([[[0, 0], [0, 40], [30, 40]]], { medio: 4, y: (x, z) => z / 10, libre: (x, z) => z < 18 || z > 26 });
  for (let k = 0; k < p.length; k += 3) assert.ok(Math.abs(p[k + 1] - p[k + 2] / 10) < 1e-6);
  let cruza = 0;
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = index.slice(k, k + 3).map((i) => p.slice(i * 3, i * 3 + 3));
    assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > -1e-6, "para arriba");
    if ([a, b, c].some((q) => q[2] > 18.1 && q[2] < 25.9)) cruza++;
  }
  assert.equal(cruza, 0);
  assert.ok(index.length > 30);
});
