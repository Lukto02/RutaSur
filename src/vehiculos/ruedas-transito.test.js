// node --test ruedas-transito.test.js: las ruedas del tránsito que giran, y la malla de cerca de camiones y motos.
import { soloRueda } from "./models.js";
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Fleet } from "./fleet.js";
import { RUEDAS, pata, ruedas } from "./motos-taller.js";

const anda = (f, s, tr, { v = 1, w = 0, n = 20, z = 0 } = {}) => {
  let x = 0, h = 0;
  for (let k = 0; k < n; k++) {
    x += Math.sin(h) * v * 0.1, z -= Math.cos(h) * v * 0.1, h += w * v * 0.1;
    f.set(s, x, 0, z, h, 0, 0, false, 0, tr && { x: x - Math.sin(h) * 9, y: 0, z: z + Math.cos(h) * 9, h, pitch: 0 });
    f.flush();
  }
};
test("cada vértice de rueda gira alrededor de su eje, y el eje queda dentro de la malla dada vuelta (trompa a -z)", () => {
  const f = new Fleet(new T.Group()), s = f.add({ kind: "truck", seed: 0, color: 0xffffff }), g = s.g.mesh.geometry, { eje, position: p } = g.attributes;
  let dobla = 0, gira = 0;
  for (let i = 0; i < p.count; i++) {
    if (eje.getW(i) < 1.5) continue;
    const r = Math.hypot(p.getY(i) - eje.getY(i), p.getZ(i) - eje.getZ(i));
    assert.ok(r < eje.getY(i) + 0.02, "lejos de su eje: " + r);
    if (eje.getW(i) > 2.5) dobla++, assert.ok(eje.getZ(i) < 0, "la que dobla va adelante");
    else gira++;
  }
  assert.ok(dobla > 100 && gira > 100);
});
test("rueda lo que anduvo, dobla para el lado de la curva y deja el lugar limpio", () => {
  const f = new Fleet(new T.Group()), s = f.add({ kind: "truck", seed: 0, color: 0xffffff }), b = s.g.brake;
  anda(f, s, null, { w: 0.08, n: 60 });
  assert.ok(Math.abs(b.getY(s.i) - 5.9) < 0.1, "metros " + b.getY(s.i));
  // A la derecha (rumbo que crece): brake.z negativo lleva la punta de la rueda (-z) hacia +x.
  assert.ok(b.getZ(s.i) < -0.2 && b.getZ(s.i) >= -0.5, "ángulo " + b.getZ(s.i));
  const { g, i } = s;
  f.remove(s);
  assert.deepEqual([g.brake.getY(i), g.brake.getZ(i), g.brake.getW(i)], [0, 0, 1]);
});
test("de cerca, el semi entero (tractor y remolque) con más triángulos, y la instancia de siempre escondida; al alejarse vuelve", () => {
  const f = new Fleet(new T.Group());
  f.ojo = new T.Vector3(6, 1.5, 0);
  const s = f.add({ kind: "semi", seed: 1, color: 0xffffff });
  anda(f, s, true);
  for (const q of [s, s.tail]) {
    const c = q.g.cerca.mesh;
    assert.equal(c.count, 1);
    assert.ok(c.geometry.attributes.position.count > 2 * q.g.mesh.geometry.attributes.position.count);
    assert.equal(q.g.brake.getW(q.i), 2);
    const a = new T.Matrix4(), b = new T.Matrix4();
    c.getMatrixAt(0, a), q.g.mesh.getMatrixAt(q.i, b);
    assert.deepEqual(a.elements, b.elements);
    // La misma caja: el cambio no salta.
    c.geometry.computeBoundingBox(), q.g.mesh.geometry.computeBoundingBox();
    for (const e of ["min", "max"]) assert.ok(c.geometry.boundingBox[e].distanceTo(q.g.mesh.geometry.boundingBox[e]) < 0.4, q.g.mesh.name + " " + e);
  }
  // Chocado: choques.js lo esconde con la matriz en cero; la de cerca lo sigue.
  s.g.mesh.setMatrixAt(s.i, new T.Matrix4().makeScale(0, 0, 0));
  f.rueda(s, 0, 0, 0, 0), f.flush();
  const m = new T.Matrix4();
  s.g.cerca.mesh.getMatrixAt(0, m);
  assert.equal(m.elements[0], 0);
  f.set(s.tail, 0, 0, 0, 0, 0, 0), f.flush();
  f.oculta(s.tail);
  s.tail.g.cerca.mesh.getMatrixAt(0, m);
  assert.equal(m.elements[0], 0);
  f.ojo.set(200, 1.5, 0);
  anda(f, s, true);
  assert.equal(s.g.cerca.mesh.count, 0);
  assert.equal(s.g.brake.getW(s.i), 1);
});
test("ruedas de moto: redondas, apoyadas en el piso y con normales para afuera; más livianas de lejos", () => {
  for (const [n, r] of Object.entries(RUEDAS)) {
    let antes = 1e9;
    for (const nivel of [0, 1, 2]) {
      const g = ruedas(n, [0.5, 0.5], nivel), { position: p, normal: q, eje: e } = g.attributes;
      g.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox.min.y) < 0.02, `${n} ${nivel} piso ${g.boundingBox.min.y}`);
      assert.ok(p.count / 3 < antes, n), (antes = p.count / 3);
      let mal = 0;
      for (let i = 0; i < p.count; i++) {
        assert.ok(Math.abs(Math.hypot(q.getX(i), q.getY(i), q.getZ(i)) - 1) < 1e-3);
        const R = Math.hypot(p.getY(i) - e.getY(i), p.getZ(i) - e.getZ(i));
        if (R > 0.97 * r.del[1] && (p.getY(i) - e.getY(i)) * q.getY(i) + (p.getZ(i) - e.getZ(i)) * q.getZ(i) < 0) mal++;
      }
      assert.equal(mal, 0, n);
    }
    assert.ok(antes < 520, `${n}: ${antes} triángulos de lejos`);
  }
  assert.ok(pata([0, 0]).attributes.position.count > 0);
});
test("el panel del chofer del O 405 no tapa la primera ventanilla", async () => {
  const { auto } = await import("../../survey/autos-nodo.mjs");
  for (const lod of [true, false]) {
    const g = (await auto("o405", { lod })).body, malla = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })), rayo = new T.Raycaster();
    for (const s of [1, -1])
      for (const z of [3.45, 3.65, 3.85]) {
        rayo.set(new T.Vector3(3 * s, 1.75, z), new T.Vector3(-s, 0, 0));
        assert.ok(g.attributes.rm.getX(rayo.intersectObject(malla)[0].face.a) < 0.1, `vidrio en z ${z}, lado ${s}`);
      }
  }
});
test("mientras la malla de cerca compila (prepare.js la esconde) se sigue viendo la de siempre", () => {
  const raiz = new T.Group(), f = new Fleet(raiz);
  f.ojo = new T.Vector3(6, 1.5, 0);
  const s = f.add({ kind: "truck", seed: 0, color: 0xffffff });
  raiz.addEventListener("childadded", ({ child }) => (child.layers.mask = 0));
  anda(f, s, null, { v: 0.1 });
  assert.equal(s.g.brake.getW(s.i), 1);
  assert.equal(s.g.cerca.mesh.count, 0);
  s.g.cerca.mesh.layers.mask = 1;
  anda(f, s, null, { v: 0.1 });
  assert.equal(s.g.brake.getW(s.i), 2);
  assert.equal(s.g.cerca.mesh.count, 1);
});
test("una pieza de la carrocería pegada a la rueda no le corre el centro", () => {
  const c = (lo, hi) => ({ lo, hi }), cubierta = c([1, 0, 2.6], [1.3, 1, 3.6]), taza = c([1.1, 0.3, 2.9], [1.3, 0.7, 3.3]), ajena = c([1, 0.2, 3.5], [1.2, 0.9, 4.24]);
  assert.deepEqual(soloRueda([ajena, taza, cubierta]), [taza, cubierta]);
  assert.deepEqual(soloRueda([cubierta]), [cubierta]);
});
