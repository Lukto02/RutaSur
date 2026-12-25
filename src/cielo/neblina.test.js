import { test } from "node:test";
import assert from "node:assert/strict";
import { neblina } from "./clima-vista.js";

test("la bruma baja es de madrugada, en lo húmedo y sin viento", () => {
  assert.ok(neblina(6.5, 1, 0.05, 0.6) > 0.8, "el delta a las 6 y media");
  assert.equal(neblina(14, 1, 0.05, 0.9), 0);
  assert.equal(neblina(6.5, 0, 0.05, 0.9), 0, "en la estepa");
  assert.equal(neblina(6.5, 1, 0.5, 0.9), 0, "con viento");
  assert.equal(neblina(6.5, 0.6, 0, 0), 0, "no todas las mañanas");
});
