// Picadas (picadas.js): el rival que llega, la largada, quién gana, los semáforos que cortan, la policía y la pausa. Con el
// auto propio de verdad (rigid.js) y el tránsito de verdad (city.js) en una avenida inventada.
import test from "node:test";
import assert from "node:assert/strict";
import { City } from "../transito/city.js";
import { Police } from "../policia/police.js";
import { drive } from "../fisica/rigid.js";
import { vehicle, SEDAN, specFor } from "../fisica/physics.js";
import { signalState } from "../calles/signals.js";
import { tuned, PRESETS } from "../taller/tune.js";
import { Picadas, Cronometro, alcance, corrida, recta, faltaVerde, noche, sobre, ubicar, ARMADOS } from "./picadas.js";

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const near = (a, b, tol, msg = "") => assert.ok(Math.abs(a - b) <= tol, `${msg} ${a} no es ${b} ± ${tol}`);
function calle(x, z, u, v, kind, w, oneway = 0, extra = {}) {
  const r = [x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)];
  return Object.assign(r, { oneway, ...extra });
}
/**
 * Una avenida de una mano y tres carriles que va hacia -z, de z = 400 a z = -1400, con semáforo en z = 0. luces: otros
 * semáforos { z, offset }. ruta: autopista sin semáforos ni cruces.
 */
function mundo({ luces = [], ruta = false } = {}) {
  const roads = [],
    signals = [];
  for (let z = 400; z > -1400; z -= 100) roads.push(calle(0, z, 0, z - 100, ruta ? "motorway" : "primary", 10.5, 1, { laneCount: 3 }));
  if (!ruta)
    for (const { z, offset } of [{ z: 0, offset: 0 }, ...luces]) {
      const lado = [calle(-100, z, 0, z, "minor", 8), calle(0, z, 100, z, "minor", 8)];
      roads.push(...lado);
      const llega = roads.find((r) => r[5] === "primary" && r[3] === z);
      signals.push({ x: 0, z, offset, approaches: [{ ex: 0, ez: z, dx: 0, dz: -1, w: 10.5, road: llega, group: 0, back: 6 }, { ex: 0, ez: z, dx: 1, dz: 0, w: 8, road: lado[0], group: 1, back: 7 }] });
    }
  return { tiles: new Map([["0,0", { roads, signals, mx: 0, mz: 0 }]]), obstacles: () => [], height: () => 0, bump: () => null, clock: 0 };
}
/** El auto propio parado en el carril del medio, atrás de la línea, con el semáforo recién en rojo. */
function armar({ luces, ruta, puesta = { motor: 2, gomas: 1, escape: 2 }, semilla = 7, hour = 23, policia = false, v = 0 } = {}) {
  const world = mundo({ luces, ruta }),
    city = new City(null, { count: 0 }),
    police = policia ? new Police(city, { random: seeded(3) }) : null,
    dichos = [],
    guardado = new Map(),
    storage = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, x) => guardado.set(k, x) },
    pic = new Picadas({ random: seeded(semilla), storage }),
    p = vehicle(0, ruta ? 200 : 9, 0, false, tuned("gol", puesta));
  p.vz = -v;
  if (v > 20) p.gear = 4;
  pic.prob = () => 1; // siempre aparece uno
  world.clock = 18.2;
  const j = { world, city, police, pic, p, keys: {}, dichos, guardado, fases: [], choques: 0 };
  const ctx = () => ({ p, keys: j.keys, world, city, police, hour, limit: 60 / 3.6, say: (t) => dichos.push(t) });
  // Un cuadro como el de main.js.
  j.cuadro = (dt = 1 / 30) => {
    world.clock += dt;
    if (dt > 0) police?.tick(dt, world, p, { limit: 60 / 3.6 });
    city.tick(dt, world, p, { x: p.x, z: p.z + 7, fx: 0, fz: -1 });
    pic.tick(dt, ctx());
    const k = pic.pedales(p, j.keys);
    for (let h = dt; h > 1e-9; h -= 1 / 120) {
      drive(p, k, Math.min(h, 1 / 120), true, () => 0);
      if (city.collide(p, p.spec.m, p.spec.iz)) j.choques++;
    }
    pic.enVacio(p);
    if (pic.fase !== j.fases.at(-1)) j.fases.push(pic.fase);
    for (const c of city.cars) assert.ok(Number.isFinite(c.x + c.z + c.h + c.v), "número inválido");
    assert.ok(Number.isFinite(p.x + p.z + p.rpm + p.throttle), "número inválido en el propio");
  };
  j.hasta = (cond, seg = 40) => {
    for (let i = 0; i < seg * 30; i++) {
      j.cuadro();
      if (cond()) return i / 30;
    }
    assert.fail(`no pasó en ${seg} s; fases: ${j.fases.join(" > ")}`);
  };
  j.esperar = (s) => {
    for (let i = 0; i < s * 30; i++) j.cuadro();
  };
  j.verde = () => signalState(world.clock, 0, 0) === 0;
  // Freno de mano y acelerador hasta que acepta; después, sostener.
  j.aceptar = () => {
    j.hasta(() => pic.fase === "reto");
    j.keys = { Space: true, KeyW: true };
    j.hasta(() => pic.fase === "acordada", 4);
  };
  j.largar = (reaccion = 0.3) => {
    j.hasta(j.verde);
    j.esperar(reaccion);
    j.keys = { KeyW: true };
  };
  return j;
}

