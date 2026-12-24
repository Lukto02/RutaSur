import test from "node:test";
import assert from "node:assert/strict";
import { carriageway } from "./carriageway.js";
import { campoDeCalles } from "../campo/campo-ruta.js";

const calle = (x, z, u, v, k = "minor") => [x, z, u, v, 7, k];
const manzanas = (x0) => {
  const out = [];
  for (let a = 0; a <= 600; a += 100) for (let b = 0; b < 600; b += 100) out.push(calle(x0 + a, b, x0 + a, b + 100), calle(x0 + b, a, x0 + b + 100, a));
  return out;
};
test("ruta de campo: ancho de Vialidad en doble mano; en ciudad, mano única y autovía no cambia", () => {
  assert.equal(carriageway("trunk", 0, false, 0, 1).width, 7.3);
  assert.equal(carriageway("secondary", 0, false, 2, 1).width, 6.7);
  for (const a of [["trunk", 0, false, 0], ["trunk", 1, false, 2], ["primary", 0, false, 4], ["minor", 0, false, 0], ["trunk", 0, true, 1]])
    if (a[1] || a[2] || a[3] >= 4 || a[0] === "minor") assert.deepEqual(carriageway(...a, 1), carriageway(...a));
  assert.equal(carriageway("trunk", 0, false, 0).width, 14);
});
test("campo: pueblo 0, ruta con un cruce 1, y de a poco en el medio", () => {
  const f = campoDeCalles([...manzanas(0), calle(3000, -400, 3000, 400), calle(-3000, 300, 3000, 300, "trunk")]);
  assert.equal(f(300, 300), 0);
  assert.equal(f(3000, 300), 1);
  assert.equal(f(1500, 300), 1);
  let antes = 0;
  for (let x = 600; x < 1200; x += 10) {
    const v = f(x, 300);
    assert.ok(v >= antes - 1e-9 && v - antes < 0.35);
    antes = v;
  }
  assert.equal(antes, 1);
});
test("campo: el borde no depende de qué tesela lo pide ni de las calles repetidas", () => {
  const m = manzanas(0),
    a = campoDeCalles(m),
    b = campoDeCalles([...m.slice(20), ...m]);
  for (let x = 500; x < 900; x += 25) assert.ok(Math.abs(a(x, 250) - b(x, 250)) < 1e-9);
});
