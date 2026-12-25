import test from "node:test";
import assert from "node:assert/strict";
import { closest, step, vehicle, curbHit, suspend, torque, SEDAN, specFor } from "./physics.js";
import { NUEVOS } from "../vehiculos/garaje.js";
const H = 1 / 120;
function run(p, keys, time, road = true, slope = 0) {
  for (let i = 0; i < time * 120; i++) step(p, keys, H, road, slope);
  return p;
}
const speed = (p) => Math.hypot(p.vx, p.vz);
// Auto andando hacia el norte (h = 0, adelante es -z) a v m/s en la marcha que corresponde.
function moving(v) {
  const p = vehicle(0, 0, 0);
  p.vz = -v;
  p.gear = v < 13 ? 1 : v < 22 ? 2 : v < 30 ? 3 : 4;
  return p;
}
test("proyección sobre una calle y sus extremos", () => {
  assert.equal(closest(4, 1, [0, 0, 8, 0]).d, 1);
  assert.equal(closest(12, 3, [0, 0, 8, 0]).d, 5);
});
test("par del motor por tabla", () => {
  assert.equal(torque(4250), 150);
  assert.ok(torque(3000) > 134 && torque(3000) < 146);
});
test("0 a 100 km/h en 10,5-13 s pasando los cambios", () => {
  const p = vehicle(0, 0, 0);
  let t = 0;
  while (speed(p) < 100 / 3.6 && t < 30) {
    step(p, { KeyW: true }, H, true, 0);
    t += H;
  }
  assert.ok(t > 10.5 && t < 13, "0-100 en " + t.toFixed(1));
  assert.ok(p.gear >= 3, "marcha " + p.gear);
  assert.ok(p.rpm > 2000 && p.rpm < 6800, "rpm " + p.rpm);
});
test("frenada de 100 a 0 en ~40 m con ABS; en tierra, más larga", () => {
  const brake = (road) => {
    const p = moving(100 / 3.6);
    let d = 0;
    for (let i = 0; i < 20 * 120 && speed(p) > 0.01; i++) {
      const z = p.z;
      step(p, { KeyS: true }, H, road, 0);
      d += Math.abs(p.z - z);
      if (p.vz > 0) break;
    }
    return d;
  };
  const road = brake(true);
  assert.ok(road > 36 && road < 44, "asfalto " + road.toFixed(1));
  assert.ok(brake(false) > road * 1.3);
});
test("dobla a fondo a 30 y 50 km/h sin derrapar", () => {
  for (const kmh of [30, 50]) {
    const p = moving(kmh / 3.6);
    let worst = 0;
    for (let i = 0; i < 3 * 120; i++) {
      step(p, { KeyD: true, KeyW: speed(p) < kmh / 3.6 }, H, true, 0);
      worst = Math.max(worst, p.slip);
    }
    // Deslizamiento de las cubiertas por debajo del de las marcas (2,4 m/s).
    assert.ok(worst < 1.5, kmh + " km/h: deslizamiento " + worst);
    const lateral = Math.abs(p.yaw) * speed(p);
    assert.ok(lateral > 0.5 * 9.81 && lateral < 0.85 * 9.81, kmh + " km/h: lateral " + lateral);
    assert.ok(p.yaw > 0, "a la derecha");
  }
});
test("parado con el volante a fondo no se mueve", () => {
  const p = vehicle(5, 5, 1);
  run(p, { KeyA: true }, 2);
  run(p, { KeyD: true }, 2);
  assert.ok(Math.hypot(p.x - 5, p.z - 5) < 1e-6 && Math.abs(p.h - 1) < 1e-6);
  assert.ok(Math.abs(p.steer) > 0.4);
});
test("acelera, frena y pone la marcha atrás", () => {
  const p = run(vehicle(0, 0, 0), { KeyW: true }, 3);
  assert.ok(p.vz < -6 && p.z < 0, "avanza " + p.vz);
  run(p, { KeyS: true }, 4);
  assert.equal(p.gear, -1);
  assert.ok(p.vz > 1, "retrocede " + p.vz);
  run(p, { KeyW: true }, 3);
  assert.equal(p.gear, 1);
  assert.ok(p.vz < 0);
});
test("la tierra limita la aceleración", () => {
  const road = run(vehicle(0, 0, 0), { KeyW: true }, 5);
  const dirt = run(vehicle(0, 0, 0), { KeyW: true }, 5, false);
  assert.ok(road.z < dirt.z);
});
test("pendiente: sin freno se va para atrás; con el de mano se queda", () => {
  const loose = run(vehicle(0, 0, 0), {}, 3, true, 0.12);
  assert.ok(loose.vz > 0.5, "rueda cuesta abajo " + loose.vz);
  const held = run(vehicle(0, 0, 0), { Space: true }, 3, true, 0.12);
  assert.ok(speed(held) < 1e-6);
});
test("el freno de mano bloquea las traseras: derecho frena, doblando cruza la cola", () => {
  const a = moving(14);
  run(a, { Space: true }, 1);
  // Sólo frenan las traseras, con ~40 % del peso: ~0,3 g.
  assert.ok(speed(a) < 11.5 && Math.abs(a.h) < 0.05, "derecho: " + speed(a) + " " + a.h);
  const b = moving(14);
  run(b, { KeyD: true }, 0.4);
  run(b, { KeyD: true, Space: true }, 0.6);
  assert.ok(b.slip > 2.4, "patina " + b.slip);
});
test("en tierra el auto anda más cruzado que en asfalto", () => {
  // Deriva máxima (ángulo entre el rumbo y la velocidad) doblando a fondo 2 s desde 40 km/h.
  const beta = (road) => {
    const p = moving(40 / 3.6);
    let max = 0;
    for (let i = 0; i < 240; i++) {
      step(p, { KeyD: true }, H, road, 0);
      const u = p.vx * Math.sin(p.h) - p.vz * Math.cos(p.h),
        w = p.vx * Math.cos(p.h) + p.vz * Math.sin(p.h);
      if (speed(p) > 2) max = Math.max(max, Math.abs(Math.atan2(w, Math.abs(u))));
    }
    return max;
  };
  const asphalt = beta(true),
    dirt = beta(false);
  assert.ok(dirt > asphalt * 1.8, `asfalto ${((asphalt * 180) / Math.PI).toFixed(1)}°, tierra ${((dirt * 180) / Math.PI).toFixed(1)}°`);
});
test("el trompo con el freno de mano termina sin golpes (nada de más de 1,5 g andando)", () => {
  for (const road of [true, false]) {
    const p = moving(40 / 3.6);
    let max = 0;
    for (let i = 0; i < 360; i++) {
      const vx = p.vx,
        vz = p.vz;
      step(p, { KeyD: true, Space: true }, H, road, 0);
      // Por encima de 1 m/s (al pararse del todo los frenos lo sostienen de una).
      if (speed(p) > 1) max = Math.max(max, Math.hypot(p.vx - vx, p.vz - vz) / H / 9.81);
    }
    assert.ok(max < 1.5, (road ? "asfalto" : "tierra") + " " + max.toFixed(2) + " g");
  }
});
test("sin NaN ni velocidades locas con teclas al azar", () => {
  const p = vehicle(0, 0, 0);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let keys = {};
  for (let i = 0; i < 120 * 120; i++) {
    if (i % 30 === 0) keys = { KeyW: rnd() < 0.6, KeyS: rnd() < 0.2, KeyA: rnd() < 0.3, KeyD: rnd() < 0.3, Space: rnd() < 0.08 };
    step(p, keys, H, rnd() < 0.9, (rnd() - 0.5) * 0.1);
    assert.ok(Number.isFinite(p.x + p.z + p.h + p.vx + p.vz + p.yaw), "paso " + i);
  }
  assert.ok(speed(p) < 60 && Math.abs(p.yaw) < 6);
});
test("derrape: el freno de mano aumenta el deslizamiento en curva", () => {
  const p = run(vehicle(0, 0, 0, true), { KeyW: true }, 3);
  const a = run({ ...p }, { KeyD: true }, 0.5);
  const b = run({ ...p }, { KeyD: true, Space: true }, 0.5);
  assert.ok(b.slip > a.slip && b.slip > 2.4);
});
test("cordón: de frente saca ~20 % entre las cuatro ruedas; en una rueda hace girar", () => {
  const p = moving(30 / 3.6);
  // Cordón al norte: la normal hacia la calle es +z.
  for (const [dx, dz] of [[-0.8, -1.3], [0.8, -1.3], [-0.8, 1.3], [0.8, 1.3]]) curbHit(p, dx, dz, 0, 1, 0.13);
  const lost = 1 - speed(p) / (30 / 3.6);
  assert.ok(lost > 0.12 && lost < 0.3, "pierde " + lost);
  const q = moving(30 / 3.6);
  curbHit(q, 0.8, -1.3, 0, 1, 0.13);
  assert.ok(q.yaw > 0, "la rueda derecha frena: gira a la derecha " + q.yaw);
  // Alejándose del cordón no hace nada.
  const r = moving(5);
  assert.equal(curbHit(r, 0.8, -1.3, 0, -1, 0.13), 0);
});
test("carrocería: cabecea al frenar, se ladea para afuera y salta el lomo de burro", () => {
  const p = { ax: -9, ay: 0 };
  for (let i = 0; i < 60; i++) suspend(p, [0, 0, 0, 0], H);
  assert.ok(p.body.pitch < -0.01, "trompa abajo " + p.body.pitch);
  const q = { ax: 0, ay: 7 };
  for (let i = 0; i < 60; i++) suspend(q, [0, 0, 0, 0], H);
  assert.ok(q.body.roll > 0.02, "doblando a la derecha sube el lado derecho " + q.body.roll);
  // Lomo de 10 cm bajo las delanteras en 0,1 s y vuelta: sube la trompa y después se asienta.
  const r = { ax: 0, ay: 0 };
  let top = 0;
  for (let i = 0; i < 240; i++) {
    const t = i * H,
      g = t < 0.1 ? t : t < 0.2 ? 0.2 - t : 0;
    suspend(r, [g, g, 0, 0], H);
    top = Math.max(top, r.body.pitch);
  }
  assert.ok(top > 0.01, "trompa arriba " + top);
  assert.ok(Math.abs(r.body.y) < 0.005 && Math.abs(r.body.pitch) < 0.005, "se asienta");
  // Con un cuadro largo (0,09 s) no explota.
  const s = { ax: 3, ay: -5 };
  for (let i = 0; i < 40; i++) suspend(s, [0.13, 0, 0.13, 0], 0.09);
  assert.ok(Math.abs(s.body.roll) < 0.2 && Number.isFinite(s.body.y));
  assert.equal(SEDAN.gears.length, 5);
});

