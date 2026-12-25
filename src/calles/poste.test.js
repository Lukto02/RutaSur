import { test } from "node:test";
import assert from "node:assert/strict";
import { dePoste, poste } from "./poste.js";

const lote = () => ({ q: [], quad(...v) { this.q.push(v); } });

test("el poste es redondo, se afina para arriba y sus caras miran para afuera", () => {
  const b = lote();
  poste(b, [10, 2, -5], [10, 10.4, -5], 0.16, 0.09, 1);
  assert.equal(b.q.length, 8);
  for (const [a, c, d] of b.q) {
    const r = (p) => Math.hypot(p[0] - 10, p[2] + 5);
    assert.ok(Math.abs(r(a) - 0.16) < 1e-9 && Math.abs(r(d) - 0.09) < 1e-9);
    const u = c.map((v, k) => v - a[k]),
      w = d.map((v, k) => v - a[k]),
      n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    assert.ok(n[0] * (a[0] + c[0] - 20) + n[2] * (a[2] + c[2] + 10) > 0);
  }
});
test("inclinado, la punta va donde se pide; el hormigón y la madera no se confunden con la baldosa", () => {
  const b = lote();
  poste(b, [0, 0, 0], [0.5, 8, 0.2], 0.13, 0.1, 1);
  const alto = b.q.map((q) => q[2]);
  assert.ok(Math.abs(alto.reduce((s, p) => s + p[0], 0) / 8 - 0.5) < 1e-9);
  assert.ok(dePoste(0x8f887a, false).g > 7 && dePoste(0x8f887a, false).g < 11 && dePoste(0x6f6556, true).g > 11);
});
