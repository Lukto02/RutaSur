import test from "node:test";
import assert from "node:assert/strict";
import { Ground } from "./ground.js";

test("vereda: se pisa a su altura, la cara del cordón no cuenta", () => {
  const g = new Ground();
  // Vereda de 3 × 10 m a 0,15 m, de x = 4 a 7.
  g.add([4, 0.15, 0], [7, 0.15, 0], [7, 0.15, 10]);
  g.add([4, 0.15, 0], [7, 0.15, 10], [4, 0.15, 10]);
  // Cara del cordón (vertical): no suma.
  g.add([4, -0.05, 0], [4, 0.15, 0], [4, 0.15, 10]);
  assert.ok(Math.abs(g.at(5, 5, 0) - 0.15) < 1e-6); // 32 bits, como lo dibujado
  assert.equal(g.at(3, 5, 0), -Infinity);
  // Lejos del suelo de referencia (un techo, un puente arriba): no cuenta.
  assert.equal(g.at(5, 5, 3), -Infinity);
});

test("triángulo inclinado: interpola la altura", () => {
  const g = new Ground();
  g.add([0, 0, 0], [2, 0.2, 0], [0, 0, 2]);
  assert.ok(Math.abs(g.at(1, 0.5, 0) - 0.1) < 1e-6);
});

test("pavimento: la máscara sigue lo dibujado con margen de media celda", async () => {
  const { Pavimento } = await import("./ground.js");
  const p = new Pavimento();
  // Un cuadrado de 10 × 10 m corrido a coordenadas negativas, en los dos sentidos de giro.
  p.add([-20, 0, -20], [-10, 0, -20], [-10, 0, -10]);
  p.add([-20, 0, -20], [-20, 0, -10], [-10, 0, -10]);
  for (let x = -19.7; x < -10.3; x += 0.7) for (let z = -19.7; z < -10.3; z += 0.7) assert.ok(p.cerca(x, z), x + "," + z);
  assert.ok(!p.cerca(-9.4, -15) && !p.cerca(-15, -20.6));
  assert.ok(p.cerca(-9.4, -15, 1) && !p.cerca(-8, -15, 1));
});
