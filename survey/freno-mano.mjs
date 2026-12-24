// Freno de mano del auto propio rígido (rigid.js), sin navegador: a v km/h, volante a la derecha y
// espacio un rato (traba las de atrás y la cola sale), después se suelta y un conductor simple
// contravolantea (dobla hacia donde va el auto) y acelera hasta quedar
// derecho en el rumbo de salida (90°: doblar en una esquina). Mide la deriva máxima, cuánto giró el
// auto, si se recupera y en cuánto, o si hace un trompo. Uso:
//   node survey/freno-mano.mjs [modelo] [km/h] [segundos de freno de mano] [rumbo de salida, grados]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place } from "../src/fisica/rigid.js";

const H = 1 / 120,
  deg = (x) => (x * 180) / Math.PI;
const ground = () => 0;
const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
const name = process.argv[2] || "gol",
  v0 = +(process.argv[3] || 50),
  hold = +(process.argv[4] || 0.5),
  goal = (+(process.argv[5] ?? 90) * Math.PI) / 180;
const C = specFor(name);
const p = vehicle(0, 0, 0, false, C);
p.vz = -v0 / 3.6;
p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (p.vz / -C.r) * g * C.final * (30 / Math.PI) < 3500));
place(p, ground);
for (let i = 0; i < 120; i++) drive(p, { KeyW: true }, H, true, ground);
const h0 = p.h;
let beta = 0,
  t = 0,
  back = null,
  spin = false,
  log = [];
for (let i = 0; i < 8 * 120; i++, t += H) {
  const speed = Math.hypot(p.vx, p.vz);
  const b = speed > 1 ? wrap(Math.atan2(p.vx, -p.vz) - p.h) : 0;
  let keys;
  if (t < hold) keys = { KeyD: true, Space: true };
  else {
    // Contravolanteo: hacia donde va el auto, si la deriva pasa de 3°; si no, hacia el rumbo pedido
    // (el de la calle a la que se dobla) y gas.
    keys = { KeyW: true };
    const err = wrap(goal - (p.h - h0)) - 0.25 * p.yaw;
    if (b > 0.05) keys.KeyD = true;
    else if (b < -0.05) keys.KeyA = true;
    else if (err > 0.05) keys.KeyD = true;
    else if (err < -0.05) keys.KeyA = true;
  }
  drive(p, keys, H, true, ground);
  beta = Math.max(beta, Math.abs(b));
  if (Math.abs(b) > Math.PI / 2) spin = true;
  if (t > hold && back === null && Math.abs(b) < 0.09 && Math.abs(p.yaw) < 0.3 && Math.abs(wrap(goal - (p.h - h0))) < 0.25) back = t;
  if (i % 12 === 0)
    log.push(
      `${t.toFixed(1)}s ${(speed * 3.6).toFixed(0)} km/h deriva ${deg(b).toFixed(0)}° giro ${deg(p.yaw).toFixed(0)}°/s rumbo ${deg(wrap(p.h - h0)).toFixed(0)}° ` +
        `${Object.keys(keys).join("+")} traseras ${p.rb.wheels.slice(2).map((w) => w.w.toFixed(0)).join("/")}`,
    );
}
console.log(log.join("\n"));
console.log(
  `${name} a ${v0} con ${hold} s de freno de mano: deriva máx ${deg(beta).toFixed(0)}°, ` +
    (spin ? "TROMPO" : back !== null ? `se recupera a los ${(back - hold).toFixed(1)} s` : "no se recupera") +
    `, rumbo final ${deg(wrap(p.h - h0)).toFixed(0)}°`,
);
