import test from "node:test";
import assert from "node:assert/strict";
import { gbaHeight, heightCurve, houseCut, lowCurve } from "./alturas.js";

test("curva de alturas: tramos de Córdoba, creciente y sin hueco de 12 a 18 m", () => {
  // Como en co1: los de 9 a 12 m de GBA miden ~12 en OSM, los de 13 a 18 ~40.
  const pairs = [];
  for (let i = 0; i < 20; i++) pairs.push([9.6 + (i % 4) * 0.4, 11 + (i % 5)], [13.6 + (i % 4) * 0.4, 36 + (i % 9)]);
  const f = heightCurve(pairs, 2);
  // Con ×2 sola daba 20,8 m.
  assert.ok(f(10.4, 10.4) > 9.4 && f(10.4, 10.4) < 17, String(f(10.4, 10.4)));
  assert.ok(f(14.4, 14.4) > 33, String(f(14.4, 14.4)));
  const mid = f(12.5, 12.5);
  assert.ok(mid > f(10.4, 10.4) && mid < f(14.4, 14.4));
  // Fuera de lo medido sigue creciendo con la razón.
  assert.ok(f(30, 30) > f(14.4, 14.4));
});

test("curva de alturas: sin pares o sin dato crudo, GBA × k", () => {
  assert.equal(heightCurve([], 1.5)(12, 12), 18);
  assert.equal(heightCurve([[10, 12], [10, 12], [10, 12], [10, 12], [10, 12]], 1.5)(0, 12), 18);
});

test("curva baja: sube los de 8 m de GBA donde OSM dice 12, no toca con pocos pares", () => {
  const many = Array.from({ length: 140 }, (_, i) => [8.2 + (i % 5) * 0.1, i % 2 ? 12 : 11]);
  const f = lowCurve(many);
  assert.ok(f(8.5, 7) > 10, String(f(8.5, 7)));
  // Tramo sin pares: queda como está.
  assert.equal(f(7.5, 6.4), 6.4);
  assert.equal(lowCurve(many.slice(0, 10))(8.5, 7), 7);
});

test("corte de una planta: sube en un barrio bajo que GBA da más alto, no toca el centro ni los de siempre", () => {
  const casas = (medio) => Array.from({ length: 1000 }, (_, i) => medio - 1.5 + (3 * i) / 1000);
  assert.equal(houseCut(casas(5)), 6.2); // Escobar
  const cut = houseCut(casas(6.5)); // San Isidro
  assert.ok(cut > 6.7 && cut < 6.9, String(cut));
  assert.ok(gbaHeight(6.5, cut) <= 4.2 && gbaHeight(7.2, cut) >= 6);
  assert.equal(houseCut(casas(8)), 7.2);
  // Un centro con edificios (uno de cada cinco de 9,4 m o más) y una tesela con pocas casas.
  assert.equal(houseCut([...casas(6.5), ...Array(250).fill(12)]), 6.2);
  assert.equal(houseCut(casas(6.5).slice(0, 200)), 6.2);
});
