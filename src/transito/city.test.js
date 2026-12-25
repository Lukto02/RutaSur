import test from "node:test";
import assert from "node:assert/strict";
import { City, follow, Graph } from "./city.js";
import { pair } from "../fisica/collide.js";

// Tramo como los de world.js: [x, z, u, v, ancho, clase, minX, maxX, minZ, maxZ] más oneway.
function road(x, z, u, v, kind = "minor", w = 9, oneway = 0) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  r.oneway = oneway;
  return r;
}
// Mundo de prueba: una tesela con estos tramos, plano, sin obstáculos salvo `solids`.
function world(roads, { signals = [], solids = [] } = {}) {
  return {
    tiles: new Map([["0,0", { roads, signals, mx: 0, mz: 0 }]]),
    obstacles: () => solids,
    // Con `this`, como World.height: suelta de su objeto (`const height = world.height`) tiene que fallar.
    height() {
      return 0 * this.tiles.size;
    },
    bump: () => null,
    clock: 0,
  };
}
// El auto propio quieto a un costado (los del tránsito se van si quedan a más de 330 m de él).
const far = { x: 150, z: -150, h: 0, vx: 0, vz: 0 };
// Cuadrícula de manzanas de 100 m: calles norte-sur de doble mano y este-oeste de mano única
// alternada, con una avenida en z = 0.
function grid() {
  const roads = [];
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j < 3; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "minor", 9));
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i < 3; i++)
      roads.push(j === 0 ? road(i * 100, 0, (i + 1) * 100, 0, "primary", 14) : road(i * 100, j * 100, (i + 1) * 100, j * 100, "minor", 8, j % 2 ? 1 : -1));
  return roads;
}
// Lado de la calle: corrimiento firmado del auto respecto del eje de su tramo (+ a la derecha).
function side(c) {
  const r = c.route[0],
    e = r.e,
    fx = e.ux * r.dir,
    fz = e.uz * r.dir,
    sx = r.dir > 0 ? e.ax : e.bx,
    sz = r.dir > 0 ? e.az : e.bz;
  return -(c.x - sx) * fz + (c.z - sz) * fx;
}

test("grafo: los tramos que se tocan comparten nudo", () => {
  const g = new Graph();
  g.build([{ roads: [road(0, 0, 100, 0), road(100, 0, 200, 0), road(100, -100, 100, 0), road(100, 0, 100, 100)], mx: 0, mz: 0 }]);
  const nodes = [...g.nodes.values()].flat(),
    n = nodes.find((n) => n.x === 100 && n.z === 0);
  assert.equal(n.edges.length, 4);
  assert.equal(nodes.length, 5);
});

test("en una cuadrícula: andan por su mano, respetan la mano única y no se chocan", () => {
  const w = world(grid());
  const city = new City(null, { count: 30 });
  const me = { x: 0, z: 40, h: 0, vx: 0, vz: 0 };
  const wrong = [];
  let touches = 0,
    moved = 0,
    samples = 0;
  const start = new Map();
  for (let i = 0; i < 60 * 30; i++) {
    w.clock += 1 / 30;
    city.tick(1 / 30, w, me);
    if (i === 30) for (const c of city.cars) start.set(c, [c.x, c.z]);
    // Lo que anduvo cada uno (los que se van lejos del auto propio se sacan: también circularon).
    for (const c of city.cars) c.odo = (c.odo || 0) + c.v / 30;
    if (i % 15) continue;
    for (const c of city.cars) {
      if (c.state !== "drive") continue;
      samples++;
      const r = c.route[0];
      if (r.e.oneway && r.e.oneway !== r.dir) wrong.push(`#${c.id} contramano`);
      // A la derecha del eje (lejos de las esquinas, donde dobla y corta camino).
      if (c.t > 15 && c.t < r.t1 - 15 && !r.e.oneway && side(c) < 0.5) wrong.push(`#${c.id} lado ${side(c).toFixed(1)} t ${c.t.toFixed(0)}`);
    }
    for (let a = 0; a < city.cars.length; a++)
      for (let b = a + 1; b < city.cars.length; b++) if (pair(city.cars[a], city.cars[b], city.cars[a].shape, city.cars[b].shape)) touches++;
  }
  for (const [c, [x, z]] of start) if (!city.cars.includes(c) || (c.odo || 0) > 150) moved++;
  assert.ok(city.cars.length >= 15, "autos: " + city.cars.length);
  assert.equal(wrong.length, 0, `de contramano o del lado izquierdo, de ${samples}: ${wrong.slice(0, 5)}`);
  assert.ok(touches <= 2, "toques entre autos del tránsito: " + touches);
  assert.ok(moved >= start.size * 0.6, `circulan: ${moved} de ${start.size}`);
});

test("frena detrás de un auto parado y en el semáforo en rojo", () => {
  const roads = [road(0, 0, 0, -300, "secondary", 10), road(0, -300, 0, -400, "secondary", 10), road(-100, -300, 0, -300, "minor", 8), road(0, -300, 100, -300, "minor", 8)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const e = [...city.graph.edges.values()][0];
  const r = (t) => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len });
  // Chocado y cruzado en el medio de la calle: no hay lugar para esquivarlo, se espera detrás.
  const lead = city.spawn(r(), 120, { x: 0, z: -120, fx: 1, fz: 0 }, "sedan");
  lead.state = "stunned";
  lead.timer = Infinity;
  const back = city.spawn(r(), 20, { x: 2.5, z: -20, fx: 0, fz: -1 }, "sedan");
  back.v = 14;
  for (let i = 0; i < 30 * 20; i++) city.tick(1 / 30, w, far);
  const gap = back.z - lead.z - back.half - lead.wid;
  assert.ok(back.v < 0.1, "parado: " + back.v);
  // Detrás de un choque deja 5 m más que detrás de uno parado (lugar para salir de costado).
  assert.ok(gap > 6 && gap < 9.5, "distancia " + gap);
  // Semáforo en rojo para el que viene por el tramo (grupo 0, desfasado para que esté en rojo).
  const sig = { x: 0, z: -300, offset: 18, approaches: [] };
  const w2 = world(roads, { signals: [{ ...sig, approaches: [{ road: roads[0], ex: 0, ez: -300, group: 0, back: 6 }] }] });
  const city2 = new City(null, { count: 0 });
  city2.tick(0, w2, far);
  const e2 = [...city2.graph.edges.values()][0];
  const c = city2.spawn({ e: e2, dir: 1, lane: 0, t0: 0, t1: e2.len }, 150, { x: 2.5, z: -150, fx: 0, fz: -1 });
  c.v = 13;
  // Reloj en rojo para el grupo 0 (18 s del ciclo con offset 18 → p = 0 + 18 → ... ver signalState).
  w2.clock = 0;
  for (let i = 0; i < 30 * 17; i++) city2.tick(1 / 30, w2, far);
  assert.ok(c.v < 0.1 && c.z > -300 + 6, "parado antes de la línea: z " + c.z);
});

