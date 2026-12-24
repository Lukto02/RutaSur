import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dias, fase, girar, giro, solEcuatorial } from "./astros.js";
import { jornada } from "./sol.js";
const D = (iso) => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / 864e5;
const eq = (ra, de) => { const a = (ra * Math.PI) / 180, d = (de * Math.PI) / 180; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
test("fases conocidas de la luna", () => {
  assert.ok(fase(D("2024-04-08T18:21Z")) < 0.003, "eclipse de sol del 8/4/2024");
  assert.ok(fase(D("2025-03-14T06:55Z")) > 0.997, "eclipse de luna del 14/3/2025");
});
test("el sol de los astros sale y se pone cuando dice sol.js", () => {
  for (const mes of [0.5, 6.5]) {
    const { sale, pone } = jornada({ lat: -34.6, lon: -58.4, mes });
    for (const h of [sale, pone]) {
      const d = dias(mes, h, new Date(2026, 0, 1)), v = girar(giro(d, -34.6, -58.4), solEcuatorial(d));
      assert.ok(Math.abs(v[1]) < 0.03, `${mes} ${h.toFixed(1)}: ${v[1].toFixed(3)}`);
      assert.equal(v[0] > 0, h === sale);
    }
  }
});
test("el polo sur celeste está al sur, a la altura de la latitud, y la Cruz del Sur no se pone en Ushuaia", () => {
  for (const d of [100, 100.3, 100.6]) {
    const p = girar(giro(d, -34.6, -58.4), [0, 0, -1]);
    assert.ok(Math.abs(p[1] - Math.sin((34.6 * Math.PI) / 180)) < 1e-9 && p[2] > 0 && Math.abs(p[0]) < 1e-9);
    assert.ok(girar(giro(d, -54.8, -68.3), eq(186.65, -63.1))[1] > 0.4);
  }
});
test("el archivo de estrellas trae a Sirio primero", { skip: !existsSync("public/cielo/estrellas.bin") }, () => {
  const b = readFileSync("public/cielo/estrellas.bin"), s = eq(101.287, -16.716);
  assert.equal(b.length % 8, 0);
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(b.readInt16LE(k * 2) / 32767 - s[k]) < 1e-3);
});
test("el día sale justo aunque el mes venga con decimales", () => {
  for (let k = 1; k <= 31; k++) assert.equal(dias(11 + (k - 1) / 31, 21, new Date(2026, 11, k)), D(`2026-12-${String(k).padStart(2, "0")}T21:00-03:00`));
});