test("la recta: los tiempos de la ficha salen como los del auto de verdad", () => {
  for (const [modelo, puesta] of [["gol", {}], ["gol", PRESETS.Picadas], ["p208", ARMADOS[3]], ["corolla", ARMADOS[5]], ["r12", ARMADOS[1]], ["p504", ARMADOS[4]]]) {
    const C = tuned(modelo, puesta),
      p = vehicle(0, 0, 0, false, C);
    let t = 0,
      t100 = 0;
    for (let i = 0; i < 60; i++) drive(p, {}, 1 / 120, true, () => 0);
    const z = p.z;
    while (z - p.z < 400) {
      drive(p, { KeyW: true }, 1 / 120, true, () => 0);
      t += 1 / 120;
      if (!t100 && Math.hypot(p.vx, p.vz) > 100 / 3.6) t100 = t;
    }
    const r = corrida(C);
    near(r.t400 / t, 1, 0.045, `${modelo} 400 m`);
    near(r.t100 / t100, 1, 0.09, `${modelo} 0-100`);
  }
});

test("llega uno de atrás, se pone al lado, y te busca acelerando", () => {
  const j = armar();
  j.hasta(() => j.pic.fase === "reto");
  j.cuadro();
  const c = j.pic.rival;
  assert.ok(c.v < 0.4 && Math.abs(c.z - j.p.z) < 5, "no está a la par");
  near(Math.abs(c.x - j.p.x), 3.5, 0.6, "no está en el carril de al lado");
  assert.match(j.pic.hud.texto, /te busca/);
  assert.match(j.pic.hud.linea, /^(Gol|208|Uno|Ka|Corolla|Renault 12) preparado · se juegan \d+ de respeto/);
  assert.match(j.pic.hud.pie, /^«.+»$/);
  assert.deepEqual(j.pic.hud.luces.slice(0, 1), [1]);
  let max = 0;
  j.hasta(() => (max = Math.max(max, c.rpm)) > c.picada.spec.cut * 0.6, 5);
  // Ficha con escape abierto y pareja con la del jugador.
  assert.equal(c.picada.spec.escape, 1);
  near(corrida(c.picada.spec).t400 / corrida(j.p.spec).t400, 1, 0.09);
});

