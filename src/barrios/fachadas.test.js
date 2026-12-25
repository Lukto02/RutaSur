import test from "node:test";
import assert from "node:assert/strict";
import { AULAS, CORRIDA, FRANJAS, MEDIANERA, MODERNA, PERSIANAS, ROTULOS, VENTILUZ, conBalcones, franjaAlta, franjaCiega, pintarFachada, rotuloDeNave, NOMBRES } from "./fachadas.js";

const semillas = Array.from({ length: 600 }, (_, k) => 1000 + k * 7919);
const reparto = (f) => semillas.reduce((m, s) => ((m[f(s)] = (m[f(s)] || 0) + 1), m), {});

test("los edificios medios no son todos iguales: cinco frentes o más y ninguno pasa de la mitad", () => {
  for (const pisos of [4, 6, 9]) {
    const r = reparto((seed) => franjaAlta({ seed, pisos }));
    assert.ok(Object.keys(r).length >= 5, `${pisos} pisos: ${JSON.stringify(r)}`);
    assert.ok(Math.max(...Object.values(r)) < semillas.length * 0.5, JSON.stringify(r));
    for (const f of [12, PERSIANAS, MODERNA, CORRIDA]) assert.ok(r[f], `falta la franja ${f}`);
  }
});
test("una casa no lleva frente de edificio, un galpón tampoco, y una escuela lleva aulas aunque sea baja", () => {
  for (const seed of semillas) {
    assert.equal(franjaAlta({ seed, pisos: 2 }), 0);
    assert.equal(franjaAlta({ seed, pisos: 6, industrial: true }), 0);
    assert.equal(franjaAlta({ seed, pisos: 1, institucion: true }), AULAS);
  }
});
test("el muro cortina es raro fuera de una zona de torres de vidrio", () => {
  const vidrio = (vidriado) => semillas.filter((seed) => franjaAlta({ seed, pisos: 14, vidriado }) === 13).length / semillas.length;
  assert.ok(vidrio(false) < 0.2 && vidrio(true) > 0.7);
});
test("con ventana corrida o muro cortina no hay balcones; con ventanales, siempre", () => {
  for (const seed of semillas) for (const f of [13, CORRIDA, AULAS]) assert.equal(conBalcones(f, seed), false);
  for (const seed of semillas) for (const f of [12, MODERNA]) assert.equal(conBalcones(f, seed), true);
});
test("la medianera de un edificio es la misma en todos los pisos: la columna de ventiluces no se corta", () => {
  for (const seed of semillas) for (let k = 0; k < 4; k++) {
    const pisos = Array.from({ length: 8 }, (_, nivel) => franjaCiega(seed, k, nivel, 8));
    assert.equal(new Set(pisos).size, 1);
    assert.ok([MEDIANERA, VENTILUZ].includes(pisos[0]));
  }
});
test("cada franja nueva se pinta y ninguna se sale de sus 256 px", () => {
  const nada = () => {}, g = { createLinearGradient: () => ({ addColorStop: nada }), fillRect: nada, fillText: nada, save: nada, restore: nada, beginPath: nada, rect: nada, clip: nada, measureText: () => ({ width: 50 }) };
  for (let i = MEDIANERA; i < FRANJAS; i++) {
    let caras = 0;
    const y = i * 256, rect = (x, t, w, h) => {
      caras++;
      assert.ok(t >= y - 0.01 && t + h <= y + 256.01, `franja ${i}: ${t - y} + ${h}`);
      assert.ok(Number.isFinite(x + w), `franja ${i}`);
    };
    assert.equal(pintarFachada(g, i, y, rect, nada, null), true);
    assert.ok(caras > 5, `franja ${i} vacía`);
  }
  assert.equal(pintarFachada(g, 6, 6 * 256, nada, nada, null), false);
});
test("un galpón lleva rótulo de galpón", () => {
  for (const seed of semillas) assert.ok(!/ESCUELA|HOSPITAL|GUARDIA|COMISAR|BOMBERO|BIBLIO|JARD|SUPER/.test(NOMBRES[rotuloDeNave(seed)][0]));
  assert.ok(ROTULOS < FRANJAS && NOMBRES.length === 16);
});
