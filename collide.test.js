import test from "node:test";
import assert from "node:assert/strict";
import { segments, contact, resolve, box, CAR } from "./collide.js";

const car = (x, z, h, vx = 0, vz = 0) => ({ x, z, h, vx, vz, yaw: 0 });

test("distancia entre segmentos: cruzados, paralelos y punto", () => {
  assert.equal(segments(0, 0, 2, 0, 1, -1, 1, 1).d, 0);
  assert.ok(Math.abs(segments(0, 0, 2, 0, 0, 3, 2, 3).d - 3) < 1e-9);
  assert.ok(Math.abs(segments(0, 0, 2, 0, 5, 4, 5, 4).d - 5) < 1e-9);
});

test("el auto es su planta: de costado choca a 1 m, de punta a 2,2 m", () => {
  // Pared norte-sur en x = 0. Auto mirando al norte (h = 0): costado contra la pared.
  const wall = [0, -50, 0, 50, 0.1];
  assert.ok(contact(car(1.0, 0, 0), wall));
  assert.equal(contact(car(1.1, 0, 0), wall), null);
  // Mirando al este (h = π/2): la punta contra la pared.
  assert.ok(contact(car(2.25, 0, Math.PI / 2), wall));
  assert.equal(contact(car(2.35, 0, Math.PI / 2), wall), null);
});

test("de frente se frena con poco rebote; rozando sigue de largo", () => {
  const wall = [0, -50, 0, 50, 0.1];
  const head = car(2.2, 0, -Math.PI / 2, -15, 0);
  const hit = resolve(head, [wall]);
  assert.ok(hit > 14);
  assert.ok(head.vx > 0 && head.vx < 2, "rebote chico: " + head.vx);
  assert.ok(contact(head, wall) === null);
  // Rozando a 10° con 20 m/s: conserva casi toda la velocidad a lo largo de la pared.
  const a = (10 * Math.PI) / 180;
  const graze = car(1.0, 0, -Math.PI / 2 + a, -20 * Math.sin(a), -20 * Math.cos(a));
  resolve(graze, [wall]);
  assert.ok(Math.abs(graze.vz) > 17, "sigue: " + graze.vz);
  assert.ok(graze.vx >= 0);
});

test("golpe en la punta derecha: gira a la derecha", () => {
  // Mirando al norte, pared al norte (z = -2.6) que toca sólo la punta derecha (un poste).
  const p = car(0, 0, 0, 0, -10);
  resolve(p, [[0.6, -2.3, 0.6, -2.3, 0.15]]);
  assert.ok(p.yaw > 0, "yaw " + p.yaw);
});

test("caja: cuatro paredes que encierran el rectángulo", () => {
  const out = [];
  box(out, 0, 0, 1, 0, 3, 2);
  assert.equal(out.length, 4);
    // Auto mirando al este pegado al lado norte de la caja (z = -2): lo toca; 0,2 m más lejos, no.
  assert.ok(out.some((o) => contact(car(0, -2 - CAR.W + 0.1, Math.PI / 2), o)));
  assert.ok(!out.some((o) => contact(car(0, -2 - CAR.W - 0.2, Math.PI / 2), o)));
});
