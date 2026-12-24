import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { recorte } from "./puerta-patrulla.js";

const area = (g) => {
  const p = g.attributes.position,
    [a, b, c] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  let s = 0;
  const n = g.index ? g.index.count : p.count,
    i = (k) => (g.index ? g.index.getX(k) : k);
  for (let k = 0; k < n; k += 3) (a.fromBufferAttribute(p, i(k)), b.fromBufferAttribute(p, i(k + 1)), c.fromBufferAttribute(p, i(k + 2))), (s += b.sub(a).cross(c.sub(a)).length() / 2);
  return s;
};
test("la puerta se corta de la chapa: ni un pedazo de más ni de menos", () => {
  const g = new T.PlaneGeometry(4, 2, 7, 5),
    // Lo que queda entre x = -0.5 y 0.7 y por debajo de y = 0.4.
    planos = [[0, 1, -0.5], [0, -1, 0.7], [1, -1, 0.4]],
    r = recorte(g, planos);
  assert.ok(Math.abs(area(r) - 1.2 * 1.4) < 1e-4, `${area(r)}`);
  assert.deepEqual(Object.keys(r.attributes).sort(), Object.keys(g.attributes).sort());
  const u = r.attributes.uv,
    p = r.attributes.position;
  for (let k = 0; k < p.count; k++) assert.ok(Math.abs(u.getX(k) - (p.getX(k) + 2) / 4) < 1e-5, "el dibujo de la chapa sigue en su lugar");
});
