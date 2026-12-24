import assert from "node:assert/strict";
import test from "node:test";
import { capaGruesa, columnaDeCapas, enNumeros, geologia, lineaDeNieve, nieve, ROCAS } from "./geologia.js";
import { snowline } from "./nieve.js";

test("roca de lugares conocidos", () => {
  for (const [lat, lon, code, id] of [
    [-31.61, -64.75, 16, "granito"], // Altas Cumbres
    [-26.0, -65.8, 3, "arenisca"], // Quebrada de las Conchas
    [-23.7, -65.6, 12, "multicolor"], // Lipán
    [-32.82, -69.9, 13, "volcanica"], // Puente del Inca
    [-46.5, -71, 4, "basalto"], // Santa Cruz
    [-40.6, -71.6, 5, "granodiorita"], // Siete Lagos
    [-54.7, -67.8, 5, "esquisto"], // Garibaldi
  ]) assert.equal(geologia(lat, lon, code).id, id);
  // Los biomas de siempre tienen todos su roca y los números son finitos.
  for (let c = 1; c <= 16; c++) assert.ok(enNumeros(geologia(-34, -62, c)).every(Number.isFinite));
  assert.ok(enNumeros(ROCAS.arenisca).slice(0, 6).every((v) => v > 0 && v < 1));
});
test("columna de capas: de 0 a 1 y siempre la misma", () => {
  const c = columnaDeCapas();
  assert.ok(c.every((v) => v >= 0 && v <= 1));
  assert.deepEqual(capaGruesa(100), capaGruesa(100 + 512));
});
test("nieve: en verano la línea de siempre; en invierno baja, más al sur y en la ladera sur", () => {
  for (const lat of [-22, -26, -33, -41, -50, -54.8]) {
    assert.ok(Math.abs(lineaDeNieve(lat, 2, snowline(lat)) - snowline(lat)) < 1);
    assert.ok(lineaDeNieve(lat, 7, snowline(lat)) <= snowline(lat));
  }
  assert.ok(lineaDeNieve(-33, 7, snowline(-33)) < 2600);
  // La primera parte de la tabla: al norte de su primera fila no se va de escala.
  assert.ok(lineaDeNieve(-21, 7, snowline(-21)) > 4500);
  assert.ok(lineaDeNieve(-24, 7, snowline(-24)) > lineaDeNieve(-28, 7, snowline(-28)));
  const l = 2000,
    n = Math.SQRT1_2 * 0.8,
    ny = Math.sqrt(1 - n * n);
  assert.ok(nieve(0, 1950, 0, 0, ny, n, l) > nieve(0, 1950, 0, 0, ny, -n, l) + 0.3);
  assert.equal(nieve(0, 3000, 0, 0, 0.3, 0.95, l), 0, "en un paredón no queda");
  assert.equal(nieve(0, 1000, 0, 0, 1, 0, Infinity), 0);
});
