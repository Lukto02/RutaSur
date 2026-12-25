// Vida de ruta (vida.js, vida-piezas.js): nafta, peajes, controles y goma pinchada.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { Vida, TANQUE, consumo, enSurtidor } from "./vida.js";
import { ControlModel } from "./vida-piezas.js";
import { placeTolls } from "../calles/peaje.js";
import { buildToll } from "../calles/peaje-dibujo.js";
import { vehicle, specFor } from "../fisica/physics.js";
import { drive, place } from "../fisica/rigid.js";
import { tuned, PRESETS } from "../taller/tune.js";
import { contact } from "../fisica/collide.js";
import { Forecourt } from "../barrios/forecourt.js";
import { City } from "../transito/city.js";
import { Police } from "../policia/police.js";
import { NUEVOS } from "../vehiculos/garaje.js";

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const H = 1 / 60;
const TODO = { nafta: "real", peajes: true, telepase: true, controles: true, gomas: "todo" },
  NADA = { nafta: "no", peajes: false, telepase: true, controles: false, gomas: "no" };
const caja = (json = null) => ({ json, getItem() { return this.json; }, setItem(k, v) { this.json = v; } });
const auto = (name = "gol", v = 0) => {
  const p = vehicle(0, 0, 0, false, specFor(name));
  p.vz = -v;
  return p;
};
/** Un mundo de mentira: quieto, con lo que se le pida. */
function armar(options, { random = seeded(7), storage = null, p = auto(), ...ctx } = {}) {
  const vida = new Vida({ random, storage, options: { ...NADA, ...options } }),
    dichos = [],
    c = { p, keys: {}, world: { station: () => null, nearest: () => ({ d: 0, w: 7.3, kind: "primary" }), tiles: new Map() }, police: null, hour: 14, tolls: [], say: (t) => dichos.push(t), ...ctx };
  // Pasa el tiempo; el auto va derecho a la velocidad que trae.
  const pasar = (secs, each) => {
    for (let i = 0; i < Math.round(secs / H); i++) {
      p.x += p.vx * H;
      p.z += p.vz * H;
      each?.(i * H);
      vida.tick(H, c);
    }
  };
  return { vida, c, p, dichos, pasar, dijo: (re) => dichos.some((d) => re.test(d)) };
}
const tecla = (w) => {
  w.c.keys = { KeyE: true };
  w.pasar(H);
  w.c.keys = {};
};

// ---------- Nafta ----------
/** Litros cada 100 km con el auto de verdad (rigid.js). ciclo(t): la velocidad que se busca (km/h). */
function gasta(C, ciclo, secs, desde = 0) {
  const p = vehicle(0, 0, 0, false, C),
    k = {};
  place(p, () => 0);
  let litros = 0,
    pie = 0,
    m = 0;
  for (let i = 0; i < secs * 120; i++) {
    const v = Math.hypot(p.vx, p.vz),
      dv = ciclo(i / 120) / 3.6 - v;
    // Un pie tranquilo: proporcional más integral.
    pie = Math.max(0, Math.min(0.9, pie + (dv * 0.12) / 120));
    k.gas = Math.max(0, Math.min(1, pie + dv * 0.12));
    k.KeyW = dv > -0.8;
    k.KeyS = dv < -1 && v > 0.5;
    k.frena = Math.min(1, -dv * 0.15);
    drive(p, k, 1 / 120, true, () => 0);
    if (i / 120 < desde) continue;
    litros += consumo(C, p.throttle, p.rpm) / 120;
    m += v / 120;
  }
  return (litros / m) * 1e5;
}
// Ciudad: arranques tranquilos (1,3 m/s²) hasta 42 y un semáforo de 12 s cada 40.
const ciudad = (t) => (t % 52 < 40 ? Math.min(42, 4 + (t % 52) * 4.7) : 0),
  ruta = () => 110;
