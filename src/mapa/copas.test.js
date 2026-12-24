import test from "node:test";
import assert from "node:assert/strict";
import { sinCopas } from "./copas.js";
const caja = (x, z, a, b = a) => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]],
  casa = (x, z, h = 5, mas = {}) => ({ x, z, h, vertices: caja(x, z, 4), ...mas });
test("las copas de una plaza no son casas; lo real queda", () => {
  const plaza = caja(0, 0, 50),
    osm = [{ vertices: caja(20, 20, 5) }],
    copa = casa(0, 0), glorieta = casa(20, 20), torre = casa(-20, -20, 30), marcada = casa(-20, 20, 4, { osm: true }), vecina = casa(80, 0), borde = casa(50, 0);
  assert.deepEqual(sinCopas([copa, glorieta, torre, marcada, vecina, borde], [plaza], osm), [glorieta, torre, marcada, vecina, borde]);
});
test("un parque enorme (nacional) puede tener casas", () => {
  assert.equal(sinCopas([casa(0, 0)], [caja(0, 0, 900)], []).length, 1);
});
test("una copa alta tampoco es un edificio, y un kiosco sin alto en el mapa no mide 17 m", () => {
  const kiosco = casa(10, 10, 17.7, { osm: true, area: 64 }), chico = { ...kiosco, vertices: caja(10, 10, 3) }, etiquetado = { ...chico, h: 17.7, tagged: true };
  const r = sinCopas([casa(0, 0, 14), chico, etiquetado], [caja(0, 0, 50)], []);
  assert.deepEqual(r.map((h) => h.h), [3.4, 17.7]);
});
test("un parque de ciudad de 30 ha se limpia; si adentro hay un barrio, no se toca", () => {
  const parque = [caja(0, 0, 280)], barrio = [];
  for (let x = -250; x < 250; x += 20) for (let z = -250; z < 250; z += 20) barrio.push(casa(x, z));
  assert.equal(sinCopas([casa(0, 0), casa(100, 0)], parque, []).length, 0);
  assert.equal(sinCopas(barrio, parque, []).length, barrio.length);
});
