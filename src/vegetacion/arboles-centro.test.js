import test from "node:test";
import assert from "node:assert/strict";
import { tunel, comercio, ralea } from "./arboles-centro.js";
test("túnel de copas en el casco de La Plata y no en los alrededores", () => {
  for (const p of [[-34.924742, -57.951491], [-34.9215, -57.9545], [-34.929846, -57.954058], [-34.914602, -57.949399]]) assert.ok(tunel(...p), p.join());
  for (const p of [[-34.8767, -58.0231], [-34.96, -57.9], [-31.41, -64.18], [-34.6, -58.37]]) assert.ok(!tunel(...p), p.join());
});
test("la calle angosta de comercios lleva pocos árboles; la avenida y el barrio, los de siempre", () => {
  const casas = (h, poiNear) => Array.from({ length: 60 }, (_, k) => ({ x: (k % 10) * 9, z: Math.floor(k / 10) * 20, h, poiNear }));
  const centro = comercio(casas(9, 6)), barrio = comercio(casas(3, 0)), avenidaBaja = comercio(casas(3.2, 6));
  assert.equal(centro(40, 40), 1);
  assert.equal(barrio(40, 40), 0);
  assert.equal(avenidaBaja(40, 40), 0);
  assert.equal(centro(900, 900), 0);
  assert.ok(Math.abs(ralea(8, 1) - 0.2) < 1e-9);
  assert.equal(ralea(14, 1), 1);
  assert.equal(ralea(8, 0), 1);
});
