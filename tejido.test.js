import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cargarTejido, medir, ponerAlturas } from "./tejido.js";
const contains = (v, x, z) => {
  let d = false;
  for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < ((v[j][0] - v[i][0]) * (z - v[i][1])) / (v[j][1] - v[i][1]) + v[i][0]) d = !d;
  return d;
};
const cuadro = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];

test("tejido: la altura de la mayor parte y lo desparejo", () => {
  const altura = (x) => (x < 10 ? 5.6 : 39.2);
  assert.equal(medir(cuadro(20, 0, 10, 20), altura, contains).alto, 39.2);
  const [torre, mezcla, nada] = ponerAlturas([{ vertices: cuadro(20, 0, 10, 20), h: 6 }, { vertices: cuadro(0, 0, 20, 20), h: 6 }, { vertices: cuadro(0, 0, 9, 9), h: 6, osm: true }], altura, contains, true);
  assert.ok(torre.h > 39 && torre.known);
  assert.equal(mezcla.known, false, "la mezcla de casa y torre se parte en lotes");
  assert.ok(nada.h < 6.5);
  assert.equal(medir(cuadro(0, 0, 10, 10), () => 0, contains), null, "sin dato no se toca");
});
test("tejido: los archivos de la Ciudad dan torres en Santa Fe y nada fuera", async () => {
  const antes = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(readFileSync("public" + u));
  try {
    const ll = (la, lo) => (x, z) => [la - z / 111195, lo + x / 91600];
    const f = await cargarTejido(-250, -250, 500, ll(-34.578, -58.428));
    let max = 0;
    for (let x = -200; x < 200; x += 5) for (let z = -200; z < 200; z += 5) max = Math.max(max, f(x, z));
    assert.ok(max > 35 && max < 150, `torre de ${max} m`);
    assert.equal(await cargarTejido(0, 0, 500, ll(-34.92, -57.95)), null);
  } finally {
    globalThis.fetch = antes;
  }
});
