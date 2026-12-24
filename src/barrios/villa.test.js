import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nivelDe, zonesFrom, villaHouses, splitLots, lotFloors, finishes, inRing, Popular } from "./villa.js";

// Tesela z14 que contiene un punto (lat, lon), y su posición fraccionaria.
const tileOf = (lat, lon) => {
  const n = 2 ** 14;
  const fi = ((lon + 180) / 360) * n,
    fj = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  return [Math.floor(fi), Math.floor(fj), fi, fj];
};

test("un punto dentro de un barrio del RENABAP da barrio popular (Villa del Parque, Luján)", () => {
  // Foto de Panoramax adentro del barrio 605 (Villa del Parque, asentamiento de la década de 1960).
  const [i, j, fi, fj] = tileOf(-34.5666622, -59.0791531);
  const data = JSON.parse(readFileSync(`public/villa/${i >> 3}-${j >> 3}.json`, "utf8"));
  // Metros aproximados desde la esquina de la tesela (alcanza para la prueba).
  const at = (a, b) => [(a - i) * 2000, (b - j) * 2000];
  const popular = zonesFrom(data, i, j, at);
  assert.ok(popular, "la tesela tiene barrios populares");
  const zone = popular.at(...at(fi, fj));
  assert.ok(zone, "el punto cae en un barrio");
  assert.equal(zone.id, 605);
  assert.equal(zone.kind, "asentamiento");
  assert.equal(zone.decade, 1960);
  // Afuera, a ~1,5 km (centro de Luján): nada.
  const [, , gi, gj] = tileOf(-34.5703, -59.1050);
  assert.equal(popular.at(...at(gi, gj))?.id === 605, false);
});

test("una mancha de GBA en una villa se parte en lotes con pisos, siempre igual", () => {
  const ring = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  assert.ok(inRing(ring, 50, 50) && !inRing(ring, 150, 50));
  const popular = new Popular([{ id: 1, kind: "villa", decade: 1970, density: 280, ring }]);
  const block = () => ({
    vertices: [
      [20, 20],
      [50, 20],
      [50, 38],
      [20, 38],
    ],
    x: 35,
    z: 29,
    h: 6.5,
    area: 540,
  });
  const outside = { vertices: [[120, 0], [130, 0], [130, 8], [120, 8]], x: 125, z: 4, h: 3.4, area: 80 };
  const a = villaHouses([block(), outside], popular),
    b = villaHouses([block(), outside], popular);
  assert.deepEqual(a, b, "determinista");
  const lots = a.filter((h) => h.villa);
  assert.ok(lots.length >= 6, `partida en lotes (${lots.length})`);
  assert.ok(a.includes(outside), "lo de afuera no se toca");
  const area = lots.reduce((s, h) => s + h.area, 0);
  assert.ok(Math.abs(area - 540) < 1, "los lotes cubren la planta");
  const floors = new Set(lots.map((h) => h.floors));
  assert.ok(floors.size >= 2, "alturas distintas entre lotes vecinos");
  for (const h of lots) assert.ok(h.floors >= 1 && h.floors <= 5 && h.h > 2.5);
});

test("los pisos y las terminaciones siguen al tipo de barrio", () => {
  const villa = { kind: "villa", decade: 1970, density: 280 },
    nuevo = { kind: "asentamiento", decade: 2010, density: 30 };
  const mean = (zone) => {
    let s = 0;
    for (let k = 0; k < 2000; k++) s += lotFloors(zone, 1, k * 7919 + 13);
    return s / 2000;
  };
  assert.ok(mean(villa) > 2, `villa vieja y densa: ${mean(villa)}`);
  assert.ok(mean(nuevo) < 1.4, `asentamiento nuevo: ${mean(nuevo)}`);
  // Los pisos de arriba son casi siempre ladrillo a la vista.
  let brick = 0,
    total = 0;
  for (let k = 0; k < 2000; k++) {
    const f = finishes(villa, 3, k * 104729 + 5);
    assert.equal(f.length, 3);
    for (const e of f.slice(1)) (brick += e === 0), total++;
  }
  assert.ok(brick / total > 0.5, `pisos altos de ladrillo: ${brick / total}`);
  // Una planta chica no se parte.
  const small = { vertices: [[0, 0], [6, 0], [6, 8], [0, 8]], x: 3, z: 4 };
  assert.equal(splitLots(small, 5.5, 9, 1).length, 1);
});

test("casas humildes: siguen al censo y no tocan los barrios de clase media", () => {
  const casas = Array.from({ length: 900 }, (_, k) => { const x = (k % 30) * 14, z = Math.floor(k / 30) * 16; return { x, z, h: 3.4, area: 63, vertices: [[x - 3.5, z - 4.5], [x + 3.5, z - 4.5], [x + 3.5, z + 4.5], [x - 3.5, z + 4.5]] }; });
  const parte = (n) => villaHouses(casas, null, () => n).filter((h) => h.villa).length / 900;
  assert.equal(parte(0), 0);
  assert.ok(Math.abs(parte(1) - 0.6) < 0.08, "todo humilde: " + parte(1));
  assert.ok(Math.abs(parte(0.5) - 0.3) < 0.07, "a medias: " + parte(0.5));
  assert.equal(villaHouses(casas, null, null), casas);
  const g = "0".repeat(64) + "9".repeat(64);
  const f = nivelDe(g.repeat(128), 80, 160);
  assert.ok(f(81, 164) < 0.01 && f(87, 164) > 0.99);
});
