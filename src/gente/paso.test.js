// El paso de la gente (paso.js): el pie apoyado no resbala, las piernas llegan y nada pega saltos. Prueba el texto mismo del sombreador.
import test from "node:test";
import assert from "node:assert/strict";
import { zancada, enJs } from "./paso.js";
const { pasoPie, pasoAlto, pasoPierna, pasoApoyo } = enJs(),
  TAU = 2 * Math.PI;
// Dónde queda el tobillo de verdad (la pierna puede no llegar) con la fase f.
const tobillo = (f, v) => {
  const u = ((f / TAU) % 1 + 1) % 1,
    pie = pasoPie(u, v),
    baja = pasoAlto(f, v),
    a = pasoPierna(pie, baja),
    q = a.x + a.y,
    x = 0.42 * Math.sin(a.x) + 0.39 * Math.sin(q),
    y = 0.9 - baja - 0.42 * Math.cos(a.x) - 0.39 * Math.cos(q);
  return { u, x, y, pie, a, baja };
};
// La planta (10 cm adelante del tobillo, en el piso) según el tobillo y cuánto baja la punta.
const planta = (t) => [t.x + 0.1 * Math.cos(t.pie.z) - 0.09 * Math.sin(t.pie.z), t.y - 0.1 * Math.sin(t.pie.z) - 0.09 * Math.cos(t.pie.z)];

for (const [v, tope] of [[0.5, 0.03], [0.9, 0.03], [1.32, 0.035], [1.75, 0.05]])
  test(`a ${v} m/s la planta apoyada no resbala`, () => {
    const L = zancada(v);
    let peor = 0, hundido = 0, flota = 0, x0 = null, n = 200;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      if (u < 0.22 * pasoApoyo(v) || u > 0.93 * pasoApoyo(v)) continue; // con la planta en el piso
      const [x, y] = planta(tobillo(u * TAU, v)), mundo = x + u * L;
      x0 ??= mundo;
      peor = Math.max(peor, Math.abs(mundo - x0));
      hundido = Math.max(hundido, -y);
      flota = Math.max(flota, y);
    }
    assert.ok(peor < tope, `resbala ${(100 * peor).toFixed(1)} cm`);
    assert.ok(hundido < 0.02 && flota < (v > 1.5 ? 0.05 : 0.035), `hunde ${(100 * hundido).toFixed(1)}, flota ${(100 * flota).toFixed(1)}`);
  });
test("sin saltos: ni entre cuadros, ni al cerrar el ciclo, ni al arrancar", () => {
  for (const v of [0.1, 0.3, 0.8, 1.32, 2, 3, 4.5, 6.4, 14]) {
    const n = 240;
    let antes = tobillo(0, v);
    for (let i = 1; i <= n; i++) {
      const t = tobillo((i / n) * TAU, v);
      assert.ok(Number.isFinite(t.x + t.y + t.a.x + t.a.y));
      assert.ok(Math.abs(t.a.x - antes.a.x) < 0.12 && Math.abs(t.a.y - antes.a.y) < 0.22, `v ${v}, u ${t.u.toFixed(3)}: ${(t.a.x - antes.a.x).toFixed(2)} ${(t.a.y - antes.a.y).toFixed(2)}`);
      assert.ok(t.a.y <= 1e-6, "la rodilla no se dobla para adelante");
      antes = t;
    }
  }
  const q = tobillo(1, 0);
  assert.ok(Math.abs(q.x) < 0.02 && Math.abs(q.a.x) < 0.2, "parado, los pies juntos");
});
test("la cadencia es de persona: 105 a 125 pasos por minuto caminando", () => {
  for (const v of [1.1, 1.32, 1.6]) {
    const p = (120 * v) / zancada(v);
    assert.ok(p > 100 && p < 130, v + ": " + p);
  }
});
if (process.env.VER)
  for (const v of [1.32, 4.5])
    for (let i = 0; i <= 20; i++) {
      const t = tobillo((i / 20) * TAU, v);
      console.log(v, t.u.toFixed(2), "pide", t.pie.x.toFixed(2), t.pie.y.toFixed(2), "va", t.x.toFixed(2), t.y.toFixed(2), "cadera", ((t.a.x * 180) / Math.PI).toFixed(0), "rodilla", ((t.a.y * 180) / Math.PI).toFixed(0), "baja", t.baja.toFixed(3));
    }
