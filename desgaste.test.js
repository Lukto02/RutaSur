// Desgaste de las fachadas (desgaste.js): la marca en el color, el clima y cuánto uso lleva cada edificio.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { clima, marca, leer, uso, marcar } from "./desgaste.js";
import { weathered } from "./walls.js";

const f = Math.fround;

test("la marca va y vuelve en floats, con las otras marcas puestas", () => {
  for (let k = 0; k < 4000; k++) {
    const u = (k % 8) / 7, base = -300 + k * 1.37, seed = k * 7919, r = 0.004 + (k % 97) / 100, b = 0.003 + (k % 89) / 90, ladrillo = [0, 2, 4][k % 3];
    const m = marca({ uso: u, seed, base, avenida: k % 2 === 0, pelable: k % 5 > 1 }),
      q = leer(f(r + ladrillo + m.r), f(b + m.b));
    assert.equal(Math.round(q.uso * 7), k % 8);
    assert.equal(q.avenida, k % 2 === 0);
    assert.equal(q.pelable, k % 5 > 1);
    assert.ok(Math.abs(q.r - r - ladrillo) < 4e-4, `rojo ${q.r} ${r}`);
    assert.ok(Math.abs(q.b - b) < 2e-4, `azul ${q.b} ${b}`);
    // La altura del piso, a menos de 7 cm (vuelve a empezar cada 128 m).
    const d = (((base - q.base) % 128) + 192) % 128 - 64;
    assert.ok(Math.abs(d) <= 0.0626, `base ${base} ${q.base}`);
  }
  assert.equal(leer(4.5, 0.9).uso, null); // un color común o de ladrillo, sin marca
});

test("clima: verdín en Misiones, polvo en la Puna y Cuyo, salitre sólo en el mar, sin cortes", () => {
  const c = (a, b) => clima(a, b);
  assert.ok(c(-27.37, -55.9)[0] > 0.9 && c(-31.54, -68.53)[0] < 0.1);
  assert.ok(c(-22.1, -65.6)[1] > 0.8 && c(-34.72, -58.26)[1] < 0.15);
  assert.ok(c(-38, -57.55)[2] > 0.95 && c(-45.86, -67.48)[2] > 0.95);
  assert.equal(c(-34.72, -58.26)[2], 0); // el río no tiene sal
  for (let a = -54; a < -22; a += 1.7)
    for (let b = -72; b < -54; b += 1.3) {
      const p = c(a, b), q = c(a + 0.005, b);
      p.forEach((x, k) => assert.ok(x >= 0 && x <= 1 && Math.abs(x - q[k]) < 0.06, `${a},${b}`));
    }
});

test("uso: distinto por casa, poco en countries y torres nuevas, más en villas y galpones", () => {
  const medio = (h, e, p) => Array.from({ length: 3000 }, (_, k) => uso(h, k * 7919 + 13, e, p)).reduce((s, x) => s + x, 0) / 3000;
  const comun = medio({}, "conurbano", 1);
  assert.ok(medio({ gated: true }, "conurbano", 1) < comun * 0.4);
  assert.ok(medio({ villa: {} }, "conurbano", 1) > comun * 1.4);
  assert.ok(medio({ zone: "industrial" }, "conurbano", 1) > comun);
  assert.ok(medio({}, "costa", 1) < medio({}, "rosario", 1));
  // Que no quede sucio en todos lados: al menos una de cada cuatro recién pintada y menos de una de cada ocho muy gastada.
  const l = Array.from({ length: 4000 }, (_, k) => uso({}, k * 7919 + 13, "conurbano", 1));
  assert.ok(l.filter((x) => x < 0.13).length > 1000);
  assert.ok(l.filter((x) => x > 0.75).length < 500);
  assert.equal(uso({}, 55, "noa", 2), uso({}, 55, "noa", 2));
});

test("la piedra, la tabla y la chapa no se descascaran", () => {
  const a = {}, b = {};
  marcar([a], b, { house: {}, seed: 9, estilo: "costa", material: "piedra", pisos: 1, base: 12, facing: [null, [0, 0, 0, 0, 0, "primary"]] });
  assert.ok(leer(a.marca.r, a.marca.b).pelable && !leer(b.marca.r, b.marca.b).pelable);
  assert.ok(leer(a.marca.r, a.marca.b).avenida);
});

test("el sombreador saca la marca antes de leer el ladrillo", () => {
  const m = weathered(new T.MeshLambertMaterial({ vertexColors: true }), { brick: true }),
    s = { uniforms: {}, vertexShader: T.ShaderLib.lambert.vertexShader, fragmentShader: T.ShaderLib.lambert.fragmentShader };
  globalThis.document ??= { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
  m.onBeforeCompile(s);
  assert.ok(s.vertexShader.indexOf("wallUso = vec4(") < s.vertexShader.indexOf("wallMark = floor"));
  assert.ok(s.fragmentShader.includes("c = desgaste(") && s.uniforms.wallClima);
  // Los identificadores de GLSL no llevan eñes ni acentos.
  assert.ok(!/[^\x00-\x7f]/.test((s.vertexShader + s.fragmentShader).replace(/\/\/.*/g, "")));
});
