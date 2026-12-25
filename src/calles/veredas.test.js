import { test } from "node:test";
import assert from "node:assert/strict";
import { pisoDe } from "./veredas.js";

const azar = (n) => () => ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296);
const veces = (lugar, nombres) => {
  let n = 0;
  for (let k = 0; k < 2000; k++) n += nombres.includes(pisoDe(lugar, azar(k * 7919 + 5)).nombre);
  return n / 2000;
};

test("un frente sin casa conocida: en el barrio puede ser de tierra o contrapiso; en el centro nunca", () => {
  assert.ok(veces({ humilde: true }, ["tierra", "contrapiso"]) > 0.3);
  assert.equal(veces({ humilde: true, centro: true }, ["tierra", "contrapiso"]), 0);
});
test("en el centro faltan pocas baldosas", () => {
  const rota = (lugar) => Math.max(...Array.from({ length: 500 }, (_, k) => pisoDe({ ...lugar, rota: 0.9 }, azar(k * 101 + 3)).rota));
  assert.ok(rota({ centro: true }) <= 0.25 && rota({}) > 0.6);
});
