import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { deAntes } from "./normales.js";

let s = 5;
const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
const bits = (a) => Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength).toString("hex");
function mezcla(n, indice, lejos) {
  const g = new T.BufferGeometry(),
    p = new Float32Array(n * 9).map(() => (azar() - 0.5) * 20 + lejos);
  // Algunos sin área, como los que dejan las paredes recortadas.
  for (let k = 0; k < p.length; k += 90) p.copyWithin(k + 3, k, k + 3);
  g.setAttribute("position", new T.BufferAttribute(p, 3));
  if (indice) g.setIndex(Array.from({ length: n * 3 }, () => Math.floor(azar() * n * 3)));
  return g;
}

test("las normales dan los mismos bits que las de three, con índice y sin índice, cerca y lejos del origen", () => {
  assert.notEqual(T.BufferGeometry.prototype.computeVertexNormals, deAntes, "no se puso en el prototipo");
  for (const indice of [false, true])
    for (const lejos of [0, 1800]) {
      const a = mezcla(500, indice, lejos),
        b = a.clone();
      a.computeVertexNormals();
      deAntes.call(b);
      assert.equal(bits(a.attributes.normal), bits(b.attributes.normal), `indice ${indice}, lejos ${lejos}`);
      // Otra vez encima, con las que ya había.
      a.computeVertexNormals();
      assert.equal(bits(a.attributes.normal), bits(b.attributes.normal));
    }
  const caja = new T.BoxGeometry(2, 3, 4).toNonIndexed(),
    otra = caja.clone();
  caja.computeVertexNormals();
  deAntes.call(otra);
  assert.equal(bits(caja.attributes.normal), bits(otra.attributes.normal));
});

test("las normales recién hechas no quedan marcadas como cambiadas (soltar.js no las soltaría); las rehechas sí", () => {
  const g = mezcla(20, true, 0);
  g.computeVertexNormals();
  assert.equal(g.attributes.normal.version, 0);
  g.computeVertexNormals();
  assert.equal(g.attributes.normal.version, 1, "ya estaba en la placa: hay que subirla de nuevo");
});

test("lo entrelazado sigue por el camino de three", () => {
  const datos = new T.InterleavedBuffer(new Float32Array([0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0]), 4),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.InterleavedBufferAttribute(datos, 3, 0));
  g.computeVertexNormals();
  assert.deepEqual([...g.attributes.normal.array.slice(0, 3)], [0, 0, 1]);
});
