import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { biome, parseGrid, setBiomeGrid, gridAngle, worldCoverItem, pick, CULTIVO, rasterRings, roadsideFirst, BIOMAS } from "./biomes.js";

// Sin la grilla (public/biomas/ecorregiones.bin todavía no armada) vale la aproximación por
// latitud y longitud; con la grilla, las ecorregiones de RESOLVE 2017.
const grilla = "public/biomas/ecorregiones.bin";
if (existsSync(grilla)) setBiomeGrid(parseGrid(readFileSync(grilla)));

test("biomas de lugares conocidos", () => {
  assert.equal(biome(-27.05, -55.25).id, "selva"); // RN 12, Misiones
  assert.equal(biome(-44.0, -65.36).id, "estepa"); // RN 3, Chubut
  assert.equal(biome(-41.35, -71.5).id, "bosque"); // RN 40, Bariloche–El Bolsón
  assert.equal(biome(-33.86, -60.45).id, "pampa"); // Pergamino
  assert.equal(biome(-23.63, -65.9, 3450).id, "puna"); // Salinas Grandes
  assert.ok(biome(-25.95, -65.94, 1700).oasis); // valle de Cafayate
  assert.ok(biome(-33.0, -68.88, 950).oasis); // viñedos de Luján de Cuyo
  if (!existsSync(grilla)) return;
  assert.equal(biome(-33.85, -58.95).id, "delta"); // RN 12 en las islas
  assert.equal(biome(-26.5, -61.15).id, "chaco"); // RN 16
  assert.ok(biome(-37.13, -56.88).costa); // Pinamar
  assert.equal(biome(-31.725, -64.992, 927).id, "serrano"); // Mina Clavero: monte (foto de 2023)
  assert.equal(biome(-31.5713, -64.7107, 1643).id, "pastizal"); // puentes colgantes de Copina: ni un árbol (foto de 2010)
  assert.equal(biome(-31.611, -64.824, 2230).id, "pastizal"); // Pampa de Achala
  assert.equal(biome(-36.9, -64.4).id, "espinal"); // caldenal
});

test("rumbo de la cuadrícula de caminos, ítem de WorldCover y sorteo", () => {
  assert.ok(Math.abs(gridAngle([[0, 0, 100, 0], [0, 0, 0, 80]])) < 1e-9);
  assert.equal(worldCoverItem(-34.2, -60.5), "ESA_WorldCover_10m_2021_v200_S36W063");
  assert.equal(pick([["a", 1], ["b", 3]], 0.1), "a");
  assert.equal(pick([["a", 1], ["b", 3]], 0.9), "b");
});

test("plantaciones: los anillos de OSM se pasan a la grilla (con huecos)", () => {
  const G = 10,
    mask = new Uint16Array(G * G);
  const outer = [[0, 0], [10, 0], [10, 10], [0, 10]],
    hole = [[4, 4], [6, 4], [6, 6], [4, 6]];
  rasterRings([outer, hole], mask, 3, 0, 0, 1, G);
  assert.equal(mask[0], 3);
  assert.equal(mask[5 * G + 5], 0);
  assert.equal(mask.filter((v) => v === 3).length, 96);
});

test("pasto de los parches de OSM: amarillento en el Litoral, pajizo en la sierra", () => {
  // world.js tiñe el pasto con textura por bioma.pasto / 0x81965a: más rojo que el verde base es más seco.
  const lin = (h) => ((((h >> 16) & 255) / 255 + 0.055) / 1.055) ** 2.4 / ((((h >> 8) & 255) / 255 + 0.055) / 1.055) ** 2.4;
  const base = lin(0x81965a);
  for (const [lat, lon, h] of [[-31.564, -64.7, 1500], [-28.14, -56.07]]) {
    const b = biome(lat, lon, h);
    if (b.pasto === undefined) continue; // sin la grilla de ecorregiones
    assert.ok(lin(b.pasto) > base * 1.15, b.id);
  }
});

test("tope de plantaciones y viñedos: primero lo que se ve desde la ruta, después los caminos", () => {
  // píxel: 0 al lado de un camino, 1 a 5 de la ruta, 2 lejos de todo, 3 pegado a la ruta, 4 a 2 de un camino.
  const main = [1e9, 5, 1e9, 0, 30],
    road = [0, 5, 7, 0, 2];
  assert.deepEqual([0, 1, 2, 3, 4].sort(roadsideFirst(main, road)), [3, 1, 0, 4, 2]);
});

test("calle de tierra urbana: tosca clara en la pampa, la tierra roja de Misiones queda", () => {
  const pampa = Object.values(BIOMAS).find((b) => b.id === "pampa");
  const luz = (h) => ((h >> 16) + ((h >> 8) & 255) + (h & 255)) / 3;
  assert.ok(pampa.calle && luz(pampa.calle) > luz(pampa.tierra) + 20, "la tosca es más clara que la tierra negra");
  const sat = (h) => Math.max(h >> 16, (h >> 8) & 255, h & 255) - Math.min(h >> 16, (h >> 8) & 255, h & 255);
  assert.ok(sat(pampa.calle) < 40, "beige grisáceo, no marrón rojizo");
  for (const b of Object.values(BIOMAS)) if (b.id !== "pampa") assert.equal(b.calle, undefined, b.id);
});
test("Altos Andes sólo arriba: en los valles de Mendoza es estepa o monte", { skip: !existsSync(grilla) }, () => {
  assert.equal(biome(-35.2222, -69.66635, 1585).id, "estepa"); // RN 40, Malargüe
  assert.equal(biome(-32.82, -69.92, 2720).id, "altosAndes"); // Puente del Inca
  assert.equal(biome(-35.15, -70.08, 2240).id, "altosAndes"); // Las Leñas
});
