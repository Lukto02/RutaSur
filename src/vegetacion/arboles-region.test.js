// Arbolado de vereda por región: toda especie que nombra regional.js existe en foliage.js, y no hay especies tropicales en el sur.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ESTILOS, regional } from "../barrios/regional.js";

const src = readFileSync("src/vegetacion/foliage.js", "utf8");
const existe = (sp) => new RegExp(`(^|[\\s{,"'])${sp}"?'?\\s*:`, "m").test(src);

const LUGARES = [[-27.38, -55.91], [-27.45, -58.98], [-26.82, -65.21], [-24.79, -65.41], [-23.577, -65.396], [-31.54, -68.53], [-32.89, -68.84], [-38.95, -68.06], [-41.13, -71.3], [-45.86, -67.49], [-54.8, -68.3], [-34.6, -58.4], [-31.41, -64.19], [-27.79, -64.26]];

test("las especies del arbolado existen", () => {
  for (const [a, b] of LUGARES)
    for (const [sp, w] of regional(a, b).arbolado) {
      assert.ok(existe(sp), `${sp} en ${a},${b}`);
      assert.ok(w > 0);
    }
  for (const [k, e] of Object.entries(ESTILOS)) for (const [sp] of e.arbolado || []) assert.ok(existe(sp), `${sp} en ${k}`);
});

test("en el sur no hay lapachos, chivatos ni naranjos, y hay menos árboles", () => {
  for (const [a, b] of [[-54.8, -68.3], [-45.86, -67.49]]) {
    const r = regional(a, b);
    for (const no of ["lapacho", "chivato", "naranjo", "pindo", "jacaranda"]) assert.ok(!r.arbolado.some(([s]) => s === no), no);
    assert.ok(r.arboleda < 0.6, `${a}: ${r.arboleda}`);
  }
  assert.equal(regional(-32.89, -68.84).arboleda, 1);
});

test("donde hiela fuerte no hay jacarandás ni tipas; en Buenos Aires, Rosario y Córdoba sí", () => {
  const hay = (lat, lon) => regional(lat, lon).arbolado.some(([s, w]) => (s === "jacaranda" || s === "tipa") && w > 1);
  for (const [a, b] of [[-36.62, -64.29], [-37.327, -59.137], [-38.718, -62.266]]) assert.ok(!hay(a, b), a + "," + b);
  for (const [a, b] of [[-34.6037, -58.4], [-32.95, -60.65], [-31.41, -64.19]]) assert.ok(hay(a, b), a + "," + b);
});
