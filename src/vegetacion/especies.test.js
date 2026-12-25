import test from "node:test";
import assert from "node:assert/strict";
import { ESPECIES, HOJA, temporada } from "./especies.js";
const E = ESPECIES,
  parte = (e, mes, lat, f) => Array.from({ length: 200 }, (_, k) => f(temporada(e, mes, lat, (k + 0.5) / 200))).reduce((a, b) => a + b, 0) / 200;
test("cada especie tiene hoja, color y porte válidos", () => {
  for (const [k, e] of Object.entries(E)) {
    assert.ok(e.capa >= 0 && e.capa < Object.keys(HOJA).length, k);
    assert.ok(e.color.length === 3 && e.color.every((v) => v > 0 && v < 0.4), k);
    if (e.caduca) assert.equal(e.otono.length, 3, k);
    if (e.flor) assert.ok(e.flor[2] > e.flor[1] && e.flor[1] >= 1 && e.flor[2] < 18 && e.flor[3] > 0, k);
  }
});
test("en julio los plátanos están pelados y los eucaliptos no; en enero, todos con hoja", () => {
  assert.equal(parte(E.platano, 7.5, -34.6, (t) => t.hoja), 0);
  for (const [k, e] of Object.entries(E)) {
    if (!e.caduca) assert.equal(parte(e, 7.5, -34.6, (t) => t.hoja), 1, k);
    assert.equal(parte(e, 1.5, -34.6, (t) => t.hoja), 1, k);
    assert.equal(parte(e, 1.5, -34.6, (t) => t.seca), 0, k);
  }
});
test("en el norte los caducos conservan buena parte de la hoja", () => {
  assert.ok(parte(E.timbo, 7.5, -26, (t) => t.hoja) > 0.4);
});
test("jacarandás en noviembre, lapachos en agosto y ceibos en verano; fuera de fecha, nada", () => {
  const flor = (e, m) => parte(e, m, -34.6, (t) => (t.flor ? 1 : 0));
  assert.ok(flor(E.jacaranda, 11.3) > 0.6 && flor(E.jacaranda, 2) === 0 && flor(E.jacaranda, 7) === 0);
  assert.ok(flor(E.lapachoRosa, 8.5) > 0.6 && flor(E.lapachoRosa, 12.5) === 0);
  assert.ok(flor(E.ceibo, 12.8) > 0.3 && flor(E.ceibo, 1.2) > 0.3 && flor(E.ceibo, 6) === 0); // cruza el año nuevo
});
test("la lenga se pone colorada en abril, y el otoño del sur llega antes que el de la pampa", () => {
  const abril = temporada(E.lenga, 4.6, -54.8, 0.5);
  assert.ok(abril.seca > 0.4 && abril.tono[0] > 3 * abril.tono[1]);
  assert.ok(temporada(E.alamo, 4.6, -50, 0.5).seca > temporada(E.alamo, 4.6, -34, 0.5).seca);
});
test("de un día para otro nada cambia de golpe", () => {
  for (const e of [E.platano, E.lenga, E.alamo])
    for (let m = 1; m < 12.95; m += 0.05) {
      const a = temporada(e, m, -38, 0.4), b = temporada(e, m + 0.05, -38, 0.4);
      assert.ok(Math.abs(a.seca - b.seca) < 0.2 && Math.abs(a.hoja - b.hoja) < 0.35, `${e.nombre} ${m}`);
    }
});
