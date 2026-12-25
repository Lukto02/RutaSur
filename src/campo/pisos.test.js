import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pisos } from "./pisos.js";

const cuadrado = (l) => [[0, 0], [l, 0], [l, l], [0, l]];
test("ninguna mata sobre un sendero ni adentro de una plaza", () => {
  const p = pisos({ senderos: [[[0, 0], [100, 100]], [[200, 10], [200, 90]]], plazas: [cuadrado(100)] });
  assert.ok(p.sendero(50, 51, 1) && p.sendero(201.5, 50, 1));
  assert.ok(!p.sendero(50, 58, 1) && !p.sendero(206, 50, 1));
  assert.ok(p.plaza(20, 80) && !p.plaza(120, 50));
});
test("un parque grande sí tiene pasto alto, menos en sus senderos", () => {
  const p = pisos({ senderos: [[[0, 200], [400, 200]]], plazas: [cuadrado(400)] });
  assert.ok(!p.plaza(100, 100));
  assert.ok(p.sendero(100, 200.5, 1));
});
test("campo.js siembra todo lo silvestre con esa regla", () => {
  const s = readFileSync(new URL("./campo.js", import.meta.url), "utf8");
  for (const cosa of ["tufts.push", "plumes.push", "flores.push", "shrubs.push"])
    for (const m of s.matchAll(new RegExp(cosa.replace(".", "\\.") + "\\(", "g"))) {
      const antes = s.slice(Math.max(0, m.index - 1400), m.index);
      assert.match(antes, /silvestre\(/, `${cosa} sin silvestre()`);
      assert.ok(antes.lastIndexOf("silvestre(") > antes.lastIndexOf("clear("), `${cosa}: el último filtro no es silvestre()`);
    }
});
