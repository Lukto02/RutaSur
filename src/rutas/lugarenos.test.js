import test from "node:test";
import assert from "node:assert/strict";
import { Lugarenos, quienes } from "./lugarenos.js";
import { Gente } from "../gente/gente.js";

const lote = (costado, seed, x = 0, z = 0) => ({ costado, seed, x, z, point: (u, v) => [x + u, z + v] });

test("cada lote con su gente, según la hora", () => {
  const cuantos = (c, h) => Array.from({ length: 200 }, (_, k) => quienes(lote(c, k), h).length).reduce((a, b) => a + b) / 200;
  assert.ok(cuantos("puesto", 12) >= 1 && cuantos("puesto", 3) === 0);
  assert.ok(cuantos("parador", 13) > 3 * cuantos("parador", 17), "a la hora de comer se llena");
  assert.ok(cuantos("altar", 12) < 0.8 && cuantos("aviso", 12) === 0);
  // Siempre los mismos: al alejarse y volver no cambian.
  assert.deepEqual(quienes(lote("parador", 9), 13), quienes(lote("parador", 9), 13.4));
});

test("el auto que se mete en el puesto no toca a nadie, y después vuelven", () => {
  for (let seed = 0; seed < 40; seed++) {
    const s = lote("puesto", seed, 0, 0),
      world = { tiles: new Map([["a", { costados: [s] }]]), height: () => 0 },
      gente = new Gente({ random: () => 0.4 });
    gente.mundo = world;
    Object.assign(gente, { hora: 12, grados: 20, lluvia: 0 });
    const L = new Lugarenos(),
      v = 4 + (seed % 8) * 4,
      h = (seed % 5) * 0.4 + Math.PI / 2,
      me = { x: -3 - Math.sin(h) * 3 * v, z: Math.cos(h) * 3 * v, h, vx: Math.sin(h) * v, vz: -Math.cos(h) * v };
    for (let t = 0; t < 6; t += 1 / 60) {
      (me.x += me.vx / 60), (me.z += me.vz / 60);
      L.tick(1 / 60, { p: me, world, gente, hour: 12 });
      for (const p of L.gente) {
        const dx = p.x - me.x,
          dz = p.z - me.z,
          a = dx * Math.sin(h) - dz * Math.cos(h),
          l = dx * Math.cos(h) + dz * Math.sin(h);
        assert.ok(Math.abs(a) > 2.2 || Math.abs(l) > 0.98, `adentro del auto a ${v} m/s`);
      }
    }
    me.vx = me.vz = 0;
    me.x = me.z = 60;
    for (let t = 0; t < 12; t += 1 / 30) L.tick(1 / 30, { p: me, world, gente, hour: 12 });
    assert.ok(L.gente.length && L.gente.every((p) => Math.hypot(p.x - p.hx, p.z - p.hz) < 0.1 && p.pose === p.suya));
    assert.equal(gente.list.length, 0);
  }
});

test("en la garita de una banquina en subida los pies quedan arriba del suelo", () => {
  let n = 0;
  for (let seed = 0; seed < 40; seed++) {
    const s = lote("parada", seed),
      gente = new Gente({ random: () => 0.4 }),
      height = (x, z) => 0.07 * z - 0.05 * x;
    gente.mundo = { tiles: new Map([["a", { costados: [s] }]]), height };
    Object.assign(gente, { hora: 12, grados: 20, lluvia: 0 });
    const L = new Lugarenos();
    L.tick(1 / 60, { p: { x: 30, z: 0, h: 0, vx: 0, vz: 0 }, world: gente.mundo, gente, hour: 12 });
    for (const p of L.gente) n++, assert.ok(p.y >= height(p.x, p.z) + 0.03 && p.y < height(p.x, p.z) + 0.5, `${p.y} en ${height(p.x, p.z)}`);
  }
  assert.ok(n > 10);
});