for (const [name, enCiudad, enRuta] of [["gol", [8, 13], [6, 8.5]], ["p208", [8, 13], [6, 8.5]], ["r12", [7, 13], [6, 10]], ["corolla", [9, 14.5], [6, 9]], ["hilux", [9, 15], [8, 11.5]], ["p504", [9, 15], [7, 10.5]], ["furgon", [8, 14], [7, 10.5]], ...Object.entries(NUEVOS).map(([n, { mide }]) => [n, mide.ciudad, mide.ruta])])
  test(`consumo creíble: ${name}`, () => {
    const C = specFor(name),
      a = gasta(C, ciudad, 208),
      b = gasta(C, ruta, 110, 60);
    assert.ok(a > enCiudad[0] && a < enCiudad[1], `ciudad ${a.toFixed(1)}`);
    assert.ok(b > enRuta[0] && b < enRuta[1], `ruta ${b.toFixed(1)}`);
    // Parado en marcha, entre medio litro y litro y medio por hora.
    const idle = consumo(C, 0, C.idle) * 3600;
    assert.ok(idle > 0.4 && idle < 1.6, `ralentí ${idle.toFixed(2)} l/h`);
  });
test("un motor preparado gasta mucho más", () => {
  const plena = (C) => consumo(C, 1, C.up) * 3600,
    base = specFor("gol"),
    pista = tuned("gol", PRESETS.Pista),
    picadas = tuned("gol", PRESETS.Picadas);
  assert.ok(plena(pista) > 1.3 * plena(base), `${plena(pista)} contra ${plena(base)} l/h`);
  assert.ok(plena(picadas) > 1.7 * plena(base), `${plena(picadas)} contra ${plena(base)} l/h`);
  assert.ok(gasta(picadas, ciudad, 104) > 1.25 * gasta(base, ciudad, 104));
});
test("la reserva avisa una vez, sugiere la estación y se guarda el tanque", () => {
  const s = new Forecourt({ brand: "YPF", w: 18, d: 12, angle: 0 }, 0, -1500),
    storage = caja('{"tanques":{"gol":6.7}}'),
    w = armar({ nafta: "real" }, { storage, p: auto("gol", 30) });
  w.c.world.tiles.set("0,0", { stations: [s] });
  w.p.throttle = 1;
  w.p.rpm = 5000;
  w.pasar(30);
  assert.equal(w.dichos.filter((d) => /Reserva/.test(d)).length, 1);
  assert.match(w.vida.hud.aviso, /Reserva · YPF a /);
  assert.equal(w.vida.hud.accion.id, "marcar");
  tecla(w);
  assert.deepEqual([w.vida.eventos[0].t, w.vida.eventos[0].z], ["marcar", -1500]);
  w.vida.save();
  assert.ok(Math.abs(new Vida({ storage }).tanques.gol - w.vida.tanques.gol) < 1e-9);
});
test("se carga parando al lado del surtidor, sin tocar nada", () => {
  const s = new Forecourt({ brand: "YPF", w: 18, d: 12, angle: 0.4 }, 100, 50),
    [i, j] = s.islands()[0],
    [x, z] = s.point(i + 2.4, j),
    w = armar({ nafta: "real" }, { storage: caja('{"tanques":{"gol":10},"auxilio":false,"bidon":false}') });
  Object.assign(w.p, { x, z });
  w.c.world.station = () => s;
  assert.ok(enSurtidor(s, x, z) && !enSurtidor(s, ...s.point(i + 9, j + 9)));
  assert.ok(!s.obstacles(x, z, 3, []) && true);
  w.pasar(2);
  assert.ok(w.vida.hud.nafta.cargando && w.vida.hud.aviso === "Cargando");
  w.pasar(7);
  assert.ok(w.vida.tanques.gol > 0.99 * TANQUE.gol);
  assert.ok(w.dijo(/Tanque lleno/) && w.dijo(/Repusiste auxilio y bidón/));
  // Pasando de largo no carga.
  const q = armar({ nafta: "real" }, { storage: caja('{"tanques":{"gol":10}}'), p: Object.assign(auto("gol", 8), { x, z }) });
  q.c.world.station = () => s;
  q.pasar(0.5);
  assert.ok(q.vida.tanques.gol <= 10);
});
test("quedarse sin nafta: no acelera, se empuja, y con la E sale el bidón y después el auxilio", () => {
  const w = armar({ nafta: "real" }, { storage: caja('{"tanques":{"gol":0}}') }),
    p = w.p;
  place(p, () => 0);
  // Con la física de verdad.
  const andar = (secs, keys) => {
    w.c.keys = keys;
    for (let i = 0; i < secs * 60; i++) {
      w.vida.tick(H, w.c);
      for (let k = 0; k < 2; k++) drive(p, w.vida.mandos(keys), H / 2, true, () => 0);
    }
  };
  andar(12, { KeyW: true });
  const v = Math.hypot(p.vx, p.vz);
  assert.ok(v > 1 && v < 1.8, `empujando a ${v.toFixed(2)} m/s`);
  assert.ok(p.z < -8 && p.throttle < 0.01);
  andar(5, {});
  assert.ok(!p.push && Math.hypot(p.vx, p.vz) < 0.35, "se para solo");
  assert.equal(w.vida.hud.accion.id, "bidon");
  andar(0.1, { KeyE: true });
  andar(1, {});
  assert.ok(w.vida.hud.progreso > 0.2);
  andar(3, {});
  assert.ok(w.vida.tanques.gol > 4.9 && !w.vida.seco);
  andar(4, { KeyW: true });
  assert.ok(Math.hypot(p.vx, p.vz) > 5, "arranca");
  andar(6, { KeyS: true, Space: true });
  w.vida.tanques.gol = 0;
  Object.assign(p, vehicle(p.x, p.z, 0, false, p.spec));
  place(p, () => 0);
  andar(1, {});
  assert.equal(w.vida.hud.accion.id, "auxilio");
  andar(0.1, { KeyE: true });
  andar(11, {});
  assert.ok(w.vida.tanques.gol > 9.9);
});

