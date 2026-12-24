// El bosque plantado a la espera de la foto aérea (bosque.js).
import test from "node:test";
import assert from "node:assert/strict";
import { fotoAlcanza, soltarBosque } from "./bosque.js";

test("la foto reemplaza el bosque sólo si midió árboles de verdad", () => {
  assert.ok(!fotoAlcanza(0, 5000) && !fotoAlcanza(300, 5000));
  assert.ok(fotoAlcanza(4000, 5000) && fotoAlcanza(0, 0));
});
test("soltar el bosque deja los otros árboles, sus troncos y sus celdas", () => {
  const plantado = { x: 1 }, calle = { x: 2 }, propia = {}, ajena = {}, malla = {}, tirados = [];
  const tile = {
    bosque: { group: malla, cells: [propia], trees: [plantado] },
    treeCells: [ajena, propia],
    treePosts: new Map([["0,0", [[1, 1, 0.2, plantado], [2, 2, 0.2, calle]]], ["1,0", [[17, 1, 0.2, plantado]]], ["2,0", [[33, 1, 0.1, null]]]]),
  };
  soltarBosque(tile, (g) => tirados.push(g));
  soltarBosque(tile, (g) => tirados.push(g));
  assert.deepEqual(tirados, [malla]);
  assert.deepEqual(tile.treeCells, [ajena]);
  assert.deepEqual([...tile.treePosts.keys()], ["0,0", "2,0"]);
  assert.equal(tile.treePosts.get("0,0")[0][3], calle);
});
