import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { Neighborhood } = await import("./suburb.js");

// Seis cuadras de casas y torres a los dos lados de una calle, repartidas en varias celdas de 128 m.
function barrio(ll = [-31.419, -64.193]) {
  const houses = [];
  for (let k = 0; k < 70; k++)
    for (const lado of [-1, 1]) {
      const x = k * 11, a = lado * 8, b = lado * (20 + ((k * 7) % 5) * 4), v = [[x, a], [x + 11, a], [x + 11, b], [x, b]];
      houses.push({ vertices: lado > 0 ? v : v.reverse(), h: [3.2, 6.4, 3.2, 12.6, 27, 9.4][(k * 5 + lado + 1) % 6], x: x + 5.5, z: (a + b) / 2, area: 11 * Math.abs(b - a), coverage: 0.6, poiNear: k % 9 });
    }
  const group = new T.Group();
  const n = new Neighborhood(group, houses, [], (x) => 0.02 * x, (x, z, r = 0) => Math.abs(z) < 5 + r && [-500, 0, 900, 0, 10, "secondary"], [], { all: 400, shops: [] });
  n.ll = () => ll;
  return { n, group, cells: [...n.cells.values()] };
}
// Todo lo que una celda deja: los bytes de cada malla, en orden, y las paredes para chocar.
const huella = (c) => JSON.stringify([c.meshes.map((m) => Object.entries(m.geometry.attributes).map(([k, a]) => [k, Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength).toString("base64")]).concat([["i", m.geometry.index ? Buffer.from(m.geometry.index.array.buffer).toString("base64") : ""]])), c.edges]);
// Un reloj que avanza 1 ms cada vez que se lo mira: con el de verdad, la PC cargada cambiaba lo que entraba en cada cuadro.
const conReloj = (f) => {
  const real = performance.now;
  let t = 0;
  performance.now = () => ++t;
  try {
    f(() => t);
  } finally {
    performance.now = real;
  }
};
const enCuadros = (n, c) => { let k = 1; while (!n.sigue(c, 0)) k++; return k; };

test("una celda armada de a poco queda igual, byte a byte, que armada de una vez", () => {
  for (const ll of [[-31.419, -64.193], [-34.65, -58.62], [-41.13, -71.31]]) {
    const a = barrio(ll), b = barrio(ll);
    assert.ok(a.cells.length >= 8);
    a.cells.forEach((c, i) => {
      a.n.build(c);
      const cuadros = enCuadros(b.n, b.cells[i]);
      assert.ok(cuadros > c.houses.length, "un corte por casa");
      assert.ok(c.meshes.length && c.edges.length);
      assert.equal(huella(b.cells[i]), huella(c), "celda " + i);
    });
  }
});
test("dos celdas a medias a la vez no se mezclan", () => {
  const a = barrio(), b = barrio();
  for (const c of a.cells) a.n.build(c);
  let quedan = b.cells.slice();
  while (quedan.length) quedan = quedan.filter((c) => !b.n.sigue(c, 0));
  a.cells.forEach((c, i) => assert.equal(huella(b.cells[i]), huella(c)));
});
test("a medias, la celda de antes sigue entera: mallas, choques y lo que se ve", () => {
  const { n, group, cells: [c] } = barrio();
  n.update(c.x, c.z, 700, Infinity);
  assert.ok(c.built);
  const antes = huella(c), hijos = group.children.length;
  n.restale(c);
  for (let k = 0; k < 4; k++) {
    assert.equal(n.sigue(c, 0), false);
    assert.equal(huella(c), antes);
    assert.equal(group.children.length, hijos, "nada a medio armar en la escena");
  }
});
test("abandonada a medias no deja nada, y al volver sale igual", () => {
  const a = barrio(), b = barrio(), [c] = b.cells;
  a.n.build(a.cells[0]);
  b.n.sigue(c, 0), b.n.sigue(c, 0), b.n.sigue(c, 0);
  // Con algo en los lotes: los autos de un playón entran a la escena al empezar.
  const auto = { visible: true, sueltos: 0, removeFromParent() { this.sueltos++; }, dispose() { this.sueltos++; } };
  c.obra.autos = [auto];
  const { pasos } = c.obra;
  b.n.release(c);
  assert.equal(c.obra, null);
  assert.equal(auto.sueltos, 2);
  assert.ok(pasos.next().done, "el generador quedó cerrado");
  assert.equal(b.group.children.length, 0);
  assert.equal(c.meshes.length + c.edges.length, 0);
  enCuadros(b.n, c);
  assert.equal(huella(c), huella(a.cells[0]));
});
test("rearmar una celda ya hecha, de a poco: `update` la retoma en los cuadros que siguen hasta terminarla", () => {
  const { n, cells } = barrio(), c = cells.at(-1); // a 600 m: ahí no la pide también el relieve de los frentes
  n.update(c.x - 600, c.z, 700, Infinity);
  n.repaint(c.houses[0], [40, 60, 200]);
  const antes = c.meshes;
  conReloj((hora) => {
    n.update(c.x - 600, c.z, 700, hora() + 3);
    assert.ok(c.obra && c.meshes === antes, "empezó y sigue la de antes a la vista");
    let k = 0;
    for (; k < 500 && c.obra; k++) n.update(c.x - 600, c.z, 700, hora() + 3);
    assert.ok(k > 1 && !c.obra && c.meshes !== antes);
  });
  assert.equal(antes[0].parent, null, "la vieja salió de la escena");
});
test("si cambia una casa con la celda a medias, se empieza de nuevo con lo nuevo", () => {
  const a = barrio(), b = barrio(), pinta = ({ n, cells }) => n.repaint(cells[0].houses[1], [200, 60, 40]);
  pinta(a), a.n.build(a.cells[0]);
  for (let k = 0; k < 5; k++) b.n.sigue(b.cells[0], 0);
  pinta(b);
  assert.equal(b.cells[0].obra, null);
  enCuadros(b.n, b.cells[0]);
  assert.equal(huella(b.cells[0]), huella(a.cells[0]));
});
test("lo que está encima se arma de una vez; lo de lejos, de a poco y se termina", () => {
  const { n, cells } = barrio(), [c] = cells;
  n.update(c.x, c.z, 700, 0); // sin tiempo
  for (const q of cells) if (Math.hypot(q.x - c.x, q.z - c.z) <= 150) assert.ok(q.built, "a menos de 150 m no puede faltar");
  assert.ok(cells.some((q) => !q.built));
  for (let k = 0; k < 4000 && cells.some((q) => !q.built); k++) n.update(c.x, c.z, 900, performance.now() + 2);
  assert.ok(cells.every((q) => q.built && !q.obra));
  n.update(c.x + 5000, c.z, 700, performance.now() + 2);
  assert.ok(cells.every((q) => !q.built && !q.obra));
});
test("sin tiempo en el cuadro, la que falta cerca avanza igual; la de lejos y la que ya está, esperan", () => {
  const { n, cells } = barrio(), c = cells[0], en = (a, b) => cells.filter((q) => { const d = Math.hypot(q.x - c.x, q.z - c.z); return d > a && d <= b; });
  assert.ok(en(150, 500).length && en(500, 1e4).length);
  n.update(c.x, c.z, 900, 0); // las de encima, que van enteras
  conReloj((hora) => n.update(c.x, c.z, 900, hora())); // el tiempo se acaba acá
  assert.ok(en(150, 500).some((q) => q.obra || q.built));
  assert.ok(en(500, 1e4).every((q) => !q.obra && !q.built));
});
