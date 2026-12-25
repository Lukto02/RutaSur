import { test } from "node:test";
import assert from "node:assert/strict";
import { juntasDe, zanjas } from "./juntas.js";

test("el puente lleva junta en cada estribo y una cada viga; la calle, ninguna", () => {
  assert.deepEqual(juntasDe({ bridge: 0, lengthM: 100 }), []);
  const j = juntasDe({ bridge: 1, lengthM: 100, abutA: true, abutB: true });
  assert.equal(j.length, 5);
  assert.ok(j[0] < 1 && j.at(-1) > 99);
  for (let i = 1; i < j.length; i++) assert.ok(j[i] - j[i - 1] > 18 && j[i] - j[i - 1] < 31);
  // El que sigue en otro puente no repite la de la unión.
  assert.equal(juntasDe({ bridge: 1, lengthM: 50, abutA: true }).length, 2);
});

const cuadras = (vieja, w = 7) => {
  let n = 0;
  for (let c = 0; c < 400; c++) for (let t = 0; t < 96; t += 6) for (const q of zanjas({ x: c * 113, z: c * 31, t, end: t + 6, L: 96, w, vieja })) {
    n += !q.largo;
    assert.ok(q.a >= t && q.b <= t + 6 && q.a < q.b && q.o0 < q.o1 && Math.max(-q.o0, q.o1) <= w / 2 - 0.55, JSON.stringify(q));
  }
  return n;
};
test("zanjas: adentro del trozo y de la calzada sin la cuneta, cerca de una por cuadra donde más hay y ninguna donde no se trabajó", () => {
  const n = cuadras(1) / 400;
  assert.ok(n > 0.7 && n < 1.8, n);
  assert.equal(cuadras(0), 0);
  assert.equal(cuadras(1, 4), 0); // en un pasaje no entra
});
test("la zanja a lo largo no cambia de lado a mitad de cuadra", () => {
  for (let c = 0; c < 200; c++) {
    const l = [];
    for (let t = 0; t < 96; t += 6) l.push(...zanjas({ x: c * 71, z: c, t, end: t + 6, L: 96, w: 8, vieja: 1 }).filter((q) => q.largo));
    assert.ok(new Set(l.map((q) => q.o0)).size <= 1);
  }
});
