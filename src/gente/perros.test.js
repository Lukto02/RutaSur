import test from "node:test";
import assert from "node:assert/strict";
import { Perros, deBarrio } from "./perros.js";
import { contact } from "../fisica/collide.js";

const azar = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const calle = (z) => ({ ax: -100, az: z, ux: 1, uz: 0, len: 200, w: 8, rank: 1, speed: 11, seg: {} });
const mundo = { obstacles: () => [] };
const escena = (semilla, opciones = {}) => {
  const calles = [calle(0), calle(60), calle(-60)],
    perros = new Perros({ random: azar(semilla) });
  return { perros, ctx: { world: mundo, graph: { near: () => new Set(calles) }, p: { x: 0, z: 30, h: 0, vx: 0, vz: 0, lift: 0 }, cars: [], piso: () => 0.15, ...opciones } };
};
const auto = (x, z, v) => ({ x, z, h: v > 0 ? Math.PI / 2 : -Math.PI / 2, vx: v, vz: 0, lift: 0 });

test("viven en el barrio: hasta cuatro, separados, en la vereda o contra el cordón", () => {
  const { perros, ctx } = escena(7);
  for (let t = 0; t < 40; t += 0.05) perros.tick(0.05, ctx);
  assert.ok(perros.lista.length >= 2 && perros.lista.length <= 4, `${perros.lista.length}`);
  for (const q of perros.lista) assert.ok(Math.abs(q.off) > 3 && Math.abs(q.off) < 6.6, `a ${q.off} del eje`);
  assert.ok(!deBarrio({ ...calle(0), rural: true }) && !deBarrio({ ...calle(0), rank: 4 }) && deBarrio(calle(0)));
});

test("caminan, se paran y se echan, sin saltos", () => {
  const { perros, ctx } = escena(11),
    vistos = new Set();
  let antes = new Map();
  for (let t = 0; t < 240; t += 1 / 30) {
    perros.tick(1 / 30, ctx);
    for (const q of perros.lista) {
      vistos.add(q.que);
      const a = antes.get(q.id);
      if (a) {
        assert.ok(Math.hypot(q.x - a[0], q.z - a[1]) < 0.12, "saltó");
        assert.ok(Math.abs(q.echado - a[2]) < 0.06, "se echó de golpe");
      }
      if (q.echado > 0.5) assert.ok(q.v < 0.3, "camina echado");
    }
    antes = new Map(perros.lista.map((q) => [q.id, [q.x, q.z, q.echado]]));
  }
  for (const s of ["echado", "camina", "huele"]) assert.ok(vistos.has(s), s);
});

test("siempre se salvan: el que duerme en la calle se levanta y se corre", () => {
  let corridas = 0,
    empujones = 0;
  for (let semilla = 1; semilla <= 60; semilla++) {
    const { perros, ctx } = escena(semilla * 131);
    ctx.p = { x: 0, z: 500, h: 0, vx: 0, vz: 0, lift: 0 };
    const e = calle(0),
      v = 6 + (semilla % 6) * 5,
      lado = semilla % 2 ? 1 : -1;
    // Uno echado contra el cordón y el auto que viene justo por ahí.
    perros.mundo = mundo;
    perros.miraEn = 1e9;
    perros.lista.push({ id: 1, e, x: 0, z: lado * 3.4, y: 0, off: lado * 3.4, lado, h: semilla, v: 0, vx: 0, vz: 0, half: 0.42, wid: 0.15, lift: 0, que: "echado", hasta: 1e9, echado: 1, talla: 1, fase: 0, trote: 0, cabeza: 1, cola: 0, colaT: 0, susto: 0, carril: 1, sentido: 1 });
    const c = auto(-v * 4, lado * (2 + (semilla % 3) * 0.6), v);
    ctx.cars = [c];
    const q = perros.lista[0];
    for (let t = 0; t < 6; t += 1 / 60) {
      c.x += c.vx / 60;
      perros.tick(1 / 60, ctx);
      const s = Math.sin(q.h) * 0.42,
        k = -Math.cos(q.h) * 0.42;
      assert.ok(!contact(c, [q.x - s, q.z - k, q.x + s, q.z + k, 0.2], { A: 2.2, W: 0.9, rr: 0.3 }), `lo tocó (semilla ${semilla})`);
    }
    if (Math.abs(q.off) > 4.5) corridas++;
    empujones += perros.cuenta.corridos > 0 ? 1 : 0;
  }
  assert.ok(corridas >= 55, `${corridas} se corrieron solos`);
  assert.ok(empujones <= 6, `${empujones} corridos de golpe`);
});

test("el que está en la calle figura entre los estorbos del tránsito", () => {
  const { perros, ctx } = escena(3);
  perros.mundo = mundo;
  perros.miraEn = 1e9;
  const e = calle(0);
  perros.lista.push({ id: 1, e, x: 0, z: 3.4, off: 3.4, lado: 1, h: 1, v: 0, vx: 0, vz: 0, half: 0.42, wid: 0.15, lift: 0, que: "echado", hasta: 1e9, echado: 1, talla: 1, fase: 0, trote: 0, cabeza: 1, cola: 0, colaT: 0, susto: 0, carril: 1, sentido: 1 });
  perros.tick(0.05, ctx);
  assert.equal(perros.estorbos.length, 1);
});

test("de paseo: va cerca de quien lo lleva, y si ése sale corriendo se suelta", () => {
  const { perros, ctx } = escena(5),
    e = calle(0),
    a = { x: -60, z: 5.9, h: Math.PI / 2, v: 1.1, e: "camina", pose: 0, lado: { e, s: 1 }, ropa: { quien: "adulto" } };
  ctx.gente = { list: [a] };
  ctx.p.z = 60;
  for (let t = 0; t < 60; t += 1 / 30) {
    if (!perros.lista.some((q) => q.duenio)) {
      perros.tick(1 / 30, ctx);
      continue;
    }
    a.x += 1.1 / 30;
    perros.tick(1 / 30, ctx);
    const q = perros.lista.find((q) => q.duenio);
    assert.ok(q && Math.hypot(q.x - a.x, q.z - a.z) < 2, "se le fue");
    assert.equal(a.pose, 15);
  }
  const q = perros.lista.find((q) => q.duenio);
  assert.ok(q, "nadie salió con el perro");
  a.e = "huye";
  perros.tick(1 / 30, ctx);
  assert.ok(!q.duenio && !a.perro && perros.lista.includes(q));
});
