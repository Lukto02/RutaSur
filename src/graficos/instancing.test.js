import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { flatNormals } from "./instancing.js";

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
