import test from "node:test";
import assert from "node:assert";
import { abrir, enCuadro, ponerUsos } from "./usos.js";
const contains = (v, x, z) => x > v[0][0] && x < v[2][0] && z > v[0][1] && z < v[2][1];
const planta = (x, z, l, extra) => ({ x, z, area: l * l, h: 13, antes: 14, box: true, vertices: [[x - l / 2, z - l / 2], [x + l / 2, z - l / 2], [x + l / 2, z + l / 2], [x - l / 2, z + l / 2]], ...extra });
test("la tabla se abre y da metros de la tesela", () => {
  const m = abrir({ inst: [-316370, -606960, 10, 10], hiper: [-316370, -606950] }),
    ll = (x, z) => [-31.63 - z / 111000, -60.7 + x / 94000];
  const l = enCuadro(m, 0, 0, 1200, ll);
  assert.equal(l.length, 3);
  const i = l.find((q) => q[2] === "inst");
  assert.ok(Math.abs(i[0] - 376) < 2 && Math.abs(i[1] - 777) < 2, String(i));
});
test("cada uso deja la planta como corresponde", () => {
  const casa = planta(0, 300, 20),
    H = [planta(0, 0, 90), planta(200, 0, 90), planta(400, 0, 90), planta(600, 0, 90, { box: false }), planta(800, 0, 90), casa];
  ponerUsos(H, [[0, 0, "inst"], [200, 0, "galpon"], [400, 0, "hiper"], [600, 0, "hiper"], [0, 300, "inst"]], contains);
  assert.deepEqual(H.map((h) => !!h.box), [false, false, true, true, true, true]);
  assert.equal(H[0].institucion, true);
  assert.equal(H[0].h, 14);
  assert.equal(H[1].zone, "industrial");
  assert.equal(H[4].uso, undefined, "sin dato queda la regla");
  assert.equal(casa.uso, undefined, "una casa chica no cambia");
});
