import test from "node:test";
import assert from "node:assert/strict";
import { City, coser, lanePoint } from "./city.js";
import { contact } from "../fisica/collide.js";
import { afuera, noEntra } from "./largos.js";

function road(x, z, u, v, kind, w, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  r.lanes = oneway ? 1 : 2;
  return r;
}
const lejos = { x: 90, z: 90, h: 0, vx: 0, vz: 0 };
/**
 * Un colectivo por una calle de `a` metros hacia -z que dobla en la esquina a otra de `b` (lado 1 derecha, -1 izquierda), con un estacionado a 9 m de la
 * esquina de cada lado de la nueva que tenga lugar. Devuelve cuánto tocó, cuánto se subió al cordón con las ruedas de atrás y hasta dónde se abrió.
 */
function doblar(a, b, lado, { mano = 1, solids = [], otros = () => [], s = 40, kind = "bus" } = {}) {
  const roads = [road(0, 200, 0, 0, "secondary", a, mano), road(0, 0, lado * 200, 0, "secondary", b, mano), road(0, 0, 0, -30, "minor", a, -1)],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0, busStops: [[1e9, 1e9]] }]]), obstacles: () => solids, height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const e = city.graph.edges.get(roads[0]),
    bus = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 90, { x: mano ? 0 : a / 4, z: 110, fx: 0, fz: -1 }, kind);
  bus.v = 9;
  bus.temper = 0.5;
  const mas = otros(city, roads),
    r = { toca: 0, sube: 0, abre: 0, bus, espera: 0, llega: null, mas };
  for (let i = 0; i < 30 * s; i++) {
    city.tick(1 / 30, world, lejos);
    if (bus.why === "se abre") r.espera += 1 / 30;
    for (const o of solids) r.toca = Math.max(r.toca, contact(bus, o, bus.shape)?.depth || 0);
    if (bus.z > 12) r.abre = Math.min(r.abre, lado * bus.x);
    const G = bus.largo;
    if (G && Math.abs(bus.x) < 60)
      for (const l of [-1, 1]) {
        const x = bus.x - Math.sin(bus.h) * G.eje + Math.cos(bus.h) * G.W * l,
          z = bus.z + Math.cos(bus.h) * G.eje + Math.sin(bus.h) * G.W * l;
        if (z < 100) r.sube = Math.max(r.sube, afuera([...city.graph.edges.values()], x, z));
      }
    if (lado * bus.x > 40) r.llega ??= i / 30;
  }
  return r;
}

test("el colectivo se abre antes de doblar en una calle angosta y no se sube al cordón ni toca al estacionado", () => {
  for (const lado of [1, -1]) {
    // Estacionado en la calle nueva, del lado de afuera, a 10 m de la esquina.
    const solids = [[lado * 13.5, -2.5, lado * 16.5, -2.5, 0.9]],
      r = doblar(7, 7, lado, { solids });
    assert.ok(r.llega, "dobló");
    assert.ok(r.abre < -0.5, `se abrió ${(-r.abre).toFixed(2)} m para afuera`);
    assert.ok(r.toca < 0.15, `tocó ${r.toca.toFixed(2)} m`);
    assert.ok(r.sube < 0.35, `se subió ${r.sube.toFixed(2)} m`);
  }
});

test("la cola corta por adentro: el eje de atrás pasa más cerca de la esquina que el de adelante", () => {
  const roads = [road(0, 200, 0, 0, "secondary", 14, 1), road(0, 0, 200, 0, "secondary", 14, 1), road(0, 0, 0, -30, "minor", 9, -1)],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0, busStops: [[1e9, 1e9]] }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const e = city.graph.edges.get(roads[0]),
    bus = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 120, { x: 0, z: 80, fx: 0, fz: -1 }, "bus");
  // En el medio de la curva, cuánto pasa cada eje de la punta del cordón.
  let atras = 99, adelante = 99;
  for (let i = 0; i < 30 * 40; i++) {
    city.tick(1 / 30, world, lejos);
    const G = bus.largo, s = Math.sin(bus.h), c = Math.cos(bus.h),
      mide = (a) => { const x = bus.x + s * a, z = bus.z - c * a; return z < 7 && x > 0.3 && x < 7 ? Math.hypot(x - 7, z - 7) : 99; };
    atras = Math.min(atras, mide(-G.eje));
    adelante = Math.min(adelante, mide(G.bat - G.eje));
  }
  assert.ok(bus.x > 60, "dobló: " + bus.x.toFixed(0));
  assert.ok(atras < adelante - 0.5, `atrás ${atras.toFixed(1)}, adelante ${adelante.toFixed(1)}`);
});

