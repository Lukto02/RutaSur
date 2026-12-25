import test from "node:test";
import assert from "node:assert/strict";
import { pickColor } from "./vehicles.js";

test("los colores de la calle: variados, siempre los mismos para el mismo auto, y sobre todo blancos y grises", () => {
  const vistos = new Map(), familias = { claro: 0, gris: 0, negro: 0, color: 0 }, N = 4000;
  for (let k = 0; k < N; k++) {
    const c = pickColor(k);
    assert.ok(Number.isInteger(c) && c >= 0 && c <= 0xffffff && c === pickColor(k));
    vistos.set(c, (vistos.get(c) || 0) + 1);
    const l = [c >> 16, (c >> 8) & 255, c & 255], a = Math.max(...l), b = Math.min(...l);
    familias[a - b > 34 ? "color" : a > 190 ? "claro" : a > 45 ? "gris" : "negro"]++;
  }
  // Con ocho colores exactos, dos autos de cada cuatro blancos eran el mismo auto.
  assert.ok(vistos.size > 500, vistos.size + " tonos");
  assert.ok(Math.max(...vistos.values()) < 0.04 * N);
  const p = Object.fromEntries(Object.entries(familias).map(([k, v]) => [k, v / N]));
  assert.ok(p.claro > 0.2 && p.claro < 0.42 && p.gris > 0.22 && p.negro > 0.06 && p.negro < 0.2 && p.color > 0.13 && p.color < 0.32, JSON.stringify(p));
});
