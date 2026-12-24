import test from "node:test";
import assert from "node:assert/strict";
import { applyLanes, applyPaving, PAVING } from "./osm-details.js";

const seg = (x, z, u, v, kind = "minor") => [x, z, u, v, 8, kind];

test("adoquín de OSM: la calle de encima sí, la transversal corta de la esquina no", () => {
  // Calle de adoquín de OSM de oeste a este, con un quiebre, corrida 1,5 m del eje del juego.
  const ways = [{ paving: PAVING.sett, points: [[0, 1.5], [60, 1.5], [120, 2]] }];
  const roads = [
    seg(0, 0, 50, 0), // encima
    seg(50, 0, 110, 0), // encima, cruza el quiebre de OSM
    seg(60, -3, 60, 3), // transversal de 6 m, toda a menos de 4 m
    seg(0, 20, 100, 20), // paralela a 20 m
  ];
  roads[3].dirt = false;
  assert.equal(applyPaving(roads, ways), 2);
  assert.deepEqual(
    roads.map((r) => r.paving || 0),
    [PAVING.sett, PAVING.sett, 0, 0],
  );
});

test("sin calles etiquetadas no marca nada", () => {
  const roads = [seg(0, 0, 50, 0)];
  assert.equal(applyPaving(roads, []), 0);
  assert.equal(roads[0].paving, undefined);
});

test("un tramo que sigue de largo donde OSM corta la calle toma los carriles de los dos pedazos", () => {
  // Av. Nuestra Señora de Luján: OSM la corta en (20, -131) y el mapa base sigue hasta (-1, -70).
  const avenida = [
      { lanes: 4, points: [[64, -257], [20, -131]] },
      { lanes: 4, points: [[20, -131], [-13, -37]] },
    ],
    transversal = { lanes: 2, points: [[-60, -90], [60, -50]] };
  const r = [64, -257, -1, -70];
  assert.equal(applyLanes([r], [transversal, ...avenida]), 1);
  assert.equal(r.lanes, 4);
  // Si la calle etiquetada termina antes de la punta, sigue sin dato.
  const corto = [64, -257, -1, -70];
  assert.equal(applyLanes([corto], [transversal, avenida[0]]), 0);
});
