import { test } from "node:test";
import assert from "node:assert/strict";
import { vehicle, specFor } from "./physics.js";
import { drive, place, attitude, pose, body, marcha } from "./rigid.js";
import { GOMAS, agarre, calentar, gomas, gomasNuevas } from "./gomas.js";
import { rebufo } from "./aire.js";
import { resolve, flat as flatBody, contact } from "./collide.js";
import { NUEVOS, PROPIOS } from "../vehiculos/garaje.js";

// El auto propio como cuerpo rígido con cuatro ruedas (rigid.js).
const H = 1 / 120,
  flat = () => 0,
  speed = (p) => Math.hypot(p.vx, p.vz),
  deg = (x) => (x * 180) / Math.PI;
function car(name, ground = flat, v = 0) {
  const C = specFor(name),
    p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) p.gear = 1 + Math.max(0, C.gears.findIndex((g) => (v / C.r) * g * C.final * (30 / Math.PI) < 3500));
  place(p, ground);
  return p;
}
function run(p, keys, t, ground = flat, each) {
  for (let i = 0; i < t * 120; i++) {
    drive(p, keys, H, true, ground);
    each?.(p);
  }
  return p;
}
const finite = (p) => [...p.rb.P, ...p.rb.V, ...p.rb.W, ...p.rb.Q].every(Number.isFinite);

// Fichas (las mismas de physics.test.js): 0-100 en s y 100-0 en m, ±12 %.
const FICHAS = { gol: [11.0, 42], p208: [10.5, 41], r12: [15.5, 52], corolla: [10.5, 41], hilux: [10.8, 45], p504: [13.0, 49], furgon: [14.0, 43] };
// Rolido a 0,7 g: firmes el 208 y el Corolla, blandos el R12, el 504 y la Hilux.
const ROLIDO = { p208: [2.8, 3.6], corolla: [3, 4], gol: [3.3, 4.3], furgon: [4.3, 5.5], hilux: [4.6, 6], r12: [5, 6], p504: [5, 6] };
for (const [n, { mide }] of Object.entries(NUEVOS)) (FICHAS[n] = [mide.t100, mide.freno]), (ROLIDO[n] = mide.rolido);

for (const [name, [t100, d100]] of Object.entries(FICHAS))
  test(`rígido ${name}: reposo, 0-100, 100-0 y rolido`, () => {
    const C = specFor(name);
    // Parado se acomoda a su altura sin moverse.
    let p = run(car(name), {}, 3);
    assert.ok(Math.abs(p.rb.P[1] - C.hcg) < 0.02, "alto " + p.rb.P[1]);
    assert.ok(Math.hypot(...p.rb.V) < 1e-3 && Math.hypot(p.x, p.z) < 0.01, "se movió");
    p = car(name);
    let t = 0,
      s = 0;
    run(p, { KeyW: true }, Math.max(25, 1.3 * t100), flat, (q) => {
      s += H;
      if (!t && speed(q) >= 100 / 3.6) t = s;
    });
    assert.ok(Math.abs(t / t100 - 1) < 0.12, `0-100 en ${t.toFixed(1)} s (ficha ${t100})`);
    p = car(name, flat, 100 / 3.6);
    let d = 0;
    for (let i = 0; i < 20 * 120 && speed(p) > 0.05 && p.vz <= 0; i++) {
      const { x, z } = p;
      drive(p, { KeyS: true }, H, true, flat);
      d += Math.hypot(p.x - x, p.z - z);
    }
    assert.ok(Math.abs(d / d100 - 1) < 0.12, `100-0 en ${d.toFixed(1)} m (ficha ${d100})`);
    // 0,7 g de costado en el centro de masa (lo mismo que doblar): se ladea hacia afuera.
    p = car(name);
    p.push = [0.7 * C.m * 9.81, 0, 0];
    run(p, {}, 3);
    const roll = -deg(attitude(p).roll);
    const [lo, hi] = ROLIDO[name];
    assert.ok(roll > lo && roll < hi, `rolido ${roll.toFixed(1)}° (${lo}-${hi})`);
  });

