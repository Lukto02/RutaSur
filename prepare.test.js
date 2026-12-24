import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { allReady, Arrivals, distinct, Gate, newTextures, pace, Turns } from "./prepare.js";

const mesh = (mat, geo = new T.PlaneGeometry()) => new T.Mesh(geo, mat);
const later = () => {
  let done;
  const calls = [];
  const compile = (b) => {
    const list = [];
    b.traverse((o) => list.push(o));
    calls.push(list);
    return new Promise((ok, no) => (done = { ok, no }));
  };
  return { compile, calls, end: (e) => (e ? done.no(e) : done.ok()) };
};
const turn = () => new Promise((ok) => setTimeout(ok, 0));

test("una malla con material nuevo se ve recién cuando compiló, y la segunda igual espera la misma", async () => {
  const g = new Gate(),
    c = later(),
    mat = new T.MeshLambertMaterial(),
    a = mesh(mat),
    b = mesh(mat);
  g.hold([new T.Group().add(a)], c.compile);
  await turn();
  g.hold([b], c.compile);
  assert.deepEqual([a.layers.mask, b.layers.mask], [0, 0]);
  c.end();
  await g.settled();
  await turn();
  assert.deepEqual([a.layers.mask, b.layers.mask], [1, 1]);
  assert.equal(c.calls.length, 1);
  // Desde ahí las celdas con ese material salen en el mismo cuadro.
  const d = mesh(mat);
  g.hold([d], c.compile);
  assert.equal(d.layers.mask, 1);
});
test("el mismo material instanciado o con color es otro programa", async () => {
  const g = new Gate(),
    c = later(),
    mat = new T.MeshLambertMaterial();
  g.mark(mesh(mat));
  const inst = new T.InstancedMesh(new T.PlaneGeometry(), mat, 1);
  g.hold([inst, mesh(mat)], c.compile);
  await turn();
  assert.deepEqual(c.calls, [[inst]]);
  assert.equal(inst.layers.mask, 0);
  c.end(Error("sin placa"));
  await g.settled();
  await turn();
  assert.equal(inst.layers.mask, 1, "si falla se muestra igual");
});
test("sin compile (pruebas, sin placa) no esconde nada", () => {
  const m = mesh(new T.MeshBasicMaterial());
  new Gate().hold([m], undefined);
  assert.equal(m.layers.mask, 1);
});

// Cuadros y tareas a mano, con un reloj que sólo avanza cuando un paso "trabaja".
const bench = (budget) => {
  const frames = [],
    tasks = [],
    log = [];
  let clock = 0,
    n = 0;
  pace.tope = 24; // el del juego lo pone world.js
  const turns = new Turns(budget, { onFrame: (f) => frames.push(f), next: (f) => tasks.push(f), now: () => clock });
  const load = async (name, steps) => {
    for (const ms of steps) {
      await turns.wait(name === "r");
      log.push(n + name);
      clock += ms;
    }
  };
  const step = async () => {
    n++;
    for (const f of frames.splice(0)) f();
    await turn();
    while (tasks.length) (tasks.shift()(), await turn());
  };
  return { load, step, log };
};

test("turnos: con pasos cortos siguen todas las cargas en cada cuadro", async () => {
  const b = bench(24);
  for (const k of "abc") b.load(k, [8, 8]);
  await b.step();
  await b.step();
  assert.deepEqual(b.log, ["1a", "1b", "1c", "2a", "2b", "2c"]);
});

test("turnos: después de un paso largo el resto espera otro cuadro, y nadie se queda sin turno", async () => {
  const b = bench(24);
  b.load("a", [100, 100]);
  b.load("b", [100]);
  b.load("c", [8]);
  for (let k = 0; k < 4; k++) await b.step();
  assert.deepEqual(b.log, ["1a", "2b", "3c", "3a"]);
});