// ---------- Peajes ----------
const calle = (x, z, u, v, w = 14.4, kind = "motorway", props = {}) => Object.assign([x, z, u, v, w, kind, Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)], { oneway: 0, ...props });
// Autopista hacia el norte (z negativo), cuatro carriles, con el peaje en z = -400.
function conPeaje(options, { v = 11, carril = 0, ...ctx } = {}) {
  const [t] = placeTolls([[0, 0, 0, 1, "Hudson"]], [calle(0, 0, 0, -1000, 14.4, "motorway", { oneway: 1, laneCount: 4 })], { at: () => [0.4, -400] }),
    group = new T.Group(),
    dibujo = buildToll(t, group, 0),
    p = Object.assign(auto("gol", v), { x: t.lanes[carril].x, z: 0 }),
    faltas = [],
    w = armar({ peajes: true, ...options }, { p, tolls: [t], police: { offence: (...a) => faltas.push(a) }, ...ctx });
  return { ...w, t, dibujo, faltas };
}
test("sin nafta y marcha atrás: con la automática el acelerador es la S; con la caja en la mano, la W, y la S sigue frenando", () => {
  const w = { seco: true, v: 5, p: { gear: -1, vx: 0, vz: 0, h: 0 } },
    keys = { KeyW: true, KeyS: true },
    pide = () => Vida.prototype.mandos.call(w, keys);
  assert.deepEqual(pide(), { ...keys, frena: 0 });
  for (const caja of ["secuencial", "manual"]) {
    w.p.caja = caja;
    assert.deepEqual(pide(), { ...keys, gas: 0 }, caja);
  }
});
test("el peaje respetado: con telepase se pasa a 40 sin tocar nada", () => {
  const w = conPeaje({}),
    l = w.t.lanes[0];
  let abierta = 0;
  w.pasar(45, () => (w.vida.solids().forEach((o) => assert.ok(!contact(w.p, o, { A: 1.95, W: 0.86, rr: 0.3 }), "tocó la barrera")), (abierta = Math.max(abierta, l.open))));
  assert.ok(w.p.z < -480 && abierta === 1 && l.open === 0 && l.roto === null);
  assert.equal(w.vida.eventos.length + w.faltas.length, 0);
  assert.ok(w.dijo(/Peaje Hudson a \d+ m · Pasá a 40/));
  // Ninguna isla sobre el camino.
  const islas = [];
  w.t.obstacles(w.p.x, -400, 10, islas);
  assert.ok(islas.filter((o) => o[4] === 1).length === w.t.lanes.length + 1);
  for (let z = -380; z > -420; z -= 1) for (const o of islas) assert.ok(!contact({ x: l.x, z, h: 0 }, o, { A: 2.6, W: 1.1, rr: 0.3 }));
});
test("sin telepase se para en la cabina", () => {
  const w = conPeaje({ telepase: false }),
    l = w.t.lanes[0];
  w.pasar(75, () => {
    const falta = w.p.z - l.z;
    if (falta > 3.2 && falta < 8 && !l.pago) w.p.vz = 0;
    else w.p.vz = -8;
  });
  assert.ok(w.dijo(/Buen viaje/) && w.p.z < -480 && l.roto === null);
  assert.equal(w.faltas.length, 0);
});
test("el peaje embestido: se rompe la barrera, queda la falta y después la reponen", () => {
  const w = conPeaje({}, { v: 33 }),
    l = w.t.lanes[0];
  w.pasar(20);
  assert.equal(w.vida.eventos.length, 1);
  const e = w.vida.eventos[0];
  assert.ok(e.t === "barrera" && Math.abs(e.z - l.z) < 0.1 && e.n[1] > 0.99);
  assert.deepEqual(w.faltas, [["peaje", 1]]);
  assert.ok(l.roto !== null);
  w.dibujo.show(10);
  w.p.vz = -30;
  w.pasar(130);
  assert.equal(l.roto, null);
});
test("despacio, la barrera baja es una pared y no se rompe", () => {
  const w = conPeaje({ telepase: false }, { v: 2 });
  w.p.z = -396;
  w.pasar(1);
  assert.equal(w.vida.solids().length > 0, true);
  assert.ok(w.vida.solids().some((o) => contact({ x: w.p.x, z: w.t.lanes[0].z + 1.9, h: 0 }, o)));
  assert.equal(w.vida.eventos.length, 0);
});
test("el tránsito abre su barrera", () => {
  const w = conPeaje({}, { v: 0 });
  w.p.z = -250;
  const l = w.t.lanes[2],
    c = { x: l.x, z: l.z + 14, h: 0, v: 9, vx: 0, vz: -9, len: 4.4, caja: { via: l, tele: false, pago: false } };
  w.c.cars = [c];
  // En efectivo, recién cuando pagó.
  w.pasar(1);
  assert.equal(l.open, 0);
  c.caja.pago = true;
  w.pasar(1);
  assert.equal(l.open, 1);
  assert.equal(w.t.lanes[1].open, 0);
});
test("dónde van las cabinas: cada mano en su calzada y nada sobre la colectora", () => {
  const norte = calle(0, 0, 0, -1000, 10.8, "motorway", { oneway: 1 }),
    sur = calle(-20, -1000, -20, 0, 10.8, "motorway", { oneway: 1 }),
    colectora = calle(16, 0, 16, -1000, 7, "tertiary"),
    doble = calle(300, 0, 300, -1000, 7.3, "primary"),
    puente = calle(600, 0, 600, -1000, 7.3, "primary", { bridge: true }),
    rows = [[0, 1, 0, 1, "N"], [0, 2, 180, 1, "S"], [0, 3, 0, 0, "D"], [0, 4, 180, 0, "D"], [0, 5, 0, 0, "P"]],
    lugar = { 1: [2, -500], 2: [-18, -500], 3: [300, -500], 4: [301, -520], 5: [600, -500] },
    ts = placeTolls(rows, [norte, sur, colectora, doble, puente], { at: (a, b) => lugar[b] });
  assert.deepEqual(ts.map((t) => t.name), ["N", "S", "D"]);
  assert.ok(ts[0].seg === norte && ts[0].lanes.length === 3 && ts[0].lanes.every((l) => l.uz === -1));
  assert.ok(ts[1].seg === sur && ts[1].lanes.every((l) => l.uz === 1));
  // Doble mano: el que va al norte, por la derecha (x mayor).
  const a = ts[2].lanes[0],
    b = ts[2].lanes.at(-1);
  assert.ok(ts[2].lanes.length === 4 && a.uz === -b.uz && (a.uz < 0 ? a.x > 300 : b.x > 300));
});
test("public/peajes.json: datos completos y dentro del país", () => {
  const d = JSON.parse(readFileSync(new URL("../../public/peajes.json", import.meta.url)));
  assert.match(d.licencia, /ODbL/);
  assert.ok(d.peajes.length > 200);
  for (const [lat, lon, h, one, name] of d.peajes) assert.ok(lat < -21 && lat > -56 && lon < -53 && lon > -74 && h >= 0 && h <= 360 && (one === 0 || one === 1) && typeof name === "string");
  // Los que pidió el usuario: Panamericana, Acceso Oeste, Buenos Aires-La Plata y RN 9 Rosario-Córdoba.
  for (const [lat, lon] of [[-34.4775, -58.6568], [-34.6309, -58.676], [-34.7743, -58.1638], [-32.8762, -61.1698]]) assert.ok(d.peajes.some((r) => Math.hypot(r[0] - lat, r[1] - lon) < 0.01), lat + "");
});

