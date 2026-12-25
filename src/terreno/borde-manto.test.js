import { test } from "node:test";
import assert from "node:assert/strict";
import { alBorde, colorCorrido, enElCampo } from "./borde-manto.js";

test("metros al borde del polígono, con lados largos y sin importar si está cerrado", () => {
  const lote = [[0, 0], [400, 0], [400, 300], [0, 300]];
  for (const ring of [lote, [...lote, lote[0]]]) {
    const d = alBorde(ring);
    assert.ok(Math.abs(d(200, 5) - 5) < 1e-9);
    assert.ok(Math.abs(d(393, 150) - 7) < 1e-9);
    assert.equal(d(0, 0), 0);
    assert.equal(d(200, 150), 32); // lejos, el tope
  }
});
test("del otro lado de cero también encuentra el lado", () => {
  const d = alBorde([[-100, -100], [-10, -100], [-10, -20], [-100, -20]]);
  assert.ok(Math.abs(d(-14, -60) - 4) < 1e-9);
});
test("el color coincide en el borde de dos teselas de distinto bioma", () => {
  const a = colorCorrido(0, 0, 100, [0x81965a, 0x93965a, 0x81965a, 0xa3966c]),
    b = colorCorrido(100, 0, 100, [0x93965a, 0x93965a, 0xa3966c, 0x93965a]);
  for (const z of [0, 13, 50, 100]) assert.equal(a(100, z), b(100, z));
  assert.equal(a(0, 0), 0x81965a);
  assert.notEqual(a(50, 50), a(0, 0));
  assert.equal(colorCorrido(0, 0, 100, [5, 5, 5, 5])(33, 70), 5);
});
test("en la ciudad el borde no se deshace; en el campo, sí", () => {
  let veces = 0;
  const f = enElCampo((x) => (veces++, x > 500 ? 1 : 0))(() => 2);
  assert.equal(f(0, 0), 32);
  assert.equal(f(1000, 0), 2);
  f(5, 5), f(1003, 4);
  assert.equal(veces, 2); // una vez por cuadro
});
