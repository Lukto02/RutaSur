import test from "node:test";
import assert from "node:assert/strict";
import { Vitrina, autosCerca, libres } from "./vitrina.js";

const p = { x: 0, z: 0 };
// Un estacionado a la derecha y otro atrás, de los que dan los sólidos (con auto) y del tránsito.
const autos = autosCerca(p, [[2.6, -1.4, 2.6, 1.4, 0.88, {}], [-9, 0, -9, 1, 0.1]], [{ x: 0, z: 5.6, h: 0, half: 2.2, wid: 0.9 }, { x: 60, z: 0, h: 0, half: 2, wid: 0.9 }], 7);

test("sólo cuentan los autos cercanos, no los postes", () => assert.equal(autos.length, 2));
test("con un auto al lado y otro atrás, el resto de la vuelta queda libre", () => {
  const v = libres(p, autos, 6.4),
    n = v.filter(Boolean).length;
  assert.ok(n > 24 && n < 60, `libres ${n} de 72`);
  assert.equal(v[0], false); // atrás
  assert.equal(v[54], false); // a la derecha
  assert.equal(v[18], true); // a la izquierda
});
test("arrancando tapada sale en menos de un segundo y no vuelve a taparse en dos minutos", () => {
  const v = new Vitrina(),
    ve = libres(p, autos, 6.4),
    ver = () => ve,
    en = (a) => ve[((Math.round((a / (2 * Math.PI)) * 72) % 72) + 72) % 72];
  let a = 0,
    salio = 0,
    min = 9,
    max = -9;
  for (let t = 0; t < 120; t += 1 / 60) {
    a = v.gira(a, 1 / 60, ver);
    if (en(a)) salio ||= t;
    if (salio) {
      assert.ok(en(a), `tapada a los ${t.toFixed(1)} s`);
      min = Math.min(min, a);
      max = Math.max(max, a);
    }
  }
  assert.ok(salio > 0 && salio < 1);
  assert.ok(max - min > 1, "se quedó quieta");
});
test("sin nadie cerca da la vuelta entera", () => {
  const v = new Vitrina();
  let a = 0;
  for (let t = 0; t < 40; t += 1 / 60) a = v.gira(a, 1 / 60, () => libres(p, [], 6.4));
  assert.ok(a > 2 * Math.PI);
});
