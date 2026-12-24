import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { panos, SOTAVENTO } from "./panos.js";
import { Calcos, PLANO } from "./grafitis.js";

test("cada bandera cuelga de su punta y sale para donde se le dice", () => {
  assert.equal(panos([]), null);
  assert.equal(panos(undefined), null);
  const m = panos([{ p: [10, 9, -5], w: 1.9, h: 1.2 }, { p: [0, 3, 0], w: 1.4, h: 0.9, u: [0, 0.6, 0.8], cuelga: true }]),
    M = new T.Matrix4(),
    en = (k, x, y) => (m.getMatrixAt(k, M), new T.Vector3(x, y, 0).applyMatrix4(M));
  assert.equal(m.count, 2);
  assert.ok(m.userData.shared, "la geometría es de todas las teselas: no se tira con una");
  assert.ok(en(0, 0, 0).distanceTo(new T.Vector3(10, 9, -5)) < 1e-6);
  assert.ok(en(0, 1, 0).distanceTo(new T.Vector3(10 + 1.9 * SOTAVENTO[0], 9, -5 + 1.9 * SOTAVENTO[1])) < 0.01);
  assert.ok(en(1, 1, -1).distanceTo(new T.Vector3(0, 3 + 1.4 * 0.6 - 0.9, 1.4 * 0.8)) < 1e-6, "el paño cae derecho aunque el asta esté inclinada");
  assert.ok(m.geometry.attributes.position.count < 250);
});

test("la ropa tendida va en tiras y sin huecos en el atlas", () => {
  const c = new Calcos();
  c.cuad([0, 0, 0], [2, 0, 0], [2, 1, 0], [0, 1, 0], PLANO.ropa[0], [0, 0, 1], 1, 5);
  assert.equal(c.xyz.length / 3, 12);
  assert.equal(c.idx.length, 30);
  let area = 0;
  for (let k = 0; k < c.idx.length; k += 3) {
    const [a, b, d] = [0, 1, 2].map((q) => c.idx[k + q] * 3);
    const s = (c.xyz[b] - c.xyz[a]) * (c.xyz[d + 1] - c.xyz[a + 1]) - (c.xyz[d] - c.xyz[a]) * (c.xyz[b + 1] - c.xyz[a + 1]);
    assert.ok(s > 0, "del derecho");
    area += s / 2;
  }
  assert.ok(Math.abs(area - 2) < 1e-6);
});
