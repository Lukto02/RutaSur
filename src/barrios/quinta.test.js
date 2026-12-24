import { test } from "node:test";
import assert from "node:assert/strict";
import { markQuintas, quintaLots, nearGate, lineOffset, QUINTA } from "./quinta.js";

// Casas de 120 m² en grilla de paso `step` a los dos lados de una calle por z = 0 (de x = -200 a 200).
function houses(step, area = 120) {
  const out = [];
  for (let x = -260; x <= 260; x += step)
    for (const z of [-200, -150, -100, -60, -30, 30, 60, 100, 150, 200]) if (Math.abs(z) >= 20) out.push({ x, z, area });
  return out;
}
const street = (extra = {}) => Object.assign([-200, 0, 200, 0, 7, "minor"], { dirt: true }, extra);

test("quinta: lotes grandes dan calle de quinta; lotes de 10 m, campo o galpones, no", () => {
  const quinta = [street()];
  // Una casa cada 35 m en x y en las filas de z: unas 4 por hectárea.
  markQuintas(quinta, houses(35));
  assert.deepEqual(quinta[0].quinta, [true, true]);
  assert.ok(quinta[0].density[0] >= QUINTA.min && quinta[0].density[0] <= QUINTA.max);
  // Una cada 10 m: barrio común.
  const barrio = [street()];
  markQuintas(barrio, houses(10));
  assert.equal(barrio[0].quinta, null);
  assert.ok(barrio[0].density[0] > QUINTA.max);
  // Sin casas de un lado (campo): sólo el otro.
  const borde = [street()];
  markQuintas(borde, houses(35).filter((h) => h.z > 0));
  assert.deepEqual(borde[0].quinta, [false, true]);
  // Galpones grandes: parque industrial.
  const fabrica = [street()];
  markQuintas(fabrica, houses(35, 2000));
  assert.equal(fabrica[0].quinta, null);
  // Centro de un pueblo: pocas manchas, pero de 700 m² cada una (la cuadra entera junta), no es quinta.
  const centro = [street()];
  markQuintas(centro, houses(35, 700));
  assert.equal(centro[0].quinta, null);
  // Ni la vereda de la plaza, con esa cuadra enfrente.
  const plaza = [street()];
  markQuintas(plaza, [...houses(35, 700).filter((h) => h.z > 0), ...houses(35).filter((h) => h.z < 0)]);
  assert.equal(plaza[0].quinta, null);
  // Avenida asfaltada, privada o autopista: nunca.
  const otras = [street({ dirt: false, 5: "secondary" }), street({ private: true }), [-200, 0, 200, 0, 7, "motorway"]];
  markQuintas(otras, houses(35));
  assert.ok(otras.every((r) => !r.quinta));
});

test("quinta: lotes de 18 a 30 m, iguales cada vez, con el portón dentro del lote", () => {
  const r = street();
  const lots = quintaLots(r, 1);
  assert.ok(lots.length >= 12);
  for (const l of lots) {
    assert.ok(l.d - l.a >= 8 && l.d - l.a <= 39, `lote de ${l.d - l.a} m`);
    if (l.g0 != null) assert.ok(l.g0 > l.a && l.g1 < l.d && Math.abs(l.g1 - l.g0 - QUINTA.gate) < 1e-9);
  }
  // Contiguos y deterministas (otra calle igual da lo mismo).
  for (let k = 1; k < lots.length; k++) assert.equal(lots[k].a, lots[k - 1].d);
  assert.deepEqual(quintaLots(street(), 1), lots);
  assert.notDeepEqual(quintaLots(r, -1), lots);
  const g = lots.find((l) => l.g0 != null);
  assert.ok(nearGate(r, 1, (g.g0 + g.g1) / 2, 0));
  // La línea municipal: 3,8 m del borde, más lo que la calzada dibujada pasa del ancho de OSM.
  assert.equal(lineOffset(r), QUINTA.line);
  assert.equal(lineOffset(street({ ancho: 9 })), QUINTA.line + 1);
});
