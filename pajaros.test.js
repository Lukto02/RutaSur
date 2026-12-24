// Los pájaros del piso (pajaros.js): aparecen lejos, levantan vuelo antes de que llegues y ninguno queda adentro del auto.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Pajaros, PajarosDibujo } from "./pajaros.js";

const e = { ax: 0, az: 500, bx: 0, bz: -1500, ux: 0, uz: -1, len: 2000, w: 8, rank: 1 },
  mundo = { tile: () => true, height: () => 0, curb: () => 0.12 },
  graph = { near: () => new Set([e]) };
const azar = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const correr = (v, seg, { ruido = () => false, hora = 14 } = {}) => {
  const P = new Pajaros({ random: azar(11) }),
    p = { x: 1.6, z: 0, h: 0, y: 0, vx: 0, vz: -v },
    R = { nace: 1e9, vuelan: 0, adentro: 0, max: 0, salto: 0 },
    vistos = new Map();
  for (let t = 0; t < seg; t += 1 / 60) {
    p.z += p.vz / 60;
    P.tick(1 / 60, { world: mundo, graph, p, hora, ruido: ruido(t) });
    R.max = Math.max(R.max, P.lista.length);
    for (const b of P.lista) {
      const a = vistos.get(b.id);
      if (!a) R.nace = Math.min(R.nace, Math.hypot(b.x - p.x, b.z - p.z));
      else if (b.y < a[1] + 1) R.salto = Math.max(R.salto, Math.hypot(b.x - a[0], b.y - a[1], b.z - a[2]));
      vistos.set(b.id, [b.x, b.y, b.z]);
      if (b.vuela) R.vuelan++;
      if (Math.abs(b.x - p.x) < 0.8 && Math.abs(b.z - p.z) < 2 && b.y < 1.4) R.adentro++;
    }
  }
  return { ...R, P };
};
test("manejando a 50 y a 110: nacen lejos, se espantan y nunca adentro del auto", () => {
  for (const v of [14, 30]) {
    const r = correr(v, 60);
    assert.ok(r.max > 5 && r.max <= 36 && r.nace > 65, JSON.stringify([r.max, r.nace]));
    assert.ok(r.vuelan > 60, "vuelan");
    assert.equal(r.adentro, 0);
    assert.ok(r.salto < 1.6, "salto " + r.salto);
  }
});
test("quieto no se van; con la bocina, los de cerca sí; de noche no hay", () => {
  const P = new Pajaros({ random: azar(3) }),
    p = { x: 0, z: 0, h: 0, y: 0, vx: 0, vz: 0 };
  for (let k = 0; k < 40 && !P.lista.length; k++) P.bandada(mundo, graph, p, 0);
  for (const b of P.lista) b.z += 75;
  for (let k = 0; k < 300; k++) (P.miraEn = 1e9), P.tick(1 / 60, { world: (P.mundo = mundo), graph, p });
  assert.ok(P.lista.every((b) => !b.vuela));
  for (let k = 0; k < 60; k++) P.tick(1 / 60, { world: mundo, graph, p, ruido: k < 5 });
  assert.ok(P.lista.length && P.lista.every((b) => b.vuela), "todos");
  assert.equal(correr(14, 20, { hora: 2 }).max, 0);
});
test("dibujo: una malla, sin NaN y barato", () => {
  const s = new T.Scene(), D = new PajarosDibujo(s), { P } = correr(14, 30), t = performance.now();
  for (let k = 0; k < 500; k++) D.update(P.lista, P.lista[0] || { x: 0, z: 0 });
  assert.ok((performance.now() - t) / 500 < 0.15);
  assert.ok(!D.malla.instanceMatrix.array.some(Number.isNaN) && !D.ala.array.some(Number.isNaN));
  assert.ok(D.malla.geometry.attributes.position.count / 3 < 260);
});