test("ante un chocado: frena, toca bocina y lo esquiva por la mano contraria si hay lugar", () => {
  const roads = [road(0, 0, 0, -300, "secondary", 10), road(0, -300, 0, -400, "secondary", 10)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const e = [...city.graph.edges.values()][0];
  const r = () => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len });
  const lead = city.spawn(r(), 120, { x: 2.5, z: -120, fx: 0, fz: -1 }, "sedan");
  lead.state = "stunned";
  lead.timer = Infinity;
  const back = city.spawn(r(), 40, { x: 2.5, z: -40, fx: 0, fz: -1 }, "sedan");
  back.v = 14;
  let horn = null,
    minX = 9,
    minD = 9;
  for (let i = 0; i < 30 * 30; i++) {
    city.tick(1 / 30, w, far);
    horn ||= back.horn;
    minX = Math.min(minX, back.x);
    if (Math.abs(back.z - lead.z) < back.half + lead.half) minD = Math.min(minD, Math.abs(back.x - lead.x) - back.wid - lead.wid);
  }
  assert.ok(horn, "bocina");
  assert.ok(minX < 1, "se corrió a la izquierda: x " + minX.toFixed(2));
  assert.ok(minD > 0.1, "pasó sin tocarlo: " + minD.toFixed(2));
  assert.ok(back.z < lead.z - 10 && back.x > 1.8, "lo pasó y volvió a su carril: " + back.x.toFixed(2) + ", " + back.z.toFixed(1));

  // Con el auto propio de frente en la otra mano, a 10 m del chocado: espera detrás; cuando se va, pasa.
  const me = { x: -2.5, z: -130, h: Math.PI, vx: 0, vz: 0, yaw: 0 };
  const city2 = new City(null, { count: 0 });
  city2.tick(0, w, me);
  const e2 = [...city2.graph.edges.values()][0];
  const l2 = city2.spawn({ e: e2, dir: 1, lane: 0, t0: 0, t1: e2.len }, 120, { x: 2.5, z: -120, fx: 0, fz: -1 }, "sedan");
  l2.state = "stunned";
  l2.timer = Infinity;
  const b2 = city2.spawn({ e: e2, dir: 1, lane: 0, t0: 0, t1: e2.len }, 90, { x: 2.5, z: -90, fx: 0, fz: -1 }, "sedan");
  b2.v = 10;
  let minX2 = 9;
  for (let i = 0; i < 30 * 12; i++) {
    city2.tick(1 / 30, w, me);
    minX2 = Math.min(minX2, b2.x);
  }
  assert.ok(minX2 > 1.5 && b2.v < 0.2 && b2.z > l2.z + b2.half, "esperó detrás: x " + minX2.toFixed(2) + " z " + b2.z.toFixed(1));
  me.x = -60;
  for (let i = 0; i < 30 * 15; i++) city2.tick(1 / 30, w, me);
  assert.ok(b2.z < l2.z - 10, "después pasa: z " + b2.z.toFixed(1));
});

test("el auto propio parado: lo esquivan si acaba de chocar, no si espera derecho en su carril", () => {
  const roads = [road(0, 0, 0, -300, "secondary", 10), road(0, -300, 0, -400, "secondary", 10)];
  const w = world(roads);
  const run = (wreckT) => {
    const me = { x: 2.5, z: -120, h: 0, vx: 0, vz: 0, yaw: 0, wreckT };
    const city = new City(null, { count: 0 });
    city.tick(0, w, me);
    const e = [...city.graph.edges.values()][0];
    const b = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 60, { x: 2.5, z: -60, fx: 0, fz: -1 }, "sedan");
    b.v = 10;
    for (let i = 0; i < 30 * 20; i++) city.tick(1 / 30, w, me);
    return b;
  };
  const after = run(20);
  assert.ok(after.z < -130, "acaba de chocar: lo pasa, z " + after.z.toFixed(1));
  const waiting = run(0);
  assert.ok(waiting.z > -120 + 4 && waiting.v < 0.2 && waiting.x > 2, "derecho en su carril: espera detrás, z " + waiting.z.toFixed(1));
});

test("en la esquina cede la calle chica a la avenida", () => {
  const roads = [road(0, 200, 0, 0, "minor", 8, 1), road(0, 0, 0, -200, "minor", 8, 1), road(-200, 0, 0, 0, "primary", 14, 1), road(0, 0, 200, 0, "primary", 14, 1)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const [m1, , p1] = roads.map((r) => city.graph.edges.get(r));
  // Los dos llegan a la esquina a la vez (60 m a 12 m/s).
  const minor = city.spawn({ e: m1, dir: 1, lane: 0, t0: 0, t1: m1.len }, 140, { x: -1, z: 60, fx: 0, fz: -1 });
  const main = city.spawn({ e: p1, dir: 1, lane: 0, t0: 0, t1: p1.len }, 140, { x: -60, z: 4, fx: 1, fz: 0 });
  minor.v = main.v = 12;
  // Los dos siguen derecho.
  const m2 = city.graph.edges.get(roads[1]),
    p2 = city.graph.edges.get(roads[3]);
  minor.route.push({ e: m2, dir: 1, lane: 0, t0: 0, t1: m2.len, turn: 0 });
  main.route.push({ e: p2, dir: 1, lane: 0, t0: 0, t1: p2.len, turn: 0 });
  let minorFirst = false,
    slow = Infinity;
  for (let i = 0; i < 30 * 12; i++) {
    city.tick(1 / 30, w, far);
    // La chica cruza la línea de la avenida (z = 7) antes que la avenida pase la esquina.
    if (minor.z < 0 && main.x < -3) minorFirst = true;
    if (main.x < 0) slow = Math.min(slow, minor.v);
  }
  assert.ok(!minorFirst, "la calle chica no se mete antes que la avenida");
  assert.ok(slow < 7, "la chica frena para dejar pasar: " + slow);
  assert.ok(main.x > 30 && minor.z < -20, "después pasan los dos");
});

test("esquiva los estacionados corriéndose en el carril y para si no hay lugar", async () => {
  const { contact } = await import("../fisica/collide.js");
  // Calle de 10 m de doble mano: carril a 2,5 m del eje; estacionados con el centro a 3,88 m
  // (cordón - 1,12, como en world.js) en z de -150 a -170.
  const parked = [
    [3.88, -148, 3.88, -152.4, 0.88],
    [3.88, -160, 3.88, -164.4, 0.88],
  ];
  const run = (solids) => {
    const w = world([road(0, 0, 0, -400, "secondary", 10)], { solids });
    const city = new City(null, { count: 0 });
    city.tick(0, w, far);
    const e = [...city.graph.edges.values()][0];
    // Un auto (si salía colectivo, paraba en la parada inventada del medio del tramo).
    const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: 2.5, z: -100, fx: 0, fz: -1 }, "sedan");
    c.v = 10;
    c.pace = 1;
    let touched = 0,
      minX = Infinity;
    for (let i = 0; i < 30 * 12; i++) {
      city.tick(1 / 30, w, far);
      for (const o of solids) if (contact(c, o, c.shape)) touched++;
      if (c.z < -140 && c.z > -175) minX = Math.min(minX, c.x);
    }
    return { c, touched, minX };
  };
  const a = run(parked);
  assert.equal(a.touched, 0, "roza un estacionado");
  assert.ok(a.minX < 2.3 && a.minX > 0.3, "se corre hacia el medio: x " + a.minX);
  assert.ok(a.c.z < -250, "sigue de largo: z " + a.c.z);
  // Un camión cruzado en toda la calle: para antes.
  const b = run([[-5, -200, 5, -200, 1.2]]);
  assert.equal(b.touched, 0, "choca el camión cruzado");
  assert.ok(b.c.v < 0.1 && b.c.z > -200 + 1.2 + b.c.half, "parado antes: z " + b.c.z);
});