// Autos del garaje (specFor): 0-100 y frenada 100-0 contra las fichas (revistas argentinas y del
// fabricante; tolerancia ±12 %).
const FICHAS = {
  gol: [11.0, 42],
  p208: [10.5, 41],
  r12: [15.5, 52],
  corolla: [10.5, 41],
  hilux: [10.8, 45],
  p504: [13.0, 49],
  furgon: [14.0, 43],
};
for (const [n, { mide }] of Object.entries(NUEVOS)) FICHAS[n] = [mide.t100, mide.freno];
function moving2(C, v) {
  const p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (v / C.r) * g * C.final * (30 / Math.PI) < 3500));
  return p;
}
for (const [name, [t100, d100]] of Object.entries(FICHAS))
  test(`${name}: 0-100 y 100-0 como su ficha`, () => {
    const C = specFor(name);
    const p = vehicle(0, 0, 0, false, C);
    let t = 0;
    while (speed(p) < 100 / 3.6 && t < 40) {
      step(p, { KeyW: true }, H, true, 0);
      t += H;
    }
    assert.ok(Math.abs(t / t100 - 1) < 0.12, `0-100 en ${t.toFixed(1)} s (ficha ${t100})`);
    const q = moving2(C, 100 / 3.6);
    let d = 0;
    for (let i = 0; i < 20 * 120 && speed(q) > 0.01 && q.vz <= 0; i++) {
      const z = q.z;
      step(q, { KeyS: true }, H, true, 0);
      d += Math.abs(q.z - z);
    }
    assert.ok(Math.abs(d / d100 - 1) < 0.12, `100-0 en ${d.toFixed(1)} m (ficha ${d100})`);
  });
