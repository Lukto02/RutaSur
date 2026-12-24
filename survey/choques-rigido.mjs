// Choques del auto propio rígido (rigid.js `body` + collide.js) en piso plano, sin navegador:
// de frente a 40 contra una pared, de costado contra un estacionado (en T y de punta contra su
// esquina), un roce contra un poste, a 150 contra una pared (que no la atraviese) y salir marcha
// atrás después del golpe (que no quede trabado). Uso: node survey/choques-rigido.mjs [modelo]
import { vehicle, specFor } from "../src/fisica/physics.js";
import { drive, place, attitude, body } from "../src/fisica/rigid.js";
import { resolve, flat, contact } from "../src/fisica/collide.js";

const H = 1 / 120,
  deg = (x) => ((x * 180) / Math.PI).toFixed(1),
  kmh = (p) => (Math.hypot(p.vx, p.vz) * 3.6).toFixed(1);
const ground = () => 0;
const name = process.argv[2] || "gol";
const C = specFor(name);
const shape = { A: (C.len ?? 4.45) / 2, W: C.track / 2 + 0.15, rr: 0.3 };

// Auto en (x, z) mirando a h a v km/h (adelante es (sin h, -cos h)).
function car(x, z, h, v) {
  const p = vehicle(x, z, h, false, C);
  p.vx = (Math.sin(h) * v) / 3.6;
  p.vz = (-Math.cos(h) * v) / 3.6;
  p.gear = v > 30 ? 2 : 1;
  place(p, ground);
  // Medio segundo para que se asiente sobre los resortes.
  for (let i = 0; i < 60; i++) drive(p, { KeyW: true }, H, true, ground);
  return p;
}

// Un estacionado como en barrio.js: cápsula de 0,88 de radio a lo largo del auto, que se mueve
// (lo mismo que parked.js, sin el dibujo).
function parked(x, z, h, L = 4.45) {
  const fx = Math.sin(h),
    fz = -Math.cos(h),
    half = L / 2 - 0.88;
  const o = [x - fx * half, z - fz * half, x + fx * half, z + fz * half, 0.88, {}];
  const m = 1150 * (L / 4.45) ** 2.4;
  const s = { x, z, h, vx: 0, vz: 0, yaw: 0, m, I: (m * (L * L + 1.75 * 1.75)) / 12, half };
  const sync = () => {
    const fx = Math.sin(s.h),
      fz = -Math.cos(s.h);
    o[0] = s.x - fx * s.half;
    o[1] = s.z - fz * s.half;
    o[2] = s.x + fx * s.half;
    o[3] = s.z + fz * s.half;
  };
  const step = (dt) => {
    const fx = Math.sin(s.h),
      fz = -Math.cos(s.h);
    let u = s.vx * fx + s.vz * fz,
      v = -s.vx * fz + s.vz * fx;
    u -= Math.sign(u) * Math.min(Math.abs(u), 0.4 * 9.81 * dt);
    v -= Math.sign(v) * Math.min(Math.abs(v), 0.8 * 9.81 * dt);
    s.vx = u * fx - v * fz;
    s.vz = u * fz + v * fx;
    s.yaw -= Math.sign(s.yaw) * Math.min(Math.abs(s.yaw), 3 * dt);
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    s.h += s.yaw * dt;
    sync();
  };
  const push = () => ({ ...flat(s, s.m, s.I), shift: (dx, dz) => ((s.x += dx), (s.z += dz), sync()) });
  return { o, s, step, push };
}

// Corre t segundos con las teclas; devuelve lo medido.
function run(p, solids, keys, t, other) {
  const out = { hit: 0, ax: 0, pitch: 0, roll: 0, yaw: 0, deep: 0, rise: 0 };
  let last = Math.hypot(p.vx, p.vz);
  for (let i = 0; i < t * 120; i++) {
    drive(p, keys, H, true, ground);
    out.hit = Math.max(out.hit, resolve(p, solids, { body: body(p), car: shape, push: other?.push }));
    other?.step(H);
    for (const o of solids) {
      const c = contact(p, o, shape);
      if (c) out.deep = Math.max(out.deep, c.depth);
    }
    const v = Math.hypot(p.vx, p.vz);
    out.ax = Math.max(out.ax, (last - v) / H / 9.81);
    last = v;
    const a = attitude(p);
    if (Math.abs(a.pitch) > Math.abs(out.pitch)) out.pitch = a.pitch;
    if (Math.abs(a.roll) > Math.abs(out.roll)) out.roll = a.roll;
    if (Math.abs(p.yaw) > Math.abs(out.yaw)) out.yaw = p.yaw;
    out.rise = Math.max(out.rise, p.rb.P[1] - C.hcg);
  }
  return out;
}
const line = (title, p, r, extra = "") =>
  console.log(
    `${title.padEnd(28)} golpe ${(r.hit * 3.6).toFixed(0)} km/h, pico ${r.ax.toFixed(0)} g, queda a ${kmh(p)} km/h, ` +
      `cabeceo ${deg(r.pitch)}°, rolido ${deg(r.roll)}°, giro máx ${deg(r.yaw)}°/s, metido ${(r.deep * 100).toFixed(1)} cm${extra}`,
  );

