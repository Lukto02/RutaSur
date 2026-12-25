import { test } from "node:test";
import assert from "node:assert/strict";
import { ALTO, brazo, columna, GRUESO, vidrio } from "./columna-luz.js";

const caja = (g) => (g.computeBoundingBox(), g.boundingBox);
/** Volumen con signo: positivo si las caras miran para afuera (cerrada o casi). */
const volumen = (g) => {
  const p = g.attributes.position.array, ix = g.index?.array ?? [...Array(p.length / 3).keys()];
  let v = 0;
  for (let k = 0; k < ix.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => [0, 1, 2].map((e) => p[ix[k + q] * 3 + e]));
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6;
};

test("la columna llega justo adonde nace el brazo, y el brazo adonde estaba el farol", () => {
  const c = caja(columna()), b = caja(brazo());
  assert.ok(Math.abs(c.max.y - 0.5) < 1e-6 && Math.abs(c.min.y + 0.5) < 1e-6);
  const nace = 7.15 + b.min.y * GRUESO;
  assert.ok(Math.abs(nace - ALTO) < 0.06, "nace a " + nace);
  assert.ok(b.max.z > 0.6 && b.max.z < 0.65);
});
test("las caras miran para afuera y son pocas", () => {
  for (const [n, g] of [["columna", columna()], ["brazo", brazo()], ["vidrio", vidrio()]]) {
    assert.ok(volumen(g) > 0, n + " está dado vuelta");
    assert.ok((g.index?.count ?? g.attributes.position.count) / 3 <= 30, n);
    assert.ok(![...g.attributes.normal.array].some(Number.isNaN), n);
  }
});