// ---------- Controles ----------
// Una ruta recta de verdad (city.js, police.js), de sur a norte.
function conControl(options = {}, { random = seeded(3), hour = 14, suerte = 0.9 } = {}) {
  const roads = [];
  for (let k = 0; k < 30; k++) roads.push(calle(0, 1000 - k * 200, 0, 800 - k * 200, 7.3, "primary", { maxspeed: 110 }));
  const world = { tiles: new Map([["0,0", { roads, signals: [], stations: [], mx: 9e3, mz: 9e3 }]]), obstacles: () => [], height: () => 0, bump: () => null, nearest: (x) => ({ d: Math.abs(x), w: 7.3, kind: "primary" }), station: () => null, clock: 0 },
    city = new City(null, { count: 0 }),
    police = new Police(city, { random: seeded(5) }),
    p = Object.assign(auto("gol", 25), { x: 1.8, z: 900 });
  for (let i = 0; i < 40; i++) city.tick(1 / 30, world, p);
  const puestos = [];
  police.post ??= (s) => (puestos.push(s), { puesto: true });
  const w = armar({ controles: true, ...options }, { random, p, world, police, hour });
  w.vida.proximo = 0.1;
  w.vida.r = () => suerte;
  w.pasar(3);
  return { ...w, police, city };
}
test("el control aparece lejos, avisa antes y sin seña se pasa despacio", () => {
  const w = conControl(),
    c = w.vida.control;
  assert.ok(c, "no apareció");
  const lejos = Math.hypot(c.x - w.p.x, c.z - w.p.z);
  assert.ok(lejos > 480, `a ${lejos.toFixed(0)} m`);
  let aviso = 0;
  w.pasar(80, () => {
    const d = w.p.z - c.z;
    if (!aviso && w.dijo(/Control policial/)) aviso = d;
    w.p.vz = d < 120 && d > -15 ? -11 : -25;
  });
  assert.ok(aviso > 250, `avisó a ${aviso.toFixed(0)} m`);
  assert.ok(w.dijo(/Te hacen seña · Seguí/));
  assert.ok(c.cop, "sin patrullero");
  assert.equal(w.police.level, 0);
  assert.equal(w.vida.control, null, "no se fue");
});
test("te paran: se espera al lado del agente y se sigue; con el faro roto de noche, te lo dicen", () => {
  for (const roto of [false, true]) {
    const w = conControl({}, { hour: 22, suerte: roto ? 0.9 : 0.1 }),
      c = w.vida.control;
    if (roto) w.p.damage = { lamps: [1, 0], dents: 1, engine: 0, toe: [0, 0, 0, 0] };
    w.pasar(70, () => {
      const d = w.p.z - c.z;
      w.p.vz = d < 4 && (c.parar || !c.mirado) ? 0 : d < 120 && d > -15 ? -10 : -25;
    });
    assert.ok(w.dijo(/Pará al lado del agente/));
    assert.ok(w.dijo(roto ? /luz quemada/ : /Todo en orden/), w.dichos.join(" / "));
    assert.equal(w.police.level, 0);
  }
});
test("evadir el control arranca la persecución de siempre", () => {
  const w = conControl({}, { suerte: 0.1 }),
    c = w.vida.control;
  w.pasar(40, () => (w.p.vz = w.p.z - c.z < 120 ? -12 : -25));
  assert.ok(w.police.level >= 1 && w.police.why === "control");
  // Sin seña, pero a 90: también.
  const q = conControl({}, { suerte: 0.9 });
  q.pasar(40);
  assert.equal(q.police.why, "control");
});
test("sin policía, o ya perseguido, no hay controles", () => {
  const w = conControl();
  w.police.on = false;
  w.pasar(1);
  assert.equal(w.vida.control, null);
  w.police.on = true;
  w.police.level = 2;
  w.vida.proximo = 0;
  w.pasar(5);
  assert.equal(w.vida.control, null);
});
test("los conos vuelan, el agente se corre y nada da NaN", () => {
  const w = conControl(),
    scene = new T.Group(),
    m = new ControlModel(w.vida.control, scene, () => 0),
    c = w.vida.control,
    p = Object.assign(auto("gol", 20), { x: 0.2, z: c.z + 60 });
  let golpes = 0,
    cerca = Infinity;
  for (let i = 0; i < 300; i++) {
    p.z += p.vz * H;
    golpes += m.update(H, p).length;
    m.root.traverse((o) => assert.ok(Number.isFinite(o.position.x + o.position.y + o.position.z + o.rotation.x)));
  }
  assert.ok(golpes >= 5, golpes + " conos");
  // Derecho al agente.
  const man = m.man.position;
  Object.assign(p, { x: man.x, z: man.z + 45, vz: -22 });
  for (let i = 0; i < 200; i++) {
    p.z += p.vz * H;
    m.update(H, p);
    if (Math.abs(p.z - man.z) < 2) cerca = Math.min(cerca, Math.abs(man.x - p.x));
  }
  assert.ok(cerca > 1.2, `el agente quedó a ${cerca.toFixed(2)} m`);
  m.dispose();
  assert.equal(scene.children.length, 0);
});

