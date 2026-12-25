// El reloj del tablero (tablero.js).
import test from "node:test";
import assert from "node:assert/strict";
import { ROJO, arco, escala, marcas } from "./tablero.js";

test("tablero: la escala es la del motor: del ralentí al corte, con un número cada mil", () => {
  for (const corte of [4600, 5600, 6800, 8200]) {
    const l = marcas(corte);
    assert.ok(l.every((m) => m.k > 0 && m.k <= 1.0001), "corte " + corte);
    assert.deepEqual(l.filter((m) => m.n).map((m) => m.n), Array.from({ length: Math.floor(corte / 1000) }, (_, i) => i + 1));
  }
});
test("tablero: el arco no da la vuelta al revés", () => {
  // 250° es arco grande; el pedacito rojo, no.
  assert.match(arco(0, 1), / 0 1 1 /);
  assert.match(arco(ROJO, 1), / 0 0 1 /);
});
test("tablero: se rearma sólo al cambiar de motor", () => {
  const svg = {};
  assert.ok(escala(svg, 6800));
  assert.match(svg.innerHTML, /pathLength="100"/);
  assert.equal(escala(svg, 6820), false);
  assert.ok(escala(svg, 5600));
});