test("para pasar un estacionado cruzando la línea del medio espera si viene uno de frente", () => {
  // Calle de 7 m de doble mano (carril a 1,75 m del eje) con un estacionado en z -148 a -152,4 que
  // obliga a pasar la línea del medio; el auto propio quieto de frente en la otra mano, en z -165.
  const w = world([road(0, 0, 0, -400, "minor", 7)], { solids: [[2.38, -148, 2.38, -152.4, 0.88]] });
  const city = new City(null, { count: 0 });
  const me = { x: -1.75, z: -165, h: Math.PI, vx: 0, vz: 0, yaw: 0 };
  city.tick(0, w, me);
  const e = [...city.graph.edges.values()][0];
  const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: 1.75, z: -100, fx: 0, fz: -1 }, "sedan");
  c.v = 8;
  c.pace = 1;
  let minX = Infinity;
  for (let i = 0; i < 30 * 15; i++) {
    city.tick(1 / 30, w, me);
    minX = Math.min(minX, c.x);
  }
  assert.ok(minX > 1, "se corrió con el de frente: x " + minX.toFixed(2));
  assert.ok(c.v < 0.2 && c.z > -148 + c.half && c.z < -120, "esperó detrás del estacionado: z " + c.z.toFixed(1));
  // Se va el de frente: pasa.
  me.x = -60;
  for (let i = 0; i < 30 * 15; i++) city.tick(1 / 30, w, me);
  assert.ok(c.z < -200, "después pasa: z " + c.z.toFixed(0));
});

test("chocado por el auto propio: patina, se para y vuelve a andar", () => {
  const roads = [road(0, 0, 0, -400, "secondary", 10)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const e = city.graph.edges.get(roads[0]);
  const c = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: 2.5, z: -100, fx: 0, fz: -1 });
  c.v = 8;
  // El auto propio de costado contra su puerta a 12 m/s.
  const me = { x: 2.5 - 3.2, z: -100, h: Math.PI / 2, vx: 12, vz: 0, yaw: 0 };
  let hit = 0;
  for (let i = 0; i < 12; i++) {
    me.x += me.vx / 120;
    hit = Math.max(hit, city.collide(me));
  }
  assert.ok(hit > 5, "golpe " + hit);
  assert.equal(c.state, "crash");
  assert.ok(me.vx < 9, "el propio pierde velocidad " + me.vx);
  me.x = -50;
  me.vx = 0;
  const states = new Set();
  for (let i = 0; i < 30 * 15; i++) {
    city.tick(1 / 30, w, me);
    states.add(c.state);
  }
  assert.ok(states.has("stunned") && c.state === "drive" && c.v > 3, [...states].join() + " v " + c.v);
});

test("en la avenida pasa al lento por la izquierda y vuelve a su carril", () => {
  // Mano única de 7,5 m: dos carriles, el derecho a x = 1,9 y el izquierdo a x = -1,9.
  const roads = [road(0, 0, 0, -800, "primary", 7.5, 1)];
  const w = world(roads);
  const me = { x: 40, z: -350, h: 0, vx: 0, vz: 0 };
  const city = new City(null, { count: 0 });
  city.tick(0, w, me);
  const e = city.graph.edges.get(roads[0]);
  assert.equal(e.lanes, 2);
  const r = () => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len });
  const slow = city.spawn(r(), 150, { x: 1.9, z: -150, fx: 0, fz: -1 }, "sedan");
  slow.pace = 0.35;
  slow.v = 5.8;
  const fast = city.spawn(r(), 60, { x: 1.9, z: -60, fx: 0, fz: -1 }, "sedan");
  fast.pace = 1;
  fast.v = 14;
  let minX = Infinity,
    touches = 0,
    left = false;
  for (let i = 0; i < 30 * 30; i++) {
    city.tick(1 / 30, w, me);
    minX = Math.min(minX, fast.x);
    if (fast.blink < 0) left = true;
    if (pair(fast, slow, fast.shape, slow.shape)) touches++;
  }
  assert.ok(minX < -1, "se pasa al carril izquierdo: x " + minX.toFixed(2));
  assert.ok(left, "pone la luz de giro izquierda");
  assert.ok(fast.z < slow.z - 20, `lo pasó: rápido z ${fast.z.toFixed(0)}, lento z ${slow.z.toFixed(0)}`);
  assert.ok(fast.x > 1.2, "volvió a su carril: x " + fast.x.toFixed(2));
  assert.equal(touches, 0);
});

