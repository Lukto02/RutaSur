// El pie del motociclista al parar (moto-pie.js): una pierna de mentira, la suela llega al piso y la otra pierna no se toca.
import test from "node:test";
import assert from "node:assert/strict";
import { bajarPie, pieMeta, rodilla } from "./moto-pie.js";

test("la pierna izquierda llega al piso con sus huesos del mismo largo; la derecha queda", () => {
  const p = [], q = [];
  const tubo = (a, b, r, n, que) => {
    const P = (k, j) => p.push(a[0] + ((b[0] - a[0]) * k) / n + r * Math.cos((j * Math.PI) / 4), a[1] + ((b[1] - a[1]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n + r * Math.sin((j * Math.PI) / 4)) && q.push(que);
    for (let k = 0; k < n; k++) for (let j = 0; j < 8; j++) P(k, j), P(k + 1, j), P(k, j + 1), P(k, j + 1), P(k + 1, j), P(k + 1, j + 1);
  };
  // Corrido 3 cm, como vienen.
  for (const s of [1, -1]) {
    tubo([0.03 + s * 0.09, 0.85, -0.25], [0.03 + s * 0.13, 0.8, 0.15], 0.06, 10, "pantalon");
    tubo([0.03 + s * 0.13, 0.8, 0.15], [0.03 + s * 0.13, 0.55, 0.05], 0.05, 8, "pantalon");
    tubo([0.03 + s * 0.13, 0.6, 0.06], [0.03 + s * 0.13, 0.34, -0.02], 0.055, 8, "bota");
    tubo([0.03 + s * 0.13, 0.31, -0.04], [0.03 + s * 0.13, 0.31, 0.16], 0.04, 6, "bota");
  }
  const d = bajarPie(p, (i) => q[i], [-0.25, 0.77]);
  let suela = 1, estira = 0;
  const de = (i) => [0, 1, 2].map((k) => p[3 * i + k] + d[3 * i + k]), L = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (let i = 0; i < q.length; i += 3) {
    // La derecha llega a x = 0,1: del lado de la otra.
    const m = (p[3 * i] + p[3 * i + 3] + p[3 * i + 6]) / 3;
    if (m < -0.05) assert.ok(!d[3 * i] && !d[3 * i + 1] && !d[3 * i + 2]);
    if (m > 0.12 && q[i] === "bota") suela = Math.min(suela, de(i)[1]);
    for (const [a, b] of [[i, i + 1], [i + 1, i + 2]]) estira = Math.max(estira, Math.abs(L(de(a), de(b)) - L(p.slice(3 * a, 3 * a + 3), p.slice(3 * b, 3 * b + 3))));
  }
  assert.ok(suela > -0.02 && suela < 0.04, "suela a " + suela);
  assert.ok(estira < 0.08, "estira " + estira);
  assert.equal(bajarPie([0, 0, 0], () => null, [0, 0.8]), null);
});
test("rodilla y cuándo baja", () => {
  const k = rodilla([0, 1, 0], [0, 0.2, 0], 0.45, 0.45, [0, 0, 1]);
  assert.ok(k[2] > 0.1 && Math.abs(Math.hypot(k[1] - 1, k[2]) - 0.45) < 1e-6);
  assert.deepEqual([pieMeta(0.5, 0), pieMeta(1.4, 1), pieMeta(1.4, 0), pieMeta(3, 1)], [1, 1, 0, 0]);
});
