// Superficies y lluvia del auto propio rígido (rigid.js + surface.js), sin navegador:
//  - frenada a fondo desde 60 y desde 100 km/h en cada superficie, seca y mojada (metros);
//  - g de costado máximo en un círculo con el volante a fondo a 40 km/h;
//  - la suspensión andando derecho a 60: cuánto se mueve la carga de las ruedas (desvío, mínimo) y la
//    aceleración vertical del cuerpo, y si alguna rueda se despega;
//  - un charco de 6 m bajo las ruedas izquierdas a 60, 80 y 100 km/h: cuánto se desvía el rumbo sin
//    tocar el volante.
//   node survey/superficies.mjs [modelo=gol]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place } from "../src/fisica/rigid.js";
import { SURFACES } from "../src/fisica/surface.js";

const H = 1 / 120,
  deg = (x) => (x * 180) / Math.PI;
const ground = () => 0;
const name = process.argv[2] || "gol";
const C = specFor(name);
const road = (s, wet = 0, puddle = null) => ({ s: [s, s, s, s], wet, puddle });

function start(kmh, R) {
  const p = vehicle(0, 0, 0, false, C);
  p.vz = -kmh / 3.6;
  p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (p.vz / -C.r) * g * C.final * (30 / Math.PI) < 3500));
  place(p, ground);
  for (let i = 0; i < 60; i++) drive(p, { KeyW: true }, H, R, ground);
  // De vuelta a la velocidad justa (acelerando subió un poco).
  const v = Math.hypot(p.vx, p.vz),
    k = kmh / 3.6 / v;
  p.vx *= k;
  p.vz *= k;
  return p;
}
function brake(kmh, R) {
  const p = start(kmh, R),
    x0 = p.x,
    z0 = p.z;
  for (let i = 0; i < 20 * 120 && Math.hypot(p.vx, p.vz) > 0.3; i++) drive(p, { KeyS: true }, H, R, ground);
  return Math.hypot(p.x - x0, p.z - z0);
}
function circle(R) {
  const p = start(40, R);
  let ay = 0;
  for (let i = 0; i < 6 * 120; i++) {
    const k = { KeyD: true };
    if (Math.hypot(p.vx, p.vz) < 40 / 3.6) k.KeyW = true;
    drive(p, k, H, R, ground);
    if (i > 240) ay = Math.max(ay, Math.abs(p.ay || 0) / 9.81);
  }
  return ay;
}
function ride(R) {
  // Carga de cada rueda respecto de su propio promedio (adelante pesa más que atrás): desvío y mínimo.
  const p = start(60, R);
  const N = 4 * 120,
    loads = [[], [], [], []];
  let off = 0,
    vy = p.rb.V[1],
    a2 = 0;
  for (let i = 0; i < N; i++) {
    const k = {};
    if (Math.hypot(p.vx, p.vz) < 60 / 3.6) k.KeyW = true;
    drive(p, k, H, R, ground);
    const a = (p.rb.V[1] - vy) / H;
    vy = p.rb.V[1];
    a2 += a * a;
    p.rb.wheels.forEach((w, j) => {
      loads[j].push(w.load);
      if (!w.on) off++;
    });
  }
  let sd = 0,
    min = Infinity;
  for (const l of loads) {
    const mean = l.reduce((a, b) => a + b, 0) / l.length;
    sd = Math.max(sd, Math.sqrt(l.reduce((a, b) => a + (b - mean) ** 2, 0) / l.length) / mean);
    min = Math.min(min, Math.min(...l) / mean);
  }
  return { sd, min, off, az: Math.sqrt(a2 / N) / 9.81 };
}
function pond(kmh) {
  // Charco de 6 m de largo bajo las ruedas izquierdas (x < 0), 20 m adelante.
  const pd = (x, z) => (x < 0 && z < -20 && z > -26 ? 1 : 0);
  const R = road(SURFACES.asfalto, 1, pd);
  const p = start(kmh, R);
  p.x = p.z = 0;
  p.rb = null;
  place(p, ground);
  const h0 = p.h;
  let yaw = 0,
    beta = 0;
  for (let i = 0; i < 2.5 * 120; i++) {
    const k = {};
    if (Math.hypot(p.vx, p.vz) < kmh / 3.6) k.KeyW = true;
    drive(p, k, H, R, ground);
    yaw = Math.max(yaw, Math.abs(p.yaw));
    beta = Math.max(beta, Math.abs(Math.atan2(p.vx, -p.vz) - p.h));
  }
  return { head: deg(p.h - h0), yaw: deg(yaw), beta: deg(beta), x: p.x };
}

console.log(`${name}: frenada a fondo (m), círculo a 40 (g), suspensión a 60`);
console.log("superficie   60 seco  60 mojado   100 seco  100 mojado   círculo seco/mojado   carga ±  mín  despegadas  az rms");
for (const [k, s] of Object.entries(SURFACES)) {
  const r = ride(road(s));
  console.log(
    `${k.padEnd(10)} ${brake(60, road(s)).toFixed(1).padStart(7)} ${brake(60, road(s, 1)).toFixed(1).padStart(9)} ` +
      `${brake(100, road(s)).toFixed(1).padStart(10)} ${brake(100, road(s, 1)).toFixed(1).padStart(10)}   ` +
      `${circle(road(s)).toFixed(2).padStart(9)} / ${circle(road(s, 1)).toFixed(2)}        ` +
      `${(r.sd * 100).toFixed(1).padStart(4)} % ${(r.min * 100).toFixed(0).padStart(3)} % ${String(r.off).padStart(6)}     ${r.az.toFixed(3)} g`,
  );
}
console.log(`como antes (road = true): 60 → ${brake(60, true).toFixed(1)} m, 100 → ${brake(100, true).toFixed(1)} m`);
for (const kmh of [60, 80, 100]) {
  const r = pond(kmh);
  console.log(`charco de 6 m bajo las izquierdas a ${kmh}: rumbo ${r.head.toFixed(1)}°, giro máx ${r.yaw.toFixed(1)}°/s, deriva máx ${r.beta.toFixed(1)}°`);
}
