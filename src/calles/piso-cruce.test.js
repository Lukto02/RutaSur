import test from "node:test";
import assert from "node:assert/strict";
import { adentroDe, libres, manda, pedazos } from "./piso-cruce.js";
import { Relief } from "../terreno/relieve.js";
const via = (x, z, u, v, w, extra = {}) => Object.assign([x, z, u, v, w, "minor", Math.min(x, u) - w, Math.max(x, u) + w, Math.min(z, v) - w, Math.max(z, v) + w], extra);
test("en un cruce de hormigón y asfalto manda la más ancha y la otra se corta en su borde", () => {
  const avenida = via(-50, 0, 50, 0, 12),
    calle = via(0, -40, 0, 40, 7, { concrete: true }),
    en = (t, o) => [-o, -40 + t],
    P = pedazos(calle, 0, 80, en, () => [avenida, calle], () => 0);
  assert.ok(manda(avenida, calle) && !manda(calle, avenida));
  assert.deepEqual(P.map((p) => p.map((v) => +v.toFixed(3))), [[0, 33, 0], [33, 34, -0.02], [46, 47, -0.02], [47, 80, 0]]);
  assert.deepEqual(pedazos(avenida, 0, 100, (t, o) => [-50 + t, o], () => [avenida, calle], () => 0), [[0, 100, 0]]);
});
test("la continuación de la misma calle con otro piso no se corta, ni la que pasa por arriba", () => {
  const a = via(0, 0, 40, 0, 7), b = via(40, 0, 80, 0, 7, { concrete: true }), en = (t, o) => [40 + t, o];
  assert.equal(adentroDe(a, 41, 0), false);
  assert.ok(Math.abs(pedazos(b, 0, 40, en, () => [a, b], () => 0).reduce((s, [p, q]) => s + q - p, 0) - 40) < 1.01);
  const puente = via(60, -30, 60, 30, 12);
  assert.deepEqual(pedazos(b, 0, 40, en, () => [puente], (r) => (r === puente ? 6 : 0)), [[0, 40, 0]]);
});
test("dos manos a distinto nivel: ninguna se inclina, el desnivel va entre los bordes", () => {
  const R = new Relief((x, z) => (z < 5 ? 10 : 11.5)), A = via(-150, 0, 150, 0, 7), B = via(-150, 9, 150, 9, 7);
  R.setRoads([A, B]);
  const ya = R.at(0, 0), yb = R.at(0, 9);
  assert.ok(Math.abs(yb - ya) > 0.45, "el caso tiene desnivel: " + (yb - ya));
  for (const o of [-3.4, -2, 2, 3.4]) {
    assert.ok(Math.abs(R.at(0, o) - ya) < 0.06, `mano baja a ${o}: ${R.at(0, o) - ya}`);
    assert.ok(Math.abs(R.at(0, 9 + o) - yb) < 0.06, `mano alta a ${o}: ${R.at(0, 9 + o) - yb}`);
  }
});
test("la vereda se corta donde cae sobre otra calzada", () => {
  assert.deepEqual(libres(0, 10, (t) => t > 3.2 && t < 6.1), [[0, 3], [6.5, 10]]);
  assert.deepEqual(libres(0, 4, () => true), []);
  assert.deepEqual(libres(0, 4, () => false), [[0, 4]]);
});