test("doblando a la izquierda espera al que viene de frente", () => {
  // Esquina en (0, 0): A viene del sur y dobla a la izquierda (oeste); B viene del norte derecho.
  const roads = [road(0, 200, 0, 0, "minor", 9), road(0, -200, 0, 0, "minor", 9), road(0, 0, -200, 0, "minor", 9)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const [south, north, west] = roads.map((r) => city.graph.edges.get(r));
  const a = city.spawn({ e: south, dir: 1, lane: 0, t0: 0, t1: south.len }, 170, { x: 2.25, z: 30, fx: 0, fz: -1 }, "sedan");
  a.v = 6;
  a.route.push({ e: west, dir: 1, lane: 0, t0: 0, t1: west.len, turn: Math.PI / 2, side: -1 });
  const b = city.spawn({ e: north, dir: 1, lane: 0, t0: 0, t1: north.len }, 140, { x: -2.25, z: -60, fx: 0, fz: 1 }, "sedan");
  b.v = 12;
  b.route.push({ e: south, dir: -1, lane: 0, t0: 0, t1: south.len, turn: 0, side: 0 });
  let first = false,
    blink = false,
    touches = 0,
    slowest = Infinity;
  for (let i = 0; i < 30 * 14; i++) {
    city.tick(1 / 30, w, far);
    // A se mete en el cruce antes de que B lo termine de pasar.
    if (Math.hypot(a.x, a.z) < 5 && b.z < 5) first = true;
    if (a.blink < 0) blink = true;
    if (b.z < 0) slowest = Math.min(slowest, a.v);
    if (pair(a, b, a.shape, b.shape)) touches++;
  }
  assert.ok(!first, "no se cruza delante del que viene de frente");
  assert.ok(slowest < 2, "frena a esperar: " + slowest.toFixed(1));
  assert.ok(blink, "pone el giro a la izquierda");
  assert.ok(a.x < -15 && b.z > 30, `después doblan los dos: A x ${a.x.toFixed(0)}, B z ${b.z.toFixed(0)}`);
  assert.equal(touches, 0);
});

test("el colectivo para en la parada unos segundos con el giro y sigue", () => {
  const roads = [road(0, 0, 0, -400, "secondary", 10)];
  const w = world(roads);
  // Parada del mapa base a la derecha de los que van hacia -z (x > 0), a la altura z = -200.
  w.tiles.get("0,0").busStops = [[6.5, -200]];
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const e = city.graph.edges.get(roads[0]);
  assert.deepEqual(e.stops, [{ t: 200, dir: 1 }]);
  const bus = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 100, { x: 2.5, z: -100, fx: 0, fz: -1 }, "bus");
  bus.v = 10;
  const car = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 60, { x: 2.5, z: -60, fx: 0, fz: -1 }, "sedan");
  car.v = 10;
  let stopped = 0,
    lit = 0,
    where = null;
  for (let i = 0; i < 30 * 35; i++) {
    city.tick(1 / 30, w, far);
    if (bus.v < 0.1 && bus.z < -150) {
      stopped += 1 / 30;
      where ??= bus.z;
      // Guiño derecho parado; izquierdo, cerradas las puertas, para salir.
      if (bus.blink === (bus.mete ? -1 : 1)) lit += 1 / 30;
    }
  }
  assert.ok(stopped > 4.5 && stopped < 14, "parado " + stopped.toFixed(1) + " s");
  assert.ok(Math.abs(where + 200) < 6, "en la parada: z " + where?.toFixed(1));
  assert.ok(lit > stopped * 0.9, "con el giro del lado que va");
  assert.ok(bus.z < -240, "sigue: z " + bus.z.toFixed(0));
  // El de atrás lo pasa por la otra mano, que está libre, y vuelve a la suya.
  assert.ok(car.z < bus.z - 10 && Math.abs(car.x - 2.5) < 0.3, `el auto lo pasó y volvió: z ${car.z.toFixed(0)}, x ${car.x.toFixed(1)}`);
});

test("en ruta de doble mano pasa al camión por la mano contraria y, si viene uno de frente, espera", () => {
  // Ruta de 7,5 m de doble mano (un carril por mano): la mano de los que van a -z, a x > 0.
  for (const oncoming of [false, true]) {
    const roads = [road(0, 0, 0, -3000, "trunk", 7.5)];
    const w = world(roads);
    const city = new City(null, { count: 0 });
    // Sólo estos tres: ni aparecen otros ni se saca al más lejano.
    city.manage = () => {};
    city.tick(0, w, far);
    const e = city.graph.edges.get(roads[0]);
    const r = () => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len });
    const truck = city.spawn(r(), 220, { x: 1.9, z: -220, fx: 0, fz: -1 }, "truck");
    truck.pace = 0.5;
    truck.v = 11;
    const car = city.spawn(r(), 150, { x: 1.9, z: -150, fx: 0, fz: -1 }, "sedan");
    car.pace = 1;
    car.v = 22;
    let other = null;
    if (oncoming) {
      other = city.spawn({ e, dir: -1, lane: 0, t0: 0, t1: e.len }, e.len - 480, { x: -1.9, z: -480, fx: 0, fz: 1 }, "sedan");
      other.v = 25;
    }
    let minX = Infinity,
      minXmeet = Infinity,
      touches = 0;
    for (let i = 0; i < 30 * 40; i++) {
      city.tick(1 / 30, w, { x: 60, z: car.z - 120, h: 0, vx: 0, vz: 0 });
      minX = Math.min(minX, car.x);
      // Mientras el de frente no lo cruzó, no sale de su mano.
      if (other && other.z < car.z) minXmeet = Math.min(minXmeet, car.x);
      if (pair(car, truck, car.shape, truck.shape) || (other && pair(car, other, car.shape, other.shape))) touches++;
    }
    assert.equal(touches, 0);
    assert.ok(minX < -0.5, "sale a la otra mano: x " + minX.toFixed(2));
    assert.ok(car.z < truck.z - 15 && car.x > 1.2, `lo pasó y volvió: z ${car.z.toFixed(0)} / ${truck.z.toFixed(0)}, x ${car.x.toFixed(2)}`);
    if (oncoming) assert.ok(minXmeet > 1, "salió con uno de frente: x " + minXmeet.toFixed(2));
  }
});

test("desde el acceso a la autopista se mete detrás del que viene", () => {
  // Autopista de mano única hacia -z (dos carriles) y un acceso que entra por la derecha en z = -500.
  const ramp = road(14, -330, 0, -500, "motorway", 4.5, 1);
  ramp.ramp = true;
  const roads = [road(0, 0, 0, -500, "motorway", 7.5, 1), road(0, -500, 0, -1500, "motorway", 7.5, 1), ramp];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const [m1, m2, a] = roads.map((s) => city.graph.edges.get(s));
  assert.ok(a.ramp && a.speed <= 70 / 3.6 + 1e-6, "el acceso va a 70");
  const main = city.spawn({ e: m1, dir: 1, lane: 0, t0: 0, t1: m1.len }, 290, { x: 1.9, z: -290, fx: 0, fz: -1 }, "sedan");
  main.v = 22;
  main.route.push({ e: m2, dir: 1, lane: 0, t0: 0, t1: m2.len, turn: 0, side: 0 });
  const joining = city.spawn({ e: a, dir: 1, lane: 0, t0: 0, t1: a.len }, 20, { x: 12.3, z: -350, fx: -0.08, fz: -1 }, "sedan");
  joining.v = 18;
  joining.route.push({ e: m2, dir: 1, lane: 0, t0: 0, t1: m2.len, turn: 0.08, side: -1 });
  let touches = 0,
    order = null;
  for (let i = 0; i < 30 * 20; i++) {
    city.tick(1 / 30, w, { x: 60, z: main.z, h: 0, vx: 0, vz: 0 });
    if (pair(main, joining, main.shape, joining.shape)) touches++;
    // Quién pasa primero por la punta del acceso.
    if (!order && main.z < -500) order = "autopista";
    if (!order && joining.z < -500) order = "acceso";
  }
  assert.equal(touches, 0);
  assert.equal(order, "autopista", "el que viene por la autopista pasa primero");
  assert.ok(joining.z < -600 && joining.z > main.z, `después entra detrás: ${joining.z.toFixed(0)} / ${main.z.toFixed(0)}`);
});

