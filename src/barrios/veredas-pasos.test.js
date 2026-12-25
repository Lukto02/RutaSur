import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";

const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { Barrio } = await import("./barrio.js");
delete globalThis.document; // sin esto models.js sale a buscar los autos que faltan

// Lo justo del Batch de world.js: los triángulos en orden, en una malla por material.
class Batch {
  pos = [];
  tri(a, b, c, color = 0, uv = []) {
    this.ground?.add(a, b, c);
    this.pos.push(...a, ...b, ...c, color, ...(uv || []));
  }
  quad(a, b, c, d, color, w, h) {
    this.tri(a, b, c, color, w && [0, 0, w, 0, w, h]);
    this.tri(a, c, d, color, w && [0, 0, w, h, 0, h]);
  }
  add(group, material) {
    if (!this.pos.length) return;
    group.add(new T.Mesh(new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float64Array(this.pos), 1)), material));
  }
}
// Dos calles que se cruzan, con casas de los dos lados, estacionados y un paredón de barrio cerrado.
function barrio() {
  const calle = (a, b, c, d) => Object.assign([a, b, c, d, 8, "minor"], { lengthM: Math.hypot(c - a, d - b), sides: [1, 1] }),
    roads = [calle(0, 40, 380, 40), calle(190, -160, 190, 240)],
    overlaps = (x, z, r = 0, salvo) => roads.find((q) => q !== salvo && x > Math.min(q[0], q[2]) - (q[0] === q[2] ? 4 : 0) - r && x < Math.max(q[0], q[2]) + (q[0] === q[2] ? 4 : 0) + r && z > Math.min(q[1], q[3]) - (q[1] === q[3] ? 4 : 0) - r && z < Math.max(q[1], q[3]) + (q[1] === q[3] ? 4 : 0) + r),
    group = new T.Group(),
    b = new Barrio(group, roads, (x) => 0.01 * x, overlaps, [], Batch, null, () => true);
  b.walls(Array.from({ length: 6 }, (_, k) => ({ a: [20 + 4 * k, 90], b: [24 + 4 * k, 90], nx: 0, nz: 1, seed: k })));
  return { b, group, cells: [...b.cells.values()] };
}
export const huella = (c) => JSON.stringify([c.mesh.children.map((m) => [m.type, m.castShadow, m.userData.parked, m.count, m.isInstancedMesh ? [...m.instanceMatrix.array] : [...m.geometry.attributes.position.array]]), c.edges.map((e) => e.slice(0, 5)), c.baldios]);
const enCuadros = (b, c) => { let k = 1; while (!b.sigue(c, 0)) k++; return k; };

test("una vereda armada de a poco queda igual que armada de una vez: mallas, choques y su orden", () => {
  const una = barrio(), poco = barrio();
  assert.ok(una.cells.length >= 5);
  let autos = 0;
  una.cells.forEach((c, i) => {
    una.b.build(c);
    assert.ok(enCuadros(poco.b, poco.cells[i]) > 2 * c.parts.length + 9, "un corte por lado de cada tramo y uno por malla");
    assert.equal(huella(poco.cells[i]), huella(c), "celda " + i);
    autos += c.parked.length;
  });
  assert.ok(autos > 0 && una.cells.some((c) => c.edges.length > 5), "con estacionados y cercos");
});
test("mientras se rehace, los cercos y los estacionados de antes siguen chocando y a la vista", () => {
  const { b, group, cells } = barrio(), c = cells.reduce((a, q) => (q.parts.length > a.parts.length ? q : a));
  b.update(c.x, c.z);
  const antes = huella(c), { mesh, edges, parked, ground } = c, hijos = group.children.length;
  b.invalidate(c.x, c.z);
  for (let k = 0; k < 4; k++) {
    assert.equal(b.sigue(c, 0), false);
    assert.ok(c.mesh === mesh && c.edges === edges && c.parked === parked && c.ground === ground);
    assert.equal(group.children.length, hijos, "nada a medio armar en la escena");
  }
  assert.equal(huella(c), antes);
  // Y `update` la termina en los cuadros que siguen, sin tiempo de sobra, y saca la vieja.
  let k = 0;
  for (; k < 500 && c.obra; k++) b.update(c.x, c.z, 0);
  assert.ok(k > 1 && c.mesh !== mesh && !mesh.parent);
  assert.equal(huella(c), antes);
});
test("si cambia algo a medias, se empieza de nuevo; lejos, se tira y no queda nada", () => {
  const { b, group, cells: [c] } = barrio();
  b.sigue(c, 0), b.sigue(c, 0);
  const { pasos } = c.obra;
  b.invalidate();
  assert.ok(!c.obra && pasos.next().done && !c.mesh);
  b.sigue(c, 0);
  b.update(c.x + 3000, c.z, 0);
  assert.ok(!c.obra && !c.mesh && !group.children.length);
  enCuadros(b, c);
  const otra = barrio();
  otra.b.build(otra.cells[0]);
  assert.equal(huella(c), huella(otra.cells[0]));
});
test("la que falta y está encima va de una vez, aunque no quede tiempo", () => {
  const { b, cells } = barrio(), c = cells[0];
  b.update(c.x, c.z, 0);
  for (const q of cells) if (Math.hypot(q.x - c.x, q.z - c.z) <= 140) assert.ok(q.mesh && !q.obra);
});
