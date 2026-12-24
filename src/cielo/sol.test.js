import test from "node:test";
import assert from "node:assert/strict";
import { haciaElSol, jornada, paradas } from "./sol.js";
const BA = { lat: -34.6, lon: -58.4 }, cerca = (a, b, t, m) => assert.ok(Math.abs(a - b) < t, `${m}: ${a.toFixed(2)} y no ${b}`);
test("salida y puesta como en el almanaque", () => {
  // Servicio de Hidrografía Naval, con menos de un cuarto de hora de error (acá no cuentan la refracción ni el tamaño del sol).
  const dic = jornada({ ...BA, mes: 11.7 }), jun = jornada({ ...BA, mes: 5.7 }), ush = jornada({ lat: -54.8, lon: -68.3, mes: 11.7 });
  cerca(dic.sale, 5.63, 0.25, "sale en diciembre"), cerca(dic.pone, 20.1, 0.25, "pone en diciembre");
  cerca(jun.sale, 8.0, 0.25, "sale en junio"), cerca(jun.pone, 17.83, 0.25, "pone en junio");
  cerca(ush.pone, 22.18, 0.4, "Ushuaia en diciembre");
});
test("sale por el este, al mediodía está al norte y se pone al oeste", () => {
  for (const mes of [0.5, 5.5]) {
    const l = { ...BA, mes }, { sale, pone } = jornada(l), a = haciaElSol(sale, l), n = haciaElSol((sale + pone) / 2, l), p = haciaElSol(pone, l);
    assert.ok(a[0] > 0.7 && p[0] < -0.7 && n[2] < 0 && Math.abs(n[0]) < 0.05);
    cerca(a[1], 0, 0.03, "horizonte"), cerca(Math.hypot(...n), 1, 1e-9, "unitario");
  }
  assert.ok(haciaElSol(13, { ...BA, mes: 5.7 })[1] < haciaElSol(13, { ...BA, mes: 11.7 })[1]);
});
test("las paradas de la N van en orden y la noche es noche", () => {
  for (const [lat, lon] of [[-34.6, -58.4], [-54.8, -68.3], [-22.1, -65.6]]) for (let mes = 0; mes < 12; mes++) {
    const h = paradas({ lat, lon, mes });
    assert.ok(h.every((v, k) => !k || v > h[k - 1]), h.map((v) => v.toFixed(1)).join(" "));
    assert.ok(haciaElSol(h[4], { lat, lon, mes })[1] < -0.09, `${lat} ${mes} ${h[4].toFixed(1)}`);
  }
});
