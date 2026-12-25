import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { cuantaSal, SALAR_GLSL, sales } from "./agua-salar.js";

const lin = (...c) => c.map((v) => ((v /= 255), v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
test("salar: la foto blanca y llana es sal; el humedal verde, la laguna y la ladera, no", () => {
  // Colores medidos en el Sentinel-2 sin nubes de 2020 (EOX).
  assert.ok(cuantaSal(lin(255, 255, 255)) > 0.99, "Salinas Grandes de Jujuy");
  assert.ok(cuantaSal(lin(207, 190, 170)) > 0.4, "Arizaro: sal sucia");
  // Percentil 50 de cada salar, y la tierra más clara de la Puna (los midió "naturaleza 2").
  for (const c of [[239, 221, 196], [229, 205, 180]]) assert.ok(cuantaSal(lin(...c)) > 0.9, c.join());
  assert.equal(cuantaSal(lin(174, 146, 97)), 0, "tierra de la Puna");
  for (const [n, c] of Object.entries({ ibera: [39, 43, 18], delta: [68, 73, 34], bebedero: [96, 91, 60], llancanelo: [123, 132, 77], ambargasta: [113, 115, 83] })) assert.equal(cuantaSal(lin(...c)), 0, n);
  assert.equal(cuantaSal(lin(255, 255, 255), 0.12), 0, "nieve en una ladera de 28 grados");
});
test("salar: el sombreador del suelo hace la misma cuenta, y sólo en las teselas con humedal", () => {
  for (const n of ["smoothstep(.36,.62,", "smoothstep(.38,.62,", "smoothstep(.03,.09,"]) assert.ok(SALAR_GLSL.includes(n), n);
  const w = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8");
  assert.match(w, /p\.class === "wetland"\) sal\.value = 1/);
  assert.match(w, /if\(salK>\.5\)/);
  assert.match(w, /shader\.uniforms\.salK = sal/);
  assert.match(w, /uniform float salK/);
});
test("salar: en la sal no se planta nada", () => {
  assert.deepEqual([...sales(Uint8ClampedArray.from([255, 255, 255, 255, 113, 115, 83, 255, 221, 214, 205, 255]))], [1, 0, 1]);
  const w = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8");
  assert.match(w, /if \(salada\?\.\[v \* 256 \+ u\]/);
});
test("salar: el pasto de Ultra lee la cobertura marcada; la tesela vuelve a la original apenas se plantan los árboles", () => {
  const w = readFileSync(new URL("../mapa/world.js", import.meta.url), "utf8"), p = readFileSync(new URL("../graficos/cine-pasto.js", import.meta.url), "utf8");
  assert.match(w, /for \(let k = 0; k < paso; k\+\+\) classes\.fill\(80,/, "el bloque entero, no un punto de cada cuatro");
  assert.match(w, /tile\.cover = tile\.marcada = \{ \.\.\.seco, classes \}/);
  assert.match(p, /t\?\.marcada;\s+d\[[^\]]+\] = k && sampleClass\(k\.classes, k\.n, t\.X, t\.Z, world\.size, ax, az\) === 80 \? 255/);
});