test("el semi: el remolque sigue al tractor en la esquina y no se mete en calles chicas", () => {
  // Avenida hacia -z que en (0, -300) sigue derecho, o dobla a una calle chica (oeste) o a otra
  // avenida (este).
  const roads = [road(0, 0, 0, -300, "primary", 14), road(0, -300, 0, -400, "minor", 8), road(0, -300, -300, -300, "minor", 8), road(0, -300, 300, -300, "secondary", 12)];
  const w = world(roads);
  for (let k = 0; k < 4; k++) {
    const city = new City(null, { count: 0, seed: 11 + k });
    city.tick(0, w, far);
    const e = city.graph.edges.get(roads[0]);
    const semi = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 120, { x: 3.4, z: -120, fx: 0, fz: -1 }, "semi");
    semi.v = 10;
    assert.ok(semi.tr, "tiene remolque");
    let far2 = [Infinity, 0],
      bend = 0,
      ranks = new Set();
    for (let i = 0; i < 30 * 40 && !semi.remove; i++) {
      city.tick(1 / 30, w, { x: 60, z: semi.z, h: 0, vx: 0, vz: 0 });
      ranks.add(semi.route[0].e.rank);
      // El remolque va enganchado: su centro a una distancia del tractor que casi no cambia.
      const d = Math.hypot(semi.tr.x - semi.x, semi.tr.z - semi.z);
      far2 = [Math.min(far2[0], d), Math.max(far2[1], d)];
      bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(semi.tr.h - semi.h), Math.cos(semi.tr.h - semi.h))));
    }
    assert.ok(![...ranks].some((r) => r < 3), "se metió en una calle chica: " + [...ranks]);
    assert.ok(far2[1] - far2[0] < 1.5 && far2[0] > 3, "distancia al remolque " + far2.map((v) => v.toFixed(1)));
    assert.ok(bend > 0.3 && bend < 1.4 && Math.abs(Math.atan2(Math.sin(semi.tr.h - semi.h), Math.cos(semi.tr.h - semi.h))) < 0.15, "quiebre " + bend.toFixed(2));
  }
});

test("la moto avanza entre las filas de autos parados sin tocarlos", () => {
  // Mano única de dos carriles hacia -z: carriles a x = 1,9 (derecho) y -1,9; la línea entre los dos, x = 0.
  const roads = [road(0, 0, 0, -800, "primary", 7.5, 1)];
  const w = world(roads);
  const city = new City(null, { count: 0 });
  city.tick(0, w, far);
  const e = city.graph.edges.get(roads[0]);
  const stopped = [];
  for (const [lane, x] of [[0, 1.9], [1, -1.9]])
    for (const t of [200, 207]) {
      const c = city.spawn({ e, dir: 1, lane, t0: 0, t1: e.len }, t, { x, z: -t, fx: 0, fz: -1 }, "sedan");
      c.v = 0;
      c.pace = 0.002;
      stopped.push(c);
    }
  const moto = city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 180, { x: 1.9, z: -180, fx: 0, fz: -1 }, "moto");
  moto.v = 3;
  let touches = 0,
    minX = Infinity;
  for (let i = 0; i < 30 * 20; i++) {
    city.tick(1 / 30, w, { x: 60, z: moto.z, h: 0, vx: 0, vz: 0 });
    minX = Math.min(minX, moto.x);
    for (const c of stopped) if (pair(moto, c, moto.shape, c.shape)) touches++;
  }
  assert.equal(touches, 0);
  assert.ok(minX < 1, "va por la línea entre carriles: x " + minX.toFixed(2));
  assert.ok(moto.z < -212, "quedó adelante de los parados: z " + moto.z.toFixed(0));
});

// Todo el grafo de una vez (en el juego se arma de a poco entre cuadros).
function graphOf(tiles, size) {
  const g = new Graph();
  g.build(tiles, size);
  return { g, nodes: [...g.nodes.values()].flat() };
}

test("grafo: dos calles largas que se cruzan sin vértice hacen una esquina, y una T también", () => {
  // Como simplifica el mapa base: la de 400 m no tiene vértice en ninguno de los dos cruces.
  const larga = road(0, 0, 400, 0),
    cruza = road(100, -80, 100, 80),
    termina = road(300, 0.4, 300, 90);
  const { g, nodes } = graphOf([{ roads: [larga, cruza, termina], mx: 0, mz: 0 }]);
  const en = (x, z) => nodes.find((n) => Math.hypot(n.x - x, n.z - z) < 1);
  assert.equal(en(100, 0).edges.length, 4);
  assert.equal(en(300, 0).edges.length, 3);
  assert.equal(g.edges.size, 6, "la larga queda en tres arcos y la que cruza en dos");
  assert.equal(g.edges.get(larga).seg, larga);
});

test("grafo: un puente no hace esquina con la calle de abajo, ni una autopista sin vértice", () => {
  const puente = road(0, 0, 200, 0, "primary", 12);
  Object.assign(puente, { bridge: true, start: 6, end: 6, lengthM: 200 });
  const abajo = road(100, -80, 100, 80),
    // Un vértice de la de abajo justo donde pasa el puente (y otro puente con vértice ahí): tampoco se pegan.
    otra = road(200, 0, 200, 80),
    autopista = road(-50, 40, 400, 40, "motorway", 13, 1);
  const { nodes } = graphOf([{ roads: [puente, abajo, otra, autopista], mx: 0, mz: 0 }]);
  assert.ok(nodes.every((n) => n.edges.length < 3), "ningún cruce");
  assert.equal(nodes.filter((n) => Math.hypot(n.x - 200, n.z) < 1).length, 2, "dos nudos en el mismo lugar, uno arriba y otro abajo");
});

