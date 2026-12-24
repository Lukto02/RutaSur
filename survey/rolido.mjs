// Rolido del auto propio rígido (rigid.js) en vaivenes, sin navegador: ¿los 9-12° de la tanda 6 son
// del auto o del piloto automático? A v km/h en llano, tres entradas de volante:
//  - curva: rampa de 0,3 s hasta el volante pedido y sostenido (lo de régimen);
//  - suave: cambio de carril con rampas de 0,3 s (a un lado 0,9 s, rampa al otro lado, 0,9 s, rampa al
//    medio), con el volante analógico (k.steer);
//  - teclado: el mismo cambio de carril con A/D (la rampa propia del teclado);
//  - vaiven: A/D alternando cada `periodo/2` (lo que hace el piloto automático al zigzaguear), para
//    varios períodos: muestra si hay resonancia con el rolido.
// Imprime rolido máximo, g de costado máximo y la relación (°/g). Uso:
//   node survey/rolido.mjs [modelo=gol] [km/h=60] [volante 0-1 = 0.8]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude } from "../src/fisica/rigid.js";

const H = 1 / 120,
  deg = (x) => (x * 180) / Math.PI;
const ground = () => 0;
const name = process.argv[2] || "gol",
  kmh = +(process.argv[3] || 60),
  amp = +(process.argv[4] || 0.8);
const C = specFor(name);

function start() {
  const p = vehicle(0, 0, 0, false, C);
  p.vz = -kmh / 3.6;
  p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (p.vz / -C.r) * g * C.final * (30 / Math.PI) < 3500));
  place(p, ground);
  for (let i = 0; i < 120; i++) drive(p, { KeyW: true }, H, true, ground);
  return p;
}
// Corre `secs` segundos con keys(t) y sostiene la velocidad con W/S. Devuelve los extremos.
function run(secs, keys) {
  const p = start();
  let roll = 0,
    ay = 0,
    t = 0;
  const trace = [];
  for (let i = 0; i < secs * 120; i++, t += H) {
    const v = Math.hypot(p.vx, p.vz),
      k = keys(t);
    if (v < kmh / 3.6 - 0.5) k.KeyW = true;
    drive(p, k, H, true, ground);
    const a = attitude(p);
    roll = Math.max(roll, Math.abs(a.roll));
    ay = Math.max(ay, Math.abs(p.ay || 0) / 9.81);
    if (i % 12 === 0) trace.push(`${t.toFixed(1)} ${deg(a.roll).toFixed(1)}° ${((p.ay || 0) / 9.81).toFixed(2)}g`);
  }
  return { roll: deg(roll), ay, trace };
}
const ramp = (t, t0, a, b) => (t <= t0 ? a : t >= t0 + 0.3 ? b : a + ((b - a) * (t - t0)) / 0.3);
// Cambio de carril suave: +amp, -amp, 0 con rampas de 0,3 s.
const lane = (t) => (t < 0.3 + 0.9 ? ramp(t, 0, 0, amp) : t < 0.3 + 0.9 + 0.3 + 0.9 ? ramp(t, 1.2, amp, -amp) : ramp(t, 2.4, -amp, 0));
const show = (label, r) => console.log(`${label.padEnd(34)} rolido máx ${r.roll.toFixed(1)}°  ay máx ${r.ay.toFixed(2)} g  ${(r.roll / Math.max(r.ay, 0.01)).toFixed(1)} °/g`);

console.log(`${name} a ${kmh} km/h, volante ${amp} del tope`);
show("curva (rampa 0,3 s y sostener)", run(4, (t) => ({ steer: ramp(t, 0, 0, amp) })));
const suave = run(5, (t) => ({ steer: lane(t) }));
show("cambio de carril suave", suave);
show("cambio de carril con teclado", run(5, (t) => (t < 1.2 ? { KeyD: true } : t < 2.4 ? { KeyA: true } : {})));
for (const period of [0.6, 0.8, 1, 1.3, 1.6, 2, 3])
  show(`vaivén con teclado cada ${period} s`, run(6, (t) => ((t / (period / 2)) % 2 < 1 ? { KeyD: true } : { KeyA: true })));
for (const period of [0.8, 1, 1.3, 1.6])
  show(`vaivén suave (seno) cada ${period} s`, run(6, (t) => ({ steer: amp * Math.sin((2 * Math.PI * t) / period) })));
if (process.argv.includes("--traza")) console.log(suave.trace.join("\n"));
