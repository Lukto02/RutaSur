import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Cercanas, flatNormals, zonedInstances } from "./instancing.js";

test("flatNormals da los mismos bytes que three, también con triángulos sin área", () => {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pos = [];
  for (let k = 0; k < 5000; k++) {
    const o = [rand() * 4000 - 2000, rand() * 900, rand() * 4000 - 2000],
      s = [0.01, 1, 60][k % 3],
      tri = [0, 1, 2].map(() => o.map((v) => v + (rand() - 0.5) * s));
    if (k % 50 === 0) tri[2] = tri[1];
    if (k % 7 === 0) tri[0][1] = tri[1][1] = tri[2][1] = 22;
    pos.push(...tri.flat());
  }
  const a = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(pos, 3)),
    b = a.clone();
  a.computeVertexNormals();
  flatNormals(b);
  assert.ok(Buffer.from(a.attributes.normal.array.buffer).equals(Buffer.from(b.attributes.normal.array.buffer)));
});

test("flatNormals en enteros: la misma dirección, con menos memoria", () => {
  const pos = new Float32Array(900).map((_, i) => Math.sin(i * 12.9898) * 40);
  const con = (Tipo) => {
    const g = new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(pos, 3));
    flatNormals(g, Tipo);
    return g.attributes.normal;
  };
  const f = con();
  for (const [Tipo, error, bytes] of [[Int8Array, 0.008, 4], [Int16Array, 0.0001, 8]]) {
    const n = con(Tipo);
    assert.equal(n.count, f.count);
    assert.equal(n.array.byteLength, n.count * bytes);
    for (let i = 0; i < f.count; i++) assert.ok(Math.abs(n.getX(i) - f.getX(i)) < error && Math.abs(n.getY(i) - f.getY(i)) < error && Math.abs(n.getZ(i) - f.getZ(i)) < error);
  }
});

// Una zona de `n` postes en fila, cada 10 m, y un World.cull de mentira.
const fila = (n, x0 = 0) => {
  const group = new T.Group(),
    cerca = new T.BoxGeometry(0.1, 1, 0.1, 1, 4),
    lejos = (fila.lejos ??= new T.BoxGeometry(0.1, 1, 0.1)),
    [zona] = zonedInstances(group, cerca, new T.MeshBasicMaterial(), Array.from({ length: n }, (_, k) => new T.Matrix4().setPosition(x0 + k * 10, 3, 0)), { lejos });
  return { group, zona, cerca, lejos };
};
const dibujadas = (scene, zonas) => {
  const out = [];
  for (const m of [...scene.children, ...zonas]) if (m.visible) for (let k = 0; k < m.count; k++) out.push([m.instanceMatrix.array[k * 16 + 12], m.geometry.index.count / 3]);
  return out.sort((a, b) => a[0] - b[0]);
};
const mira = (c, zonas, x) => {
  for (const z of zonas) (z.visible = true), c.mira(z, x, 0);
  c.fin(x, 0);
};
test("Cercanas: cada pieza se dibuja una sola vez, con todas sus caras cerca y con pocas lejos", () => {
  const scene = new T.Scene(), c = new Cercanas(scene), { zona, cerca, lejos } = fila(60);
  for (const x of [0, 3, 150, 300, 590, 1500]) {
    mira(c, [zona], x);
    const v = dibujadas(scene, [zona]);
    assert.deepEqual(v.map((q) => q[0]), Array.from({ length: 60 }, (_, k) => k * 10), "en x = " + x);
    // Se rehace cada 6 m: en esa franja puede quedar de cualquiera de las dos.
    for (const [px, n] of v) if (Math.abs(Math.abs(px - x) - 80) > 6) assert.equal(n, (Math.abs(px - x) < 80 ? cerca : lejos).index.count / 3, `la de ${px} desde ${x}`);
  }
  assert.ok(zona.visible, "lejos de todo, la zona se dibuja sola");
});
test("Cercanas: dos zonas cercanas entran en las mismas dos mallas, y el poste que se cae se mueve también ahí", () => {
  const scene = new T.Scene(), c = new Cercanas(scene), a = fila(20), b = fila(20, 1000);
  mira(c, [a.zona, b.zona], 0);
  assert.equal(scene.children.length, 2);
  mira(c, [a.zona, b.zona], 600); // ninguna: las dos con su malla
  assert.ok(a.zona.visible && b.zona.visible && scene.children.every((m) => !m.visible));
  mira(c, [a.zona, b.zona], 0);
  a.zona.setMatrixAt(2, new T.Matrix4().setPosition(20, 0.1, 0));
  a.zona.instanceMatrix.needsUpdate = true;
  mira(c, [a.zona, b.zona], 0);
  const m = scene.children.find((q) => q.geometry !== a.lejos);
  assert.ok(Array.from({ length: m.count }, (_, k) => m.instanceMatrix.array.slice(k * 16 + 12, k * 16 + 14)).some(([x, y]) => x === 20 && Math.abs(y - 0.1) < 1e-6));
  mira(c, [], 0); // la tesela se fue
  assert.ok(scene.children.every((q) => !q.visible));
  c.dispose();
  assert.equal(scene.children.length, 0);
});
