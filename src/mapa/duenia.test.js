import test from "node:test";
import assert from "node:assert/strict";
import { callesDeCapa, duenia } from "./duenia.js";
import { Forecourt, orientar } from "../barrios/forecourt.js";

const S = 1000, OX = 5270.4, OZ = 9699.5, ANCHOS = { primary: 14, minor: 8 };
const capa = (...f) => ({ length: f.length, extent: 4096, feature: (n) => ({ type: 2, properties: f[n][0], loadGeometry: () => [f[n][1].map(([x, y]) => ({ x, y }))] }) });

test("la dueña es la misma vista desde cualquiera de las dos teselas del borde", () => {
  // El borde entre 5270 y 5271 cae en x = (5271 - OX) * S = 600.
  assert.deepEqual(duenia(599.9, 0, OX, OZ, S), [5270, 9699]);
  assert.deepEqual(duenia(600.1, 0, OX, OZ, S), [5271, 9699]);
});
test("las calles de una capa: en unidades del mundo, sin túneles ni clases desconocidas", () => {
  const l = callesDeCapa(capa([{ class: "minor" }, [[0, 0], [4096, 2048]]], [{ class: "primary", brunnel: "tunnel" }, [[0, 0], [1, 1]]], [{ class: "rail" }, [[0, 0], [1, 1]]]), 100, 200, S, ANCHOS);
  assert.deepEqual(l, [{ path: [[100, 200], [1100, 700]], w: 8, kind: "minor" }]);
  assert.deepEqual(callesDeCapa(undefined, 0, 0, S, ANCHOS), []);
});
test("la estación del borde mira igual, llegue primero la tesela que llegue", () => {
  // Una estación sin ángulo a 5 m del borde; cada tesela conoce una calle distinta (recortadas en el borde).
  const st = new Forecourt({ brand: "X", w: 18, d: 12, angle: 0, source: "estimated" }, 595, 0),
    capas = { "5270,9699": capa([{ class: "minor" }, [[0, 2130], [4096, 2130]]]), "5271,9699": capa([{ class: "minor" }, [[41, 0], [41, 4096]]]) },
    calles = ([i, j]) => callesDeCapa(capas[i + "," + j], (i - OX) * S, (j - OZ) * S, S, ANCHOS),
    teselas = [[5270, 9699], [5271, 9699]];
  // Como estaba: la primera decide con lo suyo y queda para las dos. El resultado depende del orden.
  const [a, b] = teselas.map((t) => orientar(st, calles(t)));
  assert.ok(a && b);
  assert.notDeepEqual(a, b);
  // Por la dueña, cualquiera que pregunte usa las mismas calles.
  const [c, d] = teselas.map(() => orientar(st, calles(duenia(st.x, st.z, OX, OZ, S))));
  assert.deepEqual(c, d);
  assert.deepEqual(c, a);
});
