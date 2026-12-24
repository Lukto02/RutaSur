// Petardeo del escape (escape.js) y el motor potenciado en la síntesis.
import test from "node:test";
import assert from "node:assert/strict";
import { Exhaust } from "./escape.js";
import { Sintetizador } from "../../public/sonido/sintesis.js";
import { tuned } from "../taller/tune.js";

const rnd = (a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
function run(open, state, seconds) {
  const x = new Exhaust(rnd(7)), out = [];
  for (let t = 0; t < seconds; t += 1 / 60) out.push(...x.update(1 / 60, { open, ...state(t) }).map((f) => [t, f]));
  return out;
}
const lift = (t) => ({ throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 6000 : Math.max(900, 6000 - 2500 * (t - 1)) });

test("de fábrica no larga nada; potenciado, una ráfaga al soltar y después se calla", () => {
  assert.equal(run(0, lift, 4).length, 0);
  const b = run(1, lift, 6);
  assert.ok(b.length >= 2 && b.length < 16, b.length + "");
  assert.ok(b.every(([t, f]) => t > 1 && t < 3.6 && f > 0 && f <= 1));
});
test("un estampido al subir de marcha a fondo, ninguno al rebajar", () => {
  const change = (to) => (t) => ({ throttle: 1, rpm: 5800, shift: t > 1 && t < 1.2 ? 0.1 : 0, gear: t > 1 ? to : 2 });
  let up = 0;
  for (let i = 0; i < 20; i++) {
    const x = new Exhaust(rnd(11 + 97 * i));
    x.gear = 2;
    for (let t = 0; t < 2; t += 1 / 60) up += x.update(1 / 60, { open: 1, ...change(3)(t) }).length;
  }
  assert.ok(up >= 14 && up <= 20, up + " de 20");
  assert.equal(run(1, (t) => ({ ...change(1)(t), gear: t > 1 ? 1 : 1 }), 2).length, 0);
});

test("la ráfaga es despareja: grupos y huecos, unos fuertes y otros flojos", () => {
  let gaps = [], f = [];
  for (let i = 0; i < 12; i++) {
    const x = new Exhaust(rnd(31 + 53 * i)), t0 = [];
    for (let t = 0; t < 2.5; t += 1 / 240) for (const g of x.update(1 / 240, { open: 1, ...lift(t) })) (t0.push(t), f.push(g));
    for (let k = 1; k < t0.length; k++) gaps.push(t0[k] - t0[k - 1]);
  }
  const m = gaps.reduce((a, b) => a + b) / gaps.length, d = Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length);
  assert.ok(gaps.length > 20 && d / m > 0.5, `${m} ± ${d}`);
  assert.ok(Math.max(...f) > 0.85 && Math.min(...f) < 0.4);
});
const SR = 48000;
function sound(state, seconds, events = []) {
  const s = new Sintetizador(SR, 99), L = new Float32Array(128), R = new Float32Array(128);
  s.set({ rpm: 5000, carga: 1, v: 0, piso: "asfalto", zona: { ciudad: 0, barrio: 0, ruta: 0 }, voces: [], ...state });
  const out = [];
  for (let i = 0; i < (seconds * SR) / 128; i++) {
    if (i === 200) for (const e of events) s.evento(e);
    s.render(L, R);
    if (i > 190) out.push(...L);
  }
  return out;
}
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
// Lo filoso: energía de la diferencia entre muestras contra la total.
const edge = (x) => rms(x.slice(1).map((v, i) => v - x[i])) / rms(x);

test("el escape libre suena más fuerte y más áspero, sin saturar la salida", () => {
  const a = sound({}, 1.5), b = sound({ escape: 1 }, 1.5);
  assert.ok(rms(b) > 1.15 * rms(a) && rms(b) < 2.2 * rms(a), `${rms(a)} ${rms(b)}`);
  assert.ok(edge(b) > 1.1 * edge(a), `${edge(a)} ${edge(b)}`);
  const c = sound({ escape: 1, turbo: true }, 1.5, [{ t: "golpe", tipo: "estampido", f: 1 }]);
  assert.ok(Math.max(...c.map(Math.abs)) <= 1 && c.every(Number.isFinite));
});
test("un estampido se oye por encima del motor en retención", () => {
  const a = sound({ escape: 1, carga: 0 }, 1), b = sound({ escape: 1, carga: 0 }, 1, [{ t: "golpe", tipo: "estampido", f: 0.8 }]);
  const peak = (x) => Math.max(...x.map(Math.abs));
  assert.ok(peak(b) > 1.8 * peak(a), `${peak(a)} ${peak(b)}`);
});
test("la ficha dice cuánto suena: con el motor, o lo que se elija", () => {
  assert.equal(tuned("gol", { motor: 0 }).escape, undefined);
  assert.ok(tuned("gol", { motor: 1 }).escape < tuned("gol", { motor: 3 }).escape);
  assert.equal(tuned("gol", { motor: 3, escape: 1 }).escape, 0);
  assert.equal(tuned("gol", { escape: 2 }).escape, 1);
  assert.ok(tuned("gol", { motor: 3 }).turbo);
});