test("rígido: doblando a fondo a 60 llega a ~0,7 g y se ladea hacia afuera sin volcar", () => {
  for (const name of ["p208", "r12", "hilux"]) {
    const p = car(name, flat, 60 / 3.6);
    let ay = 0,
      roll = 0,
      up = 1;
    run(p, { KeyD: true }, 4, flat, (q) => {
      ay = Math.max(ay, Math.abs(q.ay));
      const a = attitude(q);
      roll = Math.max(roll, deg(Math.abs(a.roll)));
      up = Math.min(up, a.up);
    });
    assert.ok(ay > 0.6 * 9.81 && ay < 0.9 * 9.81, `${name} ${ay.toFixed(1)} m/s²`);
    assert.ok(roll > 2.5 && roll < 7, `${name} rolido ${roll.toFixed(1)}°`);
    assert.ok(up > 0.98, name + " volcó");
  }
});

test("rígido: estacionado en pendiente del 15 % (de frente y de costado) no se desliza", () => {
  for (const ground of [(x, z) => -0.15 * z, (x, z) => 0.15 * x])
    for (const name of ["uno", "hilux"]) {
      const p = car(name, ground);
      run(p, {}, 8, ground);
      assert.ok(Math.hypot(p.x, p.z) < 0.05, `${name} se fue ${Math.hypot(p.x, p.z).toFixed(3)} m`);
      assert.ok(finite(p));
    }
  // Con freno de mano o el pedal también.
  const ground = (x, z) => -0.15 * z,
    p = car("gol", ground);
  run(p, { Space: true }, 5, ground);
  assert.ok(Math.hypot(p.x, p.z) < 0.05, "con freno de mano " + p.z);
});

test("rígido: salta un lomo a 60 y aterriza sin rebotar como una pelota", () => {
  const crest = (x, z) => (z < -10 && z > -18 ? (-10 - z) / 8 : 0);
  for (const name of ["gol", "r12", "hilux"]) {
    const p = car(name, crest, 60 / 3.6);
    let flights = 0,
      was = false,
      air = 0;
    run(p, { KeyW: true }, 4, crest, (q) => {
      if (q.air && !was) flights++;
      if (q.air) air += H;
      was = q.air;
    });
    assert.equal(flights, 1, name + ": vuelos " + flights);
    assert.ok(air > 0.3, name + ": casi no voló");
    const a = attitude(p);
    assert.ok(Math.abs(a.roll) < 0.03 && Math.abs(a.pitch) < 0.03 && Math.abs(p.rb.V[1]) < 0.3, name + ": no se asentó");
    assert.ok(finite(p));
  }
});

test("rígido: vuelca si se lo fuerza y queda quieto; R lo vuelve a armar", () => {
  const p = car("gol");
  p.vx = 12;
  p.rb.W[2] = -6;
  run(p, {}, 6);
  assert.ok(finite(p));
  assert.ok(attitude(p).up < 0.5, "no volcó: up " + attitude(p).up);
  assert.ok(Math.hypot(...p.rb.V) < 0.05, "sigue moviéndose");
  // R: auto nuevo en el mismo lugar (main.js reset) y se acomoda parado.
  const q = vehicle(p.x, p.z, p.h, false, specFor("gol"));
  run(q, {}, 2);
  assert.ok(attitude(q).up > 0.999 && Math.abs(q.rb.P[1] - 0.53) < 0.02);
});