// ---------- Goma ----------
test("un cordón fuerte revienta la goma de esa rueda y se cambia en la banquina", () => {
  const w = armar({ gomas: "golpes" }, { p: auto("gol", 15), random: () => 0.05 }),
    p = w.p;
  place(p, () => 0);
  w.pasar(21);
  w.c.golpe = 1.5;
  w.pasar(1);
  assert.equal(w.vida.goma, null, "un cordón despacio no");
  p.rb.wheels[1].e = 0.08;
  w.c.golpe = 4;
  w.pasar(0.1);
  w.c.golpe = 0;
  w.pasar(1);
  assert.ok(w.dijo(/Reventaste la delantera derecha/));
  assert.ok(Math.abs(p.rueda[1].agarre - 0.45) < 1e-9 && p.rueda[1].arrastre === 0.09 && p.rueda[1].radio < 0.9);
  assert.deepEqual([p.rueda[0], p.rueda[2], p.rueda[3]], new Array(3).fill({ agarre: 1, arrastre: 0, radio: 1 }));
  // Parado en el medio del carril no se puede.
  p.vz = 0;
  w.pasar(1);
  assert.ok(!w.vida.hud.accion && /salí del carril/.test(w.vida.hud.aviso));
  w.c.world.nearest = () => ({ d: 4.5, w: 7.3, kind: "primary" });
  w.pasar(1);
  assert.equal(w.vida.hud.accion.id, "goma");
  tecla(w);
  w.pasar(3);
  assert.ok(w.vida.hud.aviso === "Cambiando la goma" && w.vida.hud.progreso > 0.4);
  w.pasar(4);
  assert.ok(!w.vida.goma && !w.vida.auxilio && p.rueda.every((r) => r.agarre === 1 && r.arrastre === 0 && r.radio === 1));
  // Sin auxilio: la segunda se resuelve pidiendo ayuda, y en el taller se repone.
  w.vida.pinchar(2, true, "golpe");
  w.pasar(1);
  assert.equal(w.vida.hud.accion.id, "grua");
  tecla(w);
  w.pasar(11);
  assert.equal(w.vida.goma, null);
  w.c.world.station = () => ({ taller: true });
  w.pasar(2);
  assert.ok(w.vida.auxilio);
});
test("la goma pinchada se siente en rigid.js: tira para su lado, dobla menos y se puede seguir despacio", () => {
  const con = (i, v, keys, secs) => {
    const p = auto("gol", v / 3.6);
    p.gear = 4;
    place(p, () => 0);
    const w = armar({ gomas: "golpes" }, { p });
    w.pasar(0);
    w.vida.tick(H, w.c);
    if (i !== null) w.vida.pinchar(i, true, "golpe");
    p.x = p.z = 0;
    for (let k = 0; k < secs * 60; k++) {
      w.vida.tick(H, w.c);
      for (let j = 0; j < 2; j++) drive(p, keys, H / 2, true, () => 0);
    }
    return p;
  };
  const sana = con(null, 80, {}, 4),
    izq = con(0, 80, {}, 4),
    der = con(1, 80, {}, 4);
  assert.ok(Math.abs(sana.h) < 0.01 && izq.h < -0.02 && der.h > 0.02, `rumbos ${sana.h} ${izq.h} ${der.h}`);
  const lento = con(1, 0, { KeyW: true }, 12);
  assert.ok(Math.hypot(lento.vx, lento.vz) > 12, "se puede llegar a la banquina");
  assert.ok(Number.isFinite(lento.x + lento.h));
});
test("moverse corta el cambio; volver a aparecer deja las gomas sanas", () => {
  const w = armar({ gomas: "golpes" });
  w.c.world.nearest = () => ({ d: 9, w: 7.3, kind: "primary" });
  w.pasar(0.1);
  w.vida.pinchar(0, true, "golpe");
  w.pasar(1);
  tecla(w);
  w.pasar(2);
  w.p.vz = -3;
  w.pasar(0.5);
  assert.ok(w.vida.goma && !w.vida.tarea);
  w.c.p = auto();
  w.pasar(0.1);
  assert.equal(w.vida.goma, null);
});
test("el ripio a 120 pincha cada tanto; a 70 no, y el asfalto sólo por azar", () => {
  const veces = (modo, v, piso, horas = 40) => {
    const w = armar({ gomas: modo }, { p: auto("gol", v / 3.6), random: seeded(99) });
    w.p.surface = new Array(4).fill(piso);
    let n = 0;
    for (let i = 0; i < horas * 3600 * 2; i++) {
      w.vida.tick(0.5, w.c);
      if (w.vida.goma) n++, w.vida.arreglar();
    }
    return n / horas;
  };
  const rapido = veces("golpes", 120, "ripio");
  assert.ok(rapido > 1 && rapido < 4.5, rapido + " por hora");
  assert.equal(veces("golpes", 70, "ripio"), 0);
  assert.equal(veces("golpes", 120, "asfalto"), 0);
  const azar = veces("todo", 110, "asfalto");
  assert.ok(azar > 0.1 && azar < 0.6, azar + " por hora");
});

