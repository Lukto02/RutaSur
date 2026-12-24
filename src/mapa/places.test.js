import test from "node:test";
import assert from "node:assert/strict";
import { isStorefront } from "./places.js";

const tax = (root, leaf) => JSON.stringify({ primary: leaf, hierarchy: [root, leaf] });

test("locales de Overture: negocios, comida y servicios personales con confianza", () => {
  assert.ok(isStorefront({ confidence: 0.9, taxonomy: tax("shopping", "convenience_store") }));
  assert.ok(isStorefront({ confidence: 0.7, taxonomy: tax("food_and_drink", "restaurant") }));
  assert.ok(isStorefront({ confidence: 0.8, taxonomy: tax("lifestyle_services", "hair_salon") }));
});

test("locales de Overture: no cuentan oficinas, escuelas, poca confianza ni datos rotos", () => {
  assert.ok(!isStorefront({ confidence: 0.9, taxonomy: tax("services_and_business", "accountant") }));
  assert.ok(!isStorefront({ confidence: 0.9, taxonomy: tax("education", "school") }));
  assert.ok(!isStorefront({ confidence: 0.1, taxonomy: tax("shopping", "convenience_store") }));
  assert.ok(!isStorefront({ confidence: 0.9 }));
});