test("rígido: cordones de costado y de frente a velocidad no lo hacen explotar", () => {
  // Calle con cordones de 15 cm cada 6 m cruzados en diagonal.
  const curbs = (x, z) => (((x + z) % 12) + 12) % 12 < 6 ? 0.15 : 0;
  for (const name of ["uno", "corolla", "hilux"]) {
    const p = car(name, curbs, 15);
    let up = 1;
    run(p, { KeyW: true, KeyA: true }, 8, curbs, (q) => (up = Math.min(up, attitude(q).up)));
    assert.ok(finite(p) && speed(p) < 40, name + " explotó");
    assert.ok(up > 0.8, name + " volcó en un cordón");
  }
  // De frente a 30 frena como el golpe de antes (~-20 %).
  const step = (x, z) => (z < -5 ? 0.13 : 0),
    p = car("gol", step, 30 / 3.6);
  run(p, {}, 1, step);
  assert.ok(speed(p) * 3.6 > 18 && speed(p) * 3.6 < 27, "cordón " + speed(p) * 3.6);
});

test("rígido: sigue lo que le hacen los choques 2D (posición, velocidad y rumbo)", () => {
  const p = run(car("p208", flat, 10), {}, 0.5);
  p.h += 0.5;
  p.vx = 3;
  p.vz = 0;
  p.x += 1;
  drive(p, {}, H, true, flat);
  const f = pose(p);
  assert.ok(Math.abs(p.h - 0.5) < 0.02, "rumbo " + p.h);
  assert.ok(Math.abs(p.vx - 3) < 0.3 && Math.abs(p.vz) < 0.3);
  assert.ok(Math.abs(f.y) < 0.05 && finite(p));
});

// Choques del rígido (rigid.js body + collide.js): survey/choques-rigido.mjs mide más casos.
function crashCar(name, x, z, h, kmh) {
  const C = specFor(name),
    p = vehicle(x, z, h, false, C);
  p.vx = (Math.sin(h) * kmh) / 3.6;
  p.vz = (-Math.cos(h) * kmh) / 3.6;
  p.gear = 2;
  place(p, flat);
  return { p, C, shape: { A: (C.len ?? 4.45) / 2, W: C.track / 2 + 0.15, rr: 0.3 } };
}
function crashRun(p, shape, solids, keys, t, push, each) {
  for (let i = 0; i < t * 120; i++) {
    drive(p, keys, H, true, flat);
    resolve(p, solids, { body: body(p), car: shape, push });
    each?.(p);
  }
}

test("rígido: de frente a 40 contra una pared para, cabecea trompa abajo, no se mete y sale marcha atrás", () => {
  const wall = [0, -50, 0, 50, 0.1];
  const { p, shape } = crashCar("gol", 2 + 5, 0, -Math.PI / 2, 40);
  let pitch = 0,
    deep = 0;
  crashRun(p, shape, [wall], {}, 1.5, null, (q) => {
    pitch = Math.min(pitch, attitude(q).pitch);
    deep = Math.max(deep, contact(q, wall, shape)?.depth || 0);
  });
  assert.ok(speed(p) < 1, "queda a " + speed(p));
  assert.ok(deg(pitch) < -2 && deg(pitch) > -12, "cabeceo " + deg(pitch));
  assert.ok(Math.abs(p.h + Math.PI / 2) < 0.02, "de frente no gira: " + p.h);
  assert.ok(deep < 0.02 && p.x > 0, "metido " + deep);
  const x0 = p.x;
  crashRun(p, shape, [wall], { KeyS: true }, 3);
  assert.ok(p.x - x0 > 5, "marcha atrás " + (p.x - x0));
  assert.ok(finite(p));
});

test("rígido: con la punta contra un poste gira para ese lado; rozándolo con el costado sigue", () => {
  const { p, shape } = crashCar("gol", 0, 0, 0, 40);
  const post = [shape.W - 0.25, -8, shape.W - 0.25, -8, 0.1];
  crashRun(p, shape, [post], {}, 1);
  assert.ok(p.h > 0.3, "la punta derecha contra el poste gira a la derecha: " + deg(p.h));
  const q = crashCar("gol", 0, 0, 0, 40);
  const side = [q.shape.W + 0.05, -8, q.shape.W + 0.05, -8, 0.1];
  crashRun(q.p, q.shape, [side], { KeyW: true }, 1);
  assert.ok(speed(q.p) > 30 / 3.6 && Math.abs(q.p.h) < 0.3, "roce: " + speed(q.p) * 3.6 + " km/h, " + deg(q.p.h) + "°");
});

