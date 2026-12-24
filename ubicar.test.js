import assert from "node:assert/strict";
import test from "node:test";
import { ubicar } from "./picadas.js";

// Una calle derecha hacia el norte (0,100) → (0,-100), de mano única.
const calle = (extra = {}) => ({ ax: 0, az: 100, bx: 0, bz: -100, ux: 0, uz: -1, len: 200, w: 7, lanes: 2, oneway: 1, speed: 20, ...extra }),
  red = (...es) => ({ near: () => es });

test("de contramano en una mano única se reconoce, con el costado adentro de la calzada", () => {
  const bien = ubicar(red(calle()), 1, 0, 0),
    mal = ubicar(red(calle()), 1, 0, Math.PI);
  assert.equal(bien.contramano, false);
  assert.equal(mal.contramano, true);
  assert.ok(Math.abs(mal.side) < 3.5 && mal.d > 3.5, "d lleva recargo: para saber si está en la calzada se usa side");
});

test("en doble mano, por la izquierda es contramano", () => {
  assert.equal(ubicar(red(calle({ oneway: 0, w: 8, lanes: 1 })), -2, 0, 0).contramano, true);
  assert.equal(ubicar(red(calle({ oneway: 0, w: 8, lanes: 1 })), 2, 0, 0).contramano, false);
});

test("arriba de un viaducto no toma la calle de abajo", () => {
  const abajo = calle({ speed: 8 });
  assert.equal(ubicar(red(abajo), 1, 0, 0, 6), null);
  assert.equal(ubicar(red(abajo), 1, 0, 0, 0).e, abajo);
});
