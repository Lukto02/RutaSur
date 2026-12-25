// Los micros de larga distancia (micros.js): cuándo sale uno en vez del colectivo, y que no paren en las paradas de la ciudad.
import test from "node:test";
import assert from "node:assert/strict";
import { City } from "../transito/city.js";
import { modelFor } from "./models.js";
import { TRUCK_KINDS, truckColor, truckModel } from "./trucks.js";

test("en la ruta el colectivo es un micro; en la avenida y en las líneas de la ciudad, no", () => {
  const via = [0, 300, 0, -400, 9, "secondary", 0, 0, -400, 300],
    mundo = { tiles: new Map([["0,0", { roads: [via], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  via.oneway = 0;
  city.manage = () => {};
  city.tick(0, mundo, { x: 150, z: -150, h: 0, vx: 0, vz: 0 });
  const arco = city.graph.edges.get(via);
  let vio = null;
  city.view = { add: (c) => ((vio = c), null) };
  city.pickFor = () => "bus";
  const sale = (e, force = null) => {
    const r = { e: Object.assign(arco, { rural: false }, e), dir: 1, lane: 0, t0: 0, t1: arco.len };
    city.cars.length = 0;
    vio = null;
    city.spawn(r, 100, { x: 0, z: -100, fx: 0, fz: -1 }, force);
    return vio.ruta;
  };
  assert.equal(sale({ rank: 4, rural: true }), true);
  assert.equal(sale({ rank: 6, rural: false }), true);
  assert.equal(sale({ rank: 4, rural: false }), false);
  // Una línea (bus-transito.js) que va por autopista sigue siendo un colectivo.
  assert.equal(sale({ rank: 6 }, "bus"), false);
});
test("los micros: varios, con su color y dentro de lo legal", () => {
  const nombres = new Set(TRUCK_KINDS.micro.map((_, k) => modelFor("micro", k).name));
  assert.equal(nombres.size, 4);
  for (const n of nombres) {
    const m = truckModel(n);
    assert.ok(m.L > 12 && m.L < 15 && m.H <= 4.101 && m.truck, `${n} ${m.L} ${m.H}`);
    // Dobla las ruedas de adelante y gira las tres.
    const w = new Set(m.geometry.attributes.eje.array.filter((_, i) => i % 4 === 3));
    assert.ok(w.has(2) && w.has(3), n + " sin ruedas que giren");
  }
  assert.ok(new Set(Array.from({ length: 40 }, (_, k) => truckColor("micro-largo", k * 7.3))).size > 5);
});