console.log(name, `m ${C.m} kg, planta ${(2 * shape.A).toFixed(2)} × ${(2 * shape.W).toFixed(2)} m`);
// 1. De frente a 40 contra una pared (x = 0, el auto viene del este mirando al oeste).
{
  const wall = [0, -50, 0, 50, 0.1];
  const p = car(shape.A + 6, 0, -Math.PI / 2, 40);
  const r = run(p, [wall], { KeyW: true }, 1.2);
  line("de frente a 40, pared", p, r, `, rumbo ${deg(p.h + Math.PI / 2)}°`);
  // Marcha atrás: que salga.
  const x0 = p.x;
  run(p, [wall], { KeyS: true }, 3);
  console.log(`  marcha atrás 3 s: se aleja ${(p.x - x0).toFixed(2)} m`);
}
// 2. En T contra el costado de un estacionado (el estacionado mira al norte, el propio viene del este).
{
  const q = parked(0, 0, 0);
  const p = car(0.88 + shape.A + 6, 0, -Math.PI / 2, 40);
  const r = run(p, [q.o], {}, 2, q);
  line("en T a 40, estacionado", p, r, `; el estacionado se corrió ${Math.hypot(q.s.x, q.s.z).toFixed(2)} m y giró ${deg(q.s.h)}°`);
}
// 3. De punta contra la cola de un estacionado, con medio auto de superposición (la esquina derecha).
{
  const q = parked(0, 0, 0);
  const p = car(shape.W + 0.88 - shape.W, 2.225 + shape.A + 6, 0, 40);
  p.x = 0.88 + 0.2; // la esquina izquierda del propio pega en la cola, del lado derecho del estacionado
  place(p, ground);
  const r = run(p, [q.o], {}, 2, q);
  line("de punta a 40, esquina", p, r, `, rumbo ${deg(p.h)}°; el estacionado se corrió ${Math.hypot(q.s.x, q.s.z).toFixed(2)} m y giró ${deg(q.s.h)}°`);
}
// 4. Roce contra un poste (radio 0,1): pasa a 40 con la punta derecha 0,3 m adentro.
{
  const post = [shape.W - 0.3 + 0.1, -10, shape.W - 0.3 + 0.1, -10, 0.1];
  const p = car(0, 0, 0, 40);
  const r = run(p, [post], { KeyW: true }, 1.5);
  line("roce de poste a 40", p, r, `, rumbo ${deg(p.h)}°`);
}
// 4b. Roces más finos: la punta 0,1 m adentro y el costado contra el poste (5 cm).
for (const [title, x, h] of [
  ["punta 0,1 m en el poste", shape.W - 0.1 + 0.1, 0],
  ["costado contra el poste", shape.W + 0.05, 0],
]) {
  const post = [x, -10, x, -10, 0.1];
  const p = car(0, 0, h, 40);
  const r = run(p, [post], { KeyW: true }, 1.5);
  line(title, p, r, `, rumbo ${deg(p.h - h)}°`);
}
// 5. A 150 contra una pared fina (0,1 m): que no la atraviese.
{
  const wall = [0, -50, 0, 50, 0.05];
  const p = car(shape.A + 20, 0, -Math.PI / 2, 150);
  const r = run(p, [wall], {}, 1.5);
  line("de frente a 150, pared fina", p, r, `; del lado de afuera: ${p.x > 0 ? "sí" : "NO"}`);
}
// 6. De costado deslizando a 40 contra un cordón de estacionados (en fila) a 30°: que no se trabe.
{
  const a = parked(0, -2.5, 0),
    b = parked(0, 2.5, 0);
  const p = car(5, 0, -Math.PI / 2 + 0.5, 40);
  const both = { push: (o) => (o === a.o ? a.push() : b.push()), step: (dt) => (a.step(dt), b.step(dt)) };
  const r = run(p, [a.o, b.o], { KeyW: true, KeyD: true }, 3, both);
  line("contra dos en fila a 40", p, r, `; corrió ${Math.hypot(a.s.x, a.s.z + 2.5).toFixed(2)} y ${Math.hypot(b.s.x, b.s.z - 2.5).toFixed(2)} m`);
}