test("si para doblar pisa la mano contraria y viene alguien, espera; cuando pasó, dobla", () => {
  let otro = null;
  const con = doblar(7, 7, 1, {
      mano: 0,
      s: 60,
      otros: (city, roads) => {
        const e = city.graph.edges.get(roads[1]);
        // Dos que llegan a la esquina por la calle a la que va a entrar.
        return [150, 162].map((t) => (otro = Object.assign(city.spawn({ e, dir: -1, lane: 0, t0: 0, t1: e.len }, t, { x: 200 - t, z: -1.75, fx: -1, fz: 0 }, "sedan"), { v: 6 })));
      },
    }),
    solo = doblar(7, 7, 1, { mano: 0, s: 60 });
  assert.ok(solo.llega && con.llega, "los dos doblan");
  assert.ok(otro);
  assert.ok(con.llega > solo.llega + 1, `con gente tardó ${con.llega.toFixed(1)} s y solo ${solo.llega.toFixed(1)}`);
});

// Una curva hecha de tramos cortos: el estacionado de la salida corre el carril en su tramo, y en el vértice no tiene que haber un salto.
test("en una curva el corrimiento por un estacionado se reparte para atrás: el carril no pega un salto en el vértice", () => {
  const A = [Math.sin(0.25), -Math.cos(0.25)],
    roads = [road(0, 60, 0, 0, "minor", 7.6, 1), road(0, 0, 40 * A[0], 40 * A[1], "minor", 7.6, 1)];
  roads.forEach((r) => (r.lanes = 1));
  // Estacionado a la derecha, apenas pasada la punta del segundo tramo.
  const p = (t, l) => [A[0] * t - A[1] * l, A[1] * t + A[0] * l],
    solids = [[...p(1.5, 1.7), ...p(5.5, 1.7), 0.9]],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => solids, height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const [e, q] = roads.map((r) => city.graph.edges.get(r)),
    tramo = (e) => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len, turn: 0, wide: 2.6, une: null, trae: null }),
    salto = (r, nx) => {
      const a = lanePoint(r, e.len, world, {}),
        b = lanePoint(nx, 0, world, {});
      return Math.hypot(a.x - b.x, a.z - b.z);
    },
    r = tramo(e),
    nx = tramo(q),
    antes = salto(r, nx);
  assert.ok(antes > 0.35, "sin coser salta: " + antes.toFixed(2));
  coser([r], nx, world);
  assert.ok(salto(r, nx) < 0.25 && salto(r, nx) < antes / 2, `cosido: ${salto(r, nx).toFixed(2)} (antes ${antes.toFixed(2)})`);
  // De a poco: 12 cm por metro.
  let w = lanePoint(r, 0, world, {}).x;
  for (let t = 1; t <= e.len; t++) {
    const x = lanePoint(r, t, world, {}).x;
    assert.ok(Math.abs(x - w) < 0.16, `a ${t} m se corre ${Math.abs(x - w).toFixed(2)}`);
    w = x;
  }
});

test("en mano única, el estacionado del cordón izquierdo se pasa por la derecha", () => {
  const roads = [road(0, 100, 0, -100, "secondary", 9, 1)];
  roads[0].lanes = 2;
  const solids = [[-3.3, 2, -3.3, -2, 0.9]],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => solids, height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const e = city.graph.edges.get(roads[0]),
    c = city.spawn({ e, dir: 1, lane: 1, t0: 0, t1: e.len }, 40, { x: -2.2, z: 60, fx: 0, fz: -1 }, "bus");
  c.v = 8;
  c.laneAt = 1e9; // que no resuelva cambiándose de carril
  let toca = 0;
  for (let i = 0; i < 30 * 25 && c.z > -40; i++) {
    city.tick(1 / 30, world, lejos);
    if (contact(c, solids[0], c.shape)) toca++;
  }
  assert.ok(c.z <= -40, "se quedó en z " + c.z.toFixed(0));
  assert.equal(toca, 0);
});