test("grafo: la copia de la calle que trae la tesela vecina no se duplica y las dos se unen en el borde", () => {
  // Borde en x = 500. Cada tesela trae la misma calle hasta 31 m pasado el borde, redondeada por su lado.
  const A = { roads: [road(300, 10, 531, 10), road(520, -50, 520, 60)], mx: 0, mz: 0, X: 0, Z: -250 },
    B = { roads: [road(469, 10.4, 700, 10.4), road(520, -50, 520, 60)], mx: 0, mz: 0, X: 500, Z: -250 };
  const { g, nodes } = graphOf([A, B], 500);
  const largo = [...g.edges.values()].reduce((s, e) => s + e.len, 0);
  assert.ok(Math.abs(largo - 510) < 1, `sin copias: ${largo.toFixed(1)} m`);
  assert.equal(nodes.find((n) => Math.abs(n.x - 500) < 1).edges.length, 2);
  assert.equal(nodes.find((n) => Math.hypot(n.x - 520, n.z - 10.4) < 1).edges.length, 4);
  // Y al irse una tesela, la otra queda sola.
  g.drop(A);
  assert.equal(g.edges.size, 4);
});

test("cuadrícula de tramos largos sin vértices en los cruces: ceden y no se pisan", () => {
  const roads = [];
  for (let i = -3; i <= 3; i++) roads.push(road(i * 100, -300, i * 100, 300, "minor", 9), road(-300, i * 100, 300, i * 100, "minor", 8, i % 2 ? 1 : -1));
  const w = world(roads),
    city = new City(null, { count: 30 }),
    me = { x: 50, z: 50, h: 0, vx: 0, vz: 0 };
  let cruces = 0,
    toques = 0;
  const separate = city.separate.bind(city);
  city.separate = () => {
    for (let i = 0; i < city.cars.length; i++)
      for (let j = i + 1; j < city.cars.length; j++) if (pair(city.cars[i], city.cars[j], city.cars[i].shape, city.cars[j].shape)) toques++;
    separate();
  };
  const nudo = new Map();
  for (let k = 0; k < 30 * 60; k++) {
    w.clock += 1 / 30;
    city.tick(1 / 30, w, me);
    for (const c of city.cars) {
      const e = c.route[0].e;
      if (nudo.has(c.id) && nudo.get(c.id) !== e && nudo.get(c.id).seg !== e.seg) cruces++;
      nudo.set(c.id, e);
    }
  }
  assert.ok(cruces > 10, `doblan en las esquinas (${cruces})`);
  assert.ok(toques < 5, `toques ${toques}`);
});

test("el que pasa por el puente ni frena ni choca con el de abajo", () => {
  const puente = road(-200, 0, 200, 0, "primary", 12);
  Object.assign(puente, { bridge: true, start: 6, end: 6, lengthM: 400 });
  const abajo = road(0, 200, 0, -200, "primary", 12);
  const w = world([puente, abajo]),
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, w, far);
  const eP = city.graph.edges.get(puente),
    eA = city.graph.edges.get(abajo);
  const arriba = city.spawn({ e: eP, dir: 1, lane: 0, t0: 0, t1: eP.len }, 150, { x: -50, z: 3, fx: 1, fz: 0 }, "sedan"),
    quieto = city.spawn({ e: eA, dir: 1, lane: 0, t0: 0, t1: eA.len }, 197, { x: 3, z: 3, fx: 0, fz: -1 }, "sedan");
  arriba.v = 12;
  quieto.pace = 0;
  quieto.v = 0;
  let vmin = 99;
  for (let k = 0; k < 30 * 8; k++) {
    city.tick(1 / 30, w, far);
    quieto.v = 0;
    vmin = Math.min(vmin, arriba.v);
  }
  assert.ok(arriba.x > 20, "pasó por arriba");
  assert.ok(vmin > 9, `sin frenar (${vmin.toFixed(1)} m/s)`);
  // El auto propio, abajo, justo debajo de otro que está en el puente: no hay choque.
  arriba.x = 3;
  arriba.z = 60;
  arriba.lift = 6;
  assert.equal(city.collide({ x: 3, z: 60, h: 0, vx: 0, vz: -15, yaw: 0, lift: 0 }), 0);
  arriba.lift = 0;
  assert.ok(city.collide({ x: 3, z: 60, h: 0, vx: 0, vz: -15, yaw: 0, lift: 0 }) > 1, "a la misma altura sí");
});

test("no tapa la bocacalle: con la fila parada del otro lado espera antes de la esquina", () => {
  const roads = [road(0, 100, 0, 0, "primary", 10), road(0, 0, 0, -100, "primary", 10), road(-100, 0, 0, 0, "minor", 8), road(0, 0, 100, 0, "minor", 8)];
  const w = world(roads),
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, w, far);
  const [a, b] = roads.map((r) => city.graph.edges.get(r));
  const c = city.spawn({ e: a, dir: 1, lane: 0, t0: 0, t1: a.len }, 40, { x: 2.5, z: 60, fx: 0, fz: -1 }, "sedan"),
    fila = city.spawn({ e: b, dir: 1, lane: 0, t0: 0, t1: b.len }, 10, { x: 2.5, z: -10, fx: 0, fz: -1 }, "sedan");
  c.route.push({ e: b, dir: 1, lane: 0, t0: 0, t1: b.len, turn: 0, side: 0 });
  for (let k = 0; k < 30 * 15; k++) {
    fila.v = 0;
    fila.x = 2.5;
    fila.z = -10;
    city.tick(1 / 30, w, far);
  }
  // La cola del parado queda en z = -7,8: detrás de él no entra un auto entero fuera del cruce.
  assert.ok(c.v < 0.1 && c.z - c.half > 4.4, `parado antes de la esquina (z ${c.z.toFixed(1)})`);
});

test("en la rotonda pasa primero el que ya está girando", () => {
  // Media rotonda: el anillo (mano única) pasa por (0, 0) y una calle entra desde su derecha.
  const roads = [road(-60, 0, 0, 0, "tertiary", 8, 1), road(0, 0, 60, 0, "tertiary", 8, 1), road(0, 60, 0, 0, "tertiary", 8, 1)];
  roads[0].ring = roads[1].ring = {};
  const w = world(roads),
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, w, far);
  const [r1, r2, entra] = roads.map((r) => city.graph.edges.get(r));
  const gira = city.spawn({ e: r1, dir: 1, lane: 0, t0: 0, t1: r1.len }, 30, { x: -30, z: 2, fx: 1, fz: 0 }, "sedan"),
    llega = city.spawn({ e: entra, dir: 1, lane: 0, t0: 0, t1: entra.len }, 30, { x: 2, z: 30, fx: 0, fz: -1 }, "sedan");
  gira.route.push({ e: r2, dir: 1, lane: 0, t0: 0, t1: r2.len, turn: 0, side: 0 });
  gira.v = llega.v = 8;
  let vmin = 99,
    primero = null;
  for (let k = 0; k < 30 * 6; k++) {
    city.tick(1 / 30, w, far);
    if (gira.x < 5) vmin = Math.min(vmin, gira.v);
    if (!primero && gira.x > 2) primero = "gira";
    if (!primero && llega.z < 2) primero = "llega";
  }
  assert.equal(primero, "gira");
  assert.ok(vmin > 5, `el de la rotonda no frena (${vmin.toFixed(1)} m/s)`);
});

