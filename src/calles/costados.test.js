import { test } from "node:test";
import assert from "node:assert/strict";
import { conFranja, costadosDeCentro, esComercio, marcarCentro, suelta } from "./costados.js";

const calle = (mas, clase = "secondary") => Object.assign([0, 0, 100, 0, 10, clase], { sides: [3, 2], ...mas }),
  luz = [[60, 5]];

test("en el centro, con las paredes sobre la vereda, la foto no saca la vereda", () => {
  const r = calle();
  assert.equal(costadosDeCentro([r], luz, () => [1, 1]), 2);
  assert.deepEqual(r.sides, [0, 0]);
});
test("cada lado por separado: enfrente hay un baldío", () => {
  const r = calle();
  costadosDeCentro([r], luz, (_, s) => (s < 0 ? [0, 0.1] : [0.8, 1]));
  assert.deepEqual(r.sides, [3, 0]);
});
test("con las casas atrás del jardín sólo vale al lado del semáforo, salvo en una avenida", () => {
  const cerca = calle({}, "minor"),
    lejos = calle({}, "minor"),
    avenida = calle();
  costadosDeCentro([cerca], luz, () => [0, 0.9]);
  costadosDeCentro([lejos], [[250, 0]], () => [0, 0.9]);
  costadosDeCentro([avenida], [[250, 0]], () => [0, 0.9]);
  assert.deepEqual([cerca.sides, lejos.sides, avenida.sides], [[0, 0], [3, 2], [0, 0]]);
});
test("no toca la tierra, la ruta de campo, el barrio sin semáforos ni lo medido como vereda", () => {
  for (const r of [calle({ dirt: true }), calle({ campo: 1 }), calle({}, "trunk")]) assert.equal(costadosDeCentro([r], luz, () => [1, 1]), 0);
  assert.equal(costadosDeCentro([calle()], [], () => [1, 1]), 0);
  assert.equal(costadosDeCentro([calle()], [[600, 0]], () => [1, 1]), 0);
  assert.equal(costadosDeCentro([calle({ sides: [1, 0] })], luz, () => [1, 1]), 0);
});
test("el centro es donde se juntan cuatro semáforos; ahí, o donde la foto no midió pasto, no hay franja", () => {
  const r = calle(),
    lejos = Object.assign([900, 0, 1000, 0, 10, "minor"], {}),
    luces = [[0, 0], [100, 0], [100, 90], [0, 90]];
  marcarCentro([r, lejos], luces);
  assert.deepEqual([!!r.centro, !!lejos.centro], [true, false]);
  const plaza = calle();
  marcarCentro([plaza], luces.slice(2));
  assert.ok(!plaza.centro);
  assert.deepEqual([conFranja(r, 0), conFranja(lejos, 0), conFranja({ verge: [10, null] }, 0), conFranja({ verge: [10, null] }, 1), conFranja({ verge: [40, 0] }, 0)], [false, true, false, true, true]);
});
test("sin semáforos en OSM (La Rioja) el centro lo dicen los comercios, también contra el borde de la tesela", () => {
  const locales = Array.from({ length: 45 }, (_, k) => [50 + 130 * Math.cos(k), 60 + 100 * Math.sin(k)]),
    centro = calle(),
    barrio = calle();
  marcarCentro([centro], [], locales);
  marcarCentro([barrio], [], locales.slice(0, 11));
  assert.deepEqual([!!centro.centro, !!barrio.centro], [true, false]);
  // La mitad de los locales queda en la tesela de al lado: la misma calle no puede cambiar por eso.
  const borde = calle();
  marcarCentro([borde], [], locales.filter((q) => q[1] >= 0).slice(0, 30), [-1000, 0, 2000]);
  assert.ok(borde.centro);
  // Y ahí la foto que midió pasto bajo los árboles tampoco manda.
  assert.equal(costadosDeCentro([centro], [], () => [1, 1]), 2);
});
test("cuentan los negocios y las oficinas, no las paradas, las plazas ni las escuelas", () => {
  assert.deepEqual([{ class: "shop" }, { class: "bank" }, { class: "bus", subclass: "bus_stop" }, { class: "park" }, { class: "school" }].map(esComercio), [true, true, false, false, false]);
});
test("una losa de 2 m entre dos calzadas está suelta; la que sigue en otro trozo, en el arco de la esquina o en la calle de al lado, no", () => {
  const si = (...a) => assert.equal(suelta(...a), true),
    no = (...a) => assert.equal(suelta(...a), false);
  si([2, 4], [0, 6], 40, [true, true]);
  si([0, 2], [0, 6], 6, [true, true]);
  no([2, 5], [0, 6], 40, [true, true]); // larga
  no([4, 6], [0, 6], 40, [true, true]); // sigue en el trozo que viene
  no([6, 8], [6, 12], 40, [true, true]); // venía del anterior
  no([4, 6], [0, 6], 6, [true, false]); // la misma calle sigue
  no([4, 6], [0, 9], 9, [true, true], [4, 3]); // de arco a arco
});
