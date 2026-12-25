import { test } from "node:test";
import assert from "node:assert/strict";
import { aTramo, chapa, lleva, marcarCurvas } from "./guardarrail.js";

const tramo = (x, z, u, v, mas) => Object.assign([x, z, u, v, 7.6, "motorway"], mas);

test("en la llanura no va; en terraplén, ladera, ciudad y cerca de un puente sí", () => {
  assert.equal(lleva({}), false);
  assert.equal(lleva({ sube: 0.3, cae: 0.9, puente: 200 }), false);
  for (const q of [{ urbana: true }, { sube: 1.5 }, { cae: 3 }, { puente: 20 }]) assert.equal(lleva(q), true);
});

test("en la curva va sólo del lado de afuera, sin importar para dónde está dibujado el tramo", () => {
  const R = 300,
    p = (k) => [R * Math.cos(k * 0.1), R * Math.sin(k * 0.1)],
    arco = Array.from({ length: 10 }, (_, k) => tramo(...p(k), ...p(k + 1))),
    otro = arco.map((r) => tramo(r[2], r[3], r[0], r[1]));
  marcarCurvas(arco);
  marcarCurvas(otro);
  assert.ok(Math.abs(Math.abs(arco[5].dobla) - 1 / R) < 0.0006, String(arco[5].dobla));
  const afuera = [1, -1].filter((lado) => lleva({ dobla: arco[5].dobla, lado }));
  assert.equal(afuera.length, 1);
  // pt(t, +o) es la derecha: (-dz, dx). Tiene que quedar más lejos del centro.
  const r = arco[5],
    L = Math.hypot(r[2] - r[0], r[3] - r[1]),
    n = [-(r[3] - r[1]) / L, (r[2] - r[0]) / L];
  assert.ok(Math.hypot(r[0] + afuera[0] * n[0] * 5, r[1] + afuera[0] * n[1] * 5) > R);
  assert.ok(lleva({ dobla: otro[5].dobla, lado: -afuera[0] }));
});

test("un quiebre suelto de OSM en una recta larga no es una curva", () => {
  const recta = [tramo(0, 0, 100, 0), tramo(100, 0, 125, 1), tramo(125, 1, 225, 1)];
  marcarCurvas(recta);
  for (const r of recta) for (const lado of [1, -1]) assert.equal(lleva({ dobla: r.dobla, lado }), false);
});

test("la chapa es una onda y en el terminal baja a tierra", () => {
  const q = [];
  chapa({ quad: (...a) => q.push(a) }, (t, o, h) => [t, h, o], 0, 6, 0, 1);
  assert.equal(q.length, 4);
  assert.ok(q.every(([a, b]) => a[1] === 0 && b[1] > 0.5));
  assert.equal(aTramo(5, 3, [tramo(0, 0, 10, 0)]), 3);
});
