// Carteles que se caen (knock.js).
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Knocked } from "./knock.js";

function sign(h = 2.4) {
  const g = new T.Group(),
    pole = new T.InstancedMesh(new T.CylinderGeometry(0.05, 0.05, 1, 6), new T.MeshBasicMaterial(), 2),
    face = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial(), 2);
  [[10, 5], [40, 5]].forEach(([x, z], i) => {
    pole.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, h / 2, z), new T.Quaternion(), new T.Vector3(1, h, 1)));
    face.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(x, h - 0.3, z + 0.06), new T.Quaternion(), new T.Vector3(0.6, 0.6, 1)));
  });
  g.add(pole, face);
  return { g, pole, face };
}
const at = (m, i) => {
  const M = new T.Matrix4();
  m.getMatrixAt(i, M);
  return new T.Vector3().setFromMatrixPosition(M);
};
test("el cartel chocado cae hacia adelante, entero, y el otro no se mueve", () => {
  const { g, pole, face } = sign(),
    k = new Knocked(),
    e = [10, 5, 0.07, null];
  assert.ok(k.hit(g, e, 12, 0));
  for (let i = 0; i < 600; i++) k.update(1 / 60);
  assert.equal(k.falling.length, 0);
  const p = at(pole, 0),
    f = at(face, 0);
  assert.ok(p.x > 11 && p.x < 20 && p.y < 0.4 && p.y > -0.05, JSON.stringify(p));
  assert.ok(f.y < 0.5 && f.y > -0.1 && Math.abs(f.distanceTo(p) - 0.9) < 0.03, JSON.stringify(f));
  assert.ok(Math.abs(at(pole, 1).x - 40) < 1e-6);
  assert.ok(e.down && !k.hit(g, e, 12, 0));
});
test("una columna alta no se rompe", () => {
  const k = new Knocked(),
    e = [10, 5, 0.07, null];
  assert.ok(!k.hit(sign(6).g, e, 12, 0) && e.solid && !e.down);
});
