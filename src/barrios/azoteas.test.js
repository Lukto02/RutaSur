import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { apagar, conductos, losaColor, marcaLosa, rumboDe, sobreTecho } from "./azoteas.js";

const planta = (a, b, giro = 0) => [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, z]) => [x * Math.cos(giro) - z * Math.sin(giro), x * Math.sin(giro) + z * Math.cos(giro)]);
const armar = (seed, mas = {}) => {
  const caras = [];
  sobreTecho((p) => caras.push(p), { v: planta(5, 9), x: 0, z: 0, y: 4, area: 180, pisos: 1, seed, ...mas });
  return caras;
};
const semillas = Array.from({ length: 300 }, (_, k) => 500 + k * 7919);

test("lo de la azotea queda adentro de la planta y apoyado en la losa", () => {
  for (const seed of semillas) for (const pisos of [1, 6]) for (const cara of armar(seed, { pisos })) for (const [x, y, z] of cara) {
    assert.ok([x, y, z].every(Number.isFinite));
    assert.ok(Math.abs(x) < 5.9 && Math.abs(z) < 9.9, `${seed}: ${x}, ${z}`); // la vara de la antena vuela menos de un metro
    assert.ok(y > 3.95 && y < 9, `${seed}: ${y}`);
  }
});
test("nada encima del tanque ni de la sala de máquinas", () => {
  for (const seed of semillas) for (const cara of armar(seed, { pisos: 7, ocupados: [[0, 0, 3]] })) {
    const x = cara.reduce((s, p) => s + p[0], 0) / cara.length, z = cara.reduce((s, p) => s + p[2], 0) / cara.length;
    assert.ok(Math.hypot(x, z) > 2, `${seed}: ${x}, ${z}`);
  }
});
test("dos techos vecinos no llevan lo mismo, y el mismo techo sale siempre igual", () => {
  const largos = new Set(semillas.map((s) => armar(s).length));
  assert.ok(largos.size > 12, `${largos.size}`);
  assert.deepEqual(armar(77), armar(77));
});
test("el detalle de un techo tiene un tope de caras", () => {
  const n = semillas.map((s) => armar(s).length);
  assert.ok(n.reduce((a, b) => a + b) / n.length < 45, `${n.reduce((a, b) => a + b) / n.length} de media`);
  assert.ok(Math.max(...semillas.map((s) => armar(s, { pisos: 8, area: 900 }).length)) < 260);
});
test("la marca de losa no se confunde con la de chapa y guarda el rumbo de la pared", () => {
  for (let k = 0; k < 40; k++) {
    const m = marcaLosa(rumboDe(planta(5, 9, k * 0.07)));
    assert.ok(m >= 8, `${m}`);
  }
});
test("los conductos de una medianera salen de la pared y pasan la terraza", () => {
  let alguno = 0;
  for (const seed of semillas) conductos((p) => { alguno++; for (const [, y, z] of p) assert.ok(y >= 3 - 1e-6 && y < 23 && (z > 0 || y > 21)); }, { a: 0, b: 0, c: 18, d: 0, len: 18, ox: 0, oz: 1, y0: 3, y1: 20, seed });
  assert.ok(alguno > 100);
});

test("la chapa pintada se lava sin cambiar de tono ni de brillo", () => {
  const l = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11, rojo = new T.Color(0x6b2f26), c = apagar(rojo.clone(), 0.27);
  assert.ok(Math.abs(Math.min(c.r, c.g, c.b) / Math.max(c.r, c.g, c.b) - 0.27) < 1e-6 && c.r > c.g && c.g > c.b && Math.abs(l(c) - l(rojo)) < 1e-6);
  const gris = new T.Color(0x9da3a5);
  assert.deepEqual(apagar(gris.clone(), 0.27).toArray(), gris.toArray());
});
test("una losa no sale del rojo de una chapa pintada; la baldosa rojiza queda como estaba", () => {
  const v = [[0, 0], [10, 0], [10, 8], [0, 8]],
    sat = (hex) => {
      const c = losaColor(new T.Color(hex), v);
      c.g %= 4;
      return 1 - Math.min(c.r, c.g, c.b) / Math.max(c.r, c.g, c.b);
    };
  assert.ok(sat(0x9c3a2e) < 0.71 && sat(0x3c5a85) < 0.71, `${sat(0x9c3a2e)} ${sat(0x3c5a85)}`);
  const baldosa = new T.Color(0xa87868), c = losaColor(baldosa, v);
  assert.ok(Math.abs(c.r - baldosa.r) < 1e-6);
});
