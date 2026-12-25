import test from "node:test";
import assert from "node:assert/strict";
import { yuyosDeBaldio } from "./baldio.js";

const azar = (semilla) => (k) => (((Math.sin(semilla * 12.9898 + k * 78.233) * 43758.5453) % 1) + 1) % 1;
const LOTES = Array.from({ length: 60 }, (_, s) => yuyosDeBaldio(0, 14, azar(s + 1)));

test("desde arriba cada mata tapa piso: con planos parados se veía una crucecita", () => {
  for (const m of LOTES.flat()) {
    let arriba = 0;
    for (const [p, q, r, s] of m.hojas) {
      const c = [p, q, r, s];
      arriba += Math.abs(c.reduce((t, a, k) => t + a[0] * c[(k + 1) % 4][1] - c[(k + 1) % 4][0] * a[1], 0)) / 2;
    }
    assert.ok(arriba > 0.3 * m.r * m.h, `${arriba.toFixed(2)} m² una mata de ${m.r.toFixed(1)} x ${m.h.toFixed(1)}`);
  }
});

test("van en manchones y desparejas, no una por casillero", () => {
  // La distancia media a la vecina más cercana, contra la de la misma cantidad tirada al azar en el lote (0,5 / raíz de la densidad).
  let r = 0;
  for (const L of LOTES) {
    const d = L.map((p) => Math.min(...L.filter((q) => q !== p).map((q) => Math.hypot(p.t - q.t, p.o - q.o))));
    r += d.reduce((s, v) => s + v, 0) / d.length / (0.5 / Math.sqrt(L.length / (13.2 * 9.1))) / LOTES.length;
  }
  assert.ok(r < 0.7, `${r.toFixed(2)} de lo que daría el azar`);
  const h = LOTES.flat().map((m) => m.h).sort((a, b) => a - b);
  assert.ok(h[Math.floor(h.length * 0.9)] > 2 * h[Math.floor(h.length * 0.1)]);
});

test("nada crece donde hay calzada, vereda o sendero", () => {
  const sendero = (t, o, r) => Math.abs(t - 7) < 1.2 + r;
  for (let s = 0; s < 40; s++) for (const m of yuyosDeBaldio(0, 14, azar(s), sendero)) assert.ok(Math.abs(m.t - 7) >= 1.2 + m.r);
});
