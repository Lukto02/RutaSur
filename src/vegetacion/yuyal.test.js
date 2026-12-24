import test from "node:test";
import assert from "node:assert/strict";
import { yuyal } from "./yuyal.js";
import { limpiarRuta, CONSTRUIDO, ARBUSTO } from "./biomes.js";
const ruta = (q = {}) => Object.assign([0, 0, 600, 0, 7, "trunk"], { campo: 1, ancho: 7, ...q }), o = { libre: () => true, dentro: () => true };
test("pasto a los dos lados, corto junto al asfalto y nunca encima", () => {
  const m = yuyal([ruta()], o), media = (l) => l.reduce((s, q) => s + q.h, 0) / l.length;
  assert.ok(m.length > 800 && m.length < 6000, String(m.length));
  assert.ok(m.every((q) => Math.abs(q.z) > 4.5 && Math.abs(q.z) < 24));
  assert.ok(m.some((q) => q.z > 0) && m.some((q) => q.z < 0));
  assert.ok(media(m.filter((q) => Math.abs(q.z) < 6)) < 0.25 && media(m.filter((q) => Math.abs(q.z) > 12)) > 0.4);
  assert.deepEqual(yuyal([ruta()], o), m, "siempre igual");
});
test("nada en puentes, ciudad ni tierra, y el tope ralea todo el largo", () => {
  for (const q of [{ bridge: 1 }, { campo: 0 }, { dirt: true }]) assert.equal(yuyal([ruta(q)], o).length, 0);
  const m = yuyal([ruta()], { ...o, tope: 500 });
  assert.ok(m.length <= 500 && m.some((q) => q.x < 100) && m.some((q) => q.x > 500));
});
test("lo construido junto a la ruta toma lo de al lado; un pueblo queda", () => {
  const G = 40, campo = new Uint8Array(G * G).fill(ARBUSTO), pueblo = new Uint8Array(G * G).fill(CONSTRUIDO);
  for (let x = 0; x < G; x++) campo[20 * G + x] = campo[21 * G + x] = CONSTRUIDO;
  limpiarRuta(campo, G, () => true);
  assert.ok(campo.every((c) => c === ARBUSTO));
  assert.equal(limpiarRuta(pueblo, G, () => true), 0);
});
