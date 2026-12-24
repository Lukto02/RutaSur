// La chapa de los completos (survey/pulir.mjs): para afuera, sin grietas, con las juntas y dentro del presupuesto.
import test from "node:test";
import assert from "node:assert/strict";
import { pulir, visto, soldar } from "../../survey/pulir.mjs";
import { auto, GARAJE } from "../../survey/autos-nodo.mjs";

const caja = (vuelta) => {
  // Un cubo de 1 m con dos caras al revés, vértices sin soldar y un triángulo doble.
  const V = (i) => [i & 1 ? 0.5 : -0.5, i & 2 ? 1.25 : 0.25, i & 4 ? 0.5 : -0.5],
    Q = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  const t = Q.flatMap(([a, b, c, d], k) => (vuelta && k < 2 ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]])).map((v) => ({ p: v.map(V), uv: [0, 0, 0, 0, 0, 0], n: [], m: 0 }));
  return vuelta ? [...t, t[5]] : t;
};
test("orienta para afuera, suelda y saca los dobles", () => {
  const r = pulir(caja(true));
  assert.equal(r.informe.dobles, 1);
  assert.equal(r.P.length, 8);
  const V = visto(r.P, r.C);
  for (let f = 0; f < r.C.length; f++) assert.ok(V[2 * f + 1] < 0.02 * V[2 * f], "una cara quedó al revés");
});
test("los pliegues del cubo quedan marcados y no se curvan", () => {
  const r = pulir(caja(false));
  assert.equal(r.C.length, 12);
  for (const n of r.N) assert.ok(Math.max(...n.map(Math.abs)) > 0.999);
});
test("una curva se afina sin abrir grietas", () => {
  // Medio caño de 6 lados.
  const p = (k, z) => [Math.cos((k / 6) * Math.PI) * 0.5, 0.5 + Math.sin((k / 6) * Math.PI) * 0.5, z],
    t = [];
  for (let k = 0; k < 6; k++) t.push([p(k, 0), p(k + 1, 0), p(k + 1, 1)], [p(k, 0), p(k + 1, 1), p(k, 1)]);
  const r = pulir(t.map((q) => ({ p: q, uv: [0, 0, 0, 0, 0, 0], n: [], m: 0 })));
  assert.ok(r.C.length > 40, `${r.C.length}`);
  const E = new Map();
  for (const c of r.C) for (let k = 0; k < 3; k++) {
    const q = [c.v[k], c.v[(k + 1) % 3]].sort((a, b) => a - b).join();
    E.set(q, (E.get(q) || 0) + 1);
  }
  // Las aristas de un solo triángulo están en el borde del caño, no en el medio.
  for (const [q, n] of E) if (n === 1) {
    const [a, b] = q.split(",").map((i) => r.P[i]),
      fin = (v) => Math.abs(v[2]) < 1e-6 || Math.abs(v[2] - 1) < 1e-6 || v[1] < 0.501;
    assert.ok(fin(a) && fin(b));
  }
  const m = r.P.map((v) => Math.hypot(v[0], v[1] - 0.5));
  assert.ok(Math.min(...m) > 0.485 && Math.max(...m) < 0.51, `${Math.min(...m)} ${Math.max(...m)}`);
});
for (const n of GARAJE)
  test(`${n}: chapa para afuera y presupuesto`, async () => {
    const m = await auto(n),
      g = m.body.attributes,
      p = g.position,
      tris = [];
    for (let i = 0; i < p.count; i += 3) if (g.tint.getX(i) > 0.5) tris.push({ p: [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), uv: [], m: 0 });
    const { P, C } = soldar(tris),
      V = visto(P, C, { vueltas: 8, lado: 400 });
    let de = 0,
      re = 0;
    for (let f = 0; f < C.length; f++) (de += V[2 * f]), (re += V[2 * f + 1]);
    // Por los vidrios (acá no están) se ve el revés del techo y de las puertas: 10 a 23 % (el 208 con el costado al revés daba 27).
    assert.ok(re / (de + re) < (n === "p208" ? 0.22 : 0.25), `al revés: ${((100 * re) / (de + re)).toFixed(1)} %`);
    assert.ok(p.count / 3 < 36000, `${p.count / 3} triángulos`);
  });
