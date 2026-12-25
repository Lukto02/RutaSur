import test from "node:test";
import assert from "node:assert/strict";
import { City } from "./city.js";
import { contact, pair } from "../fisica/collide.js";
import { puertaEn } from "./colectivos.js";

function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
const lejos = { x: 150, z: -150, h: 0, vx: 0, vz: 0 };
// Una avenida de doble mano hacia -z con una parada a los 500 m; el colectivo, a 100 de ella, y los demás donde digan.
function escena(autos = [], solids = [], w = 9) {
  const roads = [road(0, 300, 0, -400, "secondary", w)],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0, busStops: [[w / 2 + 1.5, -200]] }]]), obstacles: (x, z, R) => solids.filter((o) => Math.hypot((o[0] + o[2]) / 2 - x, (o[1] + o[3]) / 2 - z) < R + 5), height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {}; // nadie aparece ni se va
  city.tick(0, world, lejos);
  const e = city.graph.edges.get(roads[0]),
    pone = (t, kind) => Object.assign(city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, t, { x: w / 4, z: 300 - t, fx: 0, fz: -1 }, kind), { v: 10 });
  return { city, world, bus: pone(400, "bus"), autos: autos.map((t) => pone(t, "sedan")) };
}

test("en la parada se arrima al cordón, abre las puertas parado, las cierra y recién ahí sale con el guiño izquierdo", () => {
  const { city, world, bus } = escena();
  let abiertas = 0, soplos = 0, x = 0, salio = null;
  for (let i = 0; i < 30 * 40; i++) {
    city.tick(1 / 30, world, lejos);
    if (bus.puertas > 0.99) abiertas += 1 / 30, (x = Math.max(x, bus.x));
    if (bus.puertas > 0) assert.ok(bus.v < 0.3, "andando con las puertas abiertas a " + bus.v);
    if (bus.aire) soplos++, (bus.aire = 0);
    if (abiertas && !salio && bus.v > 0.5) salio = { puertas: bus.puertas, blink: bus.blink };
  }
  assert.ok(abiertas > 4, "abiertas " + abiertas.toFixed(1) + " s");
  assert.equal(soplos, 2, "un soplido al abrir y uno al cerrar");
  assert.ok(x + bus.wid > 9 / 2 - 0.6 && x + bus.wid < 9 / 2, "a menos de 60 cm del cordón y sin subirse: " + (4.5 - x - bus.wid).toFixed(2));
  assert.deepEqual(salio, { puertas: 0, blink: -1 });
  assert.ok(Math.abs(bus.x - 2.25) < 0.2, "de vuelta en su carril: " + bus.x.toFixed(2));
});

test("con estacionados en la parada no se arrima: para en su carril sin tocarlos", () => {
  const solids = [[3.6, -190, 3.6, -193, 0.9], [3.6, -201, 3.6, -204, 0.9]],
    { city, world, bus } = escena([], solids);
  let abiertas = false;
  for (let i = 0; i < 30 * 40; i++) {
    city.tick(1 / 30, world, lejos);
    abiertas ||= bus.puertas > 0.99;
    for (const o of solids) assert.ok(!((contact(bus, o, bus.shape)?.depth || 0) > 0.05), "toca un estacionado");
  }
  assert.ok(abiertas);
});

test("arranca metiéndose: con una fila atrás no espera a que se vacíe, y no toca a nadie", () => {
  const { city, world, bus, autos } = escena([360, 340, 320, 300, 280, 260, 240, 220, 200, 180]);
  let espera = 0, toques = 0;
  for (let i = 0; i < 30 * 45; i++) {
    city.tick(1 / 30, world, lejos);
    if (bus.mete && !bus.mete.va) espera += 1 / 30;
    for (const c of autos) if (pair(c, bus, c.shape, bus.shape)) toques++;
  }
  assert.equal(toques, 0);
  assert.ok(espera < 6, "esperó " + espera.toFixed(1) + " s");
  assert.ok(autos.filter((c) => c.z > bus.z).length >= 5, "se metió adelante de los que venían");
  assert.ok(autos.some((c) => c.z < bus.z), "alguno lo pasó mientras estaba parado");
});

test("no sale con el auto propio al lado ni llegando rápido; cuando pasó, sí", () => {
  const { city, world, bus } = escena();
  const yo = { x: 0.6, z: 300, h: 0, vx: 0, vz: 0 };
  let k = 0;
  for (; k < 30 * 40 && !(bus.mete && !bus.mete.va); k++) city.tick(1 / 30, world, lejos);
  assert.ok(bus.mete, "está por salir");
  Object.assign(yo, { z: bus.z + 1, vz: -2 }); // a la par, a paso de hombre
  for (let i = 0; i < 60; i++) {
    yo.z += yo.vz / 30;
    city.tick(1 / 30, world, yo);
  }
  assert.ok(!bus.mete.va && bus.v < 0.1, "esperó");
  for (let i = 0; i < 30 * 12; i++) {
    yo.vz = -12;
    yo.z += yo.vz / 30;
    city.tick(1 / 30, world, yo);
  }
  assert.ok(bus.v > 3, "y salió");
});

test("la puerta de adelante cae del lado de la vereda, delante del medio", () => {
  const p = puertaEn({ x: 0, z: 0, h: 0, half: 5.8, wid: 1.25 });
  assert.ok(p.x > 1.25 && p.z < -3);
});

test("con una fila que no se corta no se queda esperando para siempre: al rato sale en cuanto el que viene puede frenar", () => {
  const { city, world, bus } = escena(),
    yo = { x: 0.4, z: 300, h: 0, vx: 0, vz: 0 };
  for (let i = 0; i < 30 * 40 && !bus.mete; i++) city.tick(1 / 30, world, lejos);
  let espera = 0;
  for (; espera < 12 && !bus.mete?.va; espera += 1 / 30) {
    // Uno atrás de otro, cada 32 m a 36 km/h: siempre hay alguno a menos de 30 m.
    Object.assign(yo, { z: bus.z + 22 - ((espera * 10) % 32), vz: -10 });
    city.tick(1 / 30, world, yo);
  }
  assert.ok(espera > 0.8 && espera < 7, "esperó " + espera.toFixed(1) + " s");
});
