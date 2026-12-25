import test from "node:test";
import assert from "node:assert/strict";
import { enlazar, tapada } from "./vecinas.js";

const casa = (x, z, w, d) => ({ x, z, vertices: [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]] });
const tesela = (casas) => ({ barrio: { propia: (x, z) => casas.find((h) => Math.abs(h.x - x) < (h.vertices[1][0] - h.vertices[0][0]) / 2 && Math.abs(h.z - z) < (h.vertices[2][1] - h.vertices[1][1]) / 2) }, neighborhood: {} });

test("la casa de la otra tesela se ve desde los dos lados del borde", () => {
  // El borde es x = 0; la casa de B pasa 6 m para el lado de A.
  const a = tesela([]), b = tesela([casa(4, 0, 20, 10)]), mundo = { tile: (x) => (x < 0 ? a : b) };
  enlazar(mundo, a), enlazar(mundo, b);
  assert.ok(a.barrio.vecina(-5, 0) && a.barrio.vecina(3, 0));
  assert.ok(!a.barrio.vecina(-9, 0) && !b.barrio.vecina(3, 0), "lo propio no es de la vecina");
  assert.ok(!a.barrio.vecina(-200, 0));
  // Con el tamaño de tesela: en el medio no pregunta; en el borde, sí.
  let veces = 0;
  const m = { size: 1000, x: 5, z: 5, tile: (x) => (veces++, x < 0 ? a : b) };
  enlazar(m, a);
  assert.ok(!a.barrio.vecina(-500, 500) && veces === 0);
  assert.ok(a.barrio.vecina(-5, 0) && veces > 0);
});
test("de dos encimadas en el borde queda una sola, sin importar el orden", () => {
  const chica = casa(-2, 0, 10, 10), grande = casa(3, 0, 16, 12), a = tesela([chica]), b = tesela([grande]), mundo = { tile: (x) => (x < 0 ? a : b) };
  enlazar(mundo, a), enlazar(mundo, b);
  assert.equal(tapada(chica, a.neighborhood.vecina), true);
  assert.equal(tapada(grande, b.neighborhood.vecina), false);
  const pegada = casa(-10.2, 0, 10, 10);
  assert.equal(tapada(pegada, a.neighborhood.vecina), false, "medianera de por medio se queda");
  assert.equal(tapada(chica, undefined), false);
});