test("no aparecen adentro del cuadro ni se meten en una calle sin salida si hay otra", () => {
  const roads = [...grid(), road(100, 100, 150, 150, "minor", 8)]; // una cortada en la esquina (100, 100)
  const w = world(roads),
    city = new City(null, { count: 24 }),
    me = { x: 0, z: 40, h: 0, vx: 0, vz: 0 },
    eye = { x: 0, z: 40, fx: 0, fz: -1 };
  let last = 0,
    vistos = 0,
    cortada = 0;
  for (let k = 0; k < 30 * 90; k++) {
    w.clock += 1 / 30;
    const t = k / 30;
    [eye.fx, eye.fz] = [Math.sin(t / 5), -Math.cos(t / 5)];
    city.tick(1 / 30, w, me, eye);
    for (const c of city.cars) {
      if (c.id > last && k > 0) {
        const d = Math.hypot(c.x - eye.x, c.z - eye.z);
        if (d < 230 && ((c.x - eye.x) * eye.fx + (c.z - eye.z) * eye.fz) / d > 0.4) vistos++;
      }
      if (c.route[0].e.seg === roads.at(-1) && c.route[0].dir === 1) cortada++;
    }
    last = city.ids;
  }
  assert.equal(vistos, 0);
  assert.equal(cortada, 0);
});

test("en pausa (dt = 0) no se rompe ninguna cuenta", () => {
  const roads = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j < 3; j++) roads.push(road(i * 100, j * 100, i * 100, (j + 1) * 100, "primary", 14), road(j * 100, i * 100, (j + 1) * 100, i * 100));
  const w = world(roads),
    city = new City(null, { count: 24, seed: 3 }),
    me = { x: 2, z: 0, h: 0, vx: 0, vz: -9, yaw: 0 };
  let most = 0;
  for (let i = 0; i < 900; i++) {
    const dt = i < 5 || i % 7 < 3 ? 0 : 1 / 30;
    me.z += me.vz * dt;
    const before = city.cars.map((c) => [c, c.v, c.acc]);
    city.tick(dt, w, me);
    if (!dt && i > 20) for (const [c, v, acc] of before) if (c.state === "drive") assert.ok(c.v === v && c.acc === acc, "cambió en pausa");
    city.collide(me);
    most = Math.max(most, city.cars.length);
    assert.ok(Number.isFinite(city.meAcc ?? 0) && Number.isFinite(me.x + me.z + me.vx + me.vz + me.yaw), "auto propio " + i);
    for (const c of city.cars) assert.ok(Number.isFinite(c.v + c.x + c.z + c.vx + c.vz + c.h + (c.acc ?? 0)), `auto ${c.id} en ${i}`);
  }
  assert.ok(most > 4, "hubo tránsito: " + most);
});

test("seguir al de adelante: no clava los frenos por uno que se mete andando parejo, y sí si ése frena", () => {
  const P = { a: 1.7, b: 2.4, s0: 2.2, T: 1.3 };
  // Se le metió uno a 12 m a la misma velocidad: el IDM pedía más de 6 m/s².
  assert.ok(follow(20, 30, 12, 20, 0, P) > -2, "parejo " + follow(20, 30, 12, 20, 0, P));
  assert.ok(follow(20, 30, 12, 20, -5, P) < -4.5, "frenando " + follow(20, 30, 12, 20, -5, P));
  // Uno parado lejos: con tiempo; nunca un número inválido, ni pegado ni quieto.
  assert.ok(follow(20, 30, 120, 0, 0, P) > -3);
  for (const g of [-3, 0, 0.1, 5, 1e3, Infinity]) for (const v of [0, 0.01, 30]) for (const u of [0, 15]) for (const a of [-8, 0, 2]) assert.ok(Number.isFinite(follow(v, 20, g, u, a, P)));
});

// Autopista de dos carriles hacia -z y un auto adelante a 15 m/s en el carril de la izquierda.
function lento(v = 15, kind = "motorway", w = 7.5, oneway = 1) {
  const s = road(0, 0, 0, -3000, kind, w, oneway),
    wd = world([s]),
    city = new City(null, { count: 0 });
  city.tick(0, wd, far);
  const e = city.graph.edges.get(s),
    lane = oneway ? 1 : 0,
    x = oneway ? -1.9 : w / 4,
    c = city.spawn({ e, dir: 1, lane, t0: 0, t1: e.len }, 100, { x, z: -100, fx: 0, fz: -1 }, "sedan");
  c.v = v;
  c.P.vmax = v;
  return { wd, city, c, x };
}

test("al que viene más rápido pegado atrás, o que toca bocina, lo dejan pasar", () => {
  for (const how of ["pegado", "bocina", "nada"]) {
    const { wd, city, c, x } = lento();
    for (let i = 0; i < 30 * 8; i++) {
      const me = { x, z: c.z + (how === "pegado" ? 12 : how === "bocina" ? 35 : 120), h: 0, vx: 0, vz: -c.v - 0.5, yaw: 0 };
      if (how === "bocina" && i === 30) assert.equal(city.honk(me), c);
      city.tick(1 / 30, wd, me);
    }
    assert.equal(c.route[0].lane, how === "nada" ? 1 : 0, how);
  }
});

test("con una sirena atrás se arriman y aflojan; la de la calle de al lado no los frena", () => {
  for (const [dx, yields] of [[0, true], [60, false]]) {
    const { wd, city, c, x } = lento(15, "primary", 12, 0);
    city.police = { level: 1, drive: () => {} };
    const cop = city.spawn({ ...c.route[0] }, 60, { x: x + dx, z: -60, fx: 0, fz: -1 }, "sedan", true);
    Object.assign(cop, { hunt: true, state: "chase", v: 25, vx: 0, vz: -25 });
    const v0 = c.v;
    let worst = 0;
    for (let i = 0; i < 90; i++) {
      cop.z = c.z + 40;
      city.tick(1 / 30, wd, far);
      worst = Math.min(worst, c.acc);
    }
    if (yields) assert.ok(c.v < v0 - 3 && c.shift < -0.2 && worst > -4.5, JSON.stringify([c.v, c.shift, worst]));
    else assert.ok(c.v > v0 - 1 && c.shift > -0.05, JSON.stringify([c.v, c.shift]));
  }
});

