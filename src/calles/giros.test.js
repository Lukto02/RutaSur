import test from "node:test";
import assert from "node:assert/strict";
import { City, Graph } from "../transito/city.js";
import { camino } from "../transito/camino.js";
import { girosDe, izquierdaVedada, lector, seguir } from "./giros.js";
const calle = (x, z, u, v, o = {}) => Object.assign([x, z, u, v, o.w ?? 8, o.clase ?? "minor", Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...o });
// Manzanas de 100 m, doble mano.
const cuadras = (n = 4) => {
  const r = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j < n; j++) r.push(calle(i * 100, j * 100, i * 100, (j + 1) * 100), calle(j * 100, i * 100, (j + 1) * 100, i * 100));
  return r;
};
const red = (roads, giros = [], signals = []) => {
  const g = new Graph(),
    t = { roads, signals, mx: 0, mz: 0 };
  g.build([t]);
  g.giros.poner(t, giros.map(([que, ...p]) => ({ clave: "g", que, p })));
  g.giros.paso();
  return g;
};
const ESTE = Math.PI / 2;
const pasa = (c, x, z) => c.puntos.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6);
const dobla = (c, x, z) => c.tramos.some(({ e, dir }, i) => {
  const q = c.tramos[i + 1], n = dir > 0 ? e.b : e.a;
  return q && Math.hypot(n.x - x, n.z - z) < 1 && Math.abs(e.ux * q.e.uz - e.uz * q.e.ux) > 0.5;
});

