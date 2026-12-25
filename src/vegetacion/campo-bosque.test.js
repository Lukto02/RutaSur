// El bosque plantado a la espera de la foto aérea (bosque.js).
import test from "node:test";
import assert from "node:assert/strict";
import * as bosque from "./bosque.js";
const { esMata, soltarBosque } = bosque;

// Una tesela de 1.000 m con un árbol cada 5 m en la mitad izquierda, y su foto en celdas de 8 m: el monte, oscuro y rugoso.
const S = 1000, n = 125, grilla = (x0, x1, paso) => Array.from({ length: Math.floor((x1 - x0) / paso) * Math.floor(S / paso) }, (_, k) => ({ x: x0 + 1 + (k % Math.floor((x1 - x0) / paso)) * paso, z: 1 + Math.floor(k / Math.floor((x1 - x0) / paso)) * paso })),
  tono = (de = () => [38, 11]) => { const luz = new Uint8Array(n * n), grano = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) [luz[k], grano[k]] = de(((k % n) + 0.5) * 8, (Math.floor(k / n) + 0.5) * 8); return { n, luz, grano }; },
  quedan = (P, M, foto) => bosque.completan(P, M, bosque.claros(foto, P, 0, 0, S));
test("un bosque cerrado del que la foto midió sólo los bordes se completa", () => {
  // La RP 65: medidas de más de un lado y casi ninguna en el resto. Por tesela entera (medidos ≥ 40 %) se tiraba todo.
  const P = grilla(0, 500, 5), M = grilla(0, 100, 3.3), r = quedan(P, M, tono());
  assert.ok(M.length > P.length * 0.4, "el caso tiene que pasar el umbral viejo");
  assert.ok(!r.some((t) => t.x < 80), "donde la foto midió, manda la foto");
  assert.equal(r.filter((t) => t.x > 130).length, P.filter((t) => t.x > 130).length, "y donde no, no se pierde ninguno");
});
test("en los claros de la foto no se planta: playa, campo y potrero", () => {
  const P = grilla(0, 1000, 5), en = (x) => (x < 700 ? [38, 11] : x < 800 ? [125, 14] : x < 900 ? [48, 1] : [0, 0]), r = quedan(P, [], tono(en));
  assert.ok(!r.some((t) => t.x > 705 && t.x < 895));
  assert.ok(r.some((t) => t.x > 920), "sin dato en la foto no es un claro");
  assert.equal(r.filter((t) => t.x < 695).length, P.filter((t) => t.x < 695).length);
  // Si la cobertura ve monte en un campo claro, la referencia no puede ser el campo.
  assert.equal(quedan(P, [], tono(() => [170, 9])).length, 0);
});
test("una zona tiznada sin dato no es un lago ni cambia la referencia", () => {
  // Calamuchita: medio vuelo casi negro y liso. Se perdían los 81 árboles de alrededor del auto, y el monte de al lado pasaba por claro.
  const P = grilla(0, 1000, 5), r = quedan(P, [], tono((x) => (x < 700 ? [5, 0] : [45, 12])));
  assert.equal(r.length, P.length);
});
test("completar no encima árboles ni saca nada sin foto", () => {
  const P = grilla(0, 500, 5), M = [{ x: 251, z: 251 }];
  assert.ok(quedan(P, M, tono()).every((t) => Math.hypot(t.x - 251, t.z - 251) > 3));
  assert.equal(bosque.completan(P, [], bosque.claros(undefined, P, 0, 0, S)).length, P.length);
  assert.deepEqual(quedan([], M, tono()), []);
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
test("en zona árida la foto no convierte jarillas y cardones en árboles; en la húmeda manda ella", () => {
  const campo = (monte) => (x) => (monte && x > 100 ? 1 : 2); // 1: árboles, 2: arbustos
  assert.ok(esMata(campo(false), "monte", 50, 0) && esMata(campo(true), "puna", 50, 0));
  assert.ok(!esMata(campo(true), "monte", 90, 0), "a 10 m de una alameda es un árbol");
  assert.ok(!esMata(campo(false), "pampa", 50, 0));
  assert.ok(esMata((x) => (Math.abs(x) < 8 ? 5 : 6), "monte", 4, 0), "al lado de una ruta, que figura como construida, sigue siendo mata");
  assert.ok(!esMata(() => 5, "monte", 4, 0), "en un pueblo, árbol");
  assert.ok(!esMata(() => 0, "monte", 50, 0), "sin cobertura decide la foto");
});
