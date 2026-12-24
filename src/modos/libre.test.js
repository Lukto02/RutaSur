// Modo libre: clima que cambia, partículas, joystick, abolladuras de los demás autos.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Weather, CLIMAS, SIGUE } from "../cielo/weather.js";
import { Effects, MAX, Shake, readPad } from "../vehiculos/effects.js";
import { overcast } from "../cielo/rain.js";
import { daylight, floorLamps } from "../cielo/daylight.js";
import { addDent } from "../vehiculos/models.js";
import { crash } from "../fisica/collide.js";
import { drive, attitude } from "../fisica/rigid.js";
import { vehicle, specFor } from "../fisica/physics.js";
import { City, tipped } from "../transito/city.js";

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test("clima: en dos horas pasa por todos los tiempos, sin saltos y sin llover con el cielo abierto", () => {
  const w = new Weather({ random: seeded(7) }),
    seen = new Set();
  let before = { ...w.state },
    wet = w.wet,
    bolts = 0;
  for (let i = 0; i < 7200 * 10; i++) {
    if (w.tick(0.1)) bolts++;
    seen.add(w.id);
    for (const k of Object.keys(before)) assert.ok(Math.abs(w.state[k] - before[k]) <= 0.1 / 12 + 1e-9, "salto de " + k);
    assert.ok(Math.abs(w.wet - wet) < 0.02);
    if (w.state.cloud < 0.5) assert.equal(w.falling, 0);
    before = { ...w.state };
    wet = w.wet;
  }
  // Sin región, los de siempre: el viento fuerte, el polvo y la nieve los trae el lugar (clima-regional.test.js).
  assert.deepEqual([...seen].sort(), Object.keys(CLIMAS).filter((k) => !["ventoso", "polvo", "nevada"].includes(k)).sort());
  assert.ok(bolts > 3, "relámpagos " + bolts);
  for (const [k, next] of Object.entries(SIGUE)) for (const id of Object.keys(next)) assert.ok(CLIMAS[id] && id !== k);
});

test("clima fijo: no cambia solo y el piso tarda más en secarse que en mojarse", () => {
  const w = new Weather({ start: "despejado", auto: false, random: seeded(3) });
  for (let i = 0; i < 6000; i++) w.tick(0.1);
  assert.equal(w.id, "despejado");
  w.set("lluvia");
  let up = 0;
  while (w.wet < 0.95) w.tick(0.1), (up += 0.1);
  w.set("despejado");
  let down = 0;
  while (w.wet > 0.05) w.tick(0.1), (down += 0.1);
  assert.ok(up > 15 && up < 60 && down > up, `${up.toFixed(0)} s y ${down.toFixed(0)} s`);
});

test("cielo: niebla cierra la vista, tormenta más oscura que lluvia, y a toda hora valores válidos", () => {
  for (const h of [0, 6, 8.5, 14.5, 17.7, 19, 22]) for (const C of Object.values(CLIMAS)) {
    const l = overcast(daylight(h), C.cloud, { wet: C.rain, fog: C.fog, storm: C.storm });
    for (const v of [...Object.values(l.sky).flat(), ...l.cloud, ...l.horizonTint, l.fog.r, l.exposure, l.hemiIntensity]) assert.ok(Number.isFinite(v) && v >= 0);
  }
  const at = (c, o) => overcast(daylight(14.5), c, o);
  assert.ok(at(0.6, { wet: 0, fog: 1 }).fogDensity > 2.5 * at(1).fogDensity);
  assert.ok(at(1, { storm: 1 }).sky.middle[1] < 0.7 * at(1).sky.middle[1]);
});

test("partículas: un choque fuerte larga vidrios, no pasa el tope, no se hunden y se terminan", () => {
  const e = new Effects(new T.Scene(), seeded(5));
  e.crash(1, 0, 0.5, 0, [0, 1], [0, -1], 0);
  assert.equal(e.list.length, 0, "un toque no larga nada");
  for (let i = 0; i < 20; i++) e.crash(14, 0, 0.5, 0, [0, 1], [3, -14], 0);
  assert.ok(e.list.length <= MAX && e.list.some((o) => o.K.shape === 2));
  for (let i = 0; i < 600; i++) {
    e.update(1 / 60, [1, 1, 1]);
    for (const o of e.list) if (o.K.bounce) assert.ok(o.y >= 0);
  }
  assert.equal(e.list.length, 0);
  assert.equal(e.mesh.visible, false);
});

test("sacudida: se apaga sola", () => {
  const s = new Shake();
  s.hit(5);
  assert.ok(s.offset(0.016));
  for (let i = 0; i < 90; i++) s.offset(0.016);
  assert.equal(s.offset(0.016), null);
});

test("joystick: zona muerta, gatillos a medias y nada si no hay", () => {
  const b = Array.from({ length: 17 }, () => ({ value: 0, pressed: false }));
  b[7] = { value: 0.5, pressed: true };
  assert.equal(readPad(null), null);
  assert.equal(Math.abs(readPad({ connected: true, axes: [0.08], buttons: b }).steer), 0);
  const s = readPad({ connected: true, axes: [-1], buttons: b });
  assert.ok(s.steer === -1 && s.gas === 0.5 && s.frena === 0);
});

