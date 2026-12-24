import test from "node:test";
import assert from "node:assert/strict";
import { Graph } from "../transito/city.js";
import { camino, maniobras } from "../transito/camino.js";
import { Gps } from "./gps.js";
const calle = (x, z, u, v, o = {}) => Object.assign([x, z, u, v, o.w ?? 8, o.clase ?? "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...o });
const red = (roads) => {
  const g = new Graph();
  g.build([{ roads, mx: 0, mz: 0 }]);
  return g;
};
const ESTE = Math.PI / 2;
const dichos = (roads, ...a) => maniobras(camino(red(roads), ...a).tramos);

test("dobla en una avenida con cantero: una sola indicación, con el nombre de la calle y el carril", () => {
  const A = { oneway: 1, clase: "primary", w: 10.5, laneCount: 3, name: "Av. Mitre" },
    m = dichos([calle(0, 0, 200, 0, A), calle(200, 0, 400, 0, A), calle(400, -14, 200, -14, A), calle(200, -14, 0, -14, A), calle(200, 0, 200, -14), calle(200, -14, 200, -150, { name: "Belgrano" }), calle(200, 0, 200, 150, { name: "Belgrano" })], 20, 0, ESTE, 200, -140);
  assert.equal(m.length, 1);
  assert.equal(m[0].texto, "Doblá a la izquierda en Belgrano");
  assert.deepEqual([m[0].tipo, m[0].side, m[0].angulo, m[0].carril.total, m[0].carril.usar[0]], ["doblar", "izquierda", -90, 3, 0]);
});
test("una curva sin otra salida no se anuncia, ni la misma calle que dobla con una transversal", () => {
  assert.deepEqual(dichos([calle(0, 0, 100, 0), calle(100, 0, 100, 100), calle(100, 100, 200, 100)], 10, 0, ESTE, 190, 100), []);
  const R = { name: "Ruta 5" };
  assert.deepEqual(dichos([calle(0, 0, 100, 0, R), calle(100, 0, 180, 80, R), calle(100, 0, 100, -80, { name: "Otra" })], 10, 0, ESTE, 175, 75), []);
});
test("salida de autopista con su número y su destino, y mantenerse en la bifurcación de la rama", () => {
  const M = { oneway: 1, clase: "motorway", w: 11, name: "Panamericana" },
    R = { oneway: 1, clase: "motorway", ramp: true, w: 5 },
    roads = [calle(0, 0, 300, 0, M), calle(300, 0, 900, 0, M), calle(300, 0, 500, 40, R), calle(500, 40, 700, 60, R), calle(500, 40, 700, 110, R)],
    g = red(roads),
    rama = [...g.edges.values()].find((e) => e.seg === roads[2]);
  rama.cartel = { numero: "42", destino: "Pilar" };
  const m = maniobras(camino(g, 20, 0, ESTE, 690, 107).tramos);
  assert.deepEqual(m.map((q) => q.texto), ["Tomá la salida 42 a Pilar por la derecha", "Mantenete a la derecha"]);
  assert.deepEqual(maniobras(camino(g, 20, 0, ESTE, 880, 0).tramos), [], "seguir por la autopista no se anuncia");
});
test("rotonda: número de salida", () => {
  const P = Array.from({ length: 16 }, (_, k) => [200 + 25 * Math.cos((k * Math.PI) / 8), -25 * Math.sin((k * Math.PI) / 8)]),
    O = { oneway: 1, ring: {}, clase: "secondary" },
    // Se gira al revés del reloj visto de arriba con el norte en -z: la derecha del que entra.
    roads = P.map((p, k) => calle(...p, ...P[(k + 1) % 16], O));
  roads.push(calle(0, 0, ...P[8], { name: "Oeste" }), calle(...P[12], 200, 200, { name: "Sur" }), calle(...P[0], 400, 0, { name: "Este" }), calle(...P[4], 200, -200, { name: "Norte" }));
  for (const [x, z, n, nombre] of [[200, 190, 1, "Sur"], [390, 0, 2, "Este"], [200, -190, 3, "Norte"]]) {
    const m = dichos(roads, 20, 0, ESTE, x, z);
    assert.equal(m.length, 1, nombre);
    assert.deepEqual([m[0].tipo, m[0].salida, m[0].texto], ["rotonda", n, `En la rotonda, tomá la ${n}ª salida a ${nombre}`]);
  }
});
test("la vuelta en U se dice sólo cuando se pega", () => {
  // Una calle sin salida, yendo hacia el fondo: el camino arranca para atrás.
  const g = red([calle(0, 0, 200, 0, { name: "Fondo" }), calle(0, 0, 0, 100, { name: "Sur" })]),
    gps = new Gps();
  gps.set(0, 0, "x");
  gps.tick(0, g, 150, 0, 0, 90, ESTE);
  assert.deepEqual([gps.info.turn.texto, gps.info.turn.d], ["Pegá la vuelta", 0]);
  gps.tick(1000, g, 140, 0, 0, 90, -ESTE);
  assert.equal(gps.info.turn, null, "una curva sola: no hay nada que decir");
  const [e] = g.edges.values();
  assert.equal(maniobras([{ e, dir: 1 }, { e, dir: -1 }])[0].tipo, "vuelta");
});
test("yendo por el camino la indicación no salta: la distancia baja pareja y cambia una vez por esquina", () => {
  const roads = [];
  for (let i = 0; i <= 5; i++) for (let j = 0; j < 5; j++) roads.push(calle(i * 100, j * 100, i * 100, (j + 1) * 100, { name: "Norte " + i, oneway: i % 2 ? 1 : -1 }), calle(j * 100, i * 100, (j + 1) * 100, i * 100, { name: "Este " + i, oneway: i % 2 ? 1 : -1 }));
  const g = red(roads),
    gps = new Gps();
  gps.set(0, 0, "x");
  let [x, z, h] = [10, 100, ESTE],
    now = 0,
    antes = null,
    cambios = 0,
    caminos = new Set(),
    llego = false;
  for (let k = 0; k < 4000 && !llego; k++) {
    llego = gps.tick((now += 100), g, x, z, 440, 400, h) === "llegaste";
    if (llego) break;
    caminos.add(gps.path);
    const t = gps.info.turn;
    if (antes && t && t.texto === antes.texto) assert.ok(t.d <= antes.d + 1.5, `${t.texto}: ${antes.d} → ${t.d}`);
    if (t?.texto !== antes?.texto) cambios++;
    antes = t;
    // Persigue la línea 6 m adelante, a 10 m/s.
    let [a, b] = [gps.path[gps.next - 1], gps.path[gps.next]];
    if (Math.hypot(b[0] - x, b[1] - z) < 6 && gps.path[gps.next + 1]) b = gps.path[gps.next + 1];
    h = Math.atan2(b[0] - x, -(b[1] - z));
    x += Math.sin(h);
    z -= Math.cos(h);
  }
  assert.ok(llego);
  assert.equal(caminos.size, 1, "un solo camino");
  assert.ok(cambios <= 6, cambios + " cambios");
});
test("al pasarse de la esquina recalcula, y el auto que se corre un poco en el cruce no", () => {
  const roads = [];
  for (let i = 0; i <= 3; i++) for (let j = 0; j < 3; j++) roads.push(calle(i * 100, j * 100, i * 100, (j + 1) * 100), calle(j * 100, i * 100, (j + 1) * 100, i * 100));
  const g = red(roads),
    gps = new Gps();
  gps.set(0, 0, "x");
  gps.tick(0, g, 20, 102, 100, 280, ESTE);
  const p = gps.path;
  gps.tick(1000, g, 100, 104, 100, 280, ESTE + 0.2);
  assert.equal(gps.path, p);
  gps.tick(2000, g, 150, 102, 100, 280, ESTE);
  gps.tick(3000, g, 160, 102, 100, 280, ESTE);
  assert.notEqual(gps.path, p);
  assert.ok(gps.info.turn && gps.info.left > 0);
});
