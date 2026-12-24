import test from "node:test";
import assert from "node:assert/strict";
import { Defensas } from "../calles/defensas.js";
import { murosSteps, rachas } from "./muros.js";

// Ruta recta de 200 m hacia el sur: cerro a la derecha (x < 0) y vacío a la izquierda, con la pendiente que se pida.
const seg = (z, dirt) => Object.assign([0, z, 0, z + 50, 7.3, "trunk"], { dirt, oneway: 0, campo: 1 });
function armar(corte, caida, extra = {}) {
  const roads = [0, 50, 100, 150].map((z) => seg(z, extra.dirt)),
    e = (x) => Math.abs(x) - 3.65 - 1.2,
    height = (x) => (e(x) <= 0 ? 100 : x < 0 ? 100 + Math.min(9, Math.max(0, e(x) - 1.8) * corte) : 100 - Math.min(12, e(x) * caida)),
    muro = { t: [], tri(a, b, c, col, uv) { assert.equal(uv.length, 6); this.t.push(a, b, c); } },
    metal = { t: [], quad(...p) { this.t.push(...p.slice(0, 4)); } },
    defensas = new Defensas(),
    g = murosSteps({ roads, height, inside: () => true, libre: () => true, muro, metal, defensas, tipo: 0, color: 0x888888, abajo: true, ...extra });
  let r;
  while (!(r = g.next()).done);
  return { plan: r.value, muro: muro.t, metal: metal.t, defensas };
}
test("rachas: tapa huecos cortos y saca lo suelto", () => {
  assert.deepEqual(rachas([1, 1, 0, 1, 1, 0, 0, 0, 1], 3, 1), [[0, 4]]);
});
test("muros: donde el talud de tierra alcanza no hay nada, y en el llano tampoco", () => {
  assert.equal(armar(1.2, 0.3).plan.length, 0);
  assert.equal(armar(0, 0).plan.length, 0);
});
test("muros: del lado del cerro contiene, del vacío hay defensa, y nada pisa la calzada", () => {
  const r = armar(2.4, 1.4);
  assert.deepEqual([...new Set(r.plan.map((p) => p.que))].sort(), ["corte", "defensa", "talud"]);
  for (const p of [...r.muro, ...r.metal]) {
    assert.ok(p.every(Number.isFinite));
    assert.ok(Math.abs(p[0]) > 3.65 + 0.7, "a más de 70 cm del asfalto: " + p);
  }
  // Lo que choca está donde se ve: el de corte del lado del cerro y la defensa del otro.
  for (const o of r.defensas.all) {
    const cerca = (o[0] < 0 ? r.muro : r.metal).filter((p) => Math.abs(p[2] - o[1]) < 4.1);
    assert.ok(cerca.some((p) => Math.abs(p[0] - o[0]) < 0.35), "choca donde no se ve: " + o);
    assert.ok(Math.abs(o.y - 100) < 0.3);
  }
});
test("muros: en el ripio no hay defensa metálica, hay parapeto que choca", () => {
  const r = armar(0, 1.4, { dirt: true });
  assert.equal(r.metal.length, 0);
  assert.ok(r.defensas.all.length > 20);
});
