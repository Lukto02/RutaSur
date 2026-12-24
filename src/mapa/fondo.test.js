import test from "node:test";
import assert from "node:assert/strict";
import { packHouses, unpackHouses } from "./fondo.js";

test("los edificios vuelven del worker iguales, con el mismo orden", () => {
  const list = [
    { vertices: [[0.1, 2], [3, 4.7], [5, 6]], x: 1.5, z: -2.25, h: 3.4, raw: 4.123456789, gba: true },
    { vertices: [[-7, 8], [9, 10], [11, 12], [1 / 3, 14]], x: 0, z: 900.125, h: 21, raw: 22, gba: true },
  ];
  assert.deepEqual(unpackHouses(packHouses(list)), list);
  assert.equal(unpackHouses(packHouses(null)), null);
});