test("rígido: en T contra un estacionado lo corre según las masas; a 150 no atraviesa una pared fina", () => {
  const s = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, m: 1150 };
  const o = [0, -1.35, 0, 1.35, 0.88, {}];
  const sync = () => ((o[0] = s.x), (o[1] = s.z - 1.35), (o[2] = s.x), (o[3] = s.z + 1.35));
  const push = () => ({ ...flatBody(s, s.m, 2200), shift: (dx, dz) => ((s.x += dx), (s.z += dz), sync()) });
  const { p, shape } = crashCar("gol", 0.88 + 2 + 4, 0, -Math.PI / 2, 40);
  let moved = 0;
  crashRun(p, shape, [o], {}, 0.6, push, () => {
    // El estacionado sigue con lo que le quedó, frenado por las cubiertas de costado.
    s.vx -= Math.sign(s.vx) * Math.min(Math.abs(s.vx), 0.8 * 9.81 * H);
    s.x += s.vx * H;
    sync();
    moved = Math.max(moved, -s.x);
  });
  assert.ok(moved > 0.5 && moved < 6, "el estacionado se corrió " + moved);
  const fast = crashCar("gol", 2 + 10, 0, -Math.PI / 2, 150);
  crashRun(fast.p, fast.shape, [[0, -50, 0, 50, 0.05]], {}, 1);
  assert.ok(fast.p.x > 0 && finite(fast.p), "del lado de afuera: " + fast.p.x);
});

test("rígido: freno de mano traba las de atrás (también con ABS), cruza el auto y se sale contravolanteando", () => {
  const p = run(car("gol", flat, 50 / 3.6), { KeyW: true }, 0.5);
  const h0 = p.h;
  run(p, { KeyD: true, Space: true }, 0.5);
  assert.ok(p.rb.wheels[2].w === 0 && p.rb.wheels[3].w === 0, "traseras trabadas");
  let worst = 0;
  const wrap = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
  for (let i = 0; i < 5 * 120; i++) {
    const b = wrap(Math.atan2(p.vx, -p.vz) - p.h),
      err = wrap(Math.PI / 2 - (p.h - h0)) - 0.25 * p.yaw;
    const keys = { KeyW: true };
    if (b > 0.05 || (Math.abs(b) <= 0.05 && err > 0.05)) keys.KeyD = true;
    else if (b < -0.05 || (Math.abs(b) <= 0.05 && err < -0.05)) keys.KeyA = true;
    drive(p, keys, H, true, flat);
    worst = Math.max(worst, Math.abs(b));
  }
  assert.ok(deg(worst) > 15 && deg(worst) < 80, "deriva máx " + deg(worst));
  assert.ok(Math.abs(wrap(p.h - h0 - Math.PI / 2)) < 0.2, "sale a 90°: " + deg(p.h - h0));
  assert.ok(Math.abs(p.yaw) < 0.3);
});

// Tanda 17: gomas (gomas.js), rebufo (aire.js) y lo que le pasa a cada rueda por afuera (p.rueda).
test("de fábrica, con las gomas en temperatura y sin nadie adelante, siempre anda igual", () => {
  // Medido el 23/12 (caja automática nueva; antes, tanda 20): acelerar, doblar a los dos lados, freno de mano y frenar.
  for (const [name, X, Z, HH] of [["gol", 14.53337, -94.974282, 0.13937], ["p504", 13.057554, -83.187966, 0.117591], ["hilux", 9.043625, -85.567496, 0.035842]]) {
    const p = vehicle(0, 0, 0, false, specFor(name));
    for (let i = 0; i < 1200; i++) {
      const t = i / 120;
      drive(p, { KeyW: t < 6, KeyD: t > 3 && t < 4, KeyA: t > 4 && t < 5, KeyS: t > 7, Space: t > 6 && t < 6.5 }, H, true, flat);
    }
    assert.ok(Math.hypot(p.x - X, p.z - Z) < 1e-3 && Math.abs(p.h - HH) < 1e-4, `${name} ${p.x} ${p.z} ${p.h}`);
  }
});

