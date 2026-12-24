import test from "node:test";
import assert from "node:assert/strict";
import { Defensas, empalmar } from "./defensas.js";
import { resolve } from "../fisica/collide.js";
import { span } from "./bridges.js";
import { gradeRoads } from "./rasante.js";

const near = (d, x, z, R, y) => {
  const out = [];
  d.near(x, z, R, y, out);
  return out;
};

test("una defensa se ve desde su altura y no desde la calle de abajo ni la de arriba", () => {
  const d = new Defensas();
  d.add(0, 0, 60, 0, 0.1, 6);
  assert.equal(near(d, 30, 2, 4, 6).length, 1);
  assert.equal(near(d, 30, 2, 4, 5.5).length, 1);
  assert.equal(near(d, 30, 2, 4, 0).length, 0);
  assert.equal(near(d, 30, 2, 4, 12).length, 0);
  // Está en varias celdas: sale una sola vez, y lejos no sale.
  assert.equal(near(d, 30, 0, 40, 6).length, 1);
  assert.equal(near(d, 30, 9, 4, 6).length, 0);
});

test("el auto a 100 km/h y 20° no cruza la defensa y sigue a lo largo", () => {
  const d = new Defensas();
  for (let x = 0; x < 120; x += 6) d.add(x, 0, x + 6, 0, 0.08, 0);
  const a = 20 / 57.3,
    p = { x: 10, z: 3, h: Math.PI / 2 - a, vx: 27.8 * Math.cos(a), vz: -27.8 * Math.sin(a), yaw: 0 };
  let min = 9;
  for (let k = 0; k < 120; k++) {
    p.x += p.vx / 120;
    p.z += p.vz / 120;
    p.h += p.yaw / 120;
    resolve(p, near(d, p.x, p.z, 5, 0));
    min = Math.min(min, p.z);
  }
  assert.ok(min > 0.9, String(min));
  assert.ok(p.vx > 18, String(p.vx));
});

test("el que viene rozando una defensa no se clava en la punta de la siguiente", () => {
  // La metálica a 40 cm del borde y después el muro sobre el borde (y al revés, para el que va del otro lado).
  const a = new Defensas(),
    b = new Defensas();
  for (let x = 0; x < 60; x += 6) a.add(x, -0.4, x + 6, -0.4, 0.08, 0);
  for (let x = 60; x < 120; x += 6) b.add(x, 0, x + 6, 0, 0.125, 0);
  const correr = (lists) => {
    const p = { x: 40, z: 0.75, h: Math.PI / 2 - 0.03, vx: 25, vz: -0.8, yaw: 0 };
    for (let k = 0; k < 200; k++) {
      p.x += p.vx / 120;
      p.z += p.vz / 120;
      p.h += p.yaw / 120;
      const o = [];
      for (const d of lists) d.near(p.x, p.z, 5, 0, o);
      resolve(p, o);
    }
    return p.vx;
  };
  assert.ok(correr([a, b]) < 12, "sin empalme se clava");
  assert.ok(correr(empalmar(a, b)) > 20, String(correr(empalmar(a, b))));
  // Tramos seguidos: no agrega nada.
  assert.equal(empalmar(a)[1].all.length, 0);
});

test("el puente avisa sus defensas donde las dibuja, y no donde entra una rama", () => {
  const r = Object.assign([0, 0, 60, 0, 10, "trunk"], { bridge: 1 });
  gradeRoads([r]);
  const pt = (t, o, h) => [t, h + 6.2, o],
    solid = { quad: () => {} };
  const guards = (joined) => {
    const out = [];
    for (let t = 0; t < 60; t += 6) span(r, t, t + 6, pt, solid, () => null, solid, joined, (a, b, o, e) => out.push([a, b, o, e]));
    return out;
  };
  const todas = guards(null);
  for (const s of [-1, 1]) assert.equal(todas.filter((g) => Math.sign(g[2]) === s).reduce((n, g) => n + g[1] - g[0], 0), 60);
  // La cara queda sobre el borde de la calzada (5 m), nunca adentro.
  assert.ok(todas.every(([, , o, e]) => Math.abs(o) - e > 4.99));
  assert.ok(guards((x, z) => z > 0 && x > 20 && x < 40).every(([a, b, o]) => o < 0 || b <= 20 || a >= 40));
});

test("una rama en terraplén lleva defensa arriba del talud, menos donde se junta con otra calzada", () => {
  const guards = (cls, ramp, joined = null) => {
    const r = Object.assign([0, 0, 60, 0, 5.2, cls], { ramp, start: 3, end: 3, lengthM: 60 }),
      out = [];
    const pt = (t, o, h) => [t, h + 3, o],
      solid = { quad: () => {} };
    for (let t = 0; t < 60; t += 6) span(r, t, t + 6, pt, solid, () => null, solid, joined, (a, b, o, e) => out.push([a, b, o, e]));
    return out;
  };
  const largo = (list, s) => list.filter((g) => Math.sign(g[2]) === s).reduce((n, g) => n + g[1] - g[0], 0);
  const todas = guards("motorway", true);
  assert.equal(largo(todas, 1), 60);
  assert.equal(largo(todas, -1), 60);
  assert.ok(todas.every(([, , o, e]) => Math.abs(o) - e >= 2.6));
  const junta = guards("motorway", true, (x, z) => z > 0 && x > 30);
  assert.ok(largo(junta, 1) <= 31 && largo(junta, -1) === 60);
  // La de la autopista la dibuja world.js: no va dos veces.
  assert.equal(guards("motorway", false).length, 0);
});
