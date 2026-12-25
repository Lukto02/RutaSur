import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nubesDe, origenNubes } from "./tipos-nubes.js";
import { climaEn, ponerTabla } from "./clima-regional.js";
ponerTabla(JSON.parse(readFileSync("public/clima.json", "utf8")));
const en = (lat, lon, alto, mes, hora, estado) => nubesDe({ lat, lon, alto, mes, hora, estado, aire: climaEn(lat, lon, alto, mes, hora) });
/** Promedio de una clase en una zona: el capricho del lugar se compensa. */
const medio = (k, lat, lon, alto, mes, hora, estado) => {
  let s = 0;
  for (let i = 0; i < 49; i++) s += en(lat + ((i % 7) - 3) * 0.6, lon + (Math.floor(i / 7) - 3) * 0.2, alto, mes, hora, estado)[k];
  return s / 49;
};
test("en la pampa los cúmulos son de la tarde de verano", () => {
  const tarde = medio("cumulo", -35.5, -60, 60, 1, 15);
  assert.ok(tarde > 0.25 && tarde < 0.62, tarde);
  assert.ok(medio("cumulo", -35.5, -60, 60, 1, 7) < 0.5 * tarde);
  assert.ok(medio("cumulo", -35.5, -60, 60, 7, 15) < 0.85 * tarde);
  assert.ok(medio("torre", -27.4, -56, 120, 1, 16) > 2 * medio("torre", -41.1, -71.3, 800, 7, 16));
});
test("en Cuyo la base está más alta que en el litoral", () => {
  assert.ok(en(-32.9, -68.85, 750, 1, 16).base > en(-27.4, -56, 120, 1, 16).base + 300);
});
test("las lenticulares, sólo a sotavento de la cordillera", () => {
  const v = { viento: 0.6 };
  assert.ok(medio("lente", -49.3, -72.9, 400, 11, 15, v) > 0.3);
  assert.ok(medio("lente", -41.1, -71.3, 800, 11, 15, v) > 0.3);
  for (const [a, o] of [[-34.6, -58.4], [-27.4, -56], [-38, -57.5], [-24.8, -65.4]]) assert.equal(medio("lente", a, o, 50, 11, 15, v), 0);
});
test("con el cielo cerrado manda el manto; la tormenta trae jirones y base baja", () => {
  const n = en(-35.5, -60, 60, 1, 15, { cloud: 1 }), t = en(-35.5, -60, 60, 1, 15, { cloud: 1, storm: 1 });
  assert.ok(n.manto === 1 && n.cirro === 0 && n.cumulo < 0.35);
  assert.ok(t.cumulo > 0.6 && t.torre > 0.2 && t.base < 800);
});
test("nunca cambia de golpe, y todo queda entre 0 y 1", () => {
  let a = en(-34, -58, 50, 1, 0);
  for (let i = 1; i <= 2400; i++) {
    const n = en(-34 - i * 0.005, -58 - i * 0.004, 50, 1, i / 100);
    for (const k in n) {
      const e = k === "base" ? 1 / 2600 : 1;
      assert.ok(n[k] * e >= 0 && n[k] * e <= 1, k + n[k]);
      assert.ok(Math.abs(n[k] - a[k]) * e < 0.03, `${k} ${i} ${a[k]} ${n[k]}`);
    }
    a = n;
  }
});
test("cada lugar tiene su parte del cielo, siempre la misma", () => {
  const o = origenNubes;
  assert.deepEqual(o(-34.6, -58.4), o(-34.6, -58.4));
  const l = [[-34.6, -58.4], [-41.13, -71.31], [-40.64, -71.44], [-43.9, -70.3], [-24.79, -65.41]].map(([a, b]) => o(a, b));
  for (const [i, p] of l.entries()) for (const q of l.slice(i + 1)) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) > 3000);
});