test("ignorarlo no cuesta nada: con el verde se va y no insiste enseguida", () => {
  const j = armar();
  j.hasta(() => j.pic.fase === "reto");
  j.hasta(j.verde);
  j.esperar(0.2);
  assert.equal(j.pic.fase, "nada");
  assert.equal(j.pic.hud, null);
  const z = j.pic.rival.z;
  j.esperar(6);
  assert.ok(j.pic.rival.z < z - 20, "no arrancó");
  assert.ok(!j.fases.includes("carrera"));
});

test("en vacío: suben las vueltas, el auto no se mueve y al soltar el freno sale", () => {
  const j = armar();
  j.aceptar();
  const z = j.p.z;
  let max = 0;
  for (let i = 0; i < 60; i++) {
    j.cuadro();
    max = Math.max(max, j.p.rpm);
  }
  assert.ok(max > 5000, "vueltas " + max);
  near(j.p.z, z, 0.05, "se movió");
  j.keys = {};
  j.esperar(2.5);
  assert.ok(j.p.rpm < 1300, "no bajó " + j.p.rpm);
  near(j.p.z, z, 0.05, "se movió");
  // Con la S también, y la S sola después no pone la reversa.
  j.keys = { KeyS: true, KeyW: true };
  j.esperar(0.6);
  assert.ok(j.p.rpm > 2500);
  assert.equal(j.p.gear, 1);
  j.largar(0.2);
  j.esperar(1.5);
  assert.ok(j.p.z < z - 3, "no salió");
});

test("también se acepta con la bocina, y sin rival al lado las teclas no cambian", () => {
  const j = armar();
  j.hasta(() => j.pic.fase === "reto");
  j.keys = { KeyQ: true };
  j.hasta(() => j.pic.fase === "acordada", 1);
  const libre = new Picadas({ random: seeded(1) }),
    k = { KeyW: true, Space: true };
  assert.equal(libre.pedales(j.p, k), k);
});

test("carrera entera: gana el que llega primero, los tiempos cierran y el rival anda lo que dice su ficha", () => {
  const j = armar({ puesta: PRESETS.Picadas });
  j.aceptar();
  // Contra uno bastante más lento.
  j.pic.rival.picada.spec = tuned("gol", ARMADOS[0]);
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "carrera", 1);
  const el = j.pic.rival,
    q = el.picada;
  Object.assign(q, { reaccion: 0.3, patina: 0, mano: 1 });
  q.st.tarde = 0;
  j.hasta(() => j.pic.fase === "fin", 40);
  const h = j.pic.hud;
  assert.equal(h.resultado, "gano");
  assert.equal(h.tiempos.D, 400);
  near(h.tiempos.reaccion, 0.3, 0.15, "reacción");
  near(h.tiempos.yo, corrida(j.p.spec).t400 + 0.3, 0.7, "mi tiempo");
  near(h.tiempos.el, corrida(q.spec).t400 + 0.3, 0.6, "el del rival");
  assert.equal(j.choques, 0);
  // Las marcas quedaron guardadas para el Gol.
  const m = j.pic.marcas("gol");
  near(m.c100, 5.8, 0.4, "0-100");
  near(m.m400, 14.1, 0.5, "400 m");
  // Después frena y vuelve a manejar como los demás.
  j.keys = { KeyS: true };
  j.esperar(8);
  assert.equal(j.pic.fase, "nada");
  assert.ok(el.v < 25, "sigue a " + el.v);
});

test("derrota: el más lento pierde y el tiempo del que ganó es menor", () => {
  const j = armar({ puesta: {} });
  j.aceptar();
  j.pic.rival.picada.spec = tuned("gol", PRESETS.Picadas);
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "fin", 40);
  const h = j.pic.hud;
  assert.equal(h.resultado, "perdio");
  assert.match(h.texto, /^Ganó /);
  assert.ok(h.tiempos.el < (h.tiempos.yo ?? Infinity));
});

