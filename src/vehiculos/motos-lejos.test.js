import test from "node:test";
import assert from "node:assert/strict";
import { listo, reducir } from "./motos-lejos.js";
// Un tubo de 2 m a lo largo de z, la mitad de adelante pintada: 5.760 triángulos sin índice, como los arma motos.js.
function tubo(nu = 48, nv = 60) {
  const a = { position: [], normal: [], color: [], tint: [], rm: [], uv: [] };
  const p = (i, j) => {
    const t = (2 * Math.PI * i) / nu;
    return [0.3 * Math.cos(t), 0.5 + 0.3 * Math.sin(t), (2 * j) / nv - 1];
  };
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++)
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        const q = p(i + u, j + v);
        a.position.push(...q);
        a.normal.push(q[0] / 0.3, (q[1] - 0.5) / 0.3, 0);
        a.color.push(1, 1, 1);
        a.tint.push(j >= nv / 2 ? 1 : 0);
        a.rm.push(0.5, 0);
        a.uv.push(0.5, 0.5);
      }
  return Object.fromEntries(Object.entries(a).map(([k, l]) => [k, Float32Array.from(l)]));
}
test("la moto de lejos: pocos triángulos, mismo tamaño, color de la textura y pintura por triángulo", async () => {
  await listo;
  const a = tubo(),
    r = reducir(a, () => [0.8, 0.2, 0.1], [0.4, 0.4]),
    tri = r.position.length / 9;
  assert.ok(tri > 20 && tri < 900, "triángulos " + tri);
  for (let k = 0; k < 3; k++) {
    const caja = (p) => { let lo = 9, hi = -9; for (let i = k; i < p.length; i += 3) (lo = Math.min(lo, p[i])), (hi = Math.max(hi, p[i])); return [lo, hi]; };
    const [x, y] = [caja(a.position), caja(r.position)];
    assert.ok(Math.abs(x[0] - y[0]) < 0.08 && Math.abs(x[1] - y[1]) < 0.08, `eje ${k}: ${x} ${y}`);
  }
  for (let i = 0; i < r.tint.length; i += 3) {
    assert.ok(r.tint[i] === r.tint[i + 1] && r.tint[i] === r.tint[i + 2]);
    const zs = [2, 5, 8].map((k) => r.position[3 * i + k]);
    // Sin pintar, el color de la textura; pintada, gris (el color lo pone cada moto).
    if (Math.max(...zs) < -0.1) assert.ok(r.tint[i] === 0 && r.color[3 * i] > 0.7 && r.color[3 * i + 2] < 0.2);
    if (Math.min(...zs) > 0.1) assert.ok(r.tint[i] === 1 && Math.abs(r.color[3 * i] - r.color[3 * i + 2]) < 1e-3);
  }
});
test("reparto por distancia: enteras, reducidas y nada, cada una con lo suyo", async () => {
  const { repartir } = await import("./motos-lejos.js");
  const n = 4, malla = () => ({ count: 0, userData: {}, instanceMatrix: { array: new Float32Array(16 * n) }, instanceColor: { array: new Float32Array(3 * n) } }),
    a = malla(), far = malla();
  a.userData.motos = { far, matrices: Float32Array.from({ length: 16 * n }, (_, i) => Math.floor(i / 16)), colores: Float32Array.from({ length: 3 * n }, (_, i) => Math.floor(i / 3)), xz: Float32Array.of(0, 0, 60, 0, 1000, 0, 5, 5), lado: new Uint8Array(n), x: Infinity, z: 0 };
  repartir([a, far], 0, 0, 90);
  assert.deepEqual([a.count, far.count], [2, 1]);
  assert.deepEqual([a.instanceColor.array[0], a.instanceColor.array[3], far.instanceColor.array[0]], [0, 3, 1]);
  repartir([a], 1000, 0, 90);
  assert.deepEqual([a.count, far.count, a.instanceMatrix.array[0]], [1, 0, 2]);
});
