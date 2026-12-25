import { test } from "node:test";
import assert from "node:assert/strict";
import { columna } from "./columna-luz.js";
import { cabezal, poste } from "./semaforo.js";
import { cabezalLejos, columnaLejos, posteLejos } from "./lejos.js";

const caja = (g) => (g.computeBoundingBox(), g.boundingBox),
  caras = (g) => (g.index?.count ?? g.attributes.position.count) / 3;
test("de lejos: el mismo tamaño, los mismos colores y cerca de la mitad de las caras", () => {
  // El ancho, con 2 cm de tolerancia (en unidades de la pieza): es redonda de cerca y no de lejos.
  for (const [n, cerca, lejos, ancho] of [["cabezal", cabezal(), cabezalLejos(), 0.05], ["poste", poste(), posteLejos(), 0.02], ["columna", columna(), columnaLejos(), 0.05]]) {
    const a = caja(cerca), b = caja(lejos);
    assert.ok(caras(lejos) <= caras(cerca) * 0.53, `${n}: ${caras(lejos)} de ${caras(cerca)}`);
    for (const k of ["min", "max"]) {
      assert.ok(Math.abs(a[k].y - b[k].y) < 0.03, `${n}, alto`);
      for (const e of ["x", "z"]) assert.ok(Math.abs(a[k][e] - b[k][e]) < ancho + (n === "columna" ? 0.03 : 0), `${n}, ${k}.${e}: ${a[k][e]} y ${b[k][e]}`);
    }
    assert.ok(![...lejos.attributes.normal.array].some(Number.isNaN));
    if (!cerca.attributes.color) continue;
    const tonos = (g) => new Set(Array.from({ length: g.attributes.color.count }, (_, k) => g.attributes.color.array.slice(k * 3, k * 3 + 3).join()));
    const de = tonos(cerca);
    for (const c of tonos(lejos)) assert.ok(de.has(c), n + ": un color que de cerca no está");
  }
});
test("una sola geometría para todas las teselas: Cercanas junta por forma", () => {
  for (const f of [cabezalLejos, posteLejos, columnaLejos]) assert.equal(f(), f());
});
test("de atrás se ven los tres cuerpos del semáforo, con el hueco entre uno y otro, igual que de cerca", () => {
  // Alturas de los vértices de la espalda (la cara de z más chico): de a pares, abajo y arriba de cada cuerpo.
  const espalda = (g) => {
    const p = g.attributes.position.array, z = caja(g).min.z, ys = new Set();
    for (let k = 0; k < p.length; k += 3) if (Math.abs(p[k + 2] - z) < 1e-4) ys.add(+p[k + 1].toFixed(3));
    return [...ys].sort((a, b) => a - b);
  };
  assert.equal(espalda(cabezal()).length, 6);
  assert.deepEqual(espalda(cabezalLejos()), espalda(cabezal()));
});
