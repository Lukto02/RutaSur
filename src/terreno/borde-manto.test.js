import { test } from "node:test";
import assert from "node:assert/strict";
import { alBorde, colorCorrido, enElCampo, ladosComunes } from "./borde-manto.js";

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
  assert.equal(f(0, 0), 64); // entero
  assert.equal(f(1000, 0), 2);
  f(5, 5), f(1003, 4);
  assert.equal(veces, 2); // una vez por cuadro
});
test("en la ciudad no mide la distancia, que no cambia nada; en el campo y en el paso de uno a otro, sí", () => {
  let medidas = 0;
  const f = enElCampo((x) => (x > 900 ? 1 : x > 500 ? 0.25 : 0))(() => (medidas++, 5));
  assert.equal(f(0, 0), 64);
  assert.equal(medidas, 0);
  assert.equal(f(1000, 0), 5);
  assert.equal(f(700, 0), 5 + 48);
  assert.equal(medidas, 2);
});
test("entre dos pedazos del mismo campo no hay borde", () => {
  // Como vienen en la RP 36: comparten el lado de [414, 0] a [545, 198], cada uno en su sentido.
  const a = [[414, 0], [545, 198], [0, 469], [0, 0], [414, 0]],
    b = [[1032, 0], [545, 198], [414, 0], [1032, 0]],
    comunes = ladosComunes([a, b]);
  assert.equal(comunes.size, 1);
  for (const r of [a, b]) {
    assert.ok(alBorde(r)(480, 99) < 1);
    assert.equal(alBorde(r, comunes)(480, 99), 32);
  }
  assert.ok(alBorde(a, comunes)(3, 200) < 4, "el lado de afuera sigue siendo borde");
});
