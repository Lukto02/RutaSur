import test from "node:test";
import assert from "node:assert/strict";
import { Geo } from "./villa.js";
import { azar } from "./conurbano.js";
import * as B from "./basura.js";

const caja = (g) => {
  const e = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]];
  g.xyz.forEach((v, k) => ((e[k % 3][0] = Math.min(e[k % 3][0], v)), (e[k % 3][1] = Math.max(e[k % 3][1], v))));
  return e;
};

test("bolsas: del tamaño de una bolsa y apoyadas en el piso", () => {
  for (let k = 0; k < 60; k++) {
    const g = new Geo();
    B.bolsa(g, 10, 2, -5, azar(k, 1));
    const [x, y, z] = caja(g);
    assert.ok(Math.abs(y[0] - 2) < 0.02, `piso ${y[0]}`);
    assert.ok(y[1] - y[0] > 0.2 && y[1] - y[0] < 0.75, `alto ${y[1] - y[0]}`);
    for (const e of [x, z]) assert.ok(e[1] - e[0] < 0.85);
  }
});

test("microbasural: sigue el terreno y no se va del radio", () => {
  for (let k = 0; k < 30; k++) {
    const g = new Geo();
    B.microbasural(g, 0, 0, 0, 1.4, azar(k, 2), (x) => x * 0.1);
    const [x, y, z] = caja(g);
    for (const e of [x, z]) assert.ok(e[0] > -3.6 && e[1] < 3.6, String(e));
    assert.ok(y[0] > -0.6 && y[1] < 2.2, String(y));
  }
});

test("auto abandonado: medidas de un sedán y sin hundirse", () => {
  const g = new Geo();
  B.autoViejo(g, 0, 0, 0, 1, 0, azar(4, 4));
  const [x, y, z] = caja(g);
  assert.ok(x[1] - x[0] > 3.9 && x[1] - x[0] < 4.4 && z[1] - z[0] < 1.8 && y[1] < 1.6 && y[0] > -0.1);
});
