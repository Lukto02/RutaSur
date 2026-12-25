import { test } from "node:test";
import assert from "node:assert/strict";
import { CAJA, cajasDe } from "./cajas.js";

const calle = (x, z, u, v, w, extra) => Object.assign([x, z, u, v, w, "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], extra);

test("la caja de cada calle, en el orden de la tesela, y la cuña ensancha", () => {
  const t = { roads: [calle(10, 5, -3, 40, 8), calle(0, 0, 7.123456789, 1, 7, { cuna: {} })] },
    C = cajasDe(t);
  assert.deepEqual([...C], [-3, 10, 5, 40, 4, 0, 7.123456789, 0, 1, 9.5]);
  assert.equal(cajasDe(t), C, "se arma una sola vez");
});
test("si la tesela cambia de calles se rearma", () => {
  const t = { roads: [calle(0, 0, 1, 1, 6)] };
  cajasDe(t);
  t.roads.push(calle(5, 5, 9, 9, 6));
  assert.equal(cajasDe(t).length, 2 * CAJA);
  t.roads = [calle(1, 1, 2, 2, 6), calle(3, 3, 4, 4, 6)];
  assert.equal(cajasDe(t)[0], 1);
});
