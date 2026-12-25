// El color de las sierras pintadas del horizonte (horizon.js, mesh).
import test from "node:test";
import assert from "node:assert/strict";
import { Horizon, HORIZON_TINT, profile, tapaPintado } from "./horizon.js";

test("las sierras pintadas siguen la luz de la hora: armadas de día, a la noche no brillan", () => {
  // Three copia el color que se le pasa al material: llegando de día y esperando la noche quedaban blancas contra el cielo negro.
  const n = 720, capa = { angle: new Float32Array(n), dist: new Float32Array(n).fill(20000), elev: new Float32Array(n) },
    m = Horizon.prototype.mesh.call({ scene: { fog: null } }, capa, [0.5, 0.45, 0.35], 9999, 0, 0);
  HORIZON_TINT.setRGB(0.02, 0.02, 0.04);
  assert.ok(m.material.color.r < 0.03, "quedó en " + m.material.color.r);
  HORIZON_TINT.setRGB(1, 1, 1);
});

test("desde un mirador alto la fila pintada de cerca sabe a qué distancia está el valle", () => {
  // 1.300 m sobre un llano: a 8 km queda 9° abajo. Sin distancia se pintaba con el color de una ladera a un metro, sin aire delante.
  const [, , cerca] = profile(() => 900, -31.57, -64.7, 2200, 36, null, 0, 36, 4500);
  for (const d of cerca.dist) assert.ok(d >= 4500, `a ${d} m`);
});

test("con lluvia las sierras del fondo se pierden antes que el valle de adelante, a cualquier distancia de dibujo", () => {
  // Copina con lluvia: el valle a 2 km casi no se veía y atrás seguía, nítida, una sierra azul.
  for (const [base, densidad] of [[0.0034, 0.0034], [0.0016, 0.0021], [0.0012, 0.0021]]) {
    assert.ok(tapaPintado(base, densidad, 1, 0.0021) > 0.95, "lluvia " + base);
    assert.ok(tapaPintado(base, Math.max(base, 0.0009), 0, 0.0009) < 0.02, "sol " + base);
    const nublado = tapaPintado(base, Math.max(base, 0.00093), 0.7, 0.00093);
    assert.ok(nublado > 0.1 && nublado < 0.4, "nublado " + nublado);
  }
});
