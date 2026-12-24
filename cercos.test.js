// node --test cercos.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { tramosDeReja } from "./cercos.js";

const lote = (o) => tramosDeReja(0, 14, { abierto: () => true, contraPared: () => false, enEsquina: () => false, ...o });
test("la reja no atraviesa la casa que llega a la línea", () => {
  const r = lote({ contraPared: (t) => t > 5 && t < 9 });
  assert.equal(r.length, 2);
  for (const [p, q] of r) assert.ok(q <= 5.7 || p >= 8.3, `${p} ${q}`);
});
test("un lote libre lleva un solo paño entero", () => assert.deepEqual(lote({}), [[0, 14]]));
test("sin retazos entre dos casas ni en el triángulo de una ochava", () => {
  assert.deepEqual(lote({ contraPared: (t) => t > 2.5 }), []);
  assert.deepEqual(lote({ contraPared: (t) => t > 4, abierto: (t) => t > 0, enEsquina: (t) => t < 0 }), []);
  assert.equal(lote({ contraPared: (t) => t > 4 }).length, 1);
});