test("largada en falso: salir antes del verde no vale; moverse medio metro, sí", () => {
  const j = armar();
  j.aceptar();
  j.keys = { KeyW: true };
  j.hasta(() => j.pic.fase === "fin", 3);
  assert.equal(j.pic.hud.resultado, "falsa");
  assert.ok(!j.verde());
  assert.ok(j.pic.rival.v < 0.5, "el rival no larga en rojo");
  const z = j.pic.rival.z;
  j.esperar(1);
  near(j.pic.rival.z, z, 0.3);
  const k = armar();
  k.aceptar();
  k.keys = { KeyW: true };
  k.esperar(0.2);
  k.keys = { Space: true };
  k.esperar(0.5);
  assert.equal(k.pic.fase, "acordada");
});

test("los semáforos que siguen cortan la picada antes y con lugar para frenar", () => {
  const C = tuned("gol", { motor: 2 }),
    t = corrida(C);
  const largo = (luces) => {
    const world = mundo({ luces }),
      city = new City(null, { count: 0 });
    city.graph.build(world.tiles.values());
    const e = ubicar(city.graph, 0, 9, 0).e,
      via = recta(e, 1, 900, { world }),
      linea = via.trabas[0].s;
    return { ...alcance({ ...via, trabas: via.trabas.slice(1) }, t, t, linea, 36), linea, via };
  };
  assert.equal(largo([]).D, 400);
  // Llegan en verde (al mismo tiempo que la primera, a los ~14 s): se corre todo. En rojo, se corta.
  assert.equal(largo([{ z: -200, offset: 0 }]).D, 400);
  const r = largo([{ z: -200, offset: 18 }]),
    corta = r.corta.s - r.linea;
  assert.equal(r.corta.tipo, "luz");
  assert.ok(r.D >= 100 && r.D + t.v[r.D] ** 2 / 12 < corta, `${r.D} de ${corta}`);
  // Una calle igual de grande que cruza sin semáforo, también.
  const w = mundo();
  w.tiles.get("0,0").roads.push(calle(-100, -300, 0, -300, "primary", 9), calle(0, -300, 100, -300, "primary", 9));
  const g = new City(null, { count: 0 }).graph;
  g.build(w.tiles.values());
  assert.ok(recta(ubicar(g, 0, 9, 0).e, 1, 900, { world: w }).trabas.some((q) => q.tipo === "cruce"));
});

test("con el próximo semáforo en rojo, el rival frena después de la meta y no lo pasa", () => {
  const j = armar({ luces: [{ z: -200, offset: 18 }] });
  j.aceptar();
  assert.ok(j.pic.D < 200, "largo " + j.pic.D);
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "fin", 30);
  j.keys = { KeyS: true };
  const c = j.pic.rival;
  while (signalState(j.world.clock, 18, 0) === 2) {
    j.cuadro();
    assert.ok(c.z > -200, "pasó en rojo: " + c.z);
  }
});

test("se pone en verde antes de contestar: no hay picada", () => {
  const j = armar();
  j.hasta(() => j.pic.fase === "reto");
  j.world.clock = 35.95;
  j.esperar(0.3);
  assert.equal(j.pic.fase, "nada");
  j.keys = { Space: true, KeyW: true };
  j.esperar(1);
  assert.equal(j.pic.fase, "nada");
  assert.ok(faltaVerde(18, { sig: { offset: 0 }, group: 0 }) === 18);
  assert.equal(faltaVerde(3, { sig: { offset: 0 }, group: 0 }), 0);
});

test("interrupciones: chocan al rival, te vas para otro lado, reaparecés", () => {
  const corriendo = () => {
    const j = armar();
    j.aceptar();
    j.largar(0.3);
    j.hasta(() => j.pic.fase === "carrera", 1);
    j.esperar(2);
    return j;
  };
  let j = corriendo();
  j.pic.rival.state = "crash";
  j.cuadro();
  assert.equal(j.pic.hud.resultado, "nula");
  j = corriendo();
  j.keys = { Space: true };
  j.hasta(() => j.pic.fase === "fin", 15);
  assert.equal(j.pic.hud.resultado, "perdio");
  j = corriendo();
  const c = j.pic.rival;
  j.p.x += 80;
  j.cuadro();
  assert.equal(j.pic.fase, "nada");
  assert.equal(j.pic.hud, null);
  assert.equal(c.picada, null);
  assert.equal(c.P.vmax, undefined);
  j = corriendo();
  j.city.clear();
  j.cuadro();
  assert.equal(j.pic.hud.resultado, "nula");
});

