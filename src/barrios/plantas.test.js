import test from "node:test";
import assert from "node:assert/strict";
import { cornerSpot } from "../calles/streetnames.js";

// suburb.js pinta sus texturas al importarse: un lienzo que acepta todo.
const nada = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nada), apply: () => nada, set: () => true });
globalThis.document ??= { createElement: () => nada, createElementNS: () => nada };
const { clipToRoads, contains, refineHouses, refineSteps, wallsOf } = await import("./suburb.js");
const { poleSpot } = await import("../calles/signals.js");
const { parkedMotos } = await import("../vehiculos/motos.js");
const { stretches } = await import("./barrio.js");

const road = (x, z, u, v, w = 7, kind = "minor") => [x, z, u, v, w, kind];
const house = (x0, z0, x1, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, h: 6, vertices: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
const onRoad = (list, x, z) => list.some((h) => contains(h.vertices, x, z));

test("una planta que cruza la calle con todas las esquinas afuera se corta o se saca", () => {
  const calle = [road(0, -100, 0, 100)];
  // 5 m de un lado y 10,6 del otro (la torre de Bolívar, en Córdoba): en la calle no queda nada.
  assert.equal(onRoad(clipToRoads([house(-5, 0, 10.6, 19)], calle), 0, 10), false);
  // Con casi todo de un lado queda ese pedazo, con la vereda libre: 2,4 m si es una mancha del satélite, 1 si es de OSM.
  const borde = (l) => Math.min(...l[0].vertices.map((p) => p[0]));
  assert.ok(Math.abs(borde(clipToRoads([house(-5, 0, 30, 19)], calle)) - 5.9) < 1e-6);
  assert.ok(Math.abs(borde(clipToRoads([{ ...house(-5, 0, 30, 19), osm: true }], calle)) - 4.5) < 1e-6);
});
test("la vereda no pasa por adentro de una casa, y una casa angosta no se pierde por eso", () => {
  const calle = [road(0, -100, 0, 100)], borde = (l) => Math.min(...l[0].vertices.map((p) => p[0]));
  assert.ok(borde(clipToRoads([house(4.8, 0, 16, 9)], calle)) > 5.89); // estaba a 1,3 m del cordón
  const [corrida] = clipToRoads([house(4.2, 0, 8.2, 14)], calle); // de 4 m de fondo: recortada quedaba en nada, se corre entera
  assert.ok(borde([corrida]) > 5.89 && Math.abs(Math.max(...corrida.vertices.map((p) => p[0])) - borde([corrida]) - 4) < 1e-6);
  assert.ok(Math.abs(borde(clipToRoads([house(3, 0, 7, 9)], calle)) - 4.5) < 1e-6); // habría que correrla 2,9 m: el recorte de siempre
  // Entre dos calles no se corre arriba de la otra.
  const otra = clipToRoads([house(4.2, 0, 8.2, 14)], [...calle, road(14, -100, 14, 100)]);
  assert.ok(otra.every((h) => h.vertices.every((p) => p[0] >= 4.49 && p[0] <= 9.51)), JSON.stringify(otra));
  const lejos = house(6, 0, 20, 10);
  assert.equal(clipToRoads([lejos], calle)[0], lejos);
});
test("un edificio grande con la calle por el medio, lejos de sus esquinas, también", () => {
  assert.equal(onRoad(clipToRoads([house(-60, -60, 90, 60)], [road(0, -200, 0, 200)]), 0, 0), false);
});
test("una planta al costado, o más allá de donde termina la calle, no se toca", () => {
  const lejos = house(6, 0, 20, 10),
    fondo = house(-8, 105, 8, 120);
  assert.deepEqual(clipToRoads([lejos, fondo], [road(0, -100, 0, 100)]), [lejos, fondo]);
});
// Paredes que quedan adentro de la calzada (sobre el eje x = 0, de `hw` de medio ancho), miradas cada 25 cm.
const walls = (list, hw) =>
  list.flatMap((h) => wallsOf(h.vertices, h.pasos)).filter(({ p, q, open }) => {
    if (open) return false;
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) * 4);
    for (let i = 0; i <= n; i++) if (Math.abs(p[0] + ((q[0] - p[0]) * i) / n) < hw) return true;
    return false;
  }).length;
