// node --test desencimar.test.js
import test from "node:test";
import assert from "node:assert/strict";
import { desencimar, fueraDeLugar } from "./desencimar.js";
import { enLadera } from "../barrios/cuadra.js";

const caja = (x0, z0, x1, z1, o = {}) => ({ vertices: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], x: (x0 + x1) / 2, z: (z0 + z1) / 2, h: 6, area: (x1 - x0) * (z1 - z0), ...o });
const limites = (h) => [0, 1].flatMap((e) => [Math.min(...h.vertices.map((p) => p[e])), Math.max(...h.vertices.map((p) => p[e]))]);

test("la huella del satélite cede ante el edificio de OSM y queda pegada a su pared", () => {
  const [a, b] = desencimar([caja(8, 0, 24, 10), caja(0, 0, 12, 10, { osm: true })]);
  assert.deepEqual(limites(b), [0, 12, 0, 10]);
  const [x0, x1] = limites(a);
  assert.ok(x0 >= 12 && x0 < 12.2 && x1 === 24, `${x0} ${x1}`);
  assert.ok(Math.abs(a.area - 120) < 2 && a.x > 17);
});
test("la misma casa dos veces queda una, con la altura que se conoce", () => {
  const r = desencimar([caja(1, 1, 11, 11, { h: 12, known: true }), caja(0, 0, 10.5, 10.5, { osm: true, known: false, h: 3.4 })]);
  assert.equal(r.length, 1);
  assert.equal(r[0].osm, true);
  assert.equal(r[0].h, 12);
});
test("una torre sobre su basamento queda, y las medianeras que apenas se tocan no se mueven", () => {
  const base = caja(0, 0, 40, 40, { osm: true }), torre = caja(10, 10, 25, 25, { osm: true, tagged: true, h: 60 });
  assert.equal(desencimar([base, torre]).length, 2);
  const p = caja(0, 0, 10, 10), q = caja(9.95, 0, 20, 10);
  assert.deepEqual(desencimar([p, q]).map(limites), [[0, 10, 0, 10], [9.95, 20, 0, 10]]);
});
test("una planta en L no pierde el lote que tiene en el hueco", () => {
  const L = { vertices: [[0, 0], [30, 0], [30, 10], [10, 10], [10, 30], [0, 30]], x: 12, z: 12, h: 6, osm: true };
  const r = desencimar([L, caja(12, 12, 28, 28)]);
  assert.equal(r.length, 2);
  assert.deepEqual(limites(r[1]), [12, 28, 12, 28]);
});
test("lo de OSM de la tesela de al lado también manda y no sale repetido", () => {
  const r = desencimar([caja(0, 0, 12, 10)], [caja(9, 0, 30, 10, { osm: true })]);
  assert.equal(r.length, 1);
  assert.ok(limites(r[0])[1] <= 9);
});
test("ni astillas ni agujas; una torre etiquetada o pegada a otra alta conserva su alto", () => {
  assert.equal(desencimar([caja(0, 0, 20, 1), caja(0, 50, 2.5, 53)]).length, 0);
  assert.ok(desencimar([caja(0, 0, 6, 6, { h: 48 })])[0].h < 7);
  assert.equal(desencimar([caja(0, 0, 6, 6, { h: 48, tagged: true })])[0].h, 48);
  assert.equal(desencimar([caja(0, 0, 20, 20, { h: 48 }), caja(20.1, 0, 26, 6, { h: 48 })])[1].h, 48);
});
test("ni sobre las vías ni en el agua, salvo lo de OSM", () => {
  const vias = [[[-50, 5], [50, 5]]], agua = (x) => x > 100;
  const r = fueraDeLugar([caja(0, 0, 10, 10), caja(0, 0, 10, 10, { osm: true }), caja(0, 10, 10, 20), caja(110, 0, 120, 10)], { vias, agua });
  assert.deepEqual(r.map((h) => [h.x, h.z, !!h.osm]), [[5, 5, true], [5, 15, false]]);
});
test("el relleno no se mete en el agua ni con una esquina, ni pisa una fuente; rozar la orilla, sí", () => {
  const orilla = (x) => x - 100, agua = (x) => orilla(x) > -0.5,
    hondo = (x, z) => orilla(x) > 1 || Math.hypot(x - 50, z - 50) < 3,
    casas = [caja(80, 0, 102.5, 40), caja(80, 60, 100.6, 100), caja(52, 40, 70, 60), caja(40, 40, 60, 60), caja(0, 0, 10, 10), caja(80, 0, 102.5, 40, { osm: true })];
  assert.deepEqual(fueraDeLugar(casas, { agua, hondo }).map((h) => casas.indexOf(h)), [1, 4, 5]);
});
test("en ladera la casa asoma: sube poco si tiene frente y suma un piso si hace falta; en llano no cambia", () => {
  const v = caja(0, 0, 10, 12).vertices;
  assert.deepEqual(enLadera(v, () => 3, 3, 3.2, true), { y: 3, h: 3.2 });
  for (const m of [0.2, 0.35, 0.5]) for (const frente of [true, false]) {
    const y0 = frente ? 0 : 6 * m, r = enLadera(v, (x, z) => z * m, y0, 3.2, frente);
    assert.ok(r.y + r.h > 12 * m + 1, `${m} ${frente}: ${r.y} ${r.h}`);
    assert.ok(r.y - y0 <= (frente ? 1.2 : 4) + 1e-9);
  }
});