// Un camión lento y un auto que lo quiere pasar en una ruta de doble mano; `mas`: lo que trae la ruta; yo(car): el auto propio.
function pasando(mas, yo, secs = 25) {
  const s = Object.assign(road(0, 0, 0, -3000, "trunk", 7.5), mas),
    w = world([s]),
    city = new City(null, { count: 0 });
  city.manage = () => {};
  city.tick(0, w, far);
  const e = city.graph.edges.get(s),
    r = () => ({ e, dir: 1, lane: 0, t0: 0, t1: e.len }),
    truck = city.spawn(r(), 220, { x: 1.9, z: -220, fx: 0, fz: -1 }, "truck"),
    car = city.spawn(r(), 170, { x: 1.9, z: -170, fx: 0, fz: -1 }, "sedan");
  Object.assign(truck, { pace: 0.5, v: 11 });
  Object.assign(car, { pace: 1, v: 22 });
  let minX = Infinity;
  for (let i = 0; i < 30 * secs; i++) {
    city.tick(1 / 30, w, yo?.(car, i / 30) || { x: 60, z: car.z - 120, h: 0, vx: 0, vz: 0 });
    minX = Math.min(minX, car.x);
  }
  return { minX, car, truck };
}
test("con doble amarilla no se adelantan; con la mixta, sólo el que tiene la línea cortada de su lado", () => {
  assert.ok(pasando({}).minX < -0.5, "sin línea, pasa");
  assert.ok(pasando({ sinPaso: [[0, 3000]] }).minX > 0.8, "pasó con doble amarilla");
  assert.ok(pasando({ sinPaso: [[0, 3000]], mixta: [[0, 3000, 1]] }).minX > 0.8, "pasó con la amarilla de su lado");
  assert.ok(pasando({ sinPaso: [[0, 3000]], mixta: [[0, 3000, -1]] }).minX < -0.5, "la mixta lo dejaba pasar");
});
test("no sale a adelantarse si el auto propio viene rápido de atrás, ni vuelve al carril con él al lado", () => {
  const atras = pasando({}, (car) => ({ x: 1.9, z: car.z + 40, h: 0, vx: 0, vz: -34, yaw: 0 }), 8);
  assert.ok(atras.minX > 0.8, "se le cruzó: x " + atras.minX.toFixed(2));
  // Cuando ya está en la otra mano, el propio se pone a la par en el carril: se queda afuera.
  let junto = 0,
    menor = Infinity;
  pasando({}, (car) => {
    if (car.pass && car.x < -1) junto++;
    if (!junto || junto > 90) return null;
    junto++;
    menor = Math.min(menor, 1.9 - car.x);
    return { x: 1.9, z: car.z + 2, h: 0, vx: 0, vz: -car.v, yaw: 0 };
  });
  assert.ok(junto > 80 && menor > 2, `le volvió encima: a ${menor.toFixed(1)} m`);
});
test("al que lo pasan finito se corre un poco y, según el carácter, toca bocina o hace luces; una vez, no todo el tiempo", () => {
  let bocinas = 0,
    luces = 0,
    corre = 0;
  for (let k = 0; k < 12; k++) {
    const { wd, city, c } = lento(22, "trunk", 7.5, 0);
    c.temper = k / 11;
    let toco = 0,
      z = c.z + 40;
    for (let i = 0; i < 30 * 6; i++) {
      z -= 38 / 30;
      city.tick(1 / 30, wd, { x: c.x - 2.2, z, h: 0, vx: 0, vz: -38, yaw: 0 });
      if (c.horn) toco++, (c.horn = null);
      if (c.guino) luces = luces | (1 << k);
      corre = Math.max(corre, c.x - 1.875);
      assert.ok(c.acc > -3.5 && c.x < 2.8, "exagera");
    }
    assert.ok(toco <= 2);
    bocinas += toco > 0;
  }
  assert.ok(bocinas > 2 && bocinas < 12, "bocinas " + bocinas);
  assert.ok(luces && corre > 0.1, `luces ${luces}, se corre ${corre.toFixed(2)}`);
});

test("el vuelco avanza una sola vez por cuadro, y a un auto encimado con un acoplado se lo corre", () => {
  // El giro lo integra tumble; `drive` lo sumaba otra vez y caía al doble de velocidad.
  const { wd, city, c } = lento();
  Object.assign(c, { state: "stunned", timer: 99, sway: { roll: 0.2, wr: 3, pitch: 0, wp: 0, tumble: true } });
  const solo = { roll: 0.2, wr: 3, pitch: 0, wp: 0, tumble: true };
  city.tumble(c, solo, 1 / 30);
  city.drive(c, 1 / 30, far);
  assert.ok(Math.abs(c.sway.roll - solo.roll) < 1e-9, `${c.sway.roll} contra ${solo.roll}`);
  // separate mira también el remolque.
  const semi = city.spawn({ ...c.route[0] }, 400, { x: 1.9, z: -400, fx: 0, fz: -1 }, "semi"),
    auto = city.spawn({ ...c.route[0] }, 400, { x: semi.tr.x + 1.6, z: semi.tr.z, fx: 0, fz: -1 }, "sedan"),
    x = auto.x, donde = semi.x;
  assert.ok(pair(auto, semi.tr, auto.shape, semi.trShape), "arranca encimado");
  for (let i = 0; i < 5; i++) city.separate();
  assert.ok(auto.x > x + 0.3 && semi.x === donde, `el auto se corrió ${(auto.x - x).toFixed(2)} m y el camión ${(semi.x - donde).toFixed(2)}`);
});

test("todos los autos del tránsito tienen una sola forma: las propiedades nuevas se anotan al crearlos", () => {
  // Con cada auto armado en otro orden, V8 recompilaba `drive` todo el tiempo y el tránsito costaba el triple.
  const city = new City(null, { count: 40, seed: 3 }),
    w = world(grid()),
    formas = new Set();
  city.criollo = true;
  for (let i = 0; i < 40 * 30; i++) {
    w.clock += 1 / 30;
    city.tick(1 / 30, w, far);
    if (i % 30 === 0) for (const c of city.cars) formas.add(Object.keys(c).join());
  }
  assert.ok(city.cars.length > 20);
  assert.equal(formas.size, 1, `hay ${formas.size} formas: falta anotar una propiedad en spawn`);
});
