// Fichas de los autos del garaje con la física de cada uno (rigid.js, la de manejar), sin navegador:
// 0-100, velocidad final, frenada 100-0 en asfalto y en tierra, lateral a fondo a 50 km/h y rolido.
//   node survey/garaje.mjs
import { specFor } from "../src/fisica/physics.js";
import { attitude, drive } from "../src/fisica/rigid.js";
import { SURFACES } from "../src/fisica/surface.js";
import { aFondo, andando, frenada } from "../src/fisica/ficha.js";
import { PROPIOS } from "../src/vehiculos/garaje.js";

const H = 1 / 120;
const speed = (p) => Math.hypot(p.vx, p.vz);
function corner(C) {
  const p = andando(C, 50 / 3.6), piso = { s: new Array(4).fill(SURFACES.asfalto), wet: 0 };
  let roll = 0;
  for (let i = 0; i < 3 * 120; i++) {
    drive(p, { KeyD: true, KeyW: speed(p) < 50 / 3.6 }, H, piso, () => 0);
    roll = Math.max(roll, Math.abs(attitude(p).roll));
  }
  return [(Math.abs(p.yaw) * speed(p)) / 9.81, (roll * 180) / Math.PI];
}
for (const name of PROPIOS.flatMap((n) => (n === "hilux" ? [n, "hilux4x4"] : n))) {
  const C = specFor(name);
  const { metros: road, traba: lock } = frenada(C),
    { metros: dirt, traba: lockDirt, gira: turned } = frenada(C, false),
    { t100, final } = aFondo(C);
  const [g, roll] = corner(C);
  console.log(
    `${name.padEnd(9)} 0-100 ${t100?.toFixed(1) ?? "-"} s · final ${final.toFixed(0)} km/h · 100-0 ${road.toFixed(1)} m${lock ? " (traba)" : ""} · en tierra ${dirt.toFixed(1)} m${lockDirt ? " (traba, gira " + ((turned * 180) / Math.PI).toFixed(0) + "°)" : ""} · a fondo a 50: ${g.toFixed(2)} g, rolido ${roll.toFixed(1)}°`,
  );
}