// ---------- Interruptores y pausa ----------
test("todo apagado no hace nada", () => {
  const w = conPeaje({ peajes: false }, { v: 33 });
  w.p.surface = new Array(4).fill("ripio");
  w.c.golpe = 6;
  w.c.police.on = true;
  w.pasar(60);
  assert.equal(w.vida.hud, null);
  assert.equal(w.dichos.length + w.vida.eventos.length + w.faltas.length, 0);
  assert.ok(!w.p.rueda && !w.p.push && w.vida.solids().length === 0);
  assert.equal(w.vida.mandos(w.c.keys), w.c.keys);
});
test("apagar cada cosa en el momento la deshace", () => {
  const w = armar({ ...TODO }, { storage: caja('{"tanques":{"gol":0}}') });
  w.pasar(0.5);
  w.vida.pinchar(3, true, "golpe");
  w.pasar(1);
  assert.ok(w.vida.seco && w.p.rueda[3].agarre < 1);
  w.vida.set("nafta", "no");
  w.vida.set("gomas", "no");
  w.pasar(0.1);
  assert.ok(!w.vida.seco && w.p.rueda[3].agarre === 1 && w.vida.hud === null);
  const c = conControl();
  c.vida.set("controles", false);
  assert.equal(c.vida.control, null);
});
test("en pausa (dt = 0) no cambia nada, y lo guardado roto no molesta", () => {
  const w = conPeaje({ ...TODO }, { storage: caja('{"tanques":{"gol":"x"},'), v: 11 });
  w.pasar(34);
  w.vida.pinchar(0, false, "azar");
  w.pasar(1);
  const foto = () => JSON.stringify([w.vida, w.t.lanes, w.p.rueda, w.vida.hud], (k, v) => (["ctx", "p", "mundo", "say", "seg"].includes(k) ? undefined : v));
  const antes = foto();
  for (let i = 0; i < 50; i++) w.vida.tick(0, w.c);
  w.vida.tick(NaN, w.c);
  assert.equal(foto(), antes);
  assert.ok(!/null|NaN/.test(JSON.stringify([w.vida.tanques, w.vida.gasto, w.vida.hud.nafta])));
});