test("una mancha de GBA sobre una calle de servicio cede: queda un lado, los dos o nada", () => {
  const s = [road(0, -100, 0, 100, 5, "service")];
  // Un lado solo (la torre de 185 m² de La Plata) y los dos, si alcanzan para dos edificios.
  const uno = clipToRoads([house(-4, 0, 12, 12)], s);
  assert.equal(uno.length, 1);
  assert.equal(walls(uno, 2.5), 0);
  const dos = clipToRoads([house(-10, 0, 12, 12)], s);
  assert.equal(dos.length, 2);
  assert.equal(walls(dos, 2.5), 0);
  assert.deepEqual(clipToRoads([house(-3, 0, 3, 12)], s), []);
  // La calle termina 3 m adentro: queda lo que sigue, no la mitad.
  const [h] = clipToRoads([house(-10, 0, 10, 20)], [road(0, -50, 0, 3, 5, "service")]);
  assert.equal(Math.min(...h.vertices.map((p) => p[1])), 3.5);
});
test("un galpón o un edificio de OSM queda entero, con el paso abierto en las paredes que cruza la calle", () => {
  const s = [road(0, -100, 0, 15, 5, "service"), road(0, 15, 0, 100, 5, "service")];
  for (const h of [house(-20, 0, 20, 30), { ...house(-8, 0, 9, 12), h: 40, osm: true }]) {
    const out = clipToRoads([h], s);
    assert.equal(out.length, 1);
    assert.deepEqual(out[0].vertices, h.vertices);
    assert.equal(walls(out, 2.5), 0);
    const open = wallsOf(h.vertices, out[0].pasos).filter((w) => w.open);
    assert.equal(open.length, 2);
    for (const { p, q } of open) assert.ok(Math.abs(Math.hypot(q[0] - p[0], q[1] - p[1]) - 5.4) < 0.1);
  }
  // Sin pasos, una pared por lado.
  assert.deepEqual(wallsOf(house(0, 0, 4, 5).vertices).map((w) => w.k), [0, 1, 2, 3]);
});
test("una pared a lo largo de la calle, con las esquinas más allá de las puntas del tramo, también se corta", () => {
  assert.equal(walls(clipToRoads([house(-1, -40, 30, 40)], [road(0, -10, 0, 10)]), 3.5), 0);
});
test("un poste que cae en la tesela vecina lo pone la vecina", () => {
  const calzada = (x) => x < 7;
  assert.deepEqual(poleSpot(4, 0, 1, 0, calzada), [7, 0]);
  assert.equal(poleSpot(4, 0, 1, 0, calzada, (x) => x < 6), null);
  assert.equal(poleSpot(0, 0, 1, 0, () => true), null);
});
test("una moto sin su modelo no queda marcada como dibujada (y entonces no choca)", () => {
  const m = { P: [0, 0, 0], fx: 1, fz: 0, seed: 3 };
  assert.deepEqual(parkedMotos([m]), []);
  assert.ok(!m.drawn);
});
test("una calle de servicio recorta una esquina pero no parte un edificio", () => {
  const roce = house(1.5, 0, 16, 10),
    techo = house(-20, 0, 20, 30),
    s = [road(0, -100, 0, 100, 5, "service")];
  assert.ok(Math.abs(Math.min(...clipToRoads([roce], s)[0].vertices.map((p) => p[0])) - 2.7) < 1e-6);
  assert.deepEqual(clipToRoads([techo], s)[0].vertices, techo.vertices);
});
test("refineHouses de a pasos da lo mismo y suelta el control en cada casa", () => {
  const list = () => Array.from({ length: 40 }, (_, k) => ({ ...house(k * 12, 0, k * 12 + 10, 9 + (k % 7)), h: 3 + (k % 9) })),
    zones = { parks: [], industrial: [], retail: [] };
  let n = 0,
    r;
  const g = refineSteps(list(), zones);
  while (!(r = g.next()).done) n++;
  assert.ok(n >= 80);
  assert.deepEqual(r.value, refineHouses(list(), zones));
});
test("la chapa de la esquina no queda sobre la calzada de al lado", () => {
  const a = { dx: 1, dz: 0, w: 7 },
    b = { dx: 0, dz: 1, w: 7 };
  assert.deepEqual(cornerSpot(0, 0, a, b, null), [4.6, 4.6]);
  const [x] = cornerSpot(0, 0, a, b, (x) => x < 7);
  assert.ok(x >= 7);
  assert.equal(cornerSpot(0, 0, a, b, () => true), null);
});
test("el choque de un cerco se corta donde el cerco no se dibuja (la calle transversal)", () => {
  const r = stretches(0, 28, (t) => t < 9 || t > 18);
  assert.equal(r.length, 2);
  assert.ok(r[0][0] === 0 && Math.abs(r[0][1] - 9) < 1.5 && Math.abs(r[1][0] - 18) < 1.5 && r[1][1] === 28);
  assert.deepEqual(stretches(0, 28, () => false), []);
  assert.deepEqual(stretches(0, 28, () => true), [[0, 28]]);
});
test("la rueda suelta de un modelo (el Ka) va a los cuatro ejes, con la llanta hacia afuera", async () => {
  const T = await import("three");
  const { spreadWheel } = await import("../vehiculos/models.js");
  const tire = new T.CylinderGeometry(0.29, 0.29, 0.18, 12).rotateZ(Math.PI / 2).toNonIndexed(),
    rim = new T.BoxGeometry(0.02, 0.2, 0.2).translate(0.1, 0, 0).toNonIndexed(),
    body = new T.BoxGeometry(1.6, 1.2, 3.6).translate(0, 0.8, 0).toNonIndexed();
  const out = spreadWheel([{ g: tire, m: { name: "fh_tire-material" } }, { g: rim, m: { name: "fh_rim3-material" } }, { g: body, m: { name: "fh_paint" } }], { tire: /^fh_(tire|rim3)/, hub: 0.07, axles: [1.07, -1.23], x: 0.69, y: 0.291 });
  const box = (g) => (g.computeBoundingBox(), g.boundingBox);
  const tires = out.filter((p) => /tire/.test(p.m.name)).map((p) => box(p.g)),
    rims = out.filter((p) => /rim/.test(p.m.name)).map((p) => box(p.g));
  assert.equal(tires.length, 4);
  for (const b of tires) assert.ok(Math.abs(b.min.y) < 0.02 && Math.abs(b.min.x + b.max.x) > 1.2);
  for (const b of rims) assert.ok(Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) > 0.78);
  assert.equal(out.filter((p) => p.m.name === "fh_paint").length, 1);
});
test("delante de un local no va la reja de casa, y en una calle de barrio sí", async () => {
  const { shopLot } = await import("./barrio.js");
  const casa = { x: 0, z: 0, h: 4, poiNear: 0 };
  assert.equal(shopLot([casa], 2, 3), false);
  assert.equal(shopLot([{ ...casa, pois: 1 }], 2, 3), true);
  assert.equal(shopLot([{ ...casa, poiNear: 3 }], 2, 3), true);
  assert.equal(shopLot([{ ...casa, h: 8.4, poiNear: 1 }], 2, 3), true);
  // Un edificio de 3 pisos justo detrás del lote, aunque su centro quede lejos y no haya comercios en los datos.
  assert.equal(shopLot([casa], 2, 3, { ...casa, x: 30, h: 9 }), true);
  assert.equal(shopLot([casa], 2, 3, { ...casa, h: 5 }), false);
  // Manda la casa más cercana, y un local lejos no cuenta.
  assert.equal(shopLot([casa, { ...casa, x: 12, pois: 2 }], 2, 3), false);
  assert.equal(shopLot([{ ...casa, x: 40, pois: 2 }], 2, 3), false);
});
test("las columnas de luz estimadas piden casas cerca: un galpón suelto en la pampa no alcanza", async () => {
  const { poblado } = await import("../calles/furniture.js");
  const pampa = poblado([{ x: 10, z: 0 }]),
    pueblo = poblado([{ x: 10, z: 0 }, { x: -20, z: 15 }, { x: 900, z: 0 }]);
  assert.equal(pampa(0, 0), false);
  assert.equal(pueblo(0, 0), true);
  assert.equal(pueblo(-40, -20), true);
  assert.equal(pueblo(450, 0), false);
});
test("motos: lo teñido adentro de las ruedas pasa a goma o llanta; el tanque sigue del color de la moto", async () => {
  const T = await import("three");
  const { plainWheels } = await import("../vehiculos/motos.js");
  const partes = [
    new T.TorusGeometry(0.27, 0.03, 6, 24).rotateY(Math.PI / 2).translate(0, 0.3, 0.68),
    new T.TorusGeometry(0.27, 0.03, 6, 24).rotateY(Math.PI / 2).translate(0, 0.3, -0.66),
    new T.CylinderGeometry(0.12, 0.12, 0.05, 12).rotateZ(Math.PI / 2).translate(0, 0.3, 0.68),
    new T.BoxGeometry(0.2, 0.2, 0.4).translate(0, 0.9, 0.1),
  ].map((g) => g.toNonIndexed());
  const pos = partes.flatMap((g) => [...g.attributes.position.array]),
    n = pos.length / 3,
    g = new T.BufferGeometry();
  const set = (k, size, v) => g.setAttribute(k, new T.Float32BufferAttribute(new Float32Array(n * size).fill(v), size));
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  set("uv", 2, 0), set("color", 3, 1), set("tint", 1, 1), set("rm", 2, 0.5);
  plainWheels(g, [0.9, 0.9]);
  const tanque = partes[3].attributes.position.count,
    tint = [...g.attributes.tint.array];
  assert.ok(tint.slice(0, n - tanque).every((t) => t === 0));
  assert.ok(tint.slice(n - tanque).every((t) => t === 1));
  assert.ok(g.attributes.color.array[0] < 0.05, "la cubierta, negra");
});
test("estacionados: nadie a menos de 8,4 m de la calle que cruza; el tramo que sigue derecho no cuenta", async () => {
  const { byCorner } = await import("./barrio.js");
  const calle = [0, 0, 100, 0, 7, "minor"],
    sigue = [100, 0, 200, 4, 7, "minor"],
    cruza = [100, -60, 100, 60, 7, "minor"],
    entrada = [50, 0, 50, 40, 4, "service"],
    near = [calle, sigue, cruza, entrada];
  assert.equal(byCorner(near, calle, 91, 2.4, 8.4), true);
  assert.equal(byCorner(near, calle, 87, 2.4, 8.4), false);
  assert.equal(byCorner([calle, sigue, entrada], calle, 98, 2.4, 8.4), false);
  assert.equal(byCorner(near, calle, 50, 2.4, 8.4), false);
});
