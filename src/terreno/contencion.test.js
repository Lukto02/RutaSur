import test from "node:test";
import assert from "node:assert/strict";
import { contencion, caras, FRENTE, MAXIMO } from "./contencion.js";
const todo = (g) => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const calle = [0, 0, 60, 0, 8, "residential"], borde = 4 + FRENTE, si = () => true;
test("en el llano y en una subida suave no hay muros", () => {
  assert.equal(todo(contencion([calle], () => 12, si, si)).length, 0);
  assert.equal(todo(contencion([calle], (x, z) => z * 0.2 + x * 0.1, si, si)).length, 0);
});
test("talud de un lado y caída del otro: muro de contención y antepecho, sólo pasada la vereda", () => {
  const h = (x, z) => (z > borde ? Math.min(3, z - borde) : z < -borde ? Math.max(-3, z + borde) : 0),
    m = todo(contencion([calle], h, si, si));
  assert.ok(m.some((q) => q.baja) && m.some((q) => !q.baja));
  for (const q of m) {
    assert.ok(Math.abs(Math.abs(q.p[1]) - borde) < 1e-6);
    assert.equal(q.baja, q.p[1] < 0);
    if (!q.baja) assert.ok(q.alto[0] > 2.5 && q.alto[0] <= MAXIMO && q.fondo[0] >= 2.5);
    for (const [c] of caras(q)) for (const p of c) assert.ok(p.every(Number.isFinite));
  }
});
test("donde no está libre (casa, otra calle) o no es ciudad no se pone", () => {
  const h = (x, z) => Math.max(0, z - borde);
  assert.ok(todo(contencion([calle], h, (x) => x < 20 || x > 40, si)).every((q) => q.q[0] <= 21 || q.p[0] >= 39));
  assert.equal(todo(contencion([calle], h, si, () => false)).length, 0);
});
test("los tramos seguidos y parejos se unen", () => {
  const m = todo(contencion([calle], (x, z) => Math.max(0, Math.min(3, z - borde)) + x * 0.05, si, si));
  assert.ok(m.length && m.length <= 4, `${m.length}`);
});
test("el muro llega hasta la casa de al lado, sin cuña de tierra", () => {
  const m = todo(contencion([calle], (x, z) => Math.max(0, Math.min(3, (z - borde) * 1.2)), (x) => x < 20.2 || x > 40.5, si)).filter((q) => q.p[1] > 0);
  const xs = m.flatMap((q) => [q.p[0], q.q[0]]);
  assert.ok(Math.max(...xs.filter((x) => x < 30)) > 19.7 && Math.min(...xs.filter((x) => x > 30)) < 41);
});
test("con otra calle arriba queda el talud", () => {
  const h = (x, z) => Math.max(0, Math.min(3, (z - borde) * 1.2));
  assert.equal(todo(contencion([calle], h, si, si, (x, z) => z > borde + 8)).length, 0);
  assert.ok(todo(contencion([calle], h, si, si, (x, z) => z > borde + 25)).length > 0);
});
