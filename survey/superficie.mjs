// Asfalto contra tierra con el auto normal (physics.js), sin navegador: a fondo doblando, freno de
// mano doblando y acelerador a fondo doblando, a 40 km/h. Imprime aceleración lateral, cuánto
// desliza cada eje (m/s de costado) y el ángulo entre el rumbo y la velocidad.
//   node survey/superficie.mjs
import { vehicle, step } from "../src/fisica/physics.js";

const dt = 1 / 120;
function run(road, keys, secs = 2, v0 = 40 / 3.6) {
  const p = vehicle(0, 0, 0, false);
  p.vz = -v0;
  p.gear = 2;
  // Llegar a velocidad derecho con el acelerador justo (medio segundo).
  for (let i = 0; i < 60; i++) step(p, { KeyW: Math.hypot(p.vx, p.vz) < v0 }, dt, road, 0);
  let lat = 0,
    slip = 0,
    beta = 0,
    n = 0;
  const h0 = p.h;
  for (let i = 0; i < secs / dt; i++) {
    const vx = p.vx,
      vz = p.vz;
    step(p, keys, dt, road, 0);
    const ax = (p.vx - vx) / dt,
      az = (p.vz - vz) / dt;
    if (Math.hypot(p.vx, p.vz) > 3) lat = Math.max(lat, Math.abs(ax * Math.cos(p.h) + az * Math.sin(p.h)) / 9.81);
    slip = Math.max(slip, p.slip);
    const u = p.vx * Math.sin(p.h) - p.vz * Math.cos(p.h),
      w = p.vx * Math.cos(p.h) + p.vz * Math.sin(p.h);
    if (Math.hypot(u, w) > 2) beta = Math.max(beta, Math.abs(Math.atan2(w, Math.abs(u))));
    n++;
  }
  return `lateral ${lat.toFixed(2)} g · deslizamiento ${slip.toFixed(2)} m/s · deriva ${((beta * 180) / Math.PI).toFixed(0)}° · giró ${(((p.h - h0) * 180) / Math.PI).toFixed(0)}° · queda a ${(Math.hypot(p.vx, p.vz) * 3.6).toFixed(0)} km/h`;
}
for (const [name, keys] of [
  ["a fondo doblando", { KeyD: true }],
  ["acelerando a fondo doblando", { KeyD: true, KeyW: true }],
  ["freno de mano doblando", { KeyD: true, Space: true }],
])
  for (const road of [true, false]) console.log(`${name.padEnd(28)} ${road ? "asfalto" : "tierra "}: ${run(road, keys)}`);
