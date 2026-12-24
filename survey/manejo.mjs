// Telemetría del manejo sin navegador (physics.js a 120 Hz, en asfalto plano):
//   node survey/manejo.mjs
// 0-100 km/h, frenada de 100 a 0 (metros), aceleración lateral máxima sin derrapar a 30, 50 y
// 80 km/h con el volante a fondo, y el radio de giro a paso de hombre.
import { step, vehicle } from "../src/fisica/physics.js";

const H = 1 / 120;
const speed = (p) => Math.hypot(p.vx, p.vz);
function run(p, keys, secs, road = true) {
  for (let i = 0; i < secs * 120; i++) step(p, keys, H, road, 0);
  return p;
}

// 0-100 y 0-60.
{
  const p = vehicle(0, 0, 0);
  let t = 0,
    t60 = 0;
  while (speed(p) < 100 / 3.6 && t < 40) {
    step(p, { KeyW: true }, H, true, 0);
    t += H;
    if (!t60 && speed(p) >= 60 / 3.6) t60 = t;
  }
  console.log(`0-60 km/h: ${t60.toFixed(1)} s · 0-100 km/h: ${t.toFixed(1)} s · marcha ${p.gear ?? "-"} · ${Math.round(p.rpm ?? 0)} rpm`);
  run(p, { KeyW: true }, 60);
  console.log(`velocidad máxima (60 s más): ${(speed(p) * 3.6).toFixed(0)} km/h`);
}
// Frenada de 100 a 0.
for (const road of [true, false]) {
  const p = vehicle(0, 0, 0);
  p.vz = -100 / 3.6;
  if (p.gear !== undefined) p.gear = 4;
  let d = 0,
    t = 0;
  while (speed(p) > 0.05 && t < 20) {
    const z = p.z;
    step(p, { KeyS: true }, H, road, 0);
    d += Math.abs(p.z - z);
    t += H;
    if (p.vz > 0) break;
  }
  console.log(`frenada 100-0 en ${road ? "asfalto" : "tierra"}: ${d.toFixed(1)} m en ${t.toFixed(2)} s`);
}
// Giro a fondo a velocidad constante (sin gas ni freno se mantiene casi igual un rato).
for (const kmh of [20, 30, 50, 80, 100]) {
  const p = vehicle(0, 0, 0);
  p.vz = -kmh / 3.6;
  if (p.gear !== undefined) p.gear = kmh < 25 ? 1 : kmh < 45 ? 2 : kmh < 70 ? 3 : 4;
  let worst = 0,
    lat = 0;
  for (let i = 0; i < 3 * 120; i++) {
    // Mantiene la velocidad con gas a medias: gas si cae, nada si sobra.
    const keys = { KeyD: true, KeyW: speed(p) < kmh / 3.6 };
    step(p, keys, H, true, 0);
    worst = Math.max(worst, p.slip);
    lat = Math.max(lat, Math.abs(p.yaw) * speed(p));
  }
  const r = speed(p) / Math.max(1e-6, Math.abs(p.yaw));
  console.log(
    `giro a fondo a ${kmh} km/h: lateral ${(lat / 9.81).toFixed(2)} g · radio ${r.toFixed(1)} m · deslizamiento máx ${worst.toFixed(2)} m/s · volante ${(p.steer * 57.3).toFixed(1)}° · queda a ${(speed(p) * 3.6).toFixed(0)} km/h`,
  );
}
// Freno de mano doblando a 50 km/h.
{
  const p = vehicle(0, 0, 0);
  p.vz = -50 / 3.6;
  if (p.gear !== undefined) p.gear = 3;
  run(p, { KeyD: true }, 0.4);
  const h0 = p.h;
  let worst = 0;
  for (let i = 0; i < 120; i++) {
    step(p, { KeyD: true, Space: true }, H, true, 0);
    worst = Math.max(worst, p.slip);
  }
  console.log(`freno de mano doblando a 50: gira ${(((p.h - h0) * 180) / Math.PI).toFixed(0)}° en 1 s · deslizamiento máx ${worst.toFixed(1)} · queda a ${(speed(p) * 3.6).toFixed(0)} km/h`);
}
// Cambio de carril a 80 km/h: toque de volante de 0,4 s y vuelta.
{
  const p = vehicle(0, 0, 0);
  p.vz = -80 / 3.6;
  if (p.gear !== undefined) p.gear = 4;
  run(p, { KeyW: true, KeyD: true }, 0.4);
  run(p, { KeyW: true, KeyA: true }, 0.4);
  run(p, { KeyW: true }, 2);
  console.log(`cambio de carril a 80: corrimiento ${p.x.toFixed(2)} m · rumbo final ${((p.h * 180) / Math.PI).toFixed(1)}° · guiñada ${p.yaw.toFixed(3)} rad/s`);
}
