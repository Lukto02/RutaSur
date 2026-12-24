import test from "node:test";
import assert from "node:assert/strict";
import { Geo } from "./villa.js";

test("una barra tiene grosor en cualquier dirección, también parada", () => {
  for (const B of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, 1], [0.2, 0.95, 0.1], [0.6, 0.6, 0.5]]) {
    const g = new Geo();
    g.bar([0, 0, 0], B, 0.025, 0x3c4144);
    // El punto más lejos del eje queda a un radio.
    const L = Math.hypot(...B), v = B.map((e) => e / L);
    let r = 0;
    for (let k = 0; k < g.xyz.length; k += 3) {
      const p = g.xyz.slice(k, k + 3), t = p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
      r = Math.max(r, Math.hypot(...p.map((e, i) => e - v[i] * t)));
    }
    assert.ok(Math.abs(r - 0.025) < 1e-6, `${B}: ${r}`);
  }
});
