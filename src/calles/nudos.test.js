import { test } from "node:test";
import assert from "node:assert/strict";
import { atarCruces } from "./nudos.js";

const calle = (...path) => ({ p: { class: "minor" }, path }),
  todas = () => true;

test("dos calles derechas que se cruzan reciben el mismo vértice", () => {
  const C = [calle([-100, 0], [100, 0]), calle([3, -80], [3, 80])];
  assert.equal(atarCruces(C, todas), 1);
  assert.deepEqual(C.map((c) => c.path[1]), [[3, 0], [3, 0]]);
  assert.equal(atarCruces(C, todas), 0); // ya está
});
test("una avenida con varias transversales queda partida en orden", () => {
  const C = [calle([0, 0], [400, 0]), ...[300, 100, 200].map((x) => calle([x, -50], [x, 50]))];
  assert.equal(atarCruces(C, todas), 3);
  assert.deepEqual(C[0].path.map((p) => p[0]), [0, 100, 200, 300, 400]);
});
test("si una ya tiene el vértice a menos de 1,5 m, la otra pasa por ése", () => {
  const C = [calle([-50, 0], [1, 0.4], [60, 0]), calle([0, -50], [0, 50])];
  atarCruces(C, todas);
  assert.equal(C[0].path.length, 3);
  assert.deepEqual(C[1].path[1], [1, 0.4]);
});
test("no ata lo que pasa a otro nivel, las casi paralelas ni las que ya comparten la punta", () => {
  const puente = calle([0, -50], [0, 50]);
  puente.p = { class: "minor", brunnel: "bridge" };
  assert.equal(atarCruces([calle([-50, 0], [50, 0]), puente], (p) => !p.brunnel), 0);
  assert.equal(atarCruces([calle([-50, 0], [50, 0]), calle([-50, -2], [50, 2])], todas), 0);
  const C = [calle([-50, 0], [0, 0], [50, 0]), calle([0, -50], [0, 0], [0, 50])];
  assert.equal(atarCruces(C, todas), 0);
  assert.equal(C[0].path.length + C[1].path.length, 6);
});
test("un tramo de largo cero (el mapa base repite vértices) no mete NaN", () => {
  const C = [calle([-50, 0], [0, 0], [0, 0], [50, 0]), calle([0, -50], [0, 50])];
  atarCruces(C, todas);
  assert.ok(C.flatMap((c) => c.path.flat()).every(Number.isFinite));
});
