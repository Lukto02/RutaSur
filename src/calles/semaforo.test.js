import { test } from "node:test";
import assert from "node:assert/strict";
import { cabezal, CAJA, PASO, pescante, poste } from "./semaforo.js";

test("el cabezal entra en su caja y sólo las viseras salen, para adelante", () => {
  const g = cabezal();
  g.computeBoundingBox();
  const b = g.boundingBox;
  assert.ok(b.min.z * CAJA[2] >= -0.131 && b.max.z * CAJA[2] > 0.3 && b.max.z * CAJA[2] < 0.35);
  assert.ok(b.max.x * CAJA[0] < 0.16 && b.max.y * CAJA[1] < 0.45);
  assert.ok(g.attributes.position.count / 3 < 90);
});
test("las caras del cuerpo y del poste miran para afuera", () => {
  for (const [n, g, tri] of [["cabezal", cabezal(), 12], ["poste", poste(), 48]]) {
    const p = g.attributes.position.array, q = g.attributes.normal.array;
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < tri * 3; k++) (cx += p[k * 3] / tri / 3), (cy += p[k * 3 + 1] / tri / 3), (cz += p[k * 3 + 2] / tri / 3);
    for (let k = 0; k < tri * 3; k += 3) {
      const m = [0, 1, 2].map((e) => (p[k * 3 + e] + p[k * 3 + 3 + e] + p[k * 3 + 6 + e]) / 3);
      const haciaAfuera = (m[0] - cx) * q[k * 3] + (n === "poste" ? 0 : (m[1] - cy) * q[k * 3 + 1]) + (m[2] - cz) * q[k * 3 + 2];
      assert.ok(haciaAfuera > 0, `${n}, triángulo ${k / 3}`);
    }
  }
});
test("la visera es amarilla por fuera y negra por dentro", () => {
  const g = cabezal(), [p, q, c] = ["position", "normal", "color"].map((n) => g.attributes[n].array);
  for (let k = 36; k < 36 + 4 * 12; k += 3) {
    const y = [0, 1, 2].reduce((s, e) => s + p[(k + e) * 3 + 1] / 3, 0) + PASO / CAJA[1], x = [0, 1, 2].reduce((s, e) => s + p[(k + e) * 3] / 3, 0);
    const afuera = (x * q[k * 3]) + y * q[k * 3 + 1];
    assert.equal(afuera > 0, c[k * 3] > 0.5, "triángulo " + k / 3);
  }
});
test("pescante sólo en avenidas, y nunca pasa la mitad de su mano por mucho", () => {
  assert.equal(pescante(7, false), 0);
  assert.equal(pescante(9, false), 0);
  assert.ok(pescante(14, false) > 3 && pescante(14, false) < 5);
  assert.equal(pescante(20, true), 5);
});
