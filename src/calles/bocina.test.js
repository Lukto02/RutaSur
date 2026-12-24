import test from "node:test";
import assert from "node:assert/strict";
import { bocas, ensanche } from "./bocina.js";

const tierra = Object.assign([0, 0, 0, 60, 6, "tertiary"], { dirt: true });
const con = (...otros) => bocas(tierra, (x, z) => (x === 0 && z === 0 ? [tierra, ...otros] : [tierra]));

test("la tierra que sigue a un asfalto más ancho arranca con su ancho, dibujado para cualquier lado", () => {
  assert.deepEqual(con([0, -50, 0, 0, 10, "secondary"]), [2, 0]);
  assert.deepEqual(con([0, 0, 0, -50, 10, "secondary"]), [2, 0]);
  assert.deepEqual(con([10, -50, 0, 0, 10, "secondary"]), [2, 0]); // un poco doblado
});
test("en una T, con otra tierra o con un asfalto parecido queda como estaba", () => {
  assert.deepEqual(con([-50, 0, 0, 0, 10, "secondary"], [0, 0, 50, 0, 10, "secondary"]), [0, 0]);
  assert.deepEqual(con(Object.assign([0, -50, 0, 0, 10, "minor"], { dirt: true })), [0, 0]);
  assert.deepEqual(con([0, -50, 0, 0, 7, "minor"]), [0, 0]);
});
test("se cierra de a poco y a los 12 m ya no queda nada", () => {
  const e = (t) => ensanche([2, 0], t, 60);
  assert.equal(e(0), 2);
  for (let t = 1; t <= 12; t++) assert.ok(e(t) < e(t - 1));
  assert.equal(e(12), 0);
  assert.equal(ensanche([0, 0], 3, 60), 0);
});

test("el asfalto que sigue de frente no recorta la tierra; el que corre a la par, sí", async () => {
  const { asfaltoAlLado } = await import("../fisica/surface.js");
  const en = (r) => asfaltoAlLado(tierra, 0, 3, 8, new Map([["0,0", [tierra, r]], ["-1,0", [r]], ["0,-1", [r]]])).length;
  const calle = (...q) => Object.assign([...q, 10, "secondary", 0, 0, 0, 0], {});
  assert.equal(en(calle(0, -50, 0, 0)), 0);
  assert.equal(en(calle(0, 0, 0, -50)), 0);
  assert.equal(en(calle(0, 0, 3, 50)), 1); // sale del mismo punto y va para el mismo lado
  assert.equal(en(calle(9, -50, 9, 50)), 1);
});
