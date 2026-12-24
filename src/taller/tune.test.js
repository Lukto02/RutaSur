// Puesta a punto (tune.js): que cada cambio haga en el rígido lo que dice.
import test from "node:test";
import assert from "node:assert/strict";
import { specFor, vehicle } from "../fisica/physics.js";
import { drive, attitude } from "../fisica/rigid.js";
import { tuned, clean, PRESETS, STOCK, setTune, ownSpec } from "./tune.js";

// Los del garaje (car.js no se puede importar en node: arma lienzos).
const GARAGE_MODELS = ["gol", "p208", "r12", "uno", "corolla", "hilux", "p504", "furgon"];
const flat = () => 0,
  dt = 1 / 120;
function run(C, seconds, keys, { v = 0, piso = true, each } = {}) {
  const p = vehicle(0, 0, 0, false, C);
  p.vz = -v;
  if (v) p.gear = C.gears.length;
  for (let t = 0; t < seconds; t += dt) {
    drive(p, keys(t, p), dt, piso, flat);
    if (each?.(p, t)) break;
  }
  return p;
}
const to100 = (C) => {
  let at = null;
  run(C, 25, () => ({ KeyW: true }), { each: (p, t) => Math.hypot(p.vx, p.vz) > 27.78 && ((at = t), true) });
  return at;
};
const stop = (C) => -run(C, 8, () => ({ KeyS: true }), { v: 27.78, each: (p) => Math.hypot(p.vx, p.vz) < 0.5 }).z;
// Aceleración lateral sostenida doblando a fondo a 80 km/h.
const corner = (C) => {
  let g = 0;
  run(C, 3, (t) => (t < 0.4 ? {} : { KeyD: true }), { v: 22, each: (p, t) => void (t > 1.2 && t < 2.2 && (g = Math.max(g, Math.abs(p.yaw) * Math.hypot(p.vx, p.vz) / 9.81))) });
  return g;
};

test("de fábrica es la ficha de siempre, y lo guardado roto no rompe nada", () => {
  assert.equal(tuned("gol", STOCK), specFor("gol"));
  assert.deepEqual(clean({ motor: 9, altura: 999, dureza: "x" }), { ...STOCK, altura: 80 });
  assert.deepEqual(clean(null), { ...STOCK });
});
test("motor, peso y gomas de picada: mucho más rápido de 0 a 100", () => {
  const a = to100(specFor("gol")), b = to100(tuned("gol", PRESETS.Picadas));
  assert.ok(b && b < a * 0.65, `${a} -> ${b}`);
});
test("frenos y slick: frena en menos metros y dobla más", () => {
  const C = specFor("gol"), P = tuned("gol", PRESETS.Pista);
  assert.ok(stop(P) < stop(C) * 0.85, `${stop(C)} -> ${stop(P)}`);
  assert.ok(corner(P) > corner(C) * 1.12, `${corner(C)} -> ${corner(P)}`);
});
test("todas las puestas a punto quedan apoyadas y no vuelcan doblando a fondo", () => {
  for (const model of GARAGE_MODELS)
    for (const [name, t] of Object.entries(PRESETS)) {
      const C = tuned(model, t);
      const p = run(C, 4, (s) => (s < 1.5 ? {} : { KeyD: true }), { v: 25 });
      assert.ok(attitude(p).up > 0.8, `${model} ${name} ${attitude(p).up}`);
      assert.ok(Number.isFinite(p.x + p.z + p.yaw), model + name);
    }
});
test("la ficha en uso es el mismo objeto hasta que se cambia", () => {
  const a = ownSpec("uno");
  assert.equal(a, ownSpec("uno"));
  setTune("uno", { altura: -40 });
  const b = ownSpec("uno");
  assert.ok(b !== a && b.name === "uno" && Math.abs(b.hcg - a.hcg + 0.04) < 1e-9);
});
test("lo guardado antes del alerón sigue valiendo, y todos los armados traen todo", () => {
  const { aleron, ...viejo } = PRESETS.Pista;
  assert.deepEqual(clean(viejo), { ...PRESETS.Pista, aleron: 0 });
  for (const t of Object.values(PRESETS)) assert.deepEqual(clean(t), t);
});
test("alerón: dobla más rápido y frena mejor a 170, a costa de velocidad final", () => {
  const con = (aleron) => tuned("gol", { ...PRESETS.Pista, aleron }),
    tibias = (p) => p.goma?.t.fill(80);
  const curva = (C, v) => {
    let g = 0, n = 0;
    run(C, 3, (t, p) => (tibias(p), { KeyD: t > 0.25, KeyW: Math.hypot(p.vx, p.vz) < v }), { v, each: (p, t) => void (t > 1.4 && ((g += Math.abs(p.yaw) * Math.hypot(p.vx, p.vz)), n++)) });
    return g / n / 9.81;
  };
  assert.ok(curva(con(2), 47) > curva(con(0), 47) * 1.1, "a 170");
  assert.ok(curva(con(2), 22) < curva(con(0), 22) * 1.06, "despacio casi no cambia");
  const final = (C) => { const p = run(C, 70, () => ({ KeyW: true })); return Math.hypot(p.vx, p.vz) * 3.6; };
  const [a, b, c] = [0, 1, 2].map((x) => final(con(x)));
  assert.ok(a > b && b > c && a - c < 20, `${a} ${b} ${c}`);
});
// Una persona con teclas: reacciona tarde (`demora`), no toca dos veces en menos de 0,1 s y mantiene W.
function derrape(C, kmh, demora) {
  const p = vehicle(0, 0, 0, false, C), DEG = 180 / Math.PI, visto = [];
  p.vz = -kmh / 3.6;
  p.gear = 2;
  let keys = {}, espera = 0, lado = 0, bien = 0, peor = 0;
  for (let i = 0; i < 8 * 120; i++) {
    const t = i * dt, a = p.h - Math.atan2(p.vx, -p.vz), b = (a - 2 * Math.PI * Math.round(a / (2 * Math.PI))) * DEG;
    visto.push(b);
    if (t < 0.25) keys = { KeyW: true, KeyD: true };
    else if (t < 0.65) keys = { KeyD: true, Space: true };
    else if ((espera -= dt) <= 0) {
      const j = Math.max(6, i - Math.round(demora * 120)), va = visto[j] + (0.22 * (visto[j] - visto[j - 6])) / (6 * dt), s = va > 36 ? -1 : va < 24 ? 1 : 0;
      if (s !== lado) espera = 0.1;
      lado = s;
      keys = { KeyW: true, KeyA: s < 0, KeyD: s > 0 };
    }
    drive(p, keys, dt, true, flat);
    peor = Math.max(peor, Math.abs(b));
    if (t > 1 && b > 14 && b < 55) bien++;
  }
  return { bien: bien / (7 * 120), peor };
}
test("armado Derrape: con teclas se mantiene cruzado sin trompos, y soltando todo se endereza", () => {
  for (const m of ["gol", "corolla", "hilux", "p504"]) {
    const C = tuned(m, PRESETS.Derrape);
    for (const demora of [0.1, 0.25]) {
      const { bien, peor } = derrape(C, 60, demora);
      assert.ok(bien > 0.75 && peor < 80, `${m} ${demora}: ${bien.toFixed(2)} ${peor.toFixed(0)}°`);
    }
    const p = run(C, 4, (t) => (t < 0.25 ? { KeyW: true, KeyD: true } : t < 0.65 ? { KeyD: true, Space: true } : {}), { v: 17 });
    assert.ok(Math.abs(p.yaw) < 0.05 && p.h < 1.2, `${m} suelto ${p.h}`);
  }
});
