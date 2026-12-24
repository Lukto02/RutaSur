import test from "node:test";
import assert from "node:assert/strict";
import { separarColectoras } from "./colectoras.js";
const calle = (z, w, clase, way, mas = {}) => Object.assign([0, z, 100, z, w, clase], { way, ancho: w }, mas);
test("la colectora y la avenida dejan de pisarse", () => {
  const av = calle(0, 13.3, "primary", 1, { lanes: 4 }), col = calle(9.5, 7, "minor", 2, { oneway: 1 });
  assert.equal(separarColectoras([av, col]), 2);
  assert.ok((av.ancho + col.ancho) / 2 <= 9.5, `${av.ancho} ${col.ancho}`);
  assert.ok(col.ancho >= 5.4 && av.ancho >= 11.2);
});
test("lo que ya entra, lo que cruza y las dos manos de una avenida no cambian", () => {
  const av = calle(0, 13.3, "primary", 1), lejos = calle(14, 7, "minor", 2), par = calle(-9, 13.3, "primary", 3);
  const cruza = Object.assign([50, -40, 50, 40, 7, "minor"], { way: 4, ancho: 7 });
  assert.equal(separarColectoras([av, lejos, par, cruza]), 0);
});
test("una bifurcación que se acerca sólo en la punta no se angosta", () => {
  const av = calle(0, 12, "primary", 1), ramal = Object.assign([0, 4, 100, 26, 7, "minor"], { way: 2, ancho: 7 });
  assert.equal(separarColectoras([av, ramal]), 0);
});
