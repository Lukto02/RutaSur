import { test } from "node:test";
import assert from "node:assert/strict";
import { esquinas, flechas, carriles, deOsm, figura, red, SENDA } from "./pintura-calle.js";

const calle = (x, z, u, v, w, kind, extra) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], extra);
// Avenida de doble mano de 14 m (este-oeste) y calle de 8 m de mano única hacia el norte (z baja).
const cruz = () => [
  calle(-100, 0, 0, 0, 14, "secondary"),
  calle(0, 0, 100, 0, 14, "secondary"),
  calle(0, 100, 0, 0, 8, "minor", { oneway: 1 }),
  calle(0, 0, 0, -100, 8, "minor", { oneway: 1 }),
];
const carrilesDe = (r) => (r[4] > 12 ? 4 : 2);

test("un semáforo sin sendas en OSM lleva las cuatro, fuera de la calzada que cruza", () => {
  const { sendas, detenciones } = esquinas({ roads: cruz(), signals: [[0, 8]], crossings: [] });
  assert.equal(sendas.length, 4);
  for (const [x, z] of sendas) assert.ok(Math.abs(x) > 4 + SENDA || Math.abs(z) > 7 + SENDA, `${x},${z}`);
  // Llegan tres: la avenida por los dos lados y la calle por el sur.
  assert.equal(detenciones.length, 3);
});
test("la línea de detención va antes de la senda y sólo en la mano que llega", () => {
  const { sendas, detenciones } = esquinas({ roads: cruz(), signals: [[0, 0]], crossings: [] });
  const q = detenciones.find((d) => d.x < 0 && d.z === 0); // viene del oeste, hacia +x
  assert.equal(q.ux, 1);
  assert.ok(q.x < sendas.find(([x]) => x < 0)[0] - SENDA);
  assert.ok(q.o0 > 0 && q.o1 < 7); // la mitad derecha
  const s = detenciones.find((d) => d.z > 0);
  assert.ok(s.o0 < -3 && s.o1 > 3); // mano única: entera
});
test("la senda de OSM manda y no se repite; sin semáforo no se pinta", () => {
  const { sendas, detenciones } = esquinas({ roads: cruz(), signals: [[0, 0]], crossings: [[-9, 0]] });
  assert.equal(sendas.length, 3);
  assert.ok(Math.abs(detenciones.find((d) => d.x < 0).x + 9 + SENDA + 1.2) < 0.01);
  assert.deepEqual(esquinas({ roads: cruz(), signals: [], crossings: [] }), { sendas: [], detenciones: [] });
  assert.equal(esquinas({ roads: cruz(), signals: [], crossings: [], pintan: () => true }).detenciones.length, 0);
});
test("en el paso corto entre las dos manos de una avenida no va senda", () => {
  const roads = [
    calle(-100, 0, 0, 0, 10, "primary", { oneway: 1 }), calle(0, 0, 100, 0, 10, "primary", { oneway: 1 }),
    calle(100, -18, 0, -18, 10, "primary", { oneway: 1 }), calle(0, -18, -100, -18, 10, "primary", { oneway: 1 }),
    calle(0, 100, 0, 0, 8, "minor"), calle(0, 0, 0, -18, 8, "minor"), calle(0, -18, 0, -100, 8, "minor"),
  ];
  const { sendas } = esquinas({ roads, signals: [[0, 0], [0, -18]], crossings: [] });
  assert.equal(sendas.length, 6);
  assert.ok(!sendas.some(([, z]) => z < -1 && z > -17));
});
test("la calle partida en tramos cortos se sigue hasta donde va la senda", () => {
  const roads = cruz();
  roads.splice(0, 1, calle(-100, 0, -5, 0, 14, "secondary"), calle(-5, 0, 0, 0, 14, "secondary"));
  assert.equal(esquinas({ roads, signals: [[0, 0]], crossings: [] }).sendas.length, 4);
});
test("flechas: por dónde se puede seguir, y las de OSM mandan", () => {
  const lleva = () => true,
    f = flechas({ roads: cruz(), carrilesDe, lleva });
  // Desde el oeste, doble mano con cuatro carriles: dos por mano; la izquierda (al norte) no se dobla desde la avenida.
  const oeste = f.filter((q) => q.x < 0 && q.ux === 1);
  assert.deepEqual([...new Set(oeste.map((q) => q.tipos.join()))], ["derecho"]);
  assert.ok(oeste.every((q) => q.z > 0));
  // Desde el este se puede doblar a la derecha (al norte), en el carril de afuera.
  const este = f.filter((q) => q.ux === -1);
  assert.ok(este.some((q) => q.tipos.join() === "derecho,derecha" && q.z < -3));
  const osm = flechas({ roads: cruz(), carrilesDe, lleva: () => false, giros: [{ que: "left|through;right", p: [[-12, 0], [0, 0]] }] });
  assert.deepEqual([...new Set(osm.map((q) => q.tipos.join()))], ["izquierda", "derecho,derecha"]);
});
test("carriles y turn:lanes", () => {
  assert.deepEqual(deOsm("left;through||slight_right|none"), [["izquierda", "derecho"], [], ["abre-derecha"], []]);
  assert.deepEqual(carriles(3, { izquierda: true, derecho: true, derecha: true }), [["derecho", "izquierda"], ["derecho"], ["derecho", "derecha"]]);
  assert.deepEqual(carriles(2, { izquierda: true, derecho: false, derecha: true }), [["izquierda"], ["derecha"]]);
  assert.deepEqual(carriles(1, { izquierda: true, derecho: true, derecha: true }), [[]]);
});
test("la flecha entra en un carril y mide 5 m", () => {
  for (const t of [["derecho"], ["derecha"], ["derecho", "izquierda"], ["izquierda", "derecha"], ["abre-derecha"]])
    for (const T of figura(t)) for (const [a, b] of T) assert.ok(a > -0.2 && a <= 5.01 && Math.abs(b) < 1.45, `${t} ${a} ${b}`);
  assert.ok(red(cruz()).size === 5);
});