test("lo que llega solo a la escena espera su shader sólo si no hay otro vivo igual", async () => {
  const gate = new Gate(),
    arrivals = new Arrivals(),
    { compile, calls, end } = later();
  const one = () => mesh(new T.MeshLambertMaterial({ vertexColors: true }));
  const a = one(),
    b = one(),
    c = one();
  arrivals.add(a, gate, compile);
  assert.equal(a.layers.mask, 0);
  await turn();
  assert.equal(calls.length, 1);
  end();
  await gate.settled();
  await turn();
  assert.equal(a.layers.mask, 1);
  arrivals.add(b, gate, compile);
  assert.equal(b.layers.mask, 1);
  // Sin ninguno vivo three suelta el programa: el siguiente vuelve a esperar.
  a.material.dispose();
  b.material.dispose();
  arrivals.add(c, gate, compile);
  assert.equal(c.layers.mask, 0);
});
test("distinct: una malla por programa, y otra si cambia la variante o hace sombra", () => {
  const m = new T.MeshLambertMaterial(),
    otro = new T.MeshLambertMaterial(),
    a = mesh(m),
    b = mesh(m),
    c = mesh(m),
    d = new T.InstancedMesh(new T.PlaneGeometry(), m, 1),
    e = mesh([m, otro]);
  c.castShadow = true;
  assert.deepEqual(distinct(new T.Group().add(a, b, c, d, e)), [a, c, d, e]);
});
test("newTextures: cada textura cargada una vez, y de nuevo si cambió", () => {
  const sent = new WeakMap(),
    lista = new T.Texture({ width: 1, height: 1 }),
    sinImagen = new T.Texture();
  lista.needsUpdate = true;
  const g = new T.Group().add(mesh(new T.MeshLambertMaterial({ map: lista })), mesh(new T.MeshLambertMaterial({ map: lista, alphaMap: sinImagen })));
  assert.deepEqual(newTextures(g, sent), [lista]);
  assert.deepEqual(newTextures(g, sent), []);
  lista.needsUpdate = true;
  assert.deepEqual(newTextures(g, sent), [lista]);
});
test("allReady pide los uniforms de cada programa cuando terminó, no antes", async () => {
  let listo = false,
    pedidos = 0;
  const p = { program: {}, isReady: () => listo, getUniforms: () => (assert.ok(listo), pedidos++) },
    soltado = { program: undefined, isReady: () => true, getUniforms: () => assert.fail("ya no existe") };
  assert.equal(await allReady([p, soltado], { wait: async () => (listo = true) }), 0);
  assert.equal(pedidos, 1);
});
test("el ritmo de armado: a fondo si el auto llega pronto a lo que falta, suave si no", async () => {
  const { ritmo, llegada } = await import("./prepare.js");
  assert.equal(ritmo(10), 24);
  assert.equal(ritmo(25), 24);
  assert.ok(ritmo(32) > 14 && ritmo(32) < 24);
  assert.equal(ritmo(40), 14);
  assert.equal(ritmo(Infinity), 14);
  // La caja [100, 0] de lado 100, desde el (0, 50): en el camino, doblando y parado.
  assert.equal(llegada(0, 50, 200, 50, [100, 0, 100]), 20);
  assert.equal(llegada(0, 50, 0, 250, [100, 0, 100]), 30);
  assert.equal(llegada(0, 50, 0, 50, [100, 0, 100]), Infinity);
  assert.equal(llegada(0, 50, 100, 250, [100, 0, 100]) > 20, true);
});
test("turnos: una carga sola usa todo el tiempo del cuadro, no un paso por cuadro", async () => {
  const b = bench(24);
  b.load("a", [8, 8, 8, 8, 8]);
  await b.step();
  assert.deepEqual(b.log, ["1a", "1a", "1a"]);
  await b.step();
  assert.deepEqual(b.log, ["1a", "1a", "1a", "2a", "2a"]);
});
test("turnos: los retoques dejan pasar tres pasos de lo que falta por cada uno suyo, y no se quedan parados", async () => {
  const b = bench(32);
  b.load("r", [8, 8]);
  b.load("a", [8, 8, 8, 8, 8, 8]);
  for (let k = 0; k < 3; k++) await b.step();
  assert.deepEqual(b.log.map((l) => l.slice(1)).join(""), "aaaraaar");
  // Sin nada adelante, el retoque usa todo el tiempo.
  const c = bench(24);
  c.load("r", [8, 8, 8]);
  await c.step();
  assert.deepEqual(c.log, ["1r", "1r", "1r"]);
});

test("allReady: pasado el tiempo del cuadro cede el turno, y el canal que usa no deja la prueba colgada", async () => {
  assert.equal(await allReady([{ isReady: () => true }, { isReady: () => true }], { slice: -1 }), 0);
});