test("en pausa (dt = 0) no cambia nada", () => {
  const p = run(car("gol", flat, 20), { KeyW: true, KeyD: true }, 1);
  const antes = structuredClone(p);
  for (let i = 0; i < 5; i++) drive(p, { KeyW: true, KeyA: true, Space: true }, 0, true, flat, [{ x: p.x, z: p.z - 12, h: 0, v: 30 }]);
  assert.deepEqual(structuredClone(p), antes);
  const q = vehicle(0, 0, 0, false, specFor("gol"));
  drive(q, {}, 0, true, flat);
  assert.ok(finite(q) && Number.isFinite(pose(q).y), "recién aparecido");
});

test("las gomas: recalentadas pierden de a poco y se recuperan solas; lisas, sólo si se pide", () => {
  for (const G of GOMAS) {
    assert.equal(agarre(G, (G.desde + G.hasta) / 2), 1);
    for (let t = 0; t < 250; t++) assert.ok(Math.abs(agarre(G, t + 1) - agarre(G, t)) < 0.012, "sin saltos a " + t);
  }
  assert.ok(1 - agarre(GOMAS[0], 22) < 0.031 && 1 - agarre(GOMAS[3], 22) >= 0.1, "fría: la común casi nada, la slick sí");
  // Una de atrás patinando 25 s se cocina; después, andando tranquilo, vuelve.
  const p = car("hilux");
  gomas(p, 0);
  for (let i = 0; i < 25 * 120; i++) calentar(p, 2, 8, 1, 10, H);
  assert.ok(p.goma.k[2] < 0.95 && p.goma.t[2] < 220 && p.goma.k[0] === 1, "caliente " + p.goma.t[2]);
  run(p, { KeyW: true }, 20);
  assert.equal(p.goma.k[2], 1);
  assert.equal(p.goma.uso[2], 0);
  p.desgaste = true;
  for (let i = 0; i < 600 * 120; i++) calentar(p, 2, 8, 1, 10, H);
  assert.ok(p.goma.uso[2] > 0.3 && p.goma.uso[2] < 1, "uso " + p.goma.uso[2]);
  gomasNuevas(p);
  drive(p, {}, H, true, flat);
  assert.ok(Math.max(...p.goma.uso) < 1e-3, "nuevas");
});

test("rebufo: atrás de otro empuja más, al abrirse se pierde de a poco y de costado o de frente no hay", () => {
  const p = car("gol", flat, 40),
    o = (x, z, kind, h = 0, v = 40) => [{ x, z, h, v, kind }];
  assert.ok(rebufo(p, o(0, -12)) > 0.35 && rebufo(p, o(0, -20, "semi")) > 0.6);
  assert.equal(rebufo(p, o(3, -12)), 0, "en el otro carril");
  assert.equal(rebufo(p, o(0, 12)), 0, "atrás mío");
  assert.equal(rebufo(p, o(0, -12, "sedan", Math.PI)), 0, "de frente");
  assert.equal(rebufo(p, [p]), 0, "yo mismo");
  assert.equal(rebufo(p, null), 0);
  const v = (con) => {
    const q = car("gol", flat, 33);
    for (let i = 0; i < 8 * 120; i++) drive(q, { KeyW: true }, H, true, flat, con ? o(0, q.z - 12, "sedan", 0, speed(q)) : null);
    return q;
  };
  const a = v(false),
    b = v(true);
  assert.ok(speed(b) - speed(a) > 1, `${speed(a)} -> ${speed(b)}`);
  assert.equal(a.rebufo, 0);
  run(b, { KeyW: true }, 0.3);
  assert.ok(b.rebufo > 0.2, "recién abierto todavía lleva envión");
  run(b, { KeyW: true }, 8);
  assert.equal(b.rebufo, 0);
});