test("la policía: si los ve corriendo cae, el rival se borra y a vos te persiguen", () => {
  const j = armar({ policia: true });
  j.aceptar();
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "carrera", 1);
  // Un patrullero más adelante, por la misma avenida.
  const e = [...j.city.graph.near(0, -150, 5)].find((e) => e.kind === "primary" && e.az === -100);
  j.city.spawnCop({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, 60);
  j.hasta(() => j.police.level > 0, 20);
  j.esperar(0.1);
  assert.equal(j.pic.hud.resultado, "policia");
  assert.equal(j.police.why, "picada");
  assert.ok(j.police.active.length > 0, "nadie lo sigue");
  assert.equal(j.pic.rival.picada.modo, "huye");
  // Con un patrullero al lado del semáforo, nadie se anima.
  const k = armar({ policia: true });
  k.cuadro();
  const f = [...k.city.graph.near(0, 40, 5)].find((e) => e.kind === "primary");
  k.city.spawnCop({ e: f, dir: 1, lane: 0, t0: 0, t1: f.len }, 60);
  k.esperar(14);
  assert.ok(!k.fases.includes("reto"), k.fases.join());
});

test("la policía también corre al rival: uno se le va atrás, y si queda parado lo agarran", () => {
  for (const choca of [false, true]) {
    const j = armar({ policia: true, semilla: 26 });
    j.aceptar();
    j.largar(0.3);
    j.hasta(() => j.pic.fase === "carrera", 1);
    const e = [...j.city.graph.near(0, -150, 5)].find((e) => e.kind === "primary" && e.az === -100);
    for (const t of [40, 60]) j.city.spawnCop({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, t);
    j.hasta(() => j.police.level > 0, 20);
    const r = j.pic.rival;
    j.keys = { KeyS: true };
    j.hasta(() => j.city.cars.some((c) => c.presa === r), 12);
    const suyo = j.city.cars.filter((c) => c.presa === r);
    assert.equal(suyo.length, 1, "uno, y sólo uno, tras él");
    assert.ok(suyo[0].hunt && !j.police.active.includes(suyo[0]), "con la sirena, y no cuenta entre los que te siguen a vos");
    const dichos = [];
    let cayo = false;
    for (let i = 0; i < 80 * 30 && j.police.caza; i++) {
      // Se la puso contra algo: queda parado.
      if (choca && !cayo) Object.assign(r, { state: "stunned", timer: 9, v: 0, vx: 0, vz: 0 });
      j.cuadro();
      dichos.push(...j.police.events.splice(0).filter((e) => e.type === "cayo"));
      cayo ||= !!j.police.caza?.cayo;
    }
    assert.equal(cayo, choca);
    assert.equal(dichos.length, choca ? 1 : 0);
    if (choca) assert.equal(dichos[0].nombre, r.picada?.nombre ?? dichos[0].nombre);
    assert.equal(j.police.caza, null, "no lo corren para siempre");
    assert.ok(!j.city.cars.some((c) => c.presa), "el móvil queda libre");
  }
});

test("en pausa (dt = 0) no cambia nada ni da NaN", () => {
  const j = armar();
  j.aceptar();
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "carrera", 1);
  j.esperar(1.5);
  const foto = () => JSON.stringify([j.pic.fase, j.pic.t, j.pic.hud, j.pic.meta, j.p.x, j.p.z, j.p.rpm, j.pic.rival.v, j.pic.rival.P, j.pic.rival.rpm, j.pic.crono.corre]);
  const antes = foto();
  for (let i = 0; i < 20; i++) j.cuadro(0);
  assert.equal(foto(), antes);
  j.esperar(1);
  assert.equal(j.pic.fase, "carrera");
  assert.ok(j.pic.hud.tiempo > 2);
  // Y sin nada cargado tampoco se cae.
  const v = new Picadas();
  v.tick(0, {});
  v.tick(0.03, { p: j.p });
  assert.equal(v.hud, null);
});