test("garaje: el diésel corta bajo, el 504 y la Hilux empujan atrás, el R12 sin ABS traba", () => {
  const hilux = specFor("hilux");
  assert.ok(hilux.diesel && hilux.cut < 4500 && hilux.front === 0);
  assert.equal(specFor("p504").front, 0);
  assert.equal(specFor("nada"), SEDAN);
  // Frenando a fondo y doblando en tierra desde 60 km/h: el Gol (ABS) dobla, el R12 se va derecho.
  const turn = (name) => {
    const p = moving2(specFor(name), 60 / 3.6);
    let locked = false;
    for (let i = 0; i < 120; i++) {
      step(p, { KeyS: true, KeyD: true }, H, false, 0);
      locked ||= p.locked;
    }
    return [Math.abs(p.h), locked];
  };
  const [gol, golLocked] = turn("gol"),
    [r12, r12Locked] = turn("r12");
  assert.ok(!golLocked && r12Locked, "traba sólo el R12");
  assert.ok(gol > r12 * 2, `gira el Gol ${gol.toFixed(2)} rad, el R12 ${r12.toFixed(2)}`);
  // En tierra la 4x4 sale mejor que la 4x2.
  const dirt = (name) => run(vehicle(0, 0, 0, false, specFor(name)), { KeyW: true }, 5, false).z;
  assert.ok(dirt("hilux4x4") < dirt("hilux") - 1, "la 4x4 llega más lejos en tierra");
});
test("en pausa (dt = 0) el paso no cambia nada, tampoco en el de derrape", () => {
  for (const drift of [false, true]) {
    const p = vehicle(0, 0, 0, drift);
    p.vz = -15;
    for (let i = 0; i < 60; i++) step(p, { KeyW: true, KeyD: true }, 1 / 120, true, 0);
    const antes = { ...p };
    step(p, { KeyW: true, KeyA: true }, 0, true, 0);
    assert.deepEqual(p, antes);
  }
});