test("p.rueda: una de adelante pinchada baja esa punta y tira para ese lado; sana, igual que antes", () => {
  const p = run(car("gol", flat, 20), {}, 0.5);
  assert.deepEqual(p.rueda, [0, 1, 2, 3].map(() => ({ agarre: 1, arrastre: 0, radio: 1 })));
  p.rueda[0] = { agarre: 0.6, arrastre: 0.12, radio: 0.88 };
  run(p, { KeyW: true }, 2);
  assert.ok(finite(p) && p.h < -0.01, "tira a la izquierda " + deg(p.h));
  assert.ok(attitude(p).roll > 0.003, "la izquierda más abajo " + deg(attitude(p).roll));
  assert.ok(speed(p) > 10, "se puede seguir");
});

test("caja automática: no cambia con toques de pedal, a fondo rebaja y derrapando aguanta", () => {
  for (const n of PROPIOS) {
    const C = specFor(n),
      p = car(n, flat, 70);
    run(p, { KeyW: true }, 1.5);
    let g = p.gear,
      cambios = 0;
    for (let i = 0; i < 6 * 120; i++) {
      drive(p, { KeyW: Math.floor(i / 48) % 2 === 0 }, H, true, flat);
      if (p.gear !== g) cambios++, (g = p.gear);
    }
    assert.ok(cambios <= 2, `${n}: ${cambios} cambios pedaleando`);
    // En la más larga a 80 y a fondo: baja a una que empuje más, sin pasarse de vueltas.
    const largo = C.gears.length,
      en = (g, throttle, extra = {}) => marcha({ gear: g, throttle, brake: 0, pisado: 1, enMarcha: 2, soltado: 2 }, C, { rueda: 80 / 3.6 / C.r, u: 80 / 3.6, r: C.r, dt: H, ...extra });
    const baja = en(largo, 1),
      rpm = ((80 / 3.6 / C.r) * C.gears[baja - 1] * C.final * 30) / Math.PI;
    assert.ok(baja < largo && rpm < C.up, `${n}: a fondo queda en ${baja} a ${rpm.toFixed(0)}`);
    assert.equal(en(largo, 0, { suelta: true }), largo, n + ": derrapando sin acelerar aguanta la marcha");
    // Las ruedas patinando no la hacen subir enseguida.
    assert.equal(marcha({ gear: 1, throttle: 1, brake: 0, pisado: 1, enMarcha: 2 }, C, { rueda: 200, u: 2, r: C.r, dt: H }), 1, n + ": patinando");
  }
});

test("la Hilux fuera del asfalto: conecta la doble, sube donde el Gol se va para atrás; en asfalto sigue trasera", () => {
  const cuesta = (g) => (x, z) => -z * Math.tan((g * Math.PI) / 180),
    sube = (name, g) => {
      const suelo = cuesta(g), p = vehicle(0, 0, 0, false, specFor(name));
      for (let i = 0; i < 5 * 120; i++) drive(p, { KeyW: true }, H, false, suelo);
      return -p.z;
    };
  assert.ok(sube("hilux", 24) > 8 && sube("gol", 24) < 0, `24°: ${sube("hilux", 24).toFixed(0)} y ${sube("gol", 24).toFixed(0)} m`);
  const p = car("hilux", flat, 40);
  for (let i = 0; i < 480; i++) drive(p, { KeyW: true, KeyD: true }, H, false, flat);
  assert.ok(p.doble === 1 && Math.abs(p.yaw) > 0.1);
  for (let i = 0; i < 120; i++) drive(p, {}, H, true, flat);
  assert.equal(p.doble, 0);
});
