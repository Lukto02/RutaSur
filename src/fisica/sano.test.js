import test from "node:test";
import assert from "node:assert/strict";
import { Sano, entero } from "./sano.js";
import { crash, blando } from "./collide.js";
import { drive, body } from "./rigid.js";
import { vehicle } from "./physics.js";

const alLado = (extra = {}) => ({ kind: "auto", x: 1.75, z: 0, h: 0, vx: 0, vz: 0, yaw: 0, shape: { A: 2.2, W: 0.88, rr: 0.3, huecos: [] }, ...extra });
const andando = () => {
  const p = vehicle(0, 0, 0);
  p.huecos = [];
  p.vz = -20;
  drive(p, {}, 1 / 120, true, () => 0);
  return p;
};
const choca = (p, q) => crash(p, q, { carP: { A: 2.2, W: 0.9, rr: 0.3, huecos: p.huecos }, carQ: q.shape, body: blando(p, body(p)) });
const callado = (t) => t.mock.method(console, "error", () => {});

test("uno con la velocidad en NaN no se la contagia al auto propio, ni al revés", () => {
  for (const campo of ["x", "z", "h", "vx", "vz", "yaw"]) {
    const p = andando();
    assert.equal(choca(p, alLado({ [campo]: NaN })), 0, campo);
    assert.ok(entero(p) && p.vz < -19, "el propio sigue igual con el otro roto en " + campo);
    const q = alLado(),
      roto = andando();
    roto[campo] = NaN;
    assert.equal(choca(roto, q), 0, campo);
    assert.ok(entero(q) && !q.shape.huecos.length, "el otro sigue igual con el propio roto en " + campo);
  }
  // Y con los dos sanos se rozan como siempre.
  const p = andando();
  assert.ok(choca(p, alLado()) > 0 && p.huecos.roce);
});

test("con un dato roto vuelve al último lugar bueno y sigue andando", (t) => {
  const avisos = callado(t);
  for (const rompe of [(p) => (p.vx = NaN), (p) => (p.x = NaN), (p) => (p.h = NaN), (p) => (p.rb.W[0] = NaN), (p) => (p.rb.V[1] = NaN), (p) => (p.rpm = NaN), (p) => (p.goma.t[2] = p.vz = NaN)]) {
    const p = andando(),
      s = new Sano();
    assert.equal(s.mira(p), null);
    const { x, z } = p;
    rompe(p);
    assert.ok(s.mira(p).length, "dice qué se rompió: " + rompe);
    assert.deepEqual([p.x, p.z], [x, z]);
    for (let k = 0; k < 240; k++) drive(p, { KeyW: 1 }, 1 / 120, true, () => 0);
    assert.ok(entero(p) && p.vz < -1 && Number.isFinite(p.rpm + p.goma.t[2]), "arranca de nuevo: " + rompe + " " + p.vz);
    assert.equal(s.mira(p), null);
  }
  assert.ok(avisos.mock.callCount() >= 7, "avisa en la consola");
});

test("no toca nada de un auto sano, y el lugar bueno de otro auto no vale", (t) => {
  callado(t);
  const p = andando(),
    s = new Sano(),
    antes = JSON.stringify(p);
  for (let k = 0; k < 5; k++) s.mira(p);
  assert.equal(JSON.stringify(p), antes);
  const otro = vehicle(500, 500, 0);
  otro.vx = NaN;
  s.mira(otro);
  assert.deepEqual([otro.x, otro.z, otro.vx], [500, 500, 0], "se queda donde está");
});
