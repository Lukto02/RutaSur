import assert from "node:assert/strict";
import test from "node:test";
import { armarMuelle, muellesDe, sueloCon } from "./muelles.js";

// Un lago al norte de z = 0 con el pelo en 640 y el fondo 5 m abajo.
const agua = { orilla: (x, z) => -z, nivel: () => 640 }, height = (x, z) => (z < 0 ? 635 : 640.5 + z * 0.1),
  caja = (a, b, c, d, extra = {}) => ({ vertices: [[a, b], [c, b], [c, d], [a, d]], x: (a + c) / 2, z: (b + d) / 2, osm: true, ...extra });

test("sólo lo de OSM con la planta en el agua va en un muelle", () => {
  const r = muellesDe([caja(0, -40, 20, -30), caja(0, 5, 20, 15), caja(50, -40, 60, -30, { osm: false }), caja(100, -3, 110, 12)], agua);
  assert.equal(r.length, 1);
  assert.equal(r[0].x, 10);
  assert.deepEqual(muellesDe([caja(0, -40, 20, -30)], null), []);
});
test("el piso queda arriba del agua en toda la planta, y afuera el suelo no cambia", () => {
  const m = muellesDe([caja(0, -40, 20, -30)], agua), suelo = sueloCon(height, m);
  for (const [x, z] of [[0, -40], [10, -35], [20.6, -30], [-0.6, -39]]) assert.ok(suelo(x, z) > 640.9);
  assert.equal(suelo(10, -20), 635);
  assert.equal(suelo(10, 20), height(10, 20));
  assert.equal(sueloCon(height, []), height);
});
test("la pasarela llega a la orilla más cercana y la plataforma rodea la planta en los dos sentidos de giro", () => {
  for (const vuelta of [false, true]) {
    const c = caja(0, -40, 20, -30);
    if (vuelta) c.vertices.reverse();
    const [m] = muellesDe([c], agua), P = [];
    assert.ok(m.orilla.largo < 32.5 && m.orilla.z > 0 && m.orilla.z < 4, JSON.stringify(m.orilla));
    armarMuelle((p) => P.push(...p), m, height, true);
    assert.ok(P.every((p) => p.every(Number.isFinite)));
    const lados = [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[2])), Math.max(...P.map((p) => p[2]))];
    assert.ok(lados[0] < -1.4 && lados[1] > 21.4 && lados[2] < -41.4 && lados[3] > 1, lados.join());
    assert.ok(P.length < 2500, `${P.length} puntas`);
  }
});
test("lejos de la orilla queda sola", () => {
  const [m] = muellesDe([caja(0, -400, 20, -390)], agua);
  assert.equal(m.orilla, null);
  armarMuelle(() => {}, m, height, false);
});

test("lo que OSM marca sobre el agua no lleva local ni cartel al azar, aunque sea una calle comercial; con un negocio adentro, sí", async () => {
  const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
  globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
  const { Neighborhood } = await import("./suburb.js");
  const armar = (nivel, extra = {}) => {
    // Diez plantas sobre una avenida con un negocio marcado en la vereda de cada una.
    const casas = Array.from({ length: 10 }, (_, k) => ({ vertices: [[k * 12, 8], [k * 12 + 12, 8], [k * 12 + 12, 30], [k * 12, 30]], h: 6.6, x: k * 12 + 6, z: 19, area: 264, coverage: 0.6, osm: true })),
      n = (muellesDe(casas, nivel), new Neighborhood({ add() {} }, casas, [], () => 0, (x, z, r = 0) => Math.abs(z) < 5 + r && [-500, 0, 500, 0, 10, "secondary"], extra.shops || [], { all: 200, shops: casas.map((h) => ({ x: h.x, z: extra.adentro ? 19 : 6, sure: true })) }));
    n.ll = () => [-31.419, -64.193];
    for (const c of n.cells.values()) n.build(c);
    return casas.filter((h) => h.storefront || h.shop >= 0 || h.carteles?.length).length;
  };
  const lago = { orilla: () => 5, nivel: () => 0 },
    vereda = { shops: [{ x: 6, z: 6, type: "pharmacy" }, { x: 18, z: 6, type: "bakery" }] };
  assert.ok(armar(null) >= 8, "en tierra firme es una cuadra comercial");
  assert.equal(armar(lago), 0);
  assert.equal(armar(lago, vereda), 0, "ni el del punto de al lado");
  assert.ok(armar(lago, { adentro: true }) >= 8, "el restaurante del muelle conserva su cartel");
});