test("en la ruta: se te arrima andando, aceptás con la bocina y largan al tercer bocinazo", () => {
  const j = armar({ ruta: true, v: 25 });
  // Mantiene ~90 km/h.
  const crucero = () => (j.keys = { ...j.keys, KeyW: Math.hypot(j.p.vx, j.p.vz) < 25 });
  j.pic.ruta = 19.9;
  j.hasta(() => (crucero(), j.pic.fase === "reto"), 16);
  assert.ok(j.pic.lanzada);
  j.keys.KeyQ = true;
  j.hasta(() => (crucero(), j.pic.fase === "cuenta"), 4);
  assert.equal(j.pic.rival.horn.length, 5);
  j.keys.KeyQ = false;
  const t = j.hasta(() => (crucero(), j.pic.fase === "carrera"), 4);
  near(t, 2, 0.2, "la cuenta");
  j.keys = { KeyW: true };
  j.hasta(() => j.pic.fase === "fin", 45);
  assert.ok(["gano", "perdio"].includes(j.pic.hud.resultado), j.pic.hud.texto);
  assert.ok(j.pic.hud.tiempos.D >= 200);
  assert.equal(j.pic.hud.tiempos.reaccion, null);
});

test("en la ruta de dos carriles, si viene uno de frente el rival afloja y no vale", () => {
  const j = armar({ v: 25 }),
    { tiles } = j.world,
    roads = [];
  for (let z = 400; z > -1400; z -= 100) roads.push(calle(0, z, 0, z - 100, "trunk", 7.3));
  tiles.set("0,0", { roads, signals: [], mx: 0, mz: 0 });
  Object.assign(j.p, { x: -1.8, z: 200, gear: 4 });
  const crucero = () => (j.keys = { ...j.keys, KeyW: Math.hypot(j.p.vx, j.p.vz) < 25 });
  crucero();
  j.cuadro();
  // El rival por su mano; vos, por la contramano, a la par.
  const en = (z) => [...j.city.graph.near(0, z, 5)].find((e) => e.az > z && e.bz <= z),
    e = en(j.p.z),
    c = j.city.spawn({ e, dir: 1, lane: 0, t0: 0, t1: e.len }, e.az - j.p.z, { x: 1.8, z: j.p.z, fx: 0, fz: -1 }, "hatch");
  c.v = 25;
  c.pace = 0.82;
  j.pic.preparar(c, { city: j.city, p: j.p });
  j.hasta(() => (crucero(), j.pic.fase === "reto"), 3);
  j.keys.KeyQ = true;
  j.hasta(() => (crucero(), j.pic.fase === "carrera"), 5);
  j.esperar(1);
  assert.equal(j.pic.fase, "carrera");
  const f = en(j.p.z - 300);
  j.city.spawn({ e: f, dir: -1, lane: 0, t0: 0, t1: f.len }, 50, { x: -1.8, z: f.az - 50, fx: 0, fz: 1 }, "sedan");
  j.hasta(() => j.pic.fase === "fin", 4);
  assert.equal(j.pic.hud.resultado, "nula");
  assert.match(j.pic.hud.texto, /de frente/);
  assert.ok(j.p.z > f.az - 50, "avisó tarde");
});

test("en la fila no hay picada: con un auto adelante tuyo, no te busca", () => {
  const j = armar();
  j.cuadro();
  j.p.z = 16;
  const e = [...j.city.graph.near(0, 40, 5)].find((e) => e.kind === "primary");
  j.city.spawn({ e, dir: 1, lane: 1, t0: 0, t1: e.len }, 91, { x: 0, z: 9, fx: 0, fz: -1 }, "sedan").v = 0;
  j.esperar(15);
  assert.ok(!j.fases.includes("reto"), j.fases.join());
});

