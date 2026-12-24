import test from "node:test";
import assert from "node:assert/strict";
import { cunas } from "./cunas.js";

const tramo = (x, z, u, v, w, kind, extra = {}) => Object.assign([x, z, u, v, w, kind], extra);
const area = (qs) => qs.reduce((s, [a, b, c, d]) => s + Math.abs((c[0] - a[0]) * (d[2] - b[2]) - (d[0] - b[0]) * (c[2] - a[2])) / 2, 0);
// Una autopista hacia el este y un ramal que se abre 9 m en 100.
const troncal = tramo(0, 0, 200, 0, 14, "motorway"),
  ramal = tramo(0, 8, 100, 17, 6, "motorway", { ramp: true }),
  punta = tramo(-20, 0, 0, 0, 14, "motorway"),
  une = tramo(0, 0, 0.5, 8, 6, "motorway", { ramp: true });

test("la cuña entre el ramal y la autopista queda pavimentada, sin pisar más que los bordes", () => {
  const q = cunas([punta, troncal, une, ramal], () => 5);
  assert.ok(q.length > 20, q.length);
  for (const c of q) for (const p of c) {
    assert.equal(p[1], 5);
    assert.ok(p[2] > 6.8 && p[2] < 14.3, p[2]);
  }
  assert.ok(area(q) > 100, area(q));
  // Todas miran para arriba.
  for (const [a, b, c] of q) assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > -1e-6 === ((q[0][1][2] - q[0][0][2]) * (q[0][2][0] - q[0][0][0]) - (q[0][1][0] - q[0][0][0]) * (q[0][2][2] - q[0][0][2]) > -1e-6));
});
test("no pavimenta con desnivel, en puentes, en calles comunes ni lejos de la junta", () => {
  assert.equal(cunas([punta, troncal, une, ramal], (r) => (r.ramp ? 7 : 5)).length, 0);
  assert.equal(cunas([punta, troncal, tramo(0, 8, 100, 17, 6, "motorway", { ramp: true, bridge: true })], () => 5).length, 0);
  assert.equal(cunas([troncal, tramo(0, 12, 100, 13, 6, "minor")], () => 5).length, 0);
  // Una colectora o un ramal que corre a 6 m sin juntarse conserva su cantero.
  assert.equal(cunas([troncal, tramo(0, 16, 200, 16, 6, "motorway", { ramp: true })], () => 5).length, 0);
});
