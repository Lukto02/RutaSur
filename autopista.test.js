// Casas contra las calzadas elevadas (clipSteps): ninguna pisa una autopista ni asoma por un puente.
import test from "node:test";
import assert from "node:assert/strict";
import { cornerSpot } from "./streetnames.js";

// suburb.js pinta sus texturas al importarse: un lienzo que acepta todo.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { clipToRoads } = await import("./suburb.js");
const casa = (x, h) => ({ x: x + 5, z: 0, h, vertices: [[x, -5], [x + 10, -5], [x + 10, 5], [x, 5]] });
const puente = (clase) => Object.assign([0, -50, 0, 50, 12, clase, -6, 6, -50, 50], { bridge: 1, start: 6.2, end: 6.2, lengthM: 100 });
const borde = (h) => Math.min(...h.vertices.map((p) => p[0]));
test("la casa que asoma por un viaducto se recorta al borde", () => {
  const [h] = clipToRoads([casa(4, 8)], [puente("motorway")]);
  assert.ok(borde(h) >= 6.9, `queda en ${borde(h)}`);
});
test("debajo de una autopista no queda ninguna, tampoco baja", () => assert.equal(clipToRoads([casa(-4, 3)], [puente("motorway")]).length, 0));
test("la que entra entera debajo de un puente común se queda", () => {
  const c = casa(-4, 2.5);
  assert.deepEqual(clipToRoads([c], [puente("primary")]), [c]);
  assert.equal(clipToRoads([casa(-4, 9)], [puente("primary")]).length, 0);
});
const { acunar, cunaEn } = await import("./bocina.js");
test("de 5 a 3 carriles la calzada se cierra de a poco, también si sigue en otro tramo", () => {
  const via = (x, u, w) => Object.assign([x, 0, u, 0, w, "motorway"], { oneway: 1 }),
    R = [via(-100, 0, 20), via(0, 30, 13), via(30, 300, 13)];
  acunar(R, (x, z) => R.filter((r) => (r[0] === x && r[1] === z) || (r[2] === x && r[3] === z)));
  assert.ok(Math.abs(cunaEn(R[1], 0) - 3.5) < 1e-9);
  assert.ok(Math.abs(cunaEn(R[1], 30) - cunaEn(R[2], 0)) < 1e-9 && cunaEn(R[2], 0) > 1);
  assert.equal(cunaEn(R[2], 120), 0);
  assert.equal(R[0].cuna, undefined);
});
const { compatible } = await import("./rasante.js");
test("en la cuña de un viaducto hay piso hasta el borde ensanchado, y no más allá", () => {
  const r = [0, 0, 100, 0, 13.2, "motorway"];
  assert.equal(compatible(r, 6.2, 6.2, 9), false);
  assert.equal(compatible(r, 6.2, 6.2, 9, 3), true);
  assert.equal(compatible(r, 6.2, 6.2, 10, 3), false);
});
