// Fichas de los autos del garaje con la física de cada uno (physics.js `specFor`), sin navegador:
// 0-100, velocidad final, frenada 100-0 en asfalto y en tierra, lateral a fondo a 50 km/h y rolido.
//   node survey/garaje.mjs
import { vehicle, step, specFor, suspend } from "../src/fisica/physics.js";

const H = 1 / 120;
const speed = (p) => Math.hypot(p.vx, p.vz);
function moving(C, v) {
  const p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  // La marcha que va con esa velocidad a ~3500 rpm (o la última).
  const rpm = (g) => (v / C.r) * C.gears[g] * C.final * (30 / Math.PI);
  p.gear = 1 + Math.max(0, C.gears.findIndex((_, g) => rpm(g) < 3500));
  return p;
}
function zeroTo(C, kmh) {
  const p = vehicle(0, 0, 0, false, C);
  let t = 0;
  while (speed(p) < kmh / 3.6 && t < 60) {
    step(p, { KeyW: true }, H, true, 0);
    t += H;
  }
  return t;
}
function top(C) {
  const p = vehicle(0, 0, 0, false, C);
  for (let i = 0; i < 120 * 120; i++) step(p, { KeyW: true }, H, true, 0);
  return speed(p) * 3.6;
}
function brake(C, road) {
  const p = moving(C, 100 / 3.6);
  let d = 0,
    locked = false;
  for (let i = 0; i < 20 * 120 && speed(p) > 0.01; i++) {
    const z = p.z;
    step(p, { KeyS: true }, H, road, 0);
    d += Math.abs(p.z - z);
    locked ||= p.locked;
    if (p.vz > 0) break;
  }
  return [d, locked, Math.abs(p.h)];
}
function corner(C) {
  const p = moving(C, 50 / 3.6);
  let roll = 0;
  for (let i = 0; i < 3 * 120; i++) {
    step(p, { KeyD: true, KeyW: speed(p) < 50 / 3.6 }, H, true, 0);
    suspend(p, [0, 0, 0, 0], H);
    roll = Math.max(roll, Math.abs(p.body.roll));
  }
  return [(Math.abs(p.yaw) * speed(p)) / 9.81, (roll * 180) / Math.PI];
}
for (const name of ["gol", "p208", "r12", "uno", "corolla", "hilux", "hilux4x4", "p504", "furgon"]) {
  const C = specFor(name);
  const [road, lock] = brake(C, true),
    [dirt, lockDirt, turned] = brake(C, false);
  const [g, roll] = corner(C);
  console.log(
    `${name.padEnd(9)} 0-100 ${zeroTo(C, 100).toFixed(1)} s · final ${top(C).toFixed(0)} km/h · 100-0 ${road.toFixed(1)} m${lock ? " (traba)" : ""} · en tierra ${dirt.toFixed(1)} m${lockDirt ? " (traba, gira " + ((turned * 180) / Math.PI).toFixed(0) + "°)" : ""} · a fondo a 50: ${g.toFixed(2)} g, rolido ${roll.toFixed(1)}°`,
  );
}