test("peaje: donde la calzada dobla se corre al tramo recto más cercano", () => {
  // Como Hudson: la autopista viene girada 5° y se endereza justo en el punto de OpenStreetMap.
  const a = (5 * Math.PI) / 180,
    viene = calle(-Math.sin(a) * 200, Math.cos(a) * 200, 0, 0, 13.2, "motorway", { oneway: 1, laneCount: 3 }),
    corto = calle(0, 0, 0, -10, 13.2, "motorway", { oneway: 1, laneCount: 3 }),
    sigue = calle(0, -10, 0, -400, 13.2, "motorway", { oneway: 1, laneCount: 3 }),
    [t] = placeTolls([[0, 0, 0, 1, "Hudson"]], [viene, corto, sigue], { at: () => [0, -2] });
  assert.ok(t.z < -7 && t.z > -150, "z " + t.z);
  // A lo largo de las islas los carriles no se corren más de 20 cm.
  for (const f of [-12, -8, 8]) {
    const [x, z] = t.point(f, 0),
      eje = z > 0 ? -Math.tan(a) * z : 0;
    assert.ok(Math.abs(x - eje) < 0.25, `a ${f} m: ${x - eje}`);
  }
  // Y en una recta queda donde dice el mapa.
  const [r] = placeTolls([[0, 0, 0, 1, "Recta"]], [calle(0, 200, 0, -200, 13.2, "motorway", { oneway: 1, laneCount: 3 })], { at: () => [0.4, -2] });
  assert.ok(Math.hypot(r.x, r.z + 2) < 0.01);
});
