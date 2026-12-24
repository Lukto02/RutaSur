import test from "node:test";
import assert from "node:assert/strict";
import { urbanidad, frente } from "./borde.js";

test("de campo a pueblo la urbanidad y las veredas suben de a poco", () => {
  // Un pueblo que se va cerrando de x = 0 a x = 1000: lotes cada vez más juntos.
  const casas = [];
  for (let x = 0; x < 1400; x += Math.max(12, 90 - x * 0.09)) for (const z of [-60, -20, 20, 60]) casas.push({ x, z });
  const u = urbanidad(casas),
    a = [-300, 100, 400, 700, 1100].map((x) => u(x, 0));
  assert.equal(a[0], 0);
  assert.equal(a[4], 1);
  for (let k = 1; k < a.length; k++) assert.ok(a[k] >= a[k - 1], String(a));
  assert.ok(a.some((v) => v > 0.1 && v < 0.9), String(a));
  // En la esquina de la tesela falta lo de las vecinas: vale lo mismo que en el medio.
  const barrio = [];
  for (let x = 5; x < 600; x += 25) for (let z = 5; z < 600; z += 25) barrio.push({ x, z });
  assert.equal(urbanidad(barrio, [0, 0, 600, 600])(1, 1), 1);
  const parte = (v, n = 2) => Array.from({ length: 400 }, (_, i) => frente(v, i * 11, 5) >= n).filter(Boolean).length / 400;
  assert.equal(parte(0), 0);
  assert.ok(Math.abs(parte(0.4) - 0.46) < 0.1, String(parte(0.4)));
  assert.equal(parte(1), 1);
  // El cordón empieza antes que la vereda.
  assert.ok(parte(0.2, 1) > parte(0.2) + 0.1, String(parte(0.2, 1)));
});
