import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mascaraVerde } from "./centro-suelo.js";
import { enCity, tipologia, azar, ACADEMICISTA, VIDRIO } from "./centro-tipos.js";

test("máscara del verde: la plaza sí, la vereda no, y fuera del centro se le cree a la foto", () => {
  // Tesela de 2048 m con el Obelisco en el medio y una plaza de 100 × 60 m.
  const M = mascaraVerde([[[1100, 1000], [1200, 1000], [1200, 1060], [1100, 1060]]], 0, 0, 2048, 1024, 1024),
    en = (x, z) => M[Math.floor(z / 8) * 256 + Math.floor(x / 8)];
  assert.equal(en(1150, 1030), 255);
  assert.equal(en(1050, 1030), 0);
  assert.equal(en(1150, 1100), 0);
  assert.equal(mascaraVerde([], 0, 0, 2048, 4000, 4000)[0], 255);
});

test("la City tiene bancos y Catalinas torres de vidrio", () => {
  assert.ok(enCity(855, 200) && enCity(717, 200) && !enCity(600, 200));
  const cuenta = (h, x, z, t) => { let n = 0; for (let k = 0; k < 400; k++) n += tipologia(h, x, z, azar(k * 7.3, k * 1.9)()) === t; return n / 400; };
  assert.ok(cuenta(28, 855, 200, ACADEMICISTA) > 0.45);
  assert.ok(cuenta(90, 830, -600, VIDRIO) > 0.65);
});

test("el centro trae las alturas medidas (survey/centro-alturas.mjs)", () => {
  const h = JSON.parse(readFileSync(new URL(process.env.BLOQUES || "../../public/nueve/blocks.json", import.meta.url))).map((r) => r[0] / 10).sort((a, b) => a - b);
  assert.ok(h[h.length >> 1] > 16, "mediana " + h[h.length >> 1]);
});
