import assert from "node:assert/strict";
import test from "node:test";
import { geologia } from "./geologia.js";
import { planMontana } from "./montana-plan.js";

// Una ruta recta por x = 100, con corte a la derecha (x mayor) y barranca a la izquierda, y un camino de tierra que cruza un arroyo.
const calle = (x0, z0, x1, z1, ancho, clase, extra = {}) =>
  Object.assign([x0, z0, x1, z1, ancho, clase, Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1)], { campo: 1 }, extra);
const roads = [
  ...Array.from({ length: 20 }, (_, k) => calle(100, k * 40, 100, (k + 1) * 40, 7, "primary")),
  calle(20, 600, 20, 800, 4, "track", { dirt: true }),
];
const alto = (x) => (x > 106 ? Math.min(30, (x - 106) * 1.3) : x < 90 ? (x - 90) * 0.4 : 0);
const cerca = (x, z, [ax, az, bx, bz]) => {
  const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
};
const libre = (x, z, pad) => !roads.some((r) => cerca(x, z, r) < r[4] / 2 + pad);
const armar = (o = {}) => {
  const g = planMontana({
    roads, height: (x) => alto(x), suelo: (x) => alto(x), inside: (x, z) => x >= 0 && x < 400 && z >= 0 && z < 800, libre,
    geo: geologia(-26, -65.8, 3), seco: true, semilla: 5,
    arroyos: [{ c: { w: 2.5, d: 0.8, f: 0.5 }, pts: [[-20, 700], [10, 702], [40, 700], [60, 700]], water: [-30, -31, -32, -33], half: [2, 2, 2, 2] }],
    ...o,
  });
  let r;
  while (!(r = g.next()).done);
  return r.value;
};
test("nada en la calzada, todo adentro de la tesela y siempre igual", () => {
  const p = armar();
  assert.ok(p.piedras.length > 100 && p.afloran.length > 50 && p.cantos.length > 5, `${p.piedras.length} ${p.afloran.length} ${p.cantos.length}`);
  for (const q of [...p.piedras, ...p.cantos, ...p.afloran]) {
    assert.ok(libre(q.x, q.z, q.r), "piedra en la calzada");
    assert.ok(q.x >= -4 && q.x < 404 && Number.isFinite(q.y));
  }
  // Los afloramientos son más largos que anchos.
  for (const q of p.afloran) assert.ok(libre(q.x, q.z, q.r * q.largo * 0.5));
  assert.deepEqual(armar(), p);
});
test("las piedras van del lado del corte; con un muro, no", () => {
  const p = armar();
  assert.ok(p.piedras.every((q) => q.x > 100));
  const puntos = Array.from({ length: 200 }, (_, k) => ({ x: 100, z: k * 4, nx: 1, nz: 0, hw: 3.5, y: 0, k: 1 }));
  const m = armar({ muros: [{ que: "corte", puntos }] });
  assert.equal(m.piedras.length, 0);
  assert.equal(m.mallas.length + m.cunetas.length, 0);
});
test("el camino de tierra vadea el arroyo o lo cruza por una alcantarilla; con `vado` del mapa, siempre vado", () => {
  assert.equal(armar().cruces.length, 1);
  roads.at(-1).vado = true;
  const [c] = armar().cruces;
  delete roads.at(-1).vado;
  assert.equal(c.que, "vado");
  assert.ok(Math.abs(c.x - 20) < 0.01 && Math.abs(c.z - 701.33) < 0.1);
});
test("en lo llano, nada", () => {
  const p = armar({ height: () => 0, suelo: () => 0, arroyos: [] });
  assert.equal(p.piedras.length + p.afloran.length + p.cantos.length + p.mallas.length + p.cunetas.length + p.cruces.length + p.choca.length, 0);
});
