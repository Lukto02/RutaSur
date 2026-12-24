import test from "node:test";
import assert from "node:assert/strict";
import { quedan, nivelDe, NIVELES, lotes, LOTE, RADIO, LLENO, hay, LADO_MAPA } from "./cine-pasto.js";

test("pasto: todas las hojas cerca, cada vez menos lejos", () => {
  assert.equal(quedan(LLENO - 1), 1);
  let antes = 1;
  for (let d = LLENO; d <= RADIO; d++) {
    assert.ok(quedan(d) <= antes && quedan(d) > 0);
    antes = quedan(d);
  }
  assert.ok(quedan(RADIO) < 0.08);
});
test("pasto: el nivel nunca es más pobre que lo que se ve en el borde cercano del lote", () => {
  for (let d = 0; d < RADIO; d += 0.5) assert.ok(NIVELES[nivelDe(d)] <= d);
});
test("pasto: los lotes cubren lo que está adelante y a menos de RADIO, sin repetir", () => {
  const vistos = new Set(),
    medio = 0.8,
    x = 103.4,
    z = -57.9;
  lotes(x, z, 0, -1, medio, (k, i, j) => {
    assert.ok(k >= 0 && k < NIVELES.length && !vistos.has(i + "," + j));
    vistos.add(i + "," + j);
  });
  for (let a = -medio; a <= medio; a += 0.05)
    for (let d = 0.5; d < RADIO; d += 0.7)
      assert.ok(vistos.has(Math.floor((x + Math.sin(a) * d) / LOTE) + "," + Math.floor((z - Math.cos(a) * d) / LOTE)), `${a} ${d}`);
  let todos = 0;
  lotes(x, z, 0, -1, Math.PI, () => todos++);
  assert.ok(vistos.size < todos * 0.45, `${vistos.size} de ${todos}`);
  // El tope de los atributos (hojas()).
  assert.ok(todos <= Math.ceil((Math.PI * (RADIO + LOTE) ** 2) / LOTE ** 2), String(todos));
});
test("pasto: se saltea sólo el lote que se sabe pelado", () => {
  const d = new Uint8Array(LADO_MAPA * LADO_MAPA * 4),
    mapa = { i0: -20, j0: 5, d };
  d[(3 * LADO_MAPA + 2) * 4] = 255;
  assert.ok(hay(null, 0, 0));
  assert.ok(hay(mapa, -18, 8));
  assert.ok(!hay(mapa, -17, 8));
  assert.ok(hay(mapa, -21, 8) && hay(mapa, -20 + LADO_MAPA, 8));
});
