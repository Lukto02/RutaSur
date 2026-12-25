import test from "node:test";
import assert from "node:assert/strict";
import { deLaFoto } from "./agua-foto.js";
import { aspecto } from "./agua.js";

test("la foto: el Viedma lechoso, el Llancanelo pardo, el Nahuel Huapi oscuro y nada donde no hay agua grande", () => {
  const [r, g, b, w] = deLaFoto(true, -49.6, -72.5);
  assert.ok(w > 0.8 && g > r && b > r && g > 90, [r, g, b, w].join());
  const [R, , B] = deLaFoto(true, -35.6, -69.13);
  assert.ok(R > B + 20);
  assert.ok(Math.max(...deLaFoto(true, -41.0, -71.5).slice(0, 3)) < 20);
  assert.equal(deLaFoto(true, -36.3, -57.0)[3] > 0.99, false);
});
test("el color de cada lago: dos lagos de la misma zona ya no salen iguales, y el agua limpia queda como estaba", () => {
  const de = (a, o, cls = "lake", m2 = 5e6) => aspecto(cls, a, o, m2),
    dist = (p, q) => Math.hypot(...p.color.map((v, k) => v - q.color[k]));
  assert.ok(dist(de(-50.2, -72.8), de(-49.6, -72.5)) > 0.08, "Argentino y Viedma");
  assert.ok(de(-49.6, -72.5).claridad < 0.12);
  assert.ok(de(-35.6, -69.13).color[0] > de(-35.6, -69.13).color[2], "Llancanelo, pardo");
  assert.ok(de(-41.05, -71.45).claridad > 0.8 && de(-41.05, -71.45).color[2] > de(-41.05, -71.45).color[0] * 3, "Nahuel Huapi");
  // Una laguna chica no toma el color del lago de al lado.
  assert.deepEqual(de(-49.6, -72.5, "lake", 1e4).color, de(-49.7, -72.6, "lake", 1e4).color);
});
test("sin saltos: el color cambia de a poco aunque se pase de un punto a otro o se salga de la tabla", () => {
  for (const [cls, a, o] of [["lake", -49.6, -72.5], ["lake", -45.5, -68.75], ["river", -32.93, -60.62]]) {
    let antes = null;
    for (let k = 0; k <= 400; k++) {
      const v = aspecto(cls, a + k * 0.002, o + k * 0.0015, 5e6);
      if (antes) assert.ok(Math.hypot(...v.color.map((c, n) => c - antes.color[n])) < 0.025 && Math.abs(v.claridad - antes.claridad) < 0.1, cls + " " + k);
      antes = v;
    }
  }
});
