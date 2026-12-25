import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { partirSuelo } from "./suelo-partes.js";

const S = 2000, X = -700, Z = 300, N = 128;
function suelo() {
  const g = new T.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2).translate(X + S / 2, 0, Z + S / 2), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, 40 * Math.sin(p.getX(k) / 130) * Math.cos(p.getZ(k) / 90));
  const m = new T.Mesh(g, new T.MeshLambertMaterial());
  m.receiveShadow = true;
  return m;
}
const triangulos = (ix, desde = 0, n = ix.length) => Array.from({ length: n / 3 }, (_, t) => ix.slice(desde + t * 3, desde + t * 3 + 3).join());

test("los bloques dibujan los mismos triángulos, cada uno una vez, con los mismos vértices", () => {
  const m = suelo(), antes = triangulos(m.geometry.index.array), { position, normal } = m.geometry.attributes, partes = partirSuelo(m, { X, Z, S });
  assert.equal(partes.length, 25);
  const ahora = partes.flatMap((q) => triangulos(q.geometry.index.array, q.geometry.drawRange.start, q.geometry.drawRange.count));
  assert.equal(ahora.length, antes.length);
  assert.deepEqual([...ahora].sort(), [...antes].sort());
  assert.equal(m.geometry.drawRange.count, 0, "la malla entera ya no dibuja nada");
  for (const q of partes) {
    assert.equal(q.geometry.attributes.position, position, "comparten los vértices");
    assert.equal(q.geometry.attributes.normal, normal);
    assert.equal(q.material, m.material);
    assert.ok(q.receiveShadow);
  }
});
test("la esfera de cada bloque encierra todo lo que dibuja, y con la cámara en una punta se dibuja una parte", () => {
  const m = suelo(), partes = partirSuelo(m, { X, Z, S }), v = new T.Vector3(), total = m.geometry.index.count;
  for (const { geometry: g } of partes)
    for (let k = g.drawRange.start; k < g.drawRange.start + g.drawRange.count; k++) assert.ok(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(g.attributes.position, g.index.array[k])) < 0.01);
  const c = new T.PerspectiveCamera(60, 16 / 9, 0.1, 2800);
  c.position.set(X + S / 2, 5, Z + S / 2);
  c.lookAt(X + S / 2, 5, Z);
  c.updateMatrixWorld();
  const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  const visto = partes.filter((q) => f.intersectsObject(q)).reduce((s, q) => s + q.geometry.drawRange.count, 0) / total;
  assert.ok(visto > 0.15 && visto < 0.65, "se dibuja " + visto);
});
test("sin índice o muy chica queda como está", () => {
  const m = new T.Mesh(new T.PlaneGeometry(10, 10, 4, 4), new T.MeshBasicMaterial());
  assert.deepEqual(partirSuelo(m, { X: -5, Z: -5, S: 10 }), []);
  assert.equal(m.geometry.drawRange.count, Infinity);
});
