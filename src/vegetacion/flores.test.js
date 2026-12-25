import { test } from "node:test";
import assert from "node:assert/strict";
import { DE, enFlor, FLORES, manchon } from "./flores.js";
import { BIOMAS } from "./biomes.js";

const nombres = (b, mes) => enFlor(b, mes).map((f) => f.nombre);
test("cada flor en su región y en su mes", () => {
  assert.deepEqual(nombres("bosque", 12.2), ["lupino", "retama", "notro"]);
  assert.deepEqual(nombres("bosque", 1.4), ["lupino"], "en enero quedan los lupinos");
  assert.deepEqual(nombres("bosque", 6), []);
  assert.deepEqual(nombres("pampa", 9.5), ["nabo"]);
  assert.deepEqual(nombres("pampa", 2), []);
  assert.deepEqual(nombres("selva", 11), []);
});
test("los biomas de las flores existen", () => {
  const ids = new Set(Object.values(BIOMAS).map((b) => b.id));
  for (const [b, lista] of Object.entries(DE)) {
    assert.ok(ids.has(b), b);
    for (const f of lista) assert.ok(FLORES[f], f);
  }
});
test("van de a manchones: hay tramos sin ninguna y tramos llenos", () => {
  let vacios = 0, llenos = 0;
  for (let k = 0; k < 400; k++) {
    const v = manchon(k * 37, k * 11, 60, 1);
    assert.ok(v >= 0 && v <= 1);
    if (v < 0.4) vacios++;
    if (v > 0.6) llenos++;
  }
  assert.ok(vacios > 80 && llenos > 80, `${vacios} y ${llenos}`);
});
test("las hojas secas vuelan en otoño y no en verano", async () => {
  const { hojarasca } = await import("./especies.js");
  assert.ok(hojarasca(5.5) > 0.7, String(hojarasca(5.5)));
  for (const m of [1.5, 2.5, 9.5, 11.5, 12.5]) assert.equal(hojarasca(m), 0, `mes ${m}`);
  assert.ok(hojarasca(5.5, -24) < 0.6 * hojarasca(5.5, -38), "en el norte casi no hay otoño");
});