test("el largo no dobla donde ninguna manera de tomar la esquina entra: sigue por otra calle, y los que vienen atrás ya lo saben", () => {
  // Una calle ancha que cruza otra de 4 m entre paredes: para el colectivo no hay forma.
  const roads = [road(0, 200, 0, 0, "secondary", 7, 1), road(0, 0, 200, 0, "secondary", 4, 1), road(0, 0, 0, -200, "secondary", 7, 1)],
    solids = [[4.2, 3, 60, 3, 0.4], [4.2, -3, 60, -3, 0.4], [4.2, 3, 4.2, 60, 0.4], [4.2, -3, 4.2, -60, 0.4], [-4.2, 60, -4.2, -60, 0.4]],
    world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0, busStops: [[1e9, 1e9]] }]]), obstacles: () => solids, height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  roads.forEach((r) => (r.lanes = 1));
  city.manage = () => {};
  city.tick(0, world, lejos);
  const [e, chica] = roads.map((r) => city.graph.edges.get(r));
  for (let k = 0; k < 6; k++) {
    const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 90, { x: 0, z: 110, fx: 0, fz: -1 }, "bus");
    c.v = 8;
    let toca = 0;
    for (let i = 0; i < 30 * 40 && Math.abs(c.x) < 40 && c.z > -40; i++) {
      city.tick(1 / 30, world, lejos);
      if (solids.some((s) => contact(c, s, c.shape))) toca++;
    }
    assert.equal(toca, 0, `el ${k + 1}.º tocó ${toca} cuadros`);
    assert.ok(c.z <= -40, `el ${k + 1}.º quedó en (${c.x.toFixed(0)}, ${c.z.toFixed(0)})`);
    city.clear();
    city.tick(0, world, lejos);
  }
  assert.ok(chica);
  assert.ok(!noEntra({ listo: false, ancho: { toca: 9, sube: 9 } }), "sin terminar de probar no se decide");
});

test("donde una avenida de tres carriles se abre en tres y tres, el de la derecha no cruza por delante del que va a su izquierda", () => {
  const seno = Math.sin(0.4), cose = Math.cos(0.4),
    roads = [road(0, 160, 0, 0, "primary", 10.5, 1), road(0, 0, 160 * seno, -160 * cose, "primary", 10.5, 1), road(0, 0, -160 * seno, -160 * cose, "primary", 10.5, 1)];
  roads.forEach((r) => (r.lanes = 3));
  const world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const [e, der, izq] = roads.map((r) => city.graph.edges.get(r)),
    van = [new Set(), new Set(), new Set()];
  for (let k = 0; k < 90; k++) {
    const lane = k % 3,
      c = city.spawn({ e, dir: 1, lane, t0: 0, t1: e.len }, 120, { x: 5.25 - 3.5 * (lane + 0.5), z: 40, fx: 0, fz: -1 }, k % 2 ? "bus" : "sedan");
    if (!c) continue;
    city.tick(1 / 30, world, lejos);
    const r = c.route.find((r) => r.e !== e);
    if (r) van[lane].add(r.e === der ? "der" : r.e === izq ? "izq" : "?");
    city.clear();
    city.tick(0, world, lejos);
  }
  assert.deepEqual([...van[0]], ["der"], "el de la derecha, a la derecha");
  assert.deepEqual([...van[2]], ["izq"], "el de la izquierda, a la izquierda");
  assert.equal(van[1].size, 2, "el del medio, a cualquiera");
});

test("un auto que quedó a medio cambiar de carril, pegado al colectivo de al lado, no lo deja esperando para siempre", () => {
  const roads = [road(0, 100, 0, -100, "secondary", 7.6, 1)];
  roads[0].lanes = 2;
  const world = { tiles: new Map([["0,0", { roads, signals: [], mx: 0, mz: 0, busStops: [[1e9, 1e9]] }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 },
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, world, lejos);
  const e = city.graph.edges.get(roads[0]),
    pone = (lane, kind, x, z, h) => Object.assign(city.spawn({ e, dir: 1, lane, t0: 0, t1: e.len }, 100 - z, { x, z, fx: 0, fz: -1 }, kind), { x, z, h, v: 0, vx: 0, vz: 0, laneAt: 1e9 });
  // Como quedaron en Córdoba: el auto un poco adelante, recién empezando a pasarse al otro carril y de trompa al colectivo.
  const bus = pone(0, "bus", 2.23, 60, 0),
    auto = pone(1, "sedan", -0.23, 57.4, 0.1);
  Object.assign(auto.route[0], { from: 0, ts: 42.6, tl: 18 });
  for (let i = 0; i < 30 * 20; i++) city.tick(1 / 30, world, lejos);
  assert.ok(bus.z < 45 && auto.z < 45, `a los 20 s: colectivo en z ${bus.z.toFixed(0)}, auto en z ${auto.z.toFixed(0)}`);
});