test("las marcas: por modelo, sólo a fondo y desde parado, y aguantan lo guardado roto", () => {
  const datos = new Map([["picadas:gol", "{roto"]]),
    storage = { getItem: (k) => datos.get(k) ?? null, setItem: (k, x) => datos.set(k, x) },
    c = new Cronometro(storage);
  assert.deepEqual(c.marcas("gol"), { c100: null, m400: null, v400: null });
  const correr = (puesta, k = () => ({ KeyW: true }), previo = {}) => {
    const p = vehicle(0, 0, 0, false, tuned("gol", puesta)),
      hechas = [];
    Object.assign(p, previo);
    for (let i = 0; i < 30 * 25; i++) {
      hechas.push(...c.tick(1 / 30, p));
      for (let n = 0; n < 4; n++) drive(p, i < 10 ? {} : k(i / 30), 1 / 120, true, () => 0);
    }
    return hechas;
  };
  assert.equal(correr({}, (t) => ({ KeyW: t < 4 || t > 6 })).length, 0, "soltó y marcó igual");
  let h = correr({});
  assert.deepEqual(h.map((x) => x.que), ["c100", "m400"]);
  near(h[0].t, 11.1, 0.2);
  near(h[1].t, 17.8, 0.2);
  assert.ok(h.every((x) => x.mejor));
  h = correr(PRESETS.Picadas);
  assert.ok(h.every((x) => x.mejor));
  h = correr({});
  assert.ok(h.every((x) => !x.mejor));
  near(c.marcas("gol").c100, 5.8, 0.2);
  assert.equal(c.marcas("p208").c100, null);
  assert.equal(correr({}, undefined, { drift: true }).length, 0);
});

test("de noche más que de día, y la lluvia alarga los tiempos", () => {
  assert.equal(noche(23), 1);
  assert.equal(noche(3), 1);
  assert.equal(noche(14), 0.25);
  assert.ok(noche(20.5) > noche(19.5));
  for (let h = 0; h < 24; h += 0.1) assert.ok(noche(h) >= 0.25 && noche(h) <= 1);
  const C = tuned("gol", PRESETS.Picadas);
  assert.ok(corrida(C, 0, 0.68).t400 > corrida(C).t400 + 0.3);
  assert.ok(corrida(SEDAN).t100 > 9 && corrida(specFor("r12")).t100 > 12);
  assert.ok(sobre({ tramos: [{ e: { ax: 0, az: 0, bx: 0, bz: -100, ux: 0, uz: -1, len: 100 }, dir: 1, s: 0 }] }, 2, -40).s === 40);
});

test("chocar después de cruzar la meta no quita la victoria", () => {
  const j = armar({ ruta: true, v: 25 });
  const crucero = () => (j.keys = { ...j.keys, KeyW: Math.hypot(j.p.vx, j.p.vz) < 25 });
  j.pic.ruta = 19.9;
  j.hasta(() => (crucero(), j.pic.fase === "reto"), 16);
  j.keys.KeyQ = true;
  j.hasta(() => (crucero(), j.pic.fase === "carrera"), 8);
  j.keys = { KeyW: true };
  j.esperar(1);
  // Como si ya hubiera cruzado, con el rival todavía en carrera.
  j.pic.yo.t = j.pic.t;
  j.pic.yo.v = 40;
  j.p.wreckT = 20;
  j.hasta(() => j.pic.fase === "fin", 3);
  assert.equal(j.pic.hud.resultado, "gano", j.pic.hud.texto);
});

