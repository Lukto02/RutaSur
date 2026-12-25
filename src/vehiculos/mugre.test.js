// La mugre del tránsito (mugre.js): el matiz de cada auto no se nota como color, y de él sale una seña bien repartida.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { matiz, senaDe } from "./mugre.js";

/** La cuenta de MUGRE_VERT, con la precisión del sombreador. */
const mugre = (c) => { const l = (v) => Math.fround(Math.log2(Math.max(Math.fround(v), 1e-4))), s = Math.fround(l(c.r) * 91.7 + l(c.g) * 43.3 + l(c.b) * 121.1); return s - Math.floor(s); };
test("dos autos del mismo color tienen distinta mugre, repartida pareja, y el color no cambia a la vista", () => {
  for (const hex of [0xffffff, 0x8e1c1e, 0x2b2f36, 0x1f3a63, 0x101112]) {
    const cajas = new Array(5).fill(0), de = new T.Color(hex);
    for (let i = 0; i < 1000; i++) {
      const c = matiz(new T.Color(hex), senaDe(i * 3.7, i * 1.3));
      for (const k of "rgb") assert.ok(Math.abs(c[k] / (de[k] || 1) - 1) < 0.016 || !de[k]);
      cajas[Math.floor(mugre(c) * 5)]++;
    }
    assert.ok(Math.min(...cajas) > 60, `#${hex.toString(16)}: ${cajas}`);
  }
});
test("el mismo auto estacionado sale siempre igual", () => assert.equal(senaDe(12.5, -340.25), senaDe(12.5, -340.25)));
