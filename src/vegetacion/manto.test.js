import test from "node:test";
import assert from "node:assert/strict";
import { grillaDeMalla, mantoSteps } from "./manto.js";

// Suelo de 64 m en celdas de 4 m, con un corte: calzada plana a x < 30 y ladera de 45° después.
const alto = (x) => Math.max(0, x - 30);
function malla() {
  const position = [], index = [], n = 16;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) position.push(i * 4, alto(i * 4), j * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  // Una pared vertical del borde, que no lleva manto.
  position.push(0, 0, 0, 0, -5, 0, 4, 0, 0);
  const b = position.length / 3;
  index.push(b - 3, b - 2, b - 1);
  return { position, index };
}
const armar = (ring, ids) => {
  const out = [];
  for (const _ of mantoSteps(grillaDeMalla(malla()), ring, ids, (...t) => out.push(t), 0.1));
  return out;
};
const area = (l) => l.reduce((s, [a, b, c]) => s + Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2, 0);

test("manto: sigue el suelo dibujado y no cruza por encima de la calzada", () => {
  const out = armar([[-9, -9], [80, -9], [80, 80], [-9, 80]], [0, 1, 2, 0, 2, 3]);
  assert.ok(Math.abs(area(out) - 64 * 64) < 0.01, "cubre toda la malla una sola vez");
  for (const t of out) if (t.every((v) => v[0] <= 28)) for (const v of t) assert.ok(Math.abs(v[1] - 0.1) < 1e-9);
  for (const t of out) for (const v of t) assert.ok(v[1] < alto(v[0]) + 1.2);
});
test("manto: el borde es el del polígono, y las caras miran para arriba en los dos sentidos del anillo", () => {
  const ring = [[5, 5], [51, 9], [20, 47]];
  for (const ids of [[0, 1, 2], [0, 2, 1]]) {
    const out = armar(ring, ids);
    assert.ok(Math.abs(area(out) - (46 * 42 - 15 * 4) / 2) < 0.01);
    for (const [a, b, c] of out) assert.ok((b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > -1e-9);
  }
});

test("manto: donde pasa una calle va pegado al suelo, para que no asome en el asfalto", async () => {
  const { hundirEnCalles } = await import("./manto.js"), { closest } = await import("../fisica/physics.js");
  const g = grillaDeMalla(malla()), calle = [12, -10, 12, 80, 7, "primary"], out = [];
  for (const _ of hundirEnCalles(g, new Map([["0,0", [calle]], ["0,1", [calle]], ["0,2", [calle]]]), closest));
  for (const _ of mantoSteps(g, [[-9, -9], [80, -9], [80, 80], [-9, 80]], [0, 1, 2, 0, 2, 3], (...t) => out.push(...t), 0.115));
  for (const v of out) if (v[0] === 12) assert.ok(v[1] < 0.02);
  assert.ok(out.some((v) => v[0] === 24 && v[1] > 0.11));
});
