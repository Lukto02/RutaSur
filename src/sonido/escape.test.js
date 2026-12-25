// Petardeo del escape (escape.js) y el motor potenciado en la síntesis.
import test from "node:test";
import assert from "node:assert/strict";
import { Exhaust } from "./escape.js";
import { readFileSync } from "node:fs";
import { Sintetizador } from "../../public/sonido/sintesis.js";
import { tuned } from "../taller/tune.js";

const rnd = (a) => () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
/** `n` escapes distintos con el mismo manejo: por cada uno, sus estampidos [{ t, f, azul }]. */
function run(open, state, seconds, { n = 1, calor = 0.9, fps = 60 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const x = new Exhaust(rnd(7 + 977 * i)), out = [];
    x.calor = calor;
    x.gear = state(0).gear ?? 1;
    for (let k = 0; k < seconds * fps; k++) for (const e of x.update(1 / fps, { open, ...state(k / fps) })) (assert.ok(e.en >= 0 && e.en < 1 / fps + 1e-9), out.push({ t: k / fps + e.en, ...e }));
    return out;
  });
}
const lift = (t) => ({ throttle: t < 1 ? 1 : 0, rpm: t < 1 ? 6000 : Math.max(900, 6000 - 2500 * (t - 1)) }),
  media = (l) => l.reduce((a, b) => a + b.length, 0) / l.length;

test("de fábrica no larga nada; potenciado, unos cuantos al soltar y después se calla", () => {
  assert.equal(run(0, lift, 4)[0].length, 0);
  const b = run(1, lift, 6, { n: 60 }), m = media(b);
  assert.ok(m > 3 && m < 14, m + "");
  assert.ok(b.flat().every(({ t, f }) => t >= 1 && t < 3.6 && f > 0 && f <= 1));
});
test("según la preparación, lo caliente que esté y a qué vueltas se suelte", () => {
  const n = 80, libre = media(run(1, lift, 5, { n })), tranqui = media(run(0.4, lift, 5, { n })), fuerte = (l) => l.flat().filter((e) => e.f > 0.55).length;
  assert.ok(tranqui < 0.75 * libre, `${tranqui} ${libre}`);
  assert.ok(fuerte(run(1, lift, 5, { n })) > 3 * fuerte(run(0.4, lift, 5, { n })));
  const corto = (t) => lift(t + 0.8);
  assert.ok(media(run(1, corto, 5, { n, calor: 0 })) < 0.35 * media(run(1, corto, 5, { n })), "frío petardea igual");
  assert.ok(media(run(1, (t) => ({ ...lift(t), rpm: lift(t).rpm * 0.55 }), 5, { n })) < 0.6 * libre);
  assert.ok(media(run(1, (t) => ({ ...lift(t), diesel: true }), 5, { n })) < 0.4 * libre, "un diésel no petardea así");
  assert.equal(run(1, () => ({ throttle: 0.3, rpm: 3000 }), 6)[0].length, 0, "andando tranquilo, nada");
});
test("al subir de marcha a fondo casi siempre suena, al rebajar no", () => {
  const change = (de, a) => (t) => ({ throttle: 1, rpm: 5800, shift: t > 1 && t < 1.28 ? 0.1 : 0, gear: t > 1 ? a : de });
  const up = run(1, change(2, 3), 2, { n: 40 });
  assert.ok(up.filter((l) => l.length).length >= 30, up.map((l) => l.length).join());
  assert.equal(media(run(1, change(3, 2), 2, { n: 40 })), 0);
});
test("no es una metralleta: racimos y huecos, pocos fuertes entre varios flojos", () => {
  for (const [nom, st, s] of [["soltar", lift, 3], ["corte", () => ({ throttle: 1, rpm: 6750 }), 3], ["retención", () => ({ throttle: 0, rpm: 5000 }), 5]]) {
    const l = run(1, st, s, { n: 40 }), gaps = l.flatMap((o) => o.slice(1).map((e, i) => e.t - o[i].t)).sort((a, b) => a - b), f = l.flat().map((e) => e.f).sort((a, b) => a - b),
      m = gaps.reduce((a, b) => a + b) / gaps.length, d = Math.sqrt(gaps.reduce((a, b) => a + (b - m) ** 2, 0) / gaps.length);
    // Parejo daría 0; al azar puro, 1.
    assert.ok(d / m > 0.8, `${nom}: ${m} ± ${d}`);
    assert.ok(gaps[Math.floor(gaps.length * 0.9)] > 4 * gaps[Math.floor(gaps.length * 0.3)], nom);
    assert.ok(f.at(-1) > (nom === "retención" ? 0.4 : 0.6) && f[f.length >> 1] < 0.45, `${nom}: ${f[f.length >> 1]} a ${f.at(-1)}`);
  }
});
test("no depende de los cuadros por segundo", () => {
  const a = media(run(1, lift, 5, { n: 300, fps: 30 })), b = media(run(1, lift, 5, { n: 300, fps: 144 }));
  assert.ok(Math.abs(a / b - 1) < 0.15, `${a} ${b}`);
});
test("los grandes queman ricos (naranja) y los chicos, azul", () => {
  const l = run(1, lift, 5, { n: 80 }).flat(), m = (q) => q.reduce((a, e) => a + e.azul, 0) / q.length;
  assert.ok(m(l.filter((e) => e.f < 0.25)) > m(l.filter((e) => e.f > 0.6)) + 0.35);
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
const real = (n) => { const b = readFileSync(new URL("../../public/sonido/" + n, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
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
test("cada estampido cae en su muestra: dos del mismo cuadro no se juntan en uno", () => {
  const s = new Sintetizador(SR, 5), L = new Float32Array(128), R = new Float32Array(128), x = [];
  s.cargarPetardeos(real("petardeos.bin"));
  for (const k in s.mix) s.mix[k] = +(k === "golpes");
  s.set({ rpm: 3000, carga: 0, zona: {}, voces: [], escape: 1 });
  for (const en of [0.01, 0.035]) s.evento({ t: "golpe", tipo: "estampido", f: 0.1, en });
  for (let i = 0; i < 30; i++) (s.render(L, R), x.push(...L));
  const e = (a, b) => rms(x.slice(Math.round(a * SR), Math.round(b * SR)));
  assert.ok(e(0, 0.0095) < 1e-4 && e(0.01, 0.016) > 0.01 && e(0.035, 0.041) > 0.01, [e(0, 0.0095), e(0.01, 0.016), e(0.035, 0.041)].join());
});
test("la ficha dice cuánto suena: con el motor, o lo que se elija", () => {
  assert.equal(tuned("gol", { motor: 0 }).escape, undefined);
  assert.ok(tuned("gol", { motor: 1 }).escape < tuned("gol", { motor: 3 }).escape);
  assert.equal(tuned("gol", { motor: 3, escape: 1 }).escape, 0);
  assert.equal(tuned("gol", { escape: 2 }).escape, 1);
  assert.ok(tuned("gol", { motor: 3 }).turbo);
});
