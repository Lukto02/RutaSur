// Mediciones del auto propio como cuerpo rígido (rigid.js) en cada modelo del garaje: reposo,
// 0-100, 100-0, rolido a 0,7 g, pendiente, salto y vuelco. Uso: node survey/rigido.mjs [modelo]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude } from "../src/fisica/rigid.js";

const H = 1 / 120,
  deg = (x) => ((x * 180) / Math.PI).toFixed(1);
const flat = () => 0;
const speed = (p) => Math.hypot(p.vx, p.vz);
function car(name, ground = flat, v = 0) {
  const C = specFor(name),
    p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (v / C.r) * g * C.final * (30 / Math.PI) < 3500));
  place(p, ground);
  return p;
}
const run = (p, keys, t, ground = flat, road = true, each) => {
  for (let i = 0; i < t * 120; i++) {
    drive(p, keys, H, road, ground);
    each?.(p, i * H);
  }
  return p;
};
const names = process.argv[2] ? [process.argv[2]] : ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"];
for (const name of names) {
  const C = specFor(name);
  const out = [name];
  // Reposo: se acomoda sin rebotar ni moverse.
  let p = run(car(name), {}, 3);
  out.push(`reposo y=${p.rb.P[1].toFixed(3)} v=${Math.hypot(...p.rb.V).toFixed(4)} pitch=${deg(attitude(p).pitch)}`);
  // 0-100.
  p = car(name);
  let t = 0;
  run(p, { KeyW: true }, 40, flat, true, (q, s) => {
    if (!t && speed(q) >= 100 / 3.6) t = s;
  });
  out.push(`0-100 ${t.toFixed(1)}s max ${(speed(p) * 3.6).toFixed(0)}`);
  // 100-0.
  p = car(name, flat, 100 / 3.6);
  let d = 0,
    pitch = 0,
    locked = false;
  for (let i = 0; i < 20 * 120 && speed(p) > 0.05 && p.vz <= 0; i++) {
    const { x, z } = p;
    drive(p, { KeyS: true }, H, true, flat);
    d += Math.hypot(p.x - x, p.z - z);
    pitch = Math.min(pitch, attitude(p).pitch);
    locked ||= p.locked;
  }
  out.push(`100-0 ${d.toFixed(1)}m cabeceo ${deg(pitch)}${locked ? " traba" : ""}`);
  // Rolido con 0,7 g de costado (empuje en el centro de masa, parado: lo mismo que doblar).
  p = car(name);
  p.push = [0.7 * C.m * 9.81, 0, 0];
  run(p, {}, 3);
  out.push(`rolido0.7g ${deg(attitude(p).roll)} corre ${p.x.toFixed(2)}`);
  // Pendiente del 15 % (sube hacia -z): parado sin tocar nada.
  const slope = (x, z) => -0.15 * z;
  p = car(name, slope);
  run(p, {}, 6, slope);
  out.push(`pendiente dz=${p.z.toFixed(3)}`);
  // Curva: a 60 con el volante a fondo 4 s (lo que da el teclado).
  p = car(name, flat, 60 / 3.6);
  let ay = 0,
    roll = 0;
  run(p, { KeyD: true, KeyW: speed(p) < 60 / 3.6 }, 4, flat, true, (q) => {
    ay = Math.max(ay, Math.abs(q.ay));
    roll = Math.max(roll, Math.abs(attitude(q).roll));
  });
  out.push(`curva ${(ay / 9.81).toFixed(2)}g ${deg(roll)}° ${(speed(p) * 3.6).toFixed(0)}km/h`);
  // Salto: rampa de 1 m en 8 m y caída a pique, a 60.
  const crest = (x, z) => (z < -10 && z > -18 ? (-10 - z) / 8 : 0);
  p = car(name, crest, 60 / 3.6);
  let air = 0,
    hops = 0,
    was = false,
    peak = 0,
    after = 0;
  run(p, { KeyW: true }, 4, crest, true, (q) => {
    if (q.air) air += H;
    if (q.air && !was) hops++;
    was = q.air;
    peak = Math.max(peak, q.rb.P[1] - crest(q.x, q.z) - C.hcg);
    if (hops === 1 && !q.air && q.z < -18) after = Math.max(after, q.rb.V[1]);
  });
  out.push(`salto aire ${air.toFixed(2)}s vuelos ${hops} alto ${peak.toFixed(2)} rebote ${after.toFixed(2)}m/s ${Math.abs(deg(attitude(p).pitch)) < 3 ? "ok" : deg(attitude(p).pitch)}`);
  // Cordón de 13 cm de frente a 30.
  const curb = (x, z) => (z < -5 ? 0.13 : 0);
  p = car(name, curb, 30 / 3.6);
  run(p, {}, 1, curb);
  out.push(`cordón ${(speed(p) * 3.6).toFixed(0)}km/h`);
  // Vuelco forzado: de costado a 10 m/s con 4 rad/s de rolido.
  p = car(name);
  p.rb.V[0] = 10;
  p.vx = 10;
  p.rb.W[2] = -4;
  run(p, {}, 6);
  const at = attitude(p);
  out.push(`vuelco up=${at.up.toFixed(2)} v=${Math.hypot(...p.rb.V).toFixed(2)} y=${p.rb.P[1].toFixed(2)}`);
  console.log(out.join(" | "));
}