test("abolladuras de los demás: crecen con el golpe, con tope, y el rebote baja con la velocidad", () => {
  const none = [0, 0, 0, 0];
  assert.equal(addDent(none, 0, 2, 2, 0), none);
  const a = addDent(none, 0, 2, 8, 1),
    b = addDent(a, 0.2, 2.1, 14, 1);
  assert.ok(a[2] > 0.1 && b[2] > a[2] && b[2] <= 0.45);
  const out = (v) => {
    const p = { x: 0, z: 0, h: 0, vx: 0, vz: -v, yaw: 0 },
      q = { x: 0, z: -4.3, h: 0, vx: 0, vz: 0, yaw: 0 };
    assert.ok(crash(p, q) > 0);
    return (p.vz - q.vz) / v;
  };
  assert.ok(out(3) > 0.1 && out(16) < 0.06, `${out(3)} ${out(16)}`);
});

test("luz de las farolas: cada material conserva su propio programa", () => {
  const a = new T.MeshLambertMaterial(),
    b = new T.MeshLambertMaterial();
  b.onBeforeCompile = (shader) => (shader.uniforms.heightAtlas = {});
  assert.notEqual(floorLamps(a).customProgramCacheKey(), floorLamps(b).customProgramCacheKey());
});

// Un auto que va cruzado (de costado) a v km/h; devuelve lo más ladeado que estuvo y si terminó volcado.
function sideways(name, kmh, { road = true, ground = () => 0, keys = {}, T: secs = 6 } = {}) {
  const p = vehicle(0, 0, 0, false, specFor(name));
  p.vx = kmh / 3.6;
  let up = 1;
  for (let i = 0; i < secs * 120; i++) {
    drive(p, keys, 1 / 120, road, ground);
    up = Math.min(up, attitude(p).up);
  }
  assert.ok([...p.rb.P, ...p.rb.V, ...p.rb.Q].every(Number.isFinite));
  return { up, over: up < 0.5, p };
}
test("vuelco: de costado en asfalto a 50 resbala, a 110 vuelca; en tierra alcanza con 65", () => {
  assert.ok(sideways("gol", 50).up > 0.95);
  assert.ok(sideways("gol", 110).over, "110 asfalto " + sideways("gol", 110).up);
  assert.ok(sideways("gol", 25, { road: false }).up > 0.95);
  assert.ok(sideways("gol", 65, { road: false }).over, "65 tierra " + sideways("gol", 65, { road: false }).up);
  const end = sideways("gol", 110, { T: 9 }).p.rb; // dos tumbos: ~6,5 s
  assert.ok(Math.hypot(...end.V) < 1, "queda quieto");
});
test("vuelco: contra un cordón de costado, y la camioneta antes que el auto bajo", () => {
  const curb = (x) => (x > 3 ? 0.15 : 0);
  assert.ok(sideways("gol", 15, { ground: curb }).up > 0.9);
  assert.ok(sideways("hilux", 60, { ground: curb }).over, "hilux " + sideways("hilux", 60, { ground: curb }).up);
  const at = (n) => [40, 50, 60, 70, 80, 90, 100, 110].find((v) => sideways(n, v).over);
  assert.ok(at("hilux") < at("gol"), at("hilux") + " " + at("gol"));
});
test("vuelco: manejando (volante a fondo, a cualquier velocidad) no vuelca", () => {
  for (const name of ["gol", "hilux", "furgon", "r12"])
    for (const v of [40, 80, 120, 150]) {
      const p = vehicle(0, 0, 0, false, specFor(name));
      p.vz = -v / 3.6;
      p.gear = 4;
      for (let i = 0; i < 5 * 120; i++) {
        drive(p, { KeyW: true, [i % 240 < 120 ? "KeyD" : "KeyA"]: true }, 1 / 120, true, () => 0);
        assert.ok(attitude(p).up > 0.9, name + " a " + v);
      }
    }
});
test("vuelco del tránsito: un toque lo bambolea, uno fuerte de costado lo da vuelta y queda apoyado", () => {
  const city = Object.create(City.prototype);
  const go = (push) => {
    const c = { shape: { W: 0.88 }, h: 0, x: 0, z: 0, kind: "sedan", state: "stunned", timer: 1e9 };
    city.view = null;
    city.dented(c, { at: [-1, 0], n: [-1, 0] }, push, false, push, 0);
    let most = 0;
    for (let i = 0; i < 600; i++) {
      city.drive(c, 1 / 60, null);
      most = Math.max(most, Math.abs(c.sway?.roll || 0));
    }
    return { c, most };
  };
  assert.ok(go(4).most < 0.2 && !go(4).c.sway, "toque " + go(4).most);
  const { c } = go(15);
  assert.ok(c.sway.fixed && c.lost, JSON.stringify(c.sway));
  assert.ok(Math.abs(tipped(Math.PI / 2) - 0.875) < 1e-9 && Math.abs(tipped(Math.PI) - 1.42) < 1e-9);
});
