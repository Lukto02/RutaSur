// Costo de un paso de rigid.js (sin el piso del mundo).
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place } from "../src/fisica/rigid.js";
const p = vehicle(0, 0, 0, false, specFor("gol"));
place(p, () => 0);
const t0 = performance.now();
for (let i = 0; i < 120000; i++) drive(p, { KeyW: true, KeyD: i % 600 < 300 }, 1 / 120, true, () => 0);
console.log(((performance.now() - t0) / 120000 * 1000).toFixed(2), "µs por paso");
