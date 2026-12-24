import test from "node:test";
import assert from "node:assert/strict";
import { Graph } from "./city.js";
import { camino, ubicar } from "./camino.js";
const calle = (x, z, u, v, o = {}) => Object.assign([x, z, u, v, o.w ?? 8, o.clase ?? "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...o });
const red = (roads) => {
  const g = new Graph();
  g.build([{ roads, mx: 0, mz: 0 }]);
  return g;
};
// Manzanas de 100 m con manos alternadas, como en cualquier ciudad de acá.
function damero(n = 6) {
  const r = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) r.push(calle(i * 100, j * 100, i * 100, (j + 1) * 100, { oneway: i % 2 ? 1 : -1 }), calle(j * 100, i * 100, (j + 1) * 100, i * 100, { oneway: i % 2 ? 1 : -1 }));
  return red(r);
}
const legal = (c) => c.tramos.every(({ e, dir }) => !e.oneway || e.oneway === dir);
test("en un damero nunca manda de contramano, desde y hacia cualquier cuadra", () => {
  const g = damero();
  let n = 0;
  for (let a = 0; a < 6; a++)
    for (let b = 0; b < 6; b++)
      for (const h of [0, Math.PI / 2, Math.PI]) {
        const c = camino(g, a * 100 + 50, 300, h, 200, b * 100 + 40);
        assert.ok(c && legal(c) && c.llega, `${a} ${b}`);
        for (let i = 1; i < c.tramos.length; i++) {
          const p = c.tramos[i - 1], q = c.tramos[i];
          assert.equal(p.dir > 0 ? p.e.b : p.e.a, q.dir > 0 ? q.e.a : q.e.b, "los tramos se siguen");
        }
        n++;
      }
  assert.equal(n, 108);
});
test("no manda a pegar la vuelta a mitad de cuadra si se puede dar vuelta a la manzana", () => {
  const r = [];
  for (let i = 0; i <= 3; i++) for (let j = 0; j < 3; j++) r.push(calle(i * 100, j * 100, i * 100, (j + 1) * 100), calle(j * 100, i * 100, (j + 1) * 100, i * 100));
  // Mirando al este en z = 100; el destino quedó 30 m atrás.
  const c = camino(red(r), 150, 102, Math.PI / 2, 120, 100);
  assert.equal(c.tramos[0].dir * c.tramos[0].e.ux, 1);
  assert.ok(c.tramos.length > 3);
});
test("la línea va por la mano derecha en doble mano y por el medio en mano única", () => {
  const g = red([calle(0, 0, 200, 0, { w: 8 }), calle(200, 0, 200, 200, { w: 8 })]),
    c = camino(g, 10, 2, Math.PI / 2, 200, 150);
  // Al este la derecha es el sur (+z); al sur, el oeste (-x).
  assert.deepEqual(c.puntos.slice(1).map((q) => q.map(Math.round)), [[198, 2], [198, 150]]);
  const u = camino(red([calle(0, 0, 200, 0, { oneway: 1 })]), 10, 0, Math.PI / 2, 150, 0);
  assert.deepEqual(u.puntos.at(-1), [150, 0]);
});
test("entre dos calzadas de una avenida elige la que pisa el auto, y avisa si va de contramano", () => {
  const g = red([calle(0, 0, 300, 0, { oneway: 1, clase: "primary" }), calle(300, -14, 0, -14, { oneway: 1, clase: "primary" })]);
  const a = ubicar(g, 100, 1, Math.PI / 2);
  assert.ok(a.e.az === 0 && !a.contramano);
  const b = ubicar(g, 100, -14, Math.PI / 2);
  assert.ok(b.e.az === -14 && b.contramano);
});
test("sin salida: vuelve por la misma calle; sin camino legal, null", () => {
  const g = red([calle(0, 0, 100, 0), calle(0, 0, 0, 100)]);
  const c = camino(g, 60, 0, Math.PI / 2, 0, 80);
  assert.ok(c && legal(c));
  const s = red([calle(0, 0, 100, 0, { oneway: 1 }), calle(100, 0, 200, 0, { oneway: -1 })]);
  assert.equal(camino(s, 20, 0, Math.PI / 2, 180, 0, { cerca: 10 }), null);
});