test("en la ruta: un preparado suelto que anda lejos no ocupa el lugar del que viene a buscarte", () => {
  const j = armar({ ruta: true, v: 25 }),
    crucero = () => (j.keys = { KeyW: Math.hypot(j.p.vx, j.p.vz) < 25 });
  j.cuadro();
  const g = j.city.graph,
    e = [...g.near(0, 20, 60)].find((e) => !e.dead && Math.abs((e.az + e.bz) / 2 - 20) < 60),
    c = j.city.spawn({ e, dir: 1, lane: 1, t0: 0, t1: e.len }, 10, { x: 0, z: e.az - 10, fx: 0, fz: -1 }, "hatch");
  assert.ok(c);
  c.v = 25;
  j.pic.preparar(c, { city: j.city, p: j.p });
  j.pic.ruta = 19.9;
  j.hasta(() => (crucero(), j.pic.rival && j.pic.rival !== c), 12);
  assert.ok(j.pic.rival.picada.vino);
  assert.equal(c.picada, null); // el otro vuelve a ser uno más
});

test("lo que se juega: al ganar suma respeto, queda en el historial con la calle, y en la próxima el mismo pide revancha", () => {
  const j = armar({ puesta: PRESETS.Picadas });
  for (const e of j.city.graph?.edges.values() || []) e.seg.name = "Avenida de Prueba";
  j.aceptar();
  const id = j.pic.rival.picada.id,
    vale = j.pic.rival.picada.vale;
  assert.ok(vale > 0);
  Object.assign(j.pic.rival.picada, { spec: tuned("gol", ARMADOS[0]), apura: 0 });
  j.largar(0.3);
  j.hasta(() => j.pic.fase === "fin", 40);
  const A = j.pic.ambiente;
  assert.equal(A.respeto, vale);
  assert.equal(A.historial.length, 1);
  assert.deepEqual([A.historial[0].r, A.historial[0].res, A.historial[0].pts], [id, "gano", vale]);
  assert.match(j.pic.hud.linea, new RegExp(`^\\+${vale} de respeto · `));
  assert.match(j.pic.hud.pie, /^«.+»$/);
  assert.ok(JSON.parse(j.guardado.get("picadas:ambiente")).respeto === vale, "guardado");
  // Otra vez el mismo, al lado.
  j.keys = {};
  assert.match(j.pic.presenta(j.pic.rival).texto, /quiere revancha$/);
  assert.equal(j.pic.rival.picada.vale, Math.round(1.5 * vale));
});

test("el ansioso larga antes del verde: sale de verdad, y la picada es tuya", () => {
  const j = armar();
  j.aceptar();
  j.pic.rival.picada.apura = 0.8;
  const z = j.pic.rival.z;
  j.hasta(() => j.pic.fase === "fin", 40);
  assert.equal(j.pic.hud.resultado, "gano");
  assert.match(j.pic.hud.texto, /largó antes$/);
  assert.ok(!j.verde() && z - j.pic.rival.z > 0.7, "se movió en rojo");
  assert.ok(j.pic.ambiente.respeto > 0);
});

test("la policía corta la picada: nadie gana ni pierde respeto", () => {
  const j = armar();
  j.aceptar();
  j.pic.ambiente.respeto = 50;
  j.pic.huir({ p: j.p, city: j.city });
  assert.equal(j.pic.ambiente.respeto, 50);
  assert.equal(j.pic.ambiente.historial.at(-1).res, "nula");
});

test("cada rival viene con su auto, y queda parejo con el tuyo", () => {
  for (const puesta of [{}, { motor: 2, gomas: 1, escape: 2 }, PRESETS.Picadas]) {
    const j = armar({ puesta });
    j.pic.ambiente.tope = 1000;
    const mio = corrida(j.p.spec, 0, 1, 400).t400,
      vistos = new Map();
    for (let i = 0; i < 60; i++) {
      const R = j.pic.quien({ p: j.p }),
        mejor = Math.min(...j.pic.fichas(R.auto, R).map((s) => Math.abs(corrida(s, 0, 1, 400).t400 / mio - 0.975)));
      vistos.set(R.id, mejor);
    }
    assert.ok(vistos.size >= 3, `sólo ${[...vistos.keys()]}`);
    assert.ok([...vistos.values()].filter((d) => d < 0.08).length / vistos.size > 0.6, JSON.stringify([...vistos]));
  }
});
