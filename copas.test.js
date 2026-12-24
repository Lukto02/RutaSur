import test from "node:test";
import assert from "node:assert/strict";
import { sinCopas } from "./copas.js";
const caja = (x, z, a, b = a) => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]],
  casa = (x, z, h = 5, mas = {}) => ({ x, z, h, vertices: caja(x, z, 4), ...mas });
test("las copas de una plaza no son casas; lo real queda", () => {
  const plaza = caja(0, 0, 50),
    osm = [{ vertices: caja(20, 20, 5) }],
    copa = casa(0, 0), glorieta = casa(20, 20), torre = casa(-20, -20, 30), marcada = casa(-20, 20, 4, { osm: true }), vecina = casa(80, 0), borde = casa(50, 0);
  assert.deepEqual(sinCopas([copa, glorieta, torre, marcada, vecina, borde], [plaza], osm), [glorieta, torre, marcada, vecina, borde]);
});
test("un parque enorme (nacional) puede tener casas", () => {
  assert.equal(sinCopas([casa(0, 0)], [caja(0, 0, 900)], []).length, 1);
});
