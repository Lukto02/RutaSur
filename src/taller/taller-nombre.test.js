import test from "node:test";
import assert from "node:assert/strict";
import { fichaTaller, PALETAS, TECHOS } from "./taller-nombre.js";
test("talleres variados y siempre iguales en el mismo lugar", () => {
  const f = Array.from({ length: 300 }, (_, k) => fichaTaller(k * 7919));
  assert.deepEqual(f[7], fichaTaller(7 * 7919));
  assert.ok(new Set(f.map((q) => q.nombre)).size > 60);
  assert.equal(new Set(f.map((q) => q.paleta)).size, PALETAS.length);
  assert.equal(new Set(f.map((q) => q.techo)).size, TECHOS.length);
  for (const q of f) assert.ok(q.nombre.length <= 26 && q.rubros[0] !== q.rubros[1], q.nombre);
});
