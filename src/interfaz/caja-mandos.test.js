import test from "node:test";
import assert from "node:assert/strict";
import { specFor, vehicle } from "../fisica/physics.js";
import { CajaMandos } from "./caja-mandos.js";

const arma = (modo) => {
  const dicho = [],
    m = new CajaMandos({ modo: () => modo, avisa: (t) => dicho.push(t) }),
    p = vehicle(0, 0, 0, false, specFor("gol"));
  m.cuadro(p);
  return { m, p, dicho };
};
test("con la automática las teclas de la caja no hacen nada", () => {
  const { m, p } = arma("automatica");
  assert.equal(m.tecla("KeyI", p), false);
  assert.equal(m.tecla("Digit3", p), false);
  assert.equal(p.gear, 1);
  const k = { KeyW: true };
  assert.equal(m.teclas(k, null), k);
});
test("secuencial: I y K, un número derecho, y por qué no entra", () => {
  const { m, p, dicho } = arma("secuencial");
  p.vz = -10;
  assert.equal(m.tecla("KeyI", p), true);
  assert.equal(p.gear, 2);
  m.tecla("Digit3", p);
  assert.equal(p.gear, 3);
  m.tecla("Digit6", p); // el Gol tiene cinco
  assert.equal(p.gear, 3);
  p.vz = -35;
  m.tecla("Digit1", p);
  assert.equal(p.gear, 3);
  assert.match(dicho[0], /No entra la 1ª · Vas muy rápido/);
});
test("con embrague: el aviso se explica tres veces y después se acorta; el joystick da el pedal a medias", () => {
  const { m, p, dicho } = arma("manual");
  p.vz = -10;
  for (let i = 0; i < 4; i++) m.tecla("KeyI", p);
  assert.match(dicho[0], /embrague \(J\)/);
  assert.equal(dicho[3], "Rascó la caja");
  assert.equal(m.teclas({}, { embrague: 0.4 }).embrague, 0.4);
  assert.equal(m.teclas({ KeyJ: true }, null).embrague, 1);
  assert.equal(m.teclas({}, null).embrague, false);
});
test("J y el cambio apretados a la vez: espera a que el pedal llegue abajo; sin J, rasca", () => {
  const { m, p, dicho } = arma("manual");
  p.vz = -10;
  p.gear = 2;
  p.embrague = 0.1;
  m.teclas({ KeyJ: true }, null);
  m.tecla("KeyI", p);
  assert.equal(p.gear, 2);
  m.cuadro(p, { dt: 0.05 });
  assert.equal(p.gear, 2);
  p.embrague = 1;
  m.cuadro(p, { dt: 0.05 });
  assert.equal(p.gear, 3);
  assert.equal(dicho.length, 0);
  p.embrague = 0;
  m.teclas({}, null);
  m.tecla("KeyI", p);
  assert.equal(dicho.length, 1);
});
test("en el taller y sin nafta el motor no queda andando ni se avisa que se caló", () => {
  const { m, p, dicho } = arma("manual");
  p.motor = { calado: false, arranca: 0.5 };
  p.cajaDice = ["calado"];
  m.cuadro(p, { seco: true });
  assert.ok(p.motor.calado);
  assert.equal(dicho.length, 0);
  m.cuadro(p, { solo: true });
  assert.equal(p.motor, null);
});
test("con embrague: acelerar en punto muerto dice cómo salir, y no más de dos veces", () => {
  const { m, p, dicho } = arma("manual");
  p.gear = 0;
  p.throttle = 1;
  p.vx = p.vz = 0;
  for (let t = 0; t < 200; t += 0.05) m.cuadro(p, { dt: 0.05 });
  assert.deepEqual(dicho, Array(2).fill("En punto muerto · Pisá el embrague (J) y poné primera (I)"));
  assert.equal(m.tablero(p, 0).pide, "sube");
  p.throttle = 0;
  assert.equal(m.tablero(p, 0).pide, "");
});