test("giro prohibido: el camino dobla en otra esquina, y sin otra forma dobla igual", () => {
  // Al este por z = 200, a la izquierda (norte) en x = 100 está prohibido.
  const veda = [1, [88, 200], [100, 200], [100, 188]],
    libre = camino(red(cuadras()), 20, 202, ESTE, 100, 150),
    c = camino(red(cuadras(), [veda]), 20, 202, ESTE, 100, 150);
  assert.ok(dobla(libre, 100, 200));
  assert.ok(c.llega && !dobla(c, 100, 200) && c.prohibidos === 0);
  const solo = red([calle(0, 0, 100, 0), calle(100, 0, 200, 0), calle(100, 0, 100, -100)], [[1, [88, 0], [100, 0], [100, -12]]]);
  // Hacia el norte sólo se llega doblando ahí (la vuelta en la punta también sirve: viene del otro lado y no está prohibida).
  const f = camino(solo, 20, 2, ESTE, 100, -80);
  assert.ok(f.llega && f.prohibidos === 0 && f.tramos.length > 2);
  const mano = red([calle(0, 0, 100, 0, { oneway: 1 }), calle(100, 0, 100, -100, { oneway: 1 })], [[1, [88, 0], [100, 0], [100, -12]]]);
  assert.equal(camino(mano, 20, 0, ESTE, 100, -80).prohibidos, 1);
});
test("giro obligado: no se puede salir para ningún otro lado", () => {
  const g = red(cuadras(), [[2, [88, 200], [100, 200], [112, 200]]]);
  for (const [x, z] of [[100, 150], [100, 260]]) {
    const c = camino(g, 20, 202, ESTE, x, z);
    assert.ok(c.llega && !dobla(c, 100, 200) && c.prohibidos === 0, `${x} ${z}`);
  }
});
test("vuelta en U prohibida por la calle del cantero: cruzar y seguir se puede", () => {
  const A = { oneway: 1, clase: "primary", w: 10 },
    roads = [];
  for (const [a, b] of [[0, 200], [200, 400], [400, 600]]) roads.push(calle(a, 0, b, 0, A), calle(b, -14, a, -14, A));
  // En x = 200 un paso con calle al norte; en x = 400 uno solo entre las dos manos.
  roads.push(calle(200, 0, 200, -14), calle(200, -14, 200, -120), calle(400, 0, 400, -14), calle(600, 0, 600, -14));
  const veda = [1, [188, 0], [200, 0], [200, -14], [188, -14]],
    g = red(roads, [veda]),
    c = camino(g, 100, 0, ESTE, 60, -14),
    cruza = camino(g, 100, 0, ESTE, 200, -110);
  assert.ok(pasa(camino(red(roads), 100, 0, ESTE, 60, -14), 200, -14));
  assert.ok(c.llega && c.prohibidos === 0 && c.tramos.some((t) => t.e.ax >= 200 && t.e.az === 0), "la vuelta, más adelante");
  assert.ok(cruza.llega && cruza.prohibidos === 0 && cruza.tramos.length === 3);
});
test("izquierda en semáforo de avenida de doble mano: no, salvo flecha o que no haya otra salida", () => {
  const armar = (o = {}, sinSalida = false) => {
    const av = { clase: "primary", w: 14, ...o },
      roads = [calle(0, 0, 100, 0, av), ...(sinSalida ? [] : [calle(100, 0, 200, 0, av)]), calle(100, 0, 100, -100), ...(sinSalida ? [] : [calle(100, 0, 100, 100)])],
      signals = [{ offset: 0, approaches: [{ road: roads[0], ex: 100, ez: 0, group: 0, back: 5 }] }],
      g = red(roads, [], signals),
      e = [...g.edges.values()].find((e) => e.seg === roads[0]),
      norte = [...g.edges.values()].find((e) => e.bz === -100);
    return [e, norte];
  };
  let [e, n] = armar();
  assert.ok(izquierdaVedada(e, 1, n, 1));
  e.flechasIda = [["left"], ["through"]];
  assert.ok(!izquierdaVedada(e, 1, n, 1), "con flecha");
  [e, n] = armar({ oneway: 1 });
  assert.ok(!izquierdaVedada(e, 1, n, 1), "mano única");
  [e, n] = armar({}, true);
  assert.ok(!izquierdaVedada(e, 1, n, 1), "única salida");
  [e, n] = armar({ clase: "minor", w: 8 });
  assert.ok(!izquierdaVedada(e, 1, n, 1), "calle común");
});
test("izquierda vedada también en avenida con cantero (dos manos separadas)", () => {
  const A = { oneway: 1, clase: "primary", w: 10 },
    roads = [calle(0, 0, 100, 0, A), calle(100, 0, 200, 0, A), calle(200, -14, 100, -14, A), calle(100, -14, 0, -14, A), calle(100, 0, 100, -14), calle(100, -14, 100, -100), calle(100, 100, 100, 0)],
    g = red(roads, [], [{ offset: 0, approaches: [{ road: roads[0], ex: 100, ez: 0, group: 0, back: 5 }] }]),
    de = (r) => [...g.edges.values()].find((e) => e.seg === r);
  assert.ok(izquierdaVedada(de(roads[0]), 1, de(roads[4]), 1));
});
test("el tránsito no hace los giros prohibidos", () => {
  const roads = cuadras(),
    p = (x, z, i, j, u, v) => [1, [x - i * 12, z - j * 12], [x, z], [x + u * 12, z + v * 12]],
    vedas = [];
  // En todas las esquinas de adentro, prohibido doblar a la izquierda.
  for (let x = 100; x < 400; x += 100) for (let z = 100; z < 400; z += 100) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) vedas.push(p(x, z, i, j, j, -i));
  const city = new City(null, { count: 14, seed: 5 }),
    t = { roads, mx: 0, mz: 0 },
    world = { tiles: new Map([["t", t]]), clock: 0, height: () => 0, obstacles: () => [] };
  city.graph.sync(world);
  city.graph.giros.poner(t, vedas.map(([que, ...q]) => ({ clave: "g", que, p: q })));
  let giros = 0,
    malos = 0;
  const antes = new Map();
  for (let k = 0; k < 30 * 120; k++) {
    world.clock = k / 30;
    city.tick(1 / 30, world, { x: 200, z: 200, h: 0, vx: 0, vz: 0, lift: 9 }, null);
    for (const c of city.cars) {
      const r = c.route[0], a = antes.get(c);
      // Los primeros segundos no: el recorrido se arma antes de que lleguen los datos.
      if (a && a !== r && a.e !== r.e && k > 900) {
        giros++;
        malos += seguir(a.pend, a.e, a.dir, r.e, r.dir).malo;
      }
      antes.set(c, r);
    }
  }
  assert.equal(city.graph.giros.cuenta.g[0], vedas.length);
  assert.ok(giros > 40, `${giros} esquinas`);
  assert.equal(malos, 0);
});
test("los archivos por tesela: cada giro sale en una sola, en metros; sin archivo, nada", async () => {
  lector.leer = async (k) => (k === "100-200" ? { g: [[1, 8180, 100, 8200, 100, 8200, 90]], c: [["left|through", 0, 5, 9, 5]] } : null);
  const at = (i, j) => [(i - 801) * 1000, (j - 1600) * 1000];
  const a = await girosDe(801, 1600, at), b = await girosDe(800, 1600, at);
  assert.equal(a.length, 1);
  assert.ok(Math.abs(a[0].p[1][0] - ((8200 * 8) / 65536 - 1) * 1000) < 1e-6);
  assert.deepEqual(b.map((q) => q.clave), ["c"]);
  assert.deepEqual(await girosDe(0, 0, at), []);
});
