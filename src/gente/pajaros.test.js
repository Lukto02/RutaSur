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
  const s = new T.Scene(), D = new PajarosDibujo(s), { P } = correr(14, 30);
  // La mejor de cinco tandas: con la PC cargada una sola mide a los demás.
  let ms = Infinity;
  for (let q = 0; q < 5; q++) {
    const t = performance.now();
    for (let k = 0; k < 100; k++) D.update(P.lista, P.lista[0] || { x: 0, z: 0 });
    ms = Math.min(ms, (performance.now() - t) / 100);
  }
  assert.ok(ms < 0.15);
  assert.ok(!D.malla.instanceMatrix.array.some(Number.isNaN) && !D.ala.array.some(Number.isNaN));
  assert.ok(D.malla.geometry.attributes.position.count / 3 < 260);
});
test("en el campo hay caranchos y teros, y los jotes planean altos sin espantarse; en la costa, gaviotas", () => {
  const campo = new Set([{ ...e, rural: true }]),
    ver = (world) => {
      const P = new Pajaros({ random: azar(29) }),
        p = { x: 1.6, z: 0, h: 0, y: 0, vx: 0, vz: -25 },
        hay = {};
      for (let t = 0; t < 400; t += 1 / 30) {
        p.z += p.vz / 30;
        P.tick(1 / 30, { world, graph: { near: () => campo }, p });
        for (const b of P.lista) {
          hay[b.especie] = 1;
          if (b.planea) assert.ok(b.y > 30 && b.abre === 1 && !b.sale, "planea alto");
        }
      }
      return hay;
    };
  const c = ver(mundo);
  assert.ok(c.carancho && c.tero && c.jote && !c.gaviota, JSON.stringify(c));
  const m = ver({ ...mundo, aguaEn: () => true });
  assert.ok(m.gaviota && !m.jote, JSON.stringify(m));
});
test("donde no hay vereda (la banquina), el pájaro está a la altura del suelo", () => {
  // World.curb da -Infinity si no hay nada encima de la calle: los del campo quedaban ahí y no se vio nunca un carancho.
  const campo = { near: () => new Set([{ ...e, rural: true }]) },
    P = new Pajaros({ random: azar(5) }),
    vistos = new Set();
  for (let i = 0; i < 400; i++) {
    P.reset();
    P.bandada({ tile: () => true, height: () => 7, curb: () => -Infinity }, campo, { x: 0, z: 0, h: 0, vx: 0, vz: 0 }, 0);
    for (const b of P.lista) if (!b.planea) vistos.add(b.especie), assert.equal(b.y, 7);
  }
  assert.ok(vistos.has("carancho") && vistos.has("tero"));
});
test("en la estepa y en la Puna no hay cotorras; en la pampa, sí", async () => {
  const { BIOMAS } = await import("../vegetacion/biomes.js"),
    ids = new Set(Object.values(BIOMAS).map((b) => b.id)),
    ver = (id) => {
      const P = new Pajaros({ random: azar(5) }), hay = new Set();
      for (let i = 0; i < 400; i++) {
        P.reset();
        P.bandada({ tile: () => ({ biome: { id } }), height: () => 7 }, { near: () => new Set([{ ...e, rural: true }]) }, { x: 0, z: 0, h: 0, vx: 0, vz: 0 }, 0);
        for (const b of P.lista) hay.add(b.especie);
      }
      return hay;
    };
  assert.ok(ver("pampa").has("cotorra"));
  for (const id of ["estepa", "puna", "altosAndes", "bosque"]) {
    assert.ok(ids.has(id), "no hay bioma " + id);
    const h = ver(id);
    assert.ok(!h.has("cotorra") && h.has("carancho") && h.has("tero") && h.has("tordo"), id + ": " + [...h]);
  }
});
