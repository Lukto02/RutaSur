import test from "node:test";
import assert from "node:assert/strict";
import { cuantos, libreaDe } from "./taxis.js";
import { City } from "./city.js";
import { DEL_ARRANQUE, MODELS } from "../vehiculos/models.js";
import { MOVILES } from "../policia/moviles.js";
import "../vehiculos/fleet.js";

test("el taxi es del color de cada ciudad", () => {
  for (const [lat, lon] of [[-34.6048, -58.3813], [-32.95, -60.64], [-32.8895, -68.8458], [-38.0055, -57.5426]]) assert.equal(libreaDe(lat, lon).color, null, "negro y amarillo en " + lat);
  assert.equal(libreaDe(-31.419, -64.187).color, 0xf0b400, "amarillo en Córdoba");
  assert.ok(libreaDe(-31.419, -64.187).remis, "y el remís, verde");
  assert.notEqual(libreaDe(-24.7892, -65.4104).color, null, "rojo en Salta");
  assert.equal(libreaDe(-34.9214, -57.9545).color, libreaDe(-41.1335, -71.3103).color, "blanco en La Plata y en Bariloche");
  assert.ok(cuantos(true) > cuantos(false, 1) && cuantos(false, 1) > cuantos(false, 0));
});

test("el que sale a la calle lleva el modelo y el color que le tocan, y el patrullero no es un taxi", () => {
  const vistos = [],
    seg = [0, 0, 200, 0, 9, "secondary", 0, 200, 0, 0],
    city = new City(null, { count: 0 });
  seg.oneway = 0;
  city.manage = () => {};
  city.tick(0, { tiles: new Map([["0,0", { roads: [seg], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 }, { x: 0, z: 0, h: 0, vx: 0, vz: 0 });
  city.view = { add: (c) => (vistos.push(c), null), set() {}, remove() {}, flush() {} };
  const e = city.graph.edges.get(seg),
    sale = (cop) => city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 50, { x: 50, z: 2, fx: 1, fz: 0 }, "sedan", cop);
  city.centro = 1;
  for (const [lat, lon] of [[-31.419, -64.187], [-34.6048, -58.3813]]) {
    vistos.length = 0;
    city.librea = libreaDe(lat, lon);
    for (let i = 0; i < 300; i++) sale();
    const taxis = vistos.filter((c) => c.taxi);
    assert.ok(taxis.length > 25, "taxis: " + taxis.length);
    if (lat < -33) assert.ok(taxis.every((c) => !c.modelo && c.color === 0x16181b));
    else {
      assert.ok(taxis.every((c) => (c.modelo === "remis" ? c.color === 0x2f8f3e : c.modelo === "taxi_liso" && c.color === 0xf0b400)));
      assert.ok(taxis.some((c) => c.modelo === "remis"));
    }
  }
  vistos.length = 0;
  for (let i = 0; i < 60; i++) sale({ movil: "corolla", quien: "provincial" });
  assert.ok(vistos.every((c) => c.cop && !c.taxi && !c.modelo));
});

test("la librea sale del lugar aunque la policía esté apagada, y hasta que baja su modelo no salen taxis", () => {
  const seg = Object.assign([0, 0, 200, 0, 9, "secondary", 0, 200, 0, 0], { oneway: 0 }),
    con = (ll, listo) => {
      const vistos = [],
        city = new City(null, { count: 12, seed: 3 }),
        world = { tiles: new Map([["0,0", { roads: [seg], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0, ll: () => ll };
      city.view = { add: (c) => (vistos.push(c), null), set() {}, remove() {}, flush() {}, listo: () => listo };
      for (let i = 0; i < 4; i++) city.tick(1 / 30, world, { x: 0, z: 0, h: 0, vx: 0, vz: 0 });
      const e = city.graph.edges.get(seg);
      city.centro = 1;
      vistos.length = 0;
      for (let i = 0; i < 200; i++) city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 50, { x: 50, z: 2, fx: 1, fz: 0 }, "sedan");
      return vistos.filter((c) => c.taxi);
    };
  const cba = con([-31.419, -64.187], true);
  assert.ok(cba.length > 15 && cba.every((c) => c.modelo), "Córdoba: " + cba.length);
  assert.equal(con([-31.419, -64.187], false).length, 0);
  assert.ok(con([-34.6048, -58.3813], false).length > 15, "los de Buenos Aires ya están cargados");
});

test("los móviles de la policía se cargan al arrancar", () => {
  for (const m of Object.values(MOVILES)) assert.ok(MODELS[m.modelo] && DEL_ARRANQUE.includes(m.modelo), m.modelo);
});

test("cuando baja el modelo del taxi, parte de los que ya andaban pasan a ser taxis aunque uno esté quieto", () => {
  // En Córdoba, parado en una esquina, en 90 s no pasó ni uno: los del primer reparto habían nacido todos particulares.
  const calles = [];
  for (let k = -3; k <= 3; k++) for (const s of [[-400, k * 100, 400, k * 100], [k * 100, -400, k * 100, 400]]) calles.push(Object.assign([s[0], s[1], s[2], s[3], 9, "secondary", 0, 800, 0, 0], { oneway: 0 }));
  let listo = false,
    antes = 0,
    despues = 0;
  for (const seed of [3, 4, 5]) {
    listo = false;
    const city = new City(null, { count: 40, seed }),
      world = { tiles: new Map([["0,0", { roads: calles, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0, ll: () => [-31.419, -64.187], district: { parts: new Map([[1, 1]]) } },
      me = { x: 2, z: 50, h: 0, vx: 0, vz: 0 };
    city.view = { add: () => null, set() {}, remove() {}, flush() {}, listo: () => listo };
    for (let i = 0; i < 90; i++) city.tick(1 / 30, world, me);
    antes += city.cars.filter((c) => c.taxi).length;
    assert.ok(city.cars.length > 15, "autos: " + city.cars.length);
    listo = true;
    for (let i = 0; i < 300; i++) city.tick(1 / 30, world, me);
    despues += city.cars.filter((c) => c.taxi).length;
  }
  assert.equal(antes, 0);
  assert.ok(despues >= 3, "taxis a los 10 s: " + despues);
});

test("un mundo con `ll` como dato (el banco de survey/transito-real.mjs) no rompe el tránsito", () => {
  const seg = Object.assign([0, 0, 200, 0, 9, "secondary", 0, 200, 0, 0], { oneway: 0 }),
    city = new City(null, { count: 6, seed: 3 }),
    world = { tiles: new Map([["0,0", { roads: [seg], signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0, ll: [-31.419, -64.187] };
  for (let i = 0; i < 10; i++) city.tick(1 / 30, world, { x: 0, z: 0, h: 0, vx: 0, vz: 0 });
  assert.equal(city.librea, null);
});
